'use client'
import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'

const NOTES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B']
const BLACK = [1, 3, 6, 8, 10]
type Chord = { start_s: number; end_s: number; chord: string }

function shift(label: string, n: number) {
  const m = label.match(/^([A-G]#?)(.*)$/)
  if (!m) return label
  return NOTES[(NOTES.indexOf(m[1]) + n + 12) % 12] + m[2]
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

export default function Accords({ jobId, getTime }: { jobId: string; getTime: () => number }) {
  const [chords, setChords] = useState<Chord[]>([])
  const [musicalKey, setMusicalKey] = useState('')
  const [steps, setSteps] = useState(0)
  const [time, setTime] = useState(0)

  useEffect(() => {
    supabase.from('chords').select('start_s, end_s, chord').eq('job_id', jobId)
      .order('start_s').then(({ data }) => setChords((data ?? []) as Chord[]))
    supabase.from('jobs').select('musical_key').eq('id', jobId).single()
      .then(({ data }) => setMusicalKey(data?.musical_key ?? ''))
  }, [jobId])

  useEffect(() => {
    const timer = setInterval(() => setTime(getTime()), 100)
    return () => clearInterval(timer)
  }, [getTime])

  if (!chords.length) return <p>Aucun accord disponible.</p>

  const current = chords.find(c => time >= c.start_s && time < c.end_s)
  const label = current ? shift(current.chord, steps) : ''
  const lit = keysOf(label)
  const next = chords.find(c => c.start_s > time && c.chord !== current?.chord)
  const whites = Array.from({ length: 24 }, (_, i) => i).filter(i => !BLACK.includes(i % 12))
  const width = 100 / whites.length

  return (
    <div className="card">
      <p>Tonalité : {shift(musicalKey, steps)}</p>
      <div className="row">
        <button onClick={() => setSteps(s => s - 1)} aria-label="Baisser d'un demi-ton">−</button>
        <span>Transposition : {steps > 0 ? `+${steps}` : steps}</span>
        <button onClick={() => setSteps(s => s + 1)} aria-label="Monter d'un demi-ton">+</button>
      </div>
      <p className="chord">{label || '…'}</p>
      <p className="soft row">Ensuite : {next ? shift(next.chord, steps) : 'fin'}</p>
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