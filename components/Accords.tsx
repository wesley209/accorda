'use client'
import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { usePreferences } from '../lib/preferences'

const NOTES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B']
const BLACK = [1, 3, 6, 8, 10]
type Chord = { id: number; start_s: number; end_s: number; chord: string }

function shift(label: string, n: number) {
  const m = label.match(/^([A-G]#?)(.*)$/)
  if (!m) return label
  const index = NOTES.indexOf(m[1])
  return NOTES[((index + n) % 12 + 12) % 12] + m[2]
}

const INTERVALS: Record<string, number[]> = {
  '': [0, 4, 7], m: [0, 3, 7], '7': [0, 4, 7, 10], maj7: [0, 4, 7, 11],
  m7: [0, 3, 7, 10], sus4: [0, 5, 7], sus2: [0, 2, 7], dim: [0, 3, 6], aug: [0, 4, 8],
}

function keysOf(label: string) {
  const m = label.match(/^([A-G]#?)(.*)$/)
  if (!m) return []
  const root = NOTES.indexOf(m[1])
  return (INTERVALS[m[2]] ?? []).map(i => root + i)
}

export default function Accords({ jobId, getTime, steps, setSteps }: { jobId: string; getTime: () => number; steps: number; setSteps: (next: number) => void }) {
  const { t } = usePreferences()
  const [chords, setChords] = useState<Chord[]>([])
  const [musicalKey, setMusicalKey] = useState('')
  const [time, setTime] = useState(0)
  const [editing, setEditing] = useState<number | null>(null)
  const [draft, setDraft] = useState('')
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState('')

  useEffect(() => {
    supabase.from('chords').select('id, start_s, end_s, chord').eq('job_id', jobId)
      .order('start_s').then(({ data }) => setChords((data ?? []) as Chord[]))
    supabase.from('jobs').select('musical_key').eq('id', jobId).single()
      .then(({ data }) => setMusicalKey(data?.musical_key ?? ''))
  }, [jobId])

  useEffect(() => {
    const timer = setInterval(() => setTime(getTime()), 100)
    return () => clearInterval(timer)
  }, [getTime])

  if (!chords.length) return <p>{t('chords.none')}</p>

  const current = chords.find(c => time >= c.start_s && time < c.end_s)
  const label = current ? shift(current.chord, steps) : ''
  const lit = keysOf(label)
  const next = chords.find(c => c.start_s > time && c.chord !== current?.chord)
  const whites = Array.from({ length: 24 }, (_, i) => i).filter(i => !BLACK.includes(i % 12))
  const width = 100 / whites.length

  async function saveChord() {
    if (editing === null) return
    const visibleValue = draft.trim()
    if (!/^[A-G](?:#)?(?:m7|maj7|m|7|sus2|sus4|dim|aug)?$/.test(visibleValue)) {
      setMessage(t('chords.invalid'))
      return
    }
    const value = shift(visibleValue, -steps)
    setSaving(true)
    setMessage('')
    const { error } = await supabase.from('chords').update({ chord: value }).eq('id', editing).eq('job_id', jobId)
    setSaving(false)
    if (error) {
      setMessage(`${t('chords.saveError')}: ${error.message}`)
      return
    }
    setChords(items => items.map(item => item.id === editing ? { ...item, chord: value } : item))
    setEditing(null)
    setMessage(t('chords.saved'))
  }

  return (
    <div className="card">
      <p>{t('chords.key')}: {shift(musicalKey, steps)}</p>
      <div className="row">
        <button onClick={() => setSteps(steps - 1)} aria-label={t('player.lowerPitch')}>−</button>
        <span>{t('chords.transpose')}: {steps > 0 ? `+${steps}` : steps}</span>
        <button onClick={() => setSteps(steps + 1)} aria-label={t('player.raisePitch')}>+</button>
      </div>
      <p className="chord">{label || '…'}</p>
      <p className="soft row">{t('chords.next')}: {next ? shift(next.chord, steps) : t('chords.end')}</p>
      {current && <div className="chord-edit">
        {editing === current.id ? <>
          <label htmlFor="chord-correction">{t('chords.edit')}</label>
          <div className="chord-edit-row"><input id="chord-correction" value={draft} onChange={event => setDraft(event.target.value)} maxLength={10} /><button type="button" disabled={saving} onClick={() => void saveChord()}>{saving ? t('chords.saving') : t('chords.save')}</button><button type="button" onClick={() => { setEditing(null); setMessage('') }}>{t('chords.cancel')}</button></div>
        </> : <button type="button" className="edit-chord-button" onClick={() => { setDraft(label); setEditing(current.id); setMessage('') }}>{t('chords.edit')}</button>}
        {message && <p role="status">{message}</p>}
      </div>}
      <div style={{ position: 'relative', height: 120 }}>
        {whites.map((n, i) => (
          <div key={n} style={{ position: 'absolute', left: `${i * width}%`, width: `${width}%`,
            height: '100%', boxSizing: 'border-box', border: '1px solid #333',
            background: lit.includes(n) ? '#ffbe2e' : '#fff' }} />
        ))}
        {whites.map((n, i) => BLACK.includes((n + 1) % 12) && (
          <div key={n + 1} style={{ position: 'absolute', left: `${(i + 0.68) * width}%`,
            width: `${width * 0.64}%`, height: '62%',
            background: lit.includes(n + 1) ? '#d99400' : '#000' }} />
        ))}
      </div>
    </div>
  )
}
