'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { supabase } from '../lib/supabase'
import { usePreferences, type TranslationKey } from '../lib/preferences'

export default function AuthPage({ mode }: { mode: 'login' | 'signup' }) {
  const router = useRouter()
  const { t } = usePreferences()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [fullName, setFullName] = useState('')
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const [musicianStatus, setMusicianStatus] = useState('')
  const [instruments, setInstruments] = useState<string[]>([])
  const [otherInstrument, setOtherInstrument] = useState('')
  const [discoverySource, setDiscoverySource] = useState('')
  const signup = mode === 'signup'
  const instrumentOptions = ['Chant', 'Guitare', 'Piano / clavier', 'Basse', 'Batterie', 'Autre']

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      if (data.session) router.replace('/')
    })
  }, [router])

  async function submit() {
    setBusy(true)
    setMessage('')
    const credentials = { email, password }
    const { data, error } = signup
      ? await supabase.auth.signUp({
          ...credentials,
          options: {
            data: {
              full_name: fullName.trim(),
              musician_status: musicianStatus,
              instruments: [...instruments.filter(item => item !== 'Autre'), ...(instruments.includes('Autre') && otherInstrument.trim() ? [otherInstrument.trim()] : [])],
              discovery_source: discoverySource,
            },
          },
        })
      : await supabase.auth.signInWithPassword(credentials)
    setBusy(false)
    if (error) setMessage(error.message)
    else if (signup && !data.session) setMessage(t('auth.confirmEmail'))
    else router.replace('/')
  }

  return (
    <main className="auth-page page-enter">
      <nav className="auth-nav">
        <a className="brand" href="/" aria-label="Accorda, accueil"><span className="brand-mark">♫</span><span>accorda<span className="brand-dot">.</span></span></a>
        <a className="back-home" href="/">{t('auth.backHome')}</a>
      </nav>
      <section className="auth-page-content">
        <div className="auth-page-copy">
          <span className="eyebrow"><i className="live-dot" /> {t('auth.eyebrow')}</span>
          <h1>{signup ? <>{t('auth.heroSignup1')}<br /><em>{t('auth.heroSignup2')}</em></> : <>{t('auth.heroLogin1')}<br /><em>{t('auth.heroLogin2')}</em></>}</h1>
          <p>{signup ? t('auth.signupPitch') : t('auth.loginPitch')}</p>
          <div className="auth-page-note"><span>♫</span> {t('auth.brandNote')}</div>
        </div>
        <div className="auth-card auth-card-enter" key={mode}>
          <div className="auth-heading"><div><span className="eyebrow">{t('auth.eyebrow')}</span><h2>{signup ? t('auth.signupTitle') : t('auth.loginTitle')}</h2></div><span className="auth-note">{signup ? <>{t('auth.signupBadge1')}<br />{t('auth.signupBadge2')}</> : <>{t('auth.loginBadge1')}<br />{t('auth.loginBadge2')}</>}</span></div>
          <form onSubmit={e => { e.preventDefault(); void submit() }}>
            {signup && <>
              <label className="field-label" htmlFor="auth-name">{t('auth.name')}</label>
              <input id="auth-name" type="text" autoComplete="name" maxLength={100} placeholder={t('auth.namePlaceholder')} required value={fullName} onChange={e => setFullName(e.target.value)} />
            </>}
            <label className="field-label" htmlFor="auth-email">{t('auth.email')}</label>
            <input id="auth-email" type="email" autoComplete="email" placeholder={t('auth.emailPlaceholder')} required value={email} onChange={e => setEmail(e.target.value)} />
            <label className="field-label" htmlFor="auth-password">{t('auth.password')}</label>
            <input id="auth-password" type="password" autoComplete={signup ? 'new-password' : 'current-password'} placeholder={signup ? t('auth.passwordPlaceholder') : t('auth.password')} minLength={signup ? 6 : undefined} required value={password} onChange={e => setPassword(e.target.value)} />
            {signup && <>
              <label className="field-label" htmlFor="musician-status">{t('auth.status')}</label>
              <select id="musician-status" className="auth-select" required value={musicianStatus} onChange={e => setMusicianStatus(e.target.value)}>
                <option value="" disabled>{t('auth.choose')}</option>
                {(['musician', 'singer', 'learning', 'musicLover', 'other'] as const).map(key => <option key={key} value={key === 'musicLover' ? 'music_lover' : key}>{t(`auth.${key}` as TranslationKey)}</option>)}
              </select>
              <fieldset className="instrument-fieldset">
                <legend className="field-label">{t('auth.instruments')}</legend>
                <div className="instrument-options">{instrumentOptions.map(instrument => <label className="instrument-option" key={instrument}><input type="checkbox" checked={instruments.includes(instrument)} onChange={() => setInstruments(current => current.includes(instrument) ? current.filter(item => item !== instrument) : [...current, instrument])} /><span>{t(instrument === 'Chant' ? 'stem.vocals' : instrument === 'Guitare' ? 'stem.guitar' : instrument === 'Piano / clavier' ? 'stem.piano' : instrument === 'Basse' ? 'stem.bass' : instrument === 'Batterie' ? 'stem.drums' : 'auth.other')}</span></label>)}</div>
                {instruments.includes('Autre') && <input className="other-instrument" aria-label={t('auth.otherInstrument')} placeholder={t('auth.otherInstrument')} value={otherInstrument} onChange={e => setOtherInstrument(e.target.value)} />}
              </fieldset>
              <label className="field-label" htmlFor="discovery-source">{t('auth.discovery')}</label>
              <select id="discovery-source" className="auth-select" required value={discoverySource} onChange={e => setDiscoverySource(e.target.value)}>
                <option value="" disabled>{t('auth.choose')}</option>
                {(['social', 'friend', 'search', 'choir', 'other'] as const).map(key => <option key={key} value={key === 'social' ? 'social_media' : key}>{t(`auth.${key}` as TranslationKey)}</option>)}
              </select>
            </>}
            <button className="auth-submit" type="submit" disabled={busy}>{busy ? t('auth.loading') : signup ? t('auth.signupSubmit') : t('auth.loginSubmit')}</button>
          </form>
          <p className="auth-switch">{signup ? t('auth.haveAccount') : t('auth.noAccount')} <a href={signup ? '/login' : '/inscription'}>{signup ? t('auth.loginLink') : t('auth.createLink')}</a></p>
          <p className="auth-message" role="status">{message}</p>
        </div>
      </section>
      <footer className="footer auth-page-footer"><a className="brand" href="/"><span className="brand-mark">♫</span><span>accorda<span className="brand-dot">.</span></span></a><span>Fais de la place à chaque partie.</span></footer>
    </main>
  )
}
