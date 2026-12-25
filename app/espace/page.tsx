'use client'

import { useEffect, useRef, useState, type FormEvent } from 'react'
import { useRouter } from 'next/navigation'
import type { Session } from '@supabase/supabase-js'
import { supabase } from '../../lib/supabase'
import { usePreferences, type TranslationKey } from '../../lib/preferences'

type Profile = {
  full_name: string | null
  musician_status: string | null
  instruments: string[] | null
  discovery_source: string | null
  language: 'fr' | 'en'
  theme: 'light' | 'dark'
}

const instrumentOptions = ['Chant', 'Guitare', 'Piano / clavier', 'Basse', 'Batterie', 'Autre']
const statusKeys: Record<string, TranslationKey> = {
  musician: 'auth.musician', singer: 'auth.singer', learning: 'auth.learning',
  music_lover: 'auth.musicLover', other: 'auth.other',
}
const sourceKeys: Record<string, TranslationKey> = {
  social_media: 'auth.social', friend: 'auth.friend', search: 'auth.search', choir: 'auth.choir', other: 'auth.other',
}
const instrumentKeys: Record<string, TranslationKey> = {
  Chant: 'stem.vocals', Guitare: 'stem.guitar', 'Piano / clavier': 'stem.piano', Basse: 'stem.bass', Batterie: 'stem.drums', Autre: 'auth.other',
}

export default function EspacePage() {
  const router = useRouter()
  const { language, theme, setLanguage, setTheme, t } = usePreferences()
  const tRef = useRef(t)
  tRef.current = t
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
        .select('full_name, musician_status, instruments, discovery_source, language, theme')
        .eq('id', currentSession.user.id).single()
      if (cancelled) return
      if (error) setMessage(tRef.current('profile.loadError'))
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
        setLanguage(profile.language === 'en' ? 'en' : 'fr')
        setTheme(profile.theme === 'dark' ? 'dark' : 'light')
      }
      setLoading(false)
    }
    void loadProfile()
    return () => { cancelled = true }
  }, [router, setLanguage, setTheme])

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
        language,
        theme,
      }).eq('id', session.user.id)
      if (error) throw error
      setSaved(true)
      setMessage(t('profile.saved'))
    } catch {
      setMessage(t('profile.saveError'))
    } finally {
      setSaving(false)
    }
  }

  function toggleInstrument(instrument: string) {
    setInstruments(current => current.includes(instrument)
      ? current.filter(item => item !== instrument)
      : [...current, instrument])
  }

  if (loading) return <main className="profile-shell page-enter"><p className="profile-loading">{t('profile.loading')}</p></main>

  return (
    <main className="profile-shell page-enter">
      <nav className="auth-nav">
        <a className="brand" href="/" aria-label="Accorda, accueil"><span className="brand-mark">♫</span><span>accorda<span className="brand-dot">.</span></span></a>
        <a className="back-home" href="/">{t('library.back')}</a>
      </nav>
      <section className="profile-content">
        <div className="profile-intro">
          <span className="eyebrow"><i className="live-dot" /> {t('profile.eyebrow')}</span>
          <h1>{t('profile.title1')}<br /><em>{t('profile.title2')}</em></h1>
          <p>{t('profile.description')}</p>
        </div>
        <form className="profile-card" onSubmit={event => void saveProfile(event)}>
          <div className="profile-card-heading"><div><span className="eyebrow">{t('profile.info')}</span><h2>{t('profile.who')}</h2></div><span className="profile-note">{t('profile.editable')}</span></div>
          <section className="preference-fields" aria-labelledby="settings-title">
            <h3 id="settings-title">{t('settings.title')}</h3>
            <label className="field-label" htmlFor="profile-language">{t('settings.language')}</label>
            <select id="profile-language" className="auth-select" value={language} onChange={event => setLanguage(event.target.value as 'fr' | 'en')}>
              <option value="fr">{t('settings.french')}</option><option value="en">{t('settings.english')}</option>
            </select>
            <label className="field-label" htmlFor="profile-theme">{t('settings.theme')}</label>
            <select id="profile-theme" className="auth-select" value={theme} onChange={event => setTheme(event.target.value as 'light' | 'dark')}>
              <option value="light">{t('settings.light')}</option><option value="dark">{t('settings.dark')}</option>
            </select>
          </section>
          <label className="field-label" htmlFor="profile-name">{t('profile.name')}</label>
          <input id="profile-name" className="profile-input" type="text" autoComplete="name" maxLength={100} placeholder={t('profile.namePlaceholder')} value={name} onChange={event => setName(event.target.value)} />
          <label className="field-label" htmlFor="profile-email">{t('profile.email')}</label>
          <input id="profile-email" className="profile-input profile-readonly" type="email" value={session?.user.email ?? ''} readOnly />
          <label className="field-label" htmlFor="profile-status">{t('auth.status')}</label>
          <select id="profile-status" className="auth-select" value={musicianStatus} onChange={event => setMusicianStatus(event.target.value)}>
            <option value="">{t('auth.choose')}</option>
            {Object.entries(statusKeys).map(([value, key]) => <option key={value} value={value}>{t(key)}</option>)}
          </select>
          <fieldset className="instrument-fieldset">
            <legend className="field-label">{t('auth.instruments')}</legend>
            <div className="instrument-options">{instrumentOptions.map(instrument => <label className="instrument-option" key={instrument}><input type="checkbox" checked={instruments.includes(instrument)} onChange={() => toggleInstrument(instrument)} /><span>{t(instrumentKeys[instrument])}</span></label>)}</div>
            {instruments.includes('Autre') && <input className="other-instrument" aria-label={t('profile.otherInstrument')} placeholder={t('profile.otherInstrument')} value={otherInstrument} onChange={event => setOtherInstrument(event.target.value)} />}
          </fieldset>
          <label className="field-label" htmlFor="profile-discovery">{t('profile.discovery')}</label>
          <select id="profile-discovery" className="auth-select" value={discoverySource} onChange={event => setDiscoverySource(event.target.value)}>
            <option value="">{t('auth.choose')}</option>
            {Object.entries(sourceKeys).map(([value, key]) => <option key={value} value={value}>{t(key)}</option>)}
          </select>
          <button className="auth-submit" type="submit" disabled={saving}>{saving ? t('profile.saving') : t('profile.save')}</button>
          {message && <p className={`profile-message ${saved ? 'is-saved' : ''}`} role="status">{message}</p>}
        </form>
      </section>
      <footer className="footer auth-page-footer"><a className="brand" href="/"><span className="brand-mark">♫</span><span>accorda<span className="brand-dot">.</span></span></a><span>{t('home.tagline')}</span></footer>
    </main>
  )
}
