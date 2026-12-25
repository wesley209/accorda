'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { supabase } from '../lib/supabase'

export default function AuthPage({ mode }: { mode: 'login' | 'signup' }) {
  const router = useRouter()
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
    else if (signup && !data.session) setMessage('Confirme ton e-mail, puis connecte-toi.')
    else router.replace('/')
  }

  return (
    <main className="auth-page page-enter">
      <nav className="auth-nav">
        <a className="brand" href="/" aria-label="Accorda, accueil"><span className="brand-mark">♫</span><span>accorda<span className="brand-dot">.</span></span></a>
        <a className="back-home" href="/">Retour à l’accueil</a>
      </nav>
      <section className="auth-page-content">
        <div className="auth-page-copy">
          <span className="eyebrow"><i className="live-dot" /> TON STUDIO MUSICAL</span>
          <h1>{signup ? <>Chaque partie<br />a son <em>espace.</em></> : <>Content de te<br /><em>retrouver.</em></>}</h1>
          <p>{signup ? 'Crée ton compte et commence à explorer tes morceaux, piste par piste.' : 'Retrouve tes chants, tes pistes et les accords là où tu les as laissés.'}</p>
          <div className="auth-page-note"><span>♫</span> Voix · Batterie · Basse · Accords</div>
        </div>
        <div className="auth-card auth-card-enter" key={mode}>
          <div className="auth-heading"><div><span className="eyebrow">TON ESPACE, TON SON</span><h2>{signup ? 'Créer un compte' : 'Se connecter'}</h2></div><span className="auth-note">{signup ? <>GRATUIT<br />POUR DÉMARRER</> : <>HEUREUX DE<br />TE REVOIR</>}</span></div>
          <form onSubmit={e => { e.preventDefault(); void submit() }}>
            {signup && <>
              <label className="field-label" htmlFor="auth-name">Ton nom ou pseudo</label>
              <input id="auth-name" type="text" autoComplete="name" maxLength={100} placeholder="Comment t’appelle-t-on ?" required value={fullName} onChange={e => setFullName(e.target.value)} />
            </>}
            <label className="field-label" htmlFor="auth-email">Adresse e-mail</label>
            <input id="auth-email" type="email" autoComplete="email" placeholder="toi@exemple.com" required value={email} onChange={e => setEmail(e.target.value)} />
            <label className="field-label" htmlFor="auth-password">Mot de passe</label>
            <input id="auth-password" type="password" autoComplete={signup ? 'new-password' : 'current-password'} placeholder={signup ? 'Au moins 6 caractères' : 'Ton mot de passe'} minLength={signup ? 6 : undefined} required value={password} onChange={e => setPassword(e.target.value)} />
            {signup && <>
              <label className="field-label" htmlFor="musician-status">Tu te définis comme…</label>
              <select id="musician-status" className="auth-select" required value={musicianStatus} onChange={e => setMusicianStatus(e.target.value)}>
                <option value="" disabled>Choisir une réponse</option>
                <option value="musician">Musicien·ne</option>
                <option value="singer">Chanteur·se</option>
                <option value="learning">En apprentissage</option>
                <option value="music_lover">Passionné·e de musique</option>
                <option value="other">Autre</option>
              </select>
              <fieldset className="instrument-fieldset">
                <legend className="field-label">Quel(s) instrument(s) joues-tu ?</legend>
                <div className="instrument-options">{instrumentOptions.map(instrument => <label className="instrument-option" key={instrument}><input type="checkbox" checked={instruments.includes(instrument)} onChange={() => setInstruments(current => current.includes(instrument) ? current.filter(item => item !== instrument) : [...current, instrument])} /><span>{instrument}</span></label>)}</div>
                {instruments.includes('Autre') && <input className="other-instrument" aria-label="Précise ton instrument" placeholder="Précise ton instrument" value={otherInstrument} onChange={e => setOtherInstrument(e.target.value)} />}
              </fieldset>
              <label className="field-label" htmlFor="discovery-source">Comment as-tu connu Accorda ?</label>
              <select id="discovery-source" className="auth-select" required value={discoverySource} onChange={e => setDiscoverySource(e.target.value)}>
                <option value="" disabled>Choisir une réponse</option>
                <option value="social_media">Réseaux sociaux</option>
                <option value="friend">Un·e ami·e</option>
                <option value="search">Recherche sur internet</option>
                <option value="choir">Ma chorale ou mon groupe</option>
                <option value="other">Autre</option>
              </select>
            </>}
            <button className="auth-submit" type="submit" disabled={busy}>{busy ? 'Un instant…' : signup ? 'Créer mon espace' : 'Se connecter'}</button>
          </form>
          <p className="auth-switch">{signup ? 'Tu as déjà un compte ?' : 'Pas encore de compte ?'} <a href={signup ? '/login' : '/inscription'}>{signup ? 'Connecte-toi' : 'Crée le tien'}</a></p>
          <p className="auth-message" role="status">{message}</p>
        </div>
      </section>
      <footer className="footer auth-page-footer"><a className="brand" href="/"><span className="brand-mark">♫</span><span>accorda<span className="brand-dot">.</span></span></a><span>Fais de la place à chaque partie.</span></footer>
    </main>
  )
}
