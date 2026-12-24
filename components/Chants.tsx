'use client'
import { useCallback, useEffect, useRef, useState } from 'react'
import { supabase } from '../lib/supabase'
import Accords from './Accords'

type Stem = { name: string; path: string }
type Job = { id: string; title: string; status: string; stems: Stem[] }

const LABELS: Record<string, string> = {
  vocals: 'Voix', drums: 'Batterie', bass: 'Basse', other: 'Autres',
}
const STATUS: Record<string, string> = {
  uploaded: 'en attente', processing: 'séparation en cours', done: 'prêt', failed: 'échec',
}

export default function Chants() {
  const [jobs, setJobs] = useState<Job[]>([])
  const [error, setError] = useState('')
  const [open, setOpen] = useState<Job | null>(null)

  useEffect(() => {
    async function load() {
      const { data, error } = await supabase.from('jobs')
        .select('id, title, status, stems(name, path)')
        .order('created_at', { ascending: false })
      if (error) setError(error.message)
      else { setError(''); setJobs(data as Job[]) }
    }
    load()
    const timer = setInterval(load, 5000)
    return () => clearInterval(timer)
  }, [])

  return (
    <section className="card">
      <h2>Mes chants</h2>
      {error && <p role="alert">{error}</p>}
      {jobs.length === 0 && <p>Envoie un premier chant.</p>}
      {jobs.map(j => (
        <button key={j.id} className="song" aria-pressed={open?.id === j.id}
          disabled={j.status !== 'done'} onClick={() => setOpen(j)}>
          <span>{j.title}</span><small>{STATUS[j.status]}</small>
        </button>
      ))}
      {open && <Lecteur key={open.id} job={open} />}
    </section>
  )
}

function Lecteur({ job }: { job: Job }) {
  const ctx = useRef<AudioContext | null>(null)
  const buffers = useRef<AudioBuffer[]>([])
  const gains = useRef<GainNode[]>([])
  const sources = useRef<AudioBufferSourceNode[]>([])
  const [ready, setReady] = useState(false)
  const [playing, setPlaying] = useState(false)
  const [muted, setMuted] = useState<string[]>([])
  const [solo, setSolo] = useState<string | null>(null)
  const [error, setError] = useState('')
  const startedAt = useRef<number | null>(null)
  const getTime = useCallback(() =>
    startedAt.current === null || !ctx.current
      ? 0 : ctx.current.currentTime - startedAt.current, [])

  useEffect(() => {
    const audio = new AudioContext()
    ctx.current = audio
    let cancelled = false
    async function load() {
      const decoded = await Promise.all(job.stems.map(async s => {
        const { data, error } = await supabase.storage.from('audio').download(s.path)
        if (error) throw error
        return audio.decodeAudioData(await data.arrayBuffer())
      }))
      if (cancelled) return
      buffers.current = decoded
      gains.current = decoded.map(() => {
        const g = audio.createGain()
        g.connect(audio.destination)
        return g
      })
      setReady(true)
    }
    load().catch(e => { if (!cancelled) setError(`Chargement échoué : ${e.message}`) })
    return () => { cancelled = true; audio.close() }
  }, [job])

  useEffect(() => {
    job.stems.forEach((s, i) => {
      const audible = solo ? s.name === solo : !muted.includes(s.name)
      if (gains.current[i]) gains.current[i].gain.value = audible ? 1 : 0
    })
  }, [muted, solo, ready, job])

  function toggle() {
    const audio = ctx.current!
    if (playing) {
      sources.current.forEach(s => { s.onended = null; s.stop() })
      startedAt.current = null
      return setPlaying(false)
    }
    audio.resume()
    const start = audio.currentTime + 0.1 // même départ pour toutes les pistes
    startedAt.current = start
    sources.current = buffers.current.map((buffer, i) => {
      const src = audio.createBufferSource()
      src.buffer = buffer
      src.connect(gains.current[i])
      src.start(start)
      return src
    })
    sources.current[0].onended = () => { startedAt.current = null; setPlaying(false) }
    setPlaying(true)
  }

  return (
    <div className="card">
      <h3>{job.title}</h3>
      {error && <p role="alert">{error}</p>}
      <button className="primary" onClick={toggle} disabled={!ready}>
        {!ready ? 'Chargement des pistes…' : playing ? 'Arrêter' : 'Écouter'}
      </button>
      {job.stems.map(s => (
        <div key={s.name} className="track">
          <span>{LABELS[s.name] ?? s.name}</span>
          <button aria-pressed={muted.includes(s.name)}
            onClick={() => setMuted(m => m.includes(s.name)
              ? m.filter(n => n !== s.name) : [...m, s.name])}>
            {muted.includes(s.name) ? 'Réactiver' : 'Couper'}
          </button>
          <button aria-pressed={solo === s.name}
            onClick={() => setSolo(solo === s.name ? null : s.name)}>
            {solo === s.name ? 'Quitter solo' : 'Solo'}
          </button>
        </div>
      ))}
      <Accords jobId={job.id} getTime={getTime} />
    </div>
  )
}
