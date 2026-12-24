'use client'
import { useCallback, useEffect, useRef, useState } from 'react'
import type { SoundTouchNode as SoundTouchNodeType } from '@soundtouchjs/audio-worklet'
import { supabase } from '../lib/supabase'
import Accords from './Accords'

type Stem = { name: string; path: string }
type Job = { id: string; title: string; status: string; error?: string | null; stems: Stem[] }

const LABELS: Record<string, string> = {
  vocals: 'Voix', drums: 'Batterie', bass: 'Basse', other: 'Autres',
}
const STATUS: Record<string, string> = {
  uploaded: 'en attente', processing: 'séparation en cours', done: 'prêt', failed: 'échec',
}

export default function Chants({ onDetailChange }: { onDetailChange?: (open: boolean) => void }) {
  const [jobs, setJobs] = useState<Job[]>([])
  const [error, setError] = useState('')
  const [open, setOpen] = useState<Job | null>(null)

  useEffect(() => {
    onDetailChange?.(open !== null)
    if (open !== null) window.scrollTo({ top: 0, behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
  }, [open, onDetailChange])

  useEffect(() => {
    async function load() {
      const { data, error } = await supabase.from('jobs')
        .select('id, title, status, error, stems(name, path)')
        .order('created_at', { ascending: false })
      if (error) setError(error.message)
      else { setError(''); setJobs(data as Job[]) }
    }
    load()
    const timer = setInterval(load, 5000)
    return () => clearInterval(timer)
  }, [])

  if (open) return (
    <section className="song-detail-page">
      <button type="button" className="back-to-songs" onClick={() => setOpen(null)}>Retour au répertoire</button>
      <div className="song-detail-heading"><span className="eyebrow"><i className="live-dot" /> MORCEAU SÉLECTIONNÉ</span><h2>{open.title}</h2><p>Écoute les pistes, ajuste la lecture et suis les accords en direct.</p></div>
      <Lecteur key={open.id} job={open} />
    </section>
  )

  return (
    <section className="card">
      <h2>Mes chants</h2>
      {error && <p role="alert">{error}</p>}
      {jobs.length === 0 && <p>Envoie un premier chant.</p>}
      {jobs.map(j => (
        <button key={j.id} className="song" aria-pressed={open?.id === j.id}
          disabled={j.status !== 'done'} onClick={() => setOpen(j)}>
          <span>{j.title}</span><span className="song-meta"><small>{STATUS[j.status]}</small>{j.error && <small className="job-error">{j.error}</small>}</span>
        </button>
      ))}
    </section>
  )
}

function Lecteur({ job }: { job: Job }) {
  const ctx = useRef<AudioContext | null>(null)
  const buffers = useRef<AudioBuffer[]>([])
  const gains = useRef<GainNode[]>([])
  const pitchNodes = useRef<SoundTouchNodeType[]>([])
  const sources = useRef<AudioBufferSourceNode[]>([])
  const [ready, setReady] = useState(false)
  const [playing, setPlaying] = useState(false)
  const [duration, setDuration] = useState(0)
  const [time, setTime] = useState(0)
  const [speed, setSpeed] = useState(1)
  const [transposeSteps, setTransposeSteps] = useState(0)
  const [pitchAvailable, setPitchAvailable] = useState(false)
  const [loopStart, setLoopStart] = useState<number | null>(null)
  const [loopEnd, setLoopEnd] = useState<number | null>(null)
  const [loopEnabled, setLoopEnabled] = useState(false)
  const [muted, setMuted] = useState<string[]>([])
  const [solo, setSolo] = useState<string | null>(null)
  const [volumes, setVolumes] = useState<number[]>([])
  const [downloading, setDownloading] = useState<string | null>(null)
  const [note, setNote] = useState('')
  const [noteStatus, setNoteStatus] = useState('')
  const [notesLoading, setNotesLoading] = useState(true)
  const [notesSaving, setNotesSaving] = useState(false)
  const [error, setError] = useState('')
  const startedAt = useRef<number | null>(null)
  const playOffset = useRef(0)
  const speedRef = useRef(1)
  const loopStartRef = useRef<number | null>(null)
  const loopEndRef = useRef<number | null>(null)
  const loopEnabledRef = useRef(false)
  const seekRef = useRef<(position: number) => void>(() => {})
  const getTime = useCallback(() => {
    if (startedAt.current === null || !ctx.current) return playOffset.current
    return Math.min(duration, playOffset.current + Math.max(0, ctx.current.currentTime - startedAt.current) * speedRef.current)
  }, [duration])

  useEffect(() => {
    const audio = new AudioContext()
    ctx.current = audio
    let cancelled = false
    async function load() {
      let canTranspose = true
      let SoundTouchNode: typeof import('@soundtouchjs/audio-worklet').SoundTouchNode | null = null
      try {
        const worklet = await import('@soundtouchjs/audio-worklet')
        SoundTouchNode = worklet.SoundTouchNode
        await worklet.SoundTouchNode.register(audio, `${window.location.origin}/soundtouch-processor.js`)
      } catch {
        canTranspose = false
        if (!cancelled) setError('La transposition audio n’est pas disponible dans ce navigateur.')
      }
      const decoded = await Promise.all(job.stems.map(async s => {
        const { data, error } = await supabase.storage.from('audio').download(s.path)
        if (error) throw error
        return audio.decodeAudioData(await data.arrayBuffer())
      }))
      if (cancelled) return
      buffers.current = decoded
      setDuration(decoded[0]?.duration ?? 0)
      gains.current = decoded.map(() => {
        const g = audio.createGain()
        g.connect(audio.destination)
        return g
      })
      pitchNodes.current = []
      if (canTranspose && SoundTouchNode) {
        const SoundTouchNodeConstructor = SoundTouchNode
        pitchNodes.current = decoded.map((_, i) => {
          const node = new SoundTouchNodeConstructor({ context: audio })
          node.connect(gains.current[i])
          node.pitchSemitones.value = transposeSteps
          node.playbackRate.value = speedRef.current
          return node
        })
      }
      setPitchAvailable(canTranspose)
      setVolumes(decoded.map(() => 1))
      setReady(true)
    }
    load().catch(e => { if (!cancelled) setError(`Chargement échoué : ${e.message}`) })
    return () => { cancelled = true; audio.close() }
  }, [job])

  useEffect(() => {
    let cancelled = false
    setNotesLoading(true)
    supabase.from('job_notes').select('content').eq('job_id', job.id).maybeSingle()
      .then(({ data, error: noteError }) => {
        if (cancelled) return
        if (noteError) setNoteStatus(`Notes indisponibles : ${noteError.message}`)
        else setNote(data?.content ?? '')
        setNotesLoading(false)
      })
    return () => { cancelled = true }
  }, [job.id])

  useEffect(() => {
    job.stems.forEach((s, i) => {
      const audible = solo ? s.name === solo : !muted.includes(s.name)
      if (gains.current[i]) gains.current[i].gain.value = audible ? (volumes[i] ?? 1) : 0
    })
  }, [muted, solo, volumes, ready, job])

  function stopSources() {
    sources.current.forEach(source => {
      source.onended = null
      try { source.stop() } catch { /* source déjà terminé */ }
    })
    sources.current = []
  }

  async function playFrom(offset: number) {
    const audio = ctx.current
    if (!audio || !buffers.current.length) return
    await audio.resume()
    const start = audio.currentTime + 0.1 // même départ pour toutes les pistes
    playOffset.current = offset
    startedAt.current = start
    sources.current = buffers.current.map((buffer, i) => {
      const src = audio.createBufferSource()
      src.buffer = buffer
      src.playbackRate.value = speedRef.current
      const pitchNode = pitchNodes.current[i]
      if (pitchNode) {
        pitchNode.pitchSemitones.value = transposeSteps
        pitchNode.playbackRate.value = speedRef.current
        src.connect(pitchNode)
      } else src.connect(gains.current[i])
      src.start(start, offset)
      return src
    })
    sources.current[0].onended = () => {
      startedAt.current = null
      playOffset.current = duration
      setTime(duration)
      setPlaying(false)
    }
    setPlaying(true)
  }

  async function toggle() {
    if (!ready) return
    if (playing) {
      const position = getTime()
      stopSources()
      startedAt.current = null
      playOffset.current = position
      setTime(position)
      setPlaying(false)
      return
    }
    const position = playOffset.current >= duration ? 0 : playOffset.current
    await playFrom(position)
  }

  function seek(position: number) {
    const next = Math.max(0, Math.min(duration, position))
    playOffset.current = next
    setTime(next)
    if (playing) {
      stopSources()
      startedAt.current = null
      if (next < duration) void playFrom(next)
      else setPlaying(false)
    }
  }
  seekRef.current = seek

  function markLoopStart() {
    const position = getTime()
    loopStartRef.current = position
    setLoopStart(position)
    if (loopEndRef.current !== null && loopEndRef.current <= position) {
      loopEndRef.current = null
      setLoopEnd(null)
      loopEnabledRef.current = false
      setLoopEnabled(false)
    }
  }

  function markLoopEnd() {
    const position = getTime()
    if (loopStartRef.current === null || position <= loopStartRef.current) return
    loopEndRef.current = position
    setLoopEnd(position)
    loopEnabledRef.current = false
    setLoopEnabled(false)
  }

  function toggleLoop() {
    if (loopStart === null || loopEnd === null || loopEnd <= loopStart) return
    const next = !loopEnabled
    loopEnabledRef.current = next
    setLoopEnabled(next)
    if (next && (getTime() < loopStart || getTime() >= loopEnd)) seek(loopStart)
  }

  function changeSpeed(nextSpeed: number) {
    const position = getTime()
    speedRef.current = nextSpeed
    setSpeed(nextSpeed)
    pitchNodes.current.forEach(node => { node.playbackRate.value = nextSpeed })
    if (playing) {
      stopSources()
      startedAt.current = null
      void playFrom(position)
    }
  }

  function changeTranspose(next: number) {
    setTransposeSteps(next)
    const audio = ctx.current
    if (audio) pitchNodes.current.forEach(node => node.pitchSemitones.setTargetAtTime(next, audio.currentTime, 0.03))
  }

  useEffect(() => {
    const timer = setInterval(() => {
      const position = getTime()
      setTime(position)
      const end = loopEndRef.current
      if (loopEnabledRef.current && end !== null && position >= end) {
        seekRef.current(loopStartRef.current ?? 0)
      }
    }, 100)
    return () => clearInterval(timer)
  }, [getTime])

  function formatTime(value: number) {
    const seconds = Math.floor(value)
    return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`
  }

  async function downloadStem(stem: Stem) {
    setDownloading(stem.name)
    setError('')
    const { data, error: downloadError } = await supabase.storage.from('audio').download(stem.path)
    if (downloadError) {
      setError(`Téléchargement échoué : ${downloadError.message}`)
      setDownloading(null)
      return
    }
    const url = URL.createObjectURL(data)
    const link = document.createElement('a')
    const extension = stem.path.split('.').pop() || 'wav'
    const title = job.title.replace(/\.[^.]+$/, '').replace(/[\\/:*?"<>|]/g, '-')
    link.href = url
    link.download = `${title}-${LABELS[stem.name] ?? stem.name}.${extension}`
    link.click()
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
    setDownloading(null)
  }

  async function saveNote() {
    setNotesSaving(true)
    setNoteStatus('')
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) {
      setNoteStatus('Connecte-toi pour enregistrer tes notes.')
      setNotesSaving(false)
      return
    }
    const { error: noteError } = await supabase.from('job_notes').upsert({
      job_id: job.id,
      user_id: user.id,
      content: note,
      updated_at: new Date().toISOString(),
    })
    setNotesSaving(false)
    setNoteStatus(noteError ? `Enregistrement impossible : ${noteError.message}` : 'Note enregistrée.')
  }

  return (
    <div className="card">
      <h3>{job.title}</h3>
      {error && <p role="alert">{error}</p>}
      <button className="primary" onClick={() => void toggle()} disabled={!ready}>
        {!ready ? 'Chargement des pistes…' : playing ? 'Pause' : time > 0 && time < duration ? 'Reprendre' : 'Écouter'}
      </button>
      <div className="song-timeline">
        <input aria-label="Position dans le morceau" type="range" min="0" max={duration || 1} step="0.1" value={Math.min(time, duration)} disabled={!ready} onChange={event => seek(Number(event.target.value))} />
        <div className="timeline-time"><span>{formatTime(time)}</span><span>{formatTime(duration)}</span></div>
      </div>
      <label className="speed-control">Vitesse de lecture
        <select aria-label="Vitesse de lecture" value={speed} onChange={event => changeSpeed(Number(event.target.value))} disabled={!ready}>
          <option value="0.75">0,75×</option><option value="1">1×</option><option value="1.25">1,25×</option><option value="1.5">1,5×</option>
        </select>
      </label>
      <div className="pitch-control"><span>Transposition du son et des accords</span><div><button type="button" aria-label="Baisser la tonalité du son" disabled={!pitchAvailable || transposeSteps <= -6} onClick={() => changeTranspose(transposeSteps - 1)}>−</button><strong>{transposeSteps > 0 ? `+${transposeSteps}` : transposeSteps} demi-ton${Math.abs(transposeSteps) === 1 ? '' : 's'}</strong><button type="button" aria-label="Monter la tonalité du son" disabled={!pitchAvailable || transposeSteps >= 6} onClick={() => changeTranspose(transposeSteps + 1)}>+</button></div></div>
      <div className="loop-controls">
        <button type="button" disabled={!ready} onClick={markLoopStart}>Début A <span>{loopStart === null ? '—:——' : formatTime(loopStart)}</span></button>
        <button type="button" disabled={!ready || loopStart === null} onClick={markLoopEnd}>Fin B <span>{loopEnd === null ? '—:——' : formatTime(loopEnd)}</span></button>
        <button type="button" className={loopEnabled ? 'loop-active' : ''} disabled={!ready || loopStart === null || loopEnd === null || loopEnd <= loopStart} aria-pressed={loopEnabled} onClick={toggleLoop}>{loopEnabled ? 'Boucle activée' : 'Répéter le passage'}</button>
      </div>
      {job.stems.map(s => (
        <div key={s.name} className="track">
          <span>{LABELS[s.name] ?? s.name}</span>
          <label className="track-volume">Volume<input aria-label={`Volume ${LABELS[s.name] ?? s.name}`} type="range" min="0" max="1" step="0.01" value={volumes[job.stems.indexOf(s)] ?? 1} onChange={event => setVolumes(current => current.map((value, index) => index === job.stems.indexOf(s) ? Number(event.target.value) : value))} /></label>
          <button aria-pressed={muted.includes(s.name)}
            onClick={() => setMuted(m => m.includes(s.name)
              ? m.filter(n => n !== s.name) : [...m, s.name])}>
            {muted.includes(s.name) ? 'Réactiver' : 'Couper'}
          </button>
          <button aria-pressed={solo === s.name}
            onClick={() => setSolo(solo === s.name ? null : s.name)}>
            {solo === s.name ? 'Quitter solo' : 'Solo'}
          </button>
          <button onClick={() => void downloadStem(s)} disabled={downloading === s.name}>{downloading === s.name ? 'Préparation…' : 'Télécharger'}</button>
        </div>
      ))}
      <section className="song-notes">
        <label htmlFor={`notes-${job.id}`}>Mes notes sur ce morceau</label>
        <textarea id={`notes-${job.id}`} maxLength={5000} placeholder="Repères, passages à retravailler, consignes…" value={note} disabled={notesLoading} onChange={event => setNote(event.target.value)} />
        <div className="notes-actions"><span role="status">{notesLoading ? 'Chargement des notes…' : noteStatus}</span><button type="button" onClick={() => void saveNote()} disabled={notesLoading || notesSaving}>{notesSaving ? 'Enregistrement…' : 'Enregistrer la note'}</button></div>
      </section>
      <Accords jobId={job.id} getTime={getTime} steps={transposeSteps} setSteps={changeTranspose} />
    </div>
  )
}
