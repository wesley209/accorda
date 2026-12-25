'use client'

import { useEffect, useState, type FormEvent } from 'react'
import { useRouter } from 'next/navigation'
import type { Session } from '@supabase/supabase-js'
import { supabase } from '../../lib/supabase'

type Profile = {
  full_name: string | null
  musician_status: string | null
  instruments: string[] | null
  discovery_source: string | null
}

const instrumentOptions = ['Chant', 'Guitare', 'Piano / clavier', 'Basse', 'Batterie', 'Autre']
const statusLabels: Record<string, string> = {
  musician: 'Musicien·ne', singer: 'Chanteur·se', learning: 'En apprentissage',
  music_lover: 'Passionné·e de musique', other: 'Autre',
}
const sourceLabels: Record<string, string> = {
  social_media: 'Réseaux sociaux', friend: 'Un·e ami·e', search: 'Recherche sur internet',
  choir: 'Ma chorale ou mon groupe', other: 'Autre',
}

export default function EspacePage() {
  const router = useRouter()
  const [session, setSession] = useState<Session | null>(null)
  const [name, setName] = useState('')
  const [musicianStatus, setMusicianStatus] = useState('')
  const [instruments, setInstruments] = useState<string[]>([])
  const [otherInstrument, setOtherInstrument] = useState('')
  const [discoverySource, setDiscoverySource] = useState('')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState('')
  const [saved, setSaved] = useState(false)

  useEffect(() => {
    let cancelled = false
    async function loadProfile() {
      const { data: { session: currentSession } } = await supabase.auth.getSession()
      if (!currentSession) {
        router.replace('/login')
        return
      }
      setSession(currentSession)
      const { data, error } = await supabase.from('profiles')
        .select('full_name, musician_status, instruments, discovery_source')
        .eq('id', currentSession.user.id).single()
      if (cancelled) return
      if (error) setMessage('Impossible de charger ton profil. Réessaie dans un instant.')
      else {
        const profile = data as Profile
        const knownInstruments = profile.instruments ?? []
        setName(profile.full_name ?? '')
        setMusicianStatus(profile.musician_status ?? '')
        setInstruments(knownInstruments.filter(item => instrumentOptions.includes(item)))
        const customInstrument = knownInstruments.find(item => !instrumentOptions.includes(item))
        if (customInstrument) {
          setInstruments(current => [...current, 'Autre'])
          setOtherInstrument(customInstrument)
        }
        setDiscoverySource(profile.discovery_source ?? '')
      }
      setLoading(false)
    }
    void loadProfile()
    return () => { cancelled = true }
  }, [router])

  async function saveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!session) return
    setSaving(true)
    setSaved(false)
    setMessage('')
    const selectedInstruments = [
      ...instruments.filter(item => item !== 'Autre'),
      ...(instruments.includes('Autre') && otherInstrument.trim() ? [otherInstrument.trim()] : []),
    ]
    try {
      const { error } = await supabase.from('profiles').update({
        full_name: name.trim(),
        musician_status: musicianStatus || null,
        instruments: selectedInstruments,
        discovery_source: discoverySource || null,
      }).eq('id', session.user.id)
      if (error) throw error
      setSaved(true)
      setMessage('Ton profil est à jour.')
    } catch {
      setMessage('Ton profil n’a pas pu être enregistré. Réessaie.')
    } finally {
      setSaving(false)
    }
  }

  function toggleInstrument(instrument: string) {
    setInstruments(current => current.includes(instrument)
      ? current.filter(item => item !== instrument)
      : [...current, instrument])
  }

  if (loading) return <main className="profile-shell page-enter"><p className="profile-loading">Chargement de ton espace…</p></main>

  return (
    <main className="profile-shell page-enter">
      <nav className="auth-nav">
        <a className="brand" href="/" aria-label="Accorda, accueil"><span className="brand-mark">♫</span><span>accorda<span className="brand-dot">.</span></span></a>
        <a className="back-home" href="/">Retour au répertoire</a>
      </nav>
      <section className="profile-content">
        <div className="profile-intro">
          <span className="eyebrow"><i className="live-dot" /> TON ESPACE PERSONNEL</span>
          <h1>Ton profil,<br /><em>ta musique.</em></h1>
          <p>Quelques repères pour adapter Accorda à ta pratique musicale.</p>
        </div>
        <form className="profile-card" onSubmit={event => void saveProfile(event)}>
          <div className="profile-card-heading"><div><span className="eyebrow">MES INFORMATIONS</span><h2>Qui es-tu ?</h2></div><span className="profile-note">MODIFIABLE<br />À TOUT MOMENT</span></div>
          <label className="field-label" htmlFor="profile-name">Ton nom</label>
          <input id="profile-name" className="profile-input" type="text" autoComplete="name" maxLength={100} placeholder="Ton nom ou pseudo" value={name} onChange={event => setName(event.target.value)} />
          <label className="field-label" htmlFor="profile-email">Adresse e-mail</label>
          <input id="profile-email" className="profile-input profile-readonly" type="email" value={session?.user.email ?? ''} readOnly />
          <label className="field-label" htmlFor="profile-status">Tu te définis comme…</label>
          <select id="profile-status" className="auth-select" value={musicianStatus} onChange={event => setMusicianStatus(event.target.value)}>
            <option value="">Choisir une réponse</option>
            {Object.entries(statusLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
          <fieldset className="instrument-fieldset">
            <legend className="field-label">Quel(s) instrument(s) joues-tu ?</legend>
            <div className="instrument-options">{instrumentOptions.map(instrument => <label className="instrument-option" key={instrument}><input type="checkbox" checked={instruments.includes(instrument)} onChange={() => toggleInstrument(instrument)} /><span>{instrument}</span></label>)}</div>
            {instruments.includes('Autre') && <input className="other-instrument" aria-label="Précise ton instrument" placeholder="Précise ton instrument" value={otherInstrument} onChange={event => setOtherInstrument(event.target.value)} />}
          </fieldset>
          <label className="field-label" htmlFor="profile-discovery">Comment as-tu connu Accorda ?</label>
          <select id="profile-discovery" className="auth-select" value={discoverySource} onChange={event => setDiscoverySource(event.target.value)}>
            <option value="">Choisir une réponse</option>
            {Object.entries(sourceLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
          <button className="auth-submit" type="submit" disabled={saving}>{saving ? 'Enregistrement…' : 'Enregistrer mon profil'}</button>
          {message && <p className={`profile-message ${saved ? 'is-saved' : ''}`} role="status">{message}</p>}
        </form>
      </section>
      <footer className="footer auth-page-footer"><a className="brand" href="/"><span className="brand-mark">♫</span><span>accorda<span className="brand-dot">.</span></span></a><span>Fais de la place à chaque partie.</span></footer>
    </main>
  )
}
