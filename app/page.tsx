'use client'
import { useEffect, useState, type CSSProperties } from 'react'
import type { Session } from '@supabase/supabase-js'
import { supabase } from '../lib/supabase'
import Chants from '../components/Chants'
import { usePreferences } from '../lib/preferences'

const MAX = 50 * 1024 * 1024
type CreditPack = { id: number; name: string; credits: number; price_xof: number; active: boolean }

function getMediaDuration(file: File, durationError: string) {
  return new Promise<number>((resolve, reject) => {
    const url = URL.createObjectURL(file)
    const media = document.createElement(file.type.startsWith('video/') ? 'video' : 'audio')
    media.preload = 'metadata'
    media.onloadedmetadata = () => {
      URL.revokeObjectURL(url)
      if (Number.isFinite(media.duration) && media.duration > 0) resolve(media.duration)
      else reject(new Error(durationError))
    }
    media.onerror = () => {
      URL.revokeObjectURL(url)
      reject(new Error(durationError))
    }
    media.src = url
  })
}

function Brand() {
  return <a className="brand" href="#top" aria-label="Accorda, accueil"><span className="brand-mark">♫</span><span>accorda<span className="brand-dot">.</span></span></a>
}

export default function Page() {
  const { t } = usePreferences()
  const [session, setSession] = useState<Session | null>(null)
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState(false)
  const [songDetailOpen, setSongDetailOpen] = useState(false)
  const [creditBalance, setCreditBalance] = useState<number | null>(null)
  const [creditPacks, setCreditPacks] = useState<CreditPack[]>([])
  const [purchasingPack, setPurchasingPack] = useState<number | null>(null)

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session))
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSession(s))
    return () => data.subscription.unsubscribe()
  }, [])

  const userId = session?.user.id
  useEffect(() => {
    if (!userId) {
      setCreditBalance(null)
      setCreditPacks([])
      return
    }
    let cancelled = false
    async function refresh() {
      const [{ data: profile }, { data: packs }] = await Promise.all([
        supabase.from('profiles').select('credits').eq('id', userId).single(),
        supabase.from('credit_packs').select('id, name, credits, price_xof, active').eq('active', true).order('credits'),
      ])
      if (cancelled) return
      setCreditBalance(profile?.credits ?? 0)
      setCreditPacks((packs ?? []) as CreditPack[])
    }
    void refresh()
    const timer = setInterval(refresh, 7000)
    return () => { cancelled = true; clearInterval(timer) }
  }, [userId])

  async function recharge(pack: CreditPack) {
    if (!session || purchasingPack !== null) return
    setPurchasingPack(pack.id)
    setMsg(t('library.creditPrepare'))
    try {
      const response = await fetch('/api/payments/checkout', {
        method: 'POST',
        headers: { Authorization: `Bearer ${session.access_token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ packId: pack.id }),
      })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error ?? t('library.packUnavailable'))
      window.location.assign(result.checkoutUrl)
    } catch (e) {
      setMsg((e as Error).message)
      setPurchasingPack(null)
    }
  }

  async function upload(file: File) {
    if (!session) return
    if (file.size > MAX) return setMsg(t('library.tooLarge'))
    setBusy(true)
    setMsg(t('library.uploadCost'))
    let uploadedPath: string | null = null
    try {
      const durationSeconds = await getMediaDuration(file, t('library.durationError'))
      const quoteResponse = await fetch('/api/jobs/quote', {
        method: 'POST',
        headers: { Authorization: `Bearer ${session.access_token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ durationSeconds }),
      })
      const quote = await quoteResponse.json()
      if (!quoteResponse.ok) throw new Error(quote.error ?? 'Crédits insuffisants. Recharge ton solde depuis le menu en haut.')
      setMsg(t('library.uploadingCost', { cost: quote.cost }))
      const ext = file.name.split('.').pop()?.toLowerCase()
      const path = `${session.user.id}/${crypto.randomUUID()}.${ext}`
      const up = await supabase.storage.from('audio').upload(path, file)
      if (up.error) throw up.error
      uploadedPath = path
      const res = await fetch('/api/jobs', {
        method: 'POST',
        headers: { Authorization: `Bearer ${session.access_token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: file.name, path, durationSeconds }),
      })
      if (!res.ok) throw new Error((await res.json()).error)
      uploadedPath = null
      setMsg(t('library.uploadSuccess'))
    } catch (e) {
      if (uploadedPath) await supabase.storage.from('audio').remove([uploadedPath])
      setMsg(t('library.uploadFailed', { error: (e as Error).message }))
    } finally {
      setBusy(false)
    }
  }

  if (session) return (
    <main className="library-shell" id="top">
      <nav className="app-nav"><Brand /><div className="nav-user"><div className="credits-widget"><span className="credit-count">{creditBalance === null ? '…' : creditBalance}</span><span>{t('nav.credits')}</span><details className="credit-shop"><summary>{t('nav.recharge')}</summary><div className="credit-packs">{creditPacks.map(pack => <button type="button" key={pack.id} disabled={purchasingPack !== null} onClick={() => void recharge(pack)}><strong>{pack.name}</strong><span>{pack.credits} {t('nav.credits')}</span><small>{new Intl.NumberFormat('fr-FR').format(pack.price_xof)} XOF</small></button>)}</div></details></div><a className="text-button profile-nav-link" href="/espace">{t('nav.profile')}</a><span className="user-email">{session.user.email}</span><button className="text-button" onClick={() => supabase.auth.signOut()}>{t('nav.logout')}</button></div></nav>
      {!songDetailOpen && <section className="library-intro"><span className="eyebrow"><i className="live-dot" /> {t('library.eyebrow')}</span><h1>{t('library.title1')}<br /><em>{t('library.title2')}</em></h1><p>{t('library.description')}</p></section>}
      {!songDetailOpen && <label className={`drop ${busy ? 'is-busy' : ''}`}>
        <span className="upload-icon">↑</span><span className="upload-copy"><strong>{busy ? t('library.uploading') : t('library.drop')}</strong><small>{t('library.uploadHelp')}</small></span><span className="upload-cta">{t('library.choose')}</span>
        <input type="file" accept="audio/*,video/*" disabled={busy} onChange={e => { const f = e.target.files?.[0]; if (f) upload(f); e.target.value = '' }} />
      </label>}
      {msg && <p className="status-message" role="status">{msg}</p>}
      <Chants onDetailChange={setSongDetailOpen} />
      {!songDetailOpen && <footer className="footer"><Brand /><span>{t('home.tagline')}</span></footer>}
    </main>
  )

  return (
    <main className="landing" id="top">
      <nav className="landing-nav"><Brand /><a className="nav-login" href="/login">{t('nav.loginPrompt')} <strong>{t('nav.login')}</strong></a></nav>
      <section className="hero page-enter">
        <div className="hero-copy"><span className="eyebrow"><i className="live-dot" /> {t('home.eyebrow')}</span><h1>{t('home.head1')}<br />{t('home.head2')} <em>{t('home.head3')}<br />{t('home.head4')}</em></h1><p className="hero-description">{t('home.description')}</p><a className="hero-cta" href="/inscription">{t('home.start')}</a><div className="trust-note"><span className="mini-avatars"><i>♪</i><i>♫</i><i>♬</i></span><span>{t('home.audience')}</span></div></div>
        <div className="hero-art" aria-label={t('home.preview')}><div className="art-glow" /><div className="art-topline"><span>{t('home.preview')}</span><span className="art-live"><i className="live-dot" /> {t('home.analysis')}</span></div><div className="waveform"><div className="wave-label">♫ <span>{t('home.oneSong')}</span></div><div className="wave-bars">{Array.from({ length: 52 }, (_, i) => <i key={i} style={{ '--bar': `${18 + ((i * 37 + i * i * 11) % 76)}%` } as CSSProperties} />)}</div></div><div className="track-list"><div className="art-track vocal"><span className="track-symbol">◖</span><span>{t('stem.vocals')}</span><span className="track-pill">{t('home.isolated')}</span><div className="track-mini">{Array.from({ length: 22 }, (_, i) => <i key={i} style={{ '--bar': `${20 + ((i * 19 + 23) % 74)}%` } as CSSProperties} />)}</div></div><div className="art-track drums"><span className="track-symbol">▦</span><span>{t('stem.drums')}</span><span className="track-pill">{t('home.ready')}</span><div className="track-mini">{Array.from({ length: 22 }, (_, i) => <i key={i} style={{ '--bar': `${20 + ((i * 31 + 14) % 74)}%` } as CSSProperties} />)}</div></div><div className="art-track bass"><span className="track-symbol">⌁</span><span>{t('stem.bass')}</span><span className="track-pill">{t('home.ready')}</span><div className="track-mini">{Array.from({ length: 22 }, (_, i) => <i key={i} style={{ '--bar': `${20 + ((i * 23 + 9) % 74)}%` } as CSSProperties} />)}</div></div><div className="art-track other"><span className="track-symbol">✳</span><span>{t('stem.other')}</span><span className="track-pill">{t('home.ready')}</span><div className="track-mini">{Array.from({ length: 22 }, (_, i) => <i key={i} style={{ '--bar': `${20 + ((i * 27 + 35) % 74)}%` } as CSSProperties} />)}</div></div></div><div className="art-bottom"><span><b>♫</b> {t('home.chords')}</span><span className="key-chip">{t('home.key')} <strong>{t('home.sampleKey')}</strong></span></div><div className="floating-note note-one">♫</div><div className="floating-note note-two">♩</div></div>
      </section>
      <section className="feature-strip"><div><span className="feature-no">01</span><span><strong>{t('home.feature1')}</strong><small>{t('home.feature1d')}</small></span></div><div><span className="feature-no">02</span><span><strong>{t('home.feature2')}</strong><small>{t('home.feature2d')}</small></span></div><div><span className="feature-no">03</span><span><strong>{t('home.feature3')}</strong><small>{t('home.feature3d')}</small></span></div></section>
      <section className="auth-section" id="compte"><div className="auth-pitch"><span className="eyebrow">{t('home.ctaEyebrow')}</span><h2>{t('home.ctaTitle1')}<br />{t('home.ctaTitle2')} <em>{t('home.ctaEnd')}</em></h2><p>{t('home.ctaDescription')}</p><div className="auth-details"><span>♪</span> {t('home.audioVideo')}</div><div className="auth-details"><span>♫</span> {t('home.oneSpace')}</div></div><a className="hero-cta" href="/inscription">{t('home.createAccount')}</a></section>
      <footer className="footer landing-footer"><Brand /><span>{t('home.tagline')}</span><a href="#top">{t('home.top')}</a></footer>
    </main>
  )
}
