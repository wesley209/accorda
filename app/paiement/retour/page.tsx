'use client'

import { useEffect, useRef, useState } from 'react'
import { supabase } from '../../../lib/supabase'
import { usePreferences } from '../../../lib/preferences'

type CheckResult = { status?: 'pending' | 'paid'; credits?: number; error?: string }

export default function PaymentReturnPage() {
  const { t } = usePreferences()
  const [state, setState] = useState<'checking' | 'pending' | 'paid' | 'error' | 'login'>('checking')
  const [message, setMessage] = useState('')
  const [credits, setCredits] = useState<number | null>(null)
  const tRef = useRef(t)
  tRef.current = t

  useEffect(() => {
    const paymentId = new URLSearchParams(window.location.search).get('paymentId')
    if (!paymentId) {
      setState('error')
      setMessage(tRef.current('payment.missing'))
      return
    }
    let cancelled = false
    let timer: number | undefined
    let attempts = 0
    setMessage(tRef.current('payment.checking'))
    async function poll() {
      if (cancelled) return
      try {
        const { data: { session } } = await supabase.auth.getSession()
        if (!session) {
          setState('login')
          setMessage(tRef.current('payment.login'))
          return
        }
        const response = await fetch('/api/payments/confirm', {
          method: 'POST',
          headers: { Authorization: `Bearer ${session.access_token}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({ paymentId }),
        })
        const result = await response.json() as CheckResult
        if (cancelled) return
        if (!response.ok) {
          setState('error')
          setMessage(result.error || 'Impossible de vérifier le paiement.')
          return
        }
        if (result.status === 'paid') {
          setState('paid')
          setCredits(result.credits ?? null)
          setMessage(tRef.current('payment.confirmed'))
          return
        }
      } catch {
        if (cancelled) return
        setState('error')
        setMessage(tRef.current('payment.verifyFailed'))
        return
      }
      attempts += 1
      setState('pending')
        setMessage(attempts < 40 ? tRef.current('payment.waiting') : tRef.current('payment.takingLong'))
      if (attempts < 40) timer = window.setTimeout(() => void poll(), 3000)
    }
    void poll()
    return () => { cancelled = true; if (timer) window.clearTimeout(timer) }
  }, [])

  return (
    <main className="payment-return page-enter">
      <nav className="auth-nav"><a className="brand" href="/" aria-label="Accorda, accueil"><span className="brand-mark">♫</span><span>accorda<span className="brand-dot">.</span></span></a><a className="back-home" href="/">{t('payment.back')}</a></nav>
      <section className="payment-result">
        <span className={`payment-symbol ${state}`}>{state === 'paid' ? '✓' : state === 'error' ? '!' : '…'}</span>
        <span className="eyebrow">{t('payment.eyebrow')}</span>
        <h1>{state === 'paid' ? t('payment.titlePaid') : state === 'error' ? t('payment.titleError') : state === 'login' ? t('payment.titleLogin') : t('payment.titleWaiting')}</h1>
        <p role="status">{message}</p>
        {state === 'paid' && credits !== null && <strong className="credit-result">{t('payment.newBalance', { credits })}</strong>}
        {state === 'pending' && <button type="button" className="auth-submit" onClick={() => window.location.reload()}>{t('payment.retry')}</button>}
        {state === 'login' && <a className="auth-submit" href="/login">{t('payment.signIn')}</a>}
        <a className="payment-home-link" href="/">{t('payment.back')}</a>
      </section>
      <footer className="footer auth-page-footer"><a className="brand" href="/"><span className="brand-mark">♫</span><span>accorda<span className="brand-dot">.</span></span></a><span>{t('home.tagline')}</span></footer>
    </main>
  )
}
