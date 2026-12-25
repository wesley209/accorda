'use client'
import { useCallback, useEffect, useRef, useState } from 'react'
import type { SoundTouchNode as SoundTouchNodeType } from '@soundtouchjs/audio-worklet'
import { supabase } from '../lib/supabase'
import Accords from './Accords'
import { usePreferences, type TranslationKey } from '../lib/preferences'

type Stem = { name: string; path: string }
type Job = { id: string; title: string; status: string; error?: string | null; stems: Stem[] }

const LABELS: Record<string, string> = {
  vocals: 'Voix', drums: 'Batterie', bass: 'Basse', other: 'Autres',
}
const STATUS: Record<string, TranslationKey> = {
  uploaded: 'status.uploaded', processing: 'status.processing', done: 'status.done', failed: 'status.failed',
}

export default function Chants({ onDetailChange }: { onDetailChange?: (open: boolean) => void }) {
  const { t } = usePreferences()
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
      <button type="button" className="back-to-songs" onClick={() => setOpen(null)}>{t('library.back')}</button>
      <div className="song-detail-heading"><span className="eyebrow"><i className="live-dot" /> {t('library.selectedSong')}</span><h2>{open.title}</h2><p>{t('library.songDescription')}</p></div>
      <Lecteur key={open.id} job={open} />
    </section>
  )

  return (
    <section className="card">
      <h2>{t('library.songList')}</h2>
      {error && <p role="alert">{error}</p>}
      {jobs.length === 0 && <p>{t('library.firstSong')}</p>}
      {jobs.map(j => (
        <button key={j.id} className="song"
          disabled={j.status !== 'done'} onClick={() => setOpen(j)}>
          <span>{j.title}</span><span className="song-meta"><small>{t(STATUS[j.status] ?? 'status.failed')}</small>{j.error && <small className="job-error">{j.error}</small>}</span>
        </button>
      ))}
    </section>
  )
}

function Lecteur({ job }: { job: Job }) {
  const { t } = usePreferences()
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
  const [error, setError] = useState('')
  const tRef = useRef(t)
  tRef.current = t
  const startedAt = useRef<number | null>(null)
  const playOffset = useRef(0)
  const speedRef = useRef(1)
  const transposeRef = useRef(0)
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
    const compressor = audio.createDynamicsCompressor()
    compressor.threshold.value = -6
    compressor.knee.value = 0
    compressor.ratio.value = 12
    compressor.attack.value = 0.003
    compressor.release.value = 0.18
    const output = audio.createGain()
    output.gain.value = 0.85
    compressor.connect(output)
    output.connect(audio.destination)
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
        if (!cancelled) setError(tRef.current('player.transposeUnavailable'))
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
        g.connect(compressor)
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
    load().catch(e => { if (!cancelled) setError(tRef.current('player.loadFailed', { error: e.message })) })
    return () => { cancelled = true; audio.close() }
  }, [job])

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
      if (pitchNode && (transposeRef.current !== 0 || speedRef.current !== 1)) {
        pitchNode.pitchSemitones.value = transposeRef.current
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
    transposeRef.current = next
    setTransposeSteps(next)
    const audio = ctx.current
    if (audio) pitchNodes.current.forEach(node => node.pitchSemitones.setTargetAtTime(next, audio.currentTime, 0.03))
    if (playing) {
      const position = getTime()
      stopSources()
      startedAt.current = null
      void playFrom(position)
    }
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
      setError(t('player.downloadFailed', { error: downloadError.message }))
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

  return (
    <div className="card">
      <h3>{job.title}</h3>
      {error && <p role="alert">{error}</p>}
      <button className="primary" onClick={() => void toggle()} disabled={!ready}>
        {!ready
          ? <span className="audio-loading" role="status" aria-label={t('player.playLoading')}>{Array.from({ length: 5 }, (_, index) => <i key={index} />)}</span>
          : playing ? t('player.pause') : time > 0 && time < duration ? t('player.resume') : t('player.play')}
      </button>
      <div className="song-timeline">
        <input aria-label={t('player.position')} type="range" min="0" max={duration || 1} step="0.1" value={Math.min(time, duration)} disabled={!ready} onChange={event => seek(Number(event.target.value))} />
        <div className="timeline-time"><span>{formatTime(time)}</span><span>{formatTime(duration)}</span></div>
      </div>
      <label className="speed-control">{t('player.speed')}
        <select aria-label={t('player.speed')} value={speed} onChange={event => changeSpeed(Number(event.target.value))} disabled={!ready}>
          <option value="0.75">0,75×</option><option value="1">1×</option><option value="1.25">1,25×</option><option value="1.5">1,5×</option>
        </select>
      </label>
      <div className="pitch-control"><span>{t('player.pitch')}</span><div><button type="button" aria-label={t('player.lowerPitch')} disabled={!pitchAvailable || transposeSteps <= -6} onClick={() => changeTranspose(transposeSteps - 1)}>−</button><strong>{transposeSteps > 0 ? `+${transposeSteps}` : transposeSteps} {Math.abs(transposeSteps) === 1 ? t('player.semitone') : t('player.semitones')}</strong><button type="button" aria-label={t('player.raisePitch')} disabled={!pitchAvailable || transposeSteps >= 6} onClick={() => changeTranspose(transposeSteps + 1)}>+</button></div></div>
      <div className="loop-controls">
        <button type="button" disabled={!ready} onClick={markLoopStart}>{t('player.loopStart')} <span>{loopStart === null ? '—:——' : formatTime(loopStart)}</span></button>
        <button type="button" disabled={!ready || loopStart === null} onClick={markLoopEnd}>{t('player.loopEnd')} <span>{loopEnd === null ? '—:——' : formatTime(loopEnd)}</span></button>
        <button type="button" className={loopEnabled ? 'loop-active' : ''} disabled={!ready || loopStart === null || loopEnd === null || loopEnd <= loopStart} aria-pressed={loopEnabled} onClick={toggleLoop}>{loopEnabled ? t('player.loopOn') : t('player.loopRepeat')}</button>
      </div>
      {job.stems.map(s => (
        <div key={s.name} className="track">
          <span>{t(`stem.${s.name}` as TranslationKey) || LABELS[s.name] || s.name}</span>
          <label className="track-volume">{t('player.volume')}<input aria-label={`${t('player.volume')} ${t(`stem.${s.name}` as TranslationKey) || LABELS[s.name] || s.name}`} type="range" min="0" max="1" step="0.01" value={volumes[job.stems.indexOf(s)] ?? 1} onChange={event => setVolumes(current => current.map((value, index) => index === job.stems.indexOf(s) ? Number(event.target.value) : value))} /></label>
          <button aria-pressed={muted.includes(s.name)}
            onClick={() => setMuted(m => m.includes(s.name)
              ? m.filter(n => n !== s.name) : [...m, s.name])}>
            {muted.includes(s.name) ? t('player.unmute') : t('player.mute')}
          </button>
          <button aria-pressed={solo === s.name}
            onClick={() => setSolo(solo === s.name ? null : s.name)}>
            {solo === s.name ? t('player.exitSolo') : t('player.solo')}
          </button>
          <button onClick={() => void downloadStem(s)} disabled={downloading === s.name}>{downloading === s.name ? t('player.preparing') : t('player.download')}</button>
        </div>
      ))}
      <Accords jobId={job.id} getTime={getTime} steps={transposeSteps} setSteps={changeTranspose} />
    </div>
  )
}
