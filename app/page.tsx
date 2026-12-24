'use client'
import { useEffect, useState, type CSSProperties } from 'react'
import type { Session } from '@supabase/supabase-js'
import { supabase } from '../lib/supabase'
import Chants from '../components/Chants'

const MAX = 50 * 1024 * 1024

function Brand() {
  return <a className="brand" href="#top" aria-label="Accorda, accueil"><span className="brand-mark">♫</span><span>accorda<span className="brand-dot">.</span></span></a>
}

export default function Page() {
  const [session, setSession] = useState<Session | null>(null)
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session))
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSession(s))
    return () => data.subscription.unsubscribe()
  }, [])

  async function upload(file: File) {
    if (!session) return
    if (file.size > MAX) return setMsg('Fichier trop gros (50 Mo maximum).')
    setBusy(true)
    setMsg('Envoi en cours…')
    try {
      const ext = file.name.split('.').pop()?.toLowerCase()
      const path = `${session.user.id}/${crypto.randomUUID()}.${ext}`
      const up = await supabase.storage.from('audio').upload(path, file)
      if (up.error) throw up.error
      const res = await fetch('/api/jobs', {
        method: 'POST',
        headers: { Authorization: `Bearer ${session.access_token}` },
        body: JSON.stringify({ title: file.name, path }),
      })
      if (!res.ok) throw new Error((await res.json()).error)
      setMsg('Chant envoyé. Il apparaîtra ici dès qu’il sera prêt.')
    } catch (e) {
      setMsg(`Envoi échoué : ${(e as Error).message}`)
    } finally {
      setBusy(false)
    }
  }

  if (session) return (
    <main className="library-shell" id="top">
      <nav className="app-nav"><Brand /><div className="nav-user"><span className="user-email">{session.user.email}</span><button className="text-button" onClick={() => supabase.auth.signOut()}>Déconnexion</button></div></nav>
      <section className="library-intro"><span className="eyebrow"><i className="live-dot" /> TON ESPACE MUSICAL</span><h1>Ton répertoire,<br /><em>à portée d’oreille.</em></h1><p>Importe un morceau et retrouve chaque partie, isolée et prête à travailler.</p></section>
      <label className={`drop ${busy ? 'is-busy' : ''}`}>
        <span className="upload-icon">↑</span><span className="upload-copy"><strong>{busy ? 'Envoi en cours…' : 'Dépose ton morceau ici'}</strong><small>ou clique pour choisir un fichier · audio ou vidéo · 50 Mo max</small></span><span className="upload-cta">Choisir un fichier</span>
        <input type="file" accept="audio/*,video/*" disabled={busy} onChange={e => { const f = e.target.files?.[0]; if (f) upload(f); e.target.value = '' }} />
      </label>
      <p className="status-message" role="status">{msg}</p>
      <Chants />
      <footer className="footer"><Brand /><span>Fais de la place à chaque partie.</span></footer>
    </main>
  )

  return (
    <main className="landing" id="top">
      <nav className="landing-nav"><Brand /><a className="nav-login" href="/login">Déjà membre ? <strong>Se connecter <span>↗</span></strong></a></nav>
      <section className="hero page-enter">
        <div className="hero-copy"><span className="eyebrow"><i className="live-dot" /> LE STUDIO DES MUSICIENS</span><h1>Entends chaque<br />partie. <em>Maîtrise<br />ton morceau.</em></h1><p className="hero-description">Sépare les voix et les instruments, retrouve les accords et travaille ton chant à ton rythme.</p><a className="hero-cta" href="/inscription">Commencer gratuitement</a><div className="trust-note"><span className="mini-avatars"><i>♪</i><i>♫</i><i>♬</i></span><span>Pour les musiciens, les chorales<br />et celles et ceux qui apprennent.</span></div></div>
        <div className="hero-art" aria-label="Illustration des quatre pistes musicales"><div className="art-glow" /><div className="art-topline"><span>APERÇU DES PISTES</span><span className="art-live"><i className="live-dot" /> ANALYSE</span></div><div className="waveform"><div className="wave-label">♫ <span>Un chant, quatre pistes</span></div><div className="wave-bars">{Array.from({ length: 52 }, (_, i) => <i key={i} style={{ '--bar': `${18 + ((i * 37 + i * i * 11) % 76)}%` } as CSSProperties} />)}</div></div><div className="track-list"><div className="art-track vocal"><span className="track-symbol">◖</span><span>Voix</span><span className="track-pill">ISOLÉE</span><div className="track-mini">{Array.from({ length: 22 }, (_, i) => <i key={i} style={{ '--bar': `${20 + ((i * 19 + 23) % 74)}%` } as CSSProperties} />)}</div></div><div className="art-track drums"><span className="track-symbol">▦</span><span>Batterie</span><span className="track-pill">PRÊTE</span><div className="track-mini">{Array.from({ length: 22 }, (_, i) => <i key={i} style={{ '--bar': `${20 + ((i * 31 + 14) % 74)}%` } as CSSProperties} />)}</div></div><div className="art-track bass"><span className="track-symbol">⌁</span><span>Basse</span><span className="track-pill">PRÊTE</span><div className="track-mini">{Array.from({ length: 22 }, (_, i) => <i key={i} style={{ '--bar': `${20 + ((i * 23 + 9) % 74)}%` } as CSSProperties} />)}</div></div><div className="art-track other"><span className="track-symbol">✳</span><span>Autres</span><span className="track-pill">PRÊTE</span><div className="track-mini">{Array.from({ length: 22 }, (_, i) => <i key={i} style={{ '--bar': `${20 + ((i * 27 + 35) % 74)}%` } as CSSProperties} />)}</div></div></div><div className="art-bottom"><span><b>♫</b> Détection des accords</span><span className="key-chip">TONALITÉ <strong>LA mineur</strong></span></div><div className="floating-note note-one">♫</div><div className="floating-note note-two">♩</div></div>
      </section>
      <section className="feature-strip"><div><span className="feature-no">01</span><span><strong>Chaque piste à sa place</strong><small>Voix, batterie, basse et instruments séparés.</small></span></div><div><span className="feature-no">02</span><span><strong>Les accords sous les yeux</strong><small>Tonalité et piano synchronisés au morceau.</small></span></div><div><span className="feature-no">03</span><span><strong>Travaille à ta façon</strong><small>Écoute, coupe ou isole une partie.</small></span></div></section>
      <section className="auth-section" id="compte"><div className="auth-pitch"><span className="eyebrow">À TOI DE JOUER</span><h2>Le prochain refrain<br />commence <em>ici.</em></h2><p>Crée ton espace et retrouve tes morceaux au même endroit.</p><div className="auth-details"><span>♪</span> Audio et vidéo · jusqu’à 50 Mo</div><div className="auth-details"><span>♫</span> Un espace pour chaque morceau</div></div><a className="hero-cta" href="/inscription">Créer mon compte</a></section>
      <footer className="footer landing-footer"><Brand /><span>Fais de la place à chaque partie.</span><a href="#top">Retour en haut ↑</a></footer>
    </main>
  )
}
