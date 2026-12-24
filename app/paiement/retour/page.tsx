'use client'

import { useEffect, useState } from 'react'
import { supabase } from '../../../lib/supabase'

type CheckResult = { status?: 'pending' | 'paid'; credits?: number; error?: string }

export default function PaymentReturnPage() {
  const [state, setState] = useState<'checking' | 'pending' | 'paid' | 'error' | 'login'>('checking')
  const [message, setMessage] = useState('Vérification du paiement Mobile Money…')
  const [credits, setCredits] = useState<number | null>(null)

  useEffect(() => {
    const paymentId = new URLSearchParams(window.location.search).get('paymentId')
    if (!paymentId) {
      setState('error')
      setMessage('Référence de paiement manquante.')
      return
    }
    let cancelled = false
    let timer: number | undefined
    let attempts = 0
    async function poll() {
      if (cancelled) return
      try {
        const { data: { session } } = await supabase.auth.getSession()
        if (!session) {
          setState('login')
          setMessage('Connecte-toi au même compte pour vérifier la recharge.')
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
          setMessage('Paiement confirmé. Tes crédits sont disponibles.')
          return
        }
      } catch {
        if (cancelled) return
        setState('error')
        setMessage('La vérification a échoué. Reviens au répertoire puis relance-la depuis le lien de paiement.')
        return
      }
      attempts += 1
      setState('pending')
      setMessage(attempts < 40 ? 'Nous attendons la confirmation de SasPay…' : 'La confirmation prend plus de temps que prévu. Tu peux relancer la vérification ou revenir à ton répertoire.')
      if (attempts < 40) timer = window.setTimeout(() => void poll(), 3000)
    }
    void poll()
    return () => { cancelled = true; if (timer) window.clearTimeout(timer) }
  }, [])

  return (
    <main className="payment-return page-enter">
      <nav className="auth-nav"><a className="brand" href="/" aria-label="Accorda, accueil"><span className="brand-mark">♫</span><span>accorda<span className="brand-dot">.</span></span></a><a className="back-home" href="/">Retour au répertoire</a></nav>
      <section className="payment-result">
        <span className={`payment-symbol ${state}`}>{state === 'paid' ? '✓' : state === 'error' ? '!' : '…'}</span>
        <span className="eyebrow">RECHARGE DE CRÉDITS</span>
        <h1>{state === 'paid' ? 'C’est crédité.' : state === 'error' ? 'Paiement à vérifier.' : state === 'login' ? 'Reconnecte-toi.' : 'Encore un instant.'}</h1>
        <p role="status">{message}</p>
        {state === 'paid' && credits !== null && <strong className="credit-result">Nouveau solde : {credits} crédits</strong>}
        {state === 'pending' && <button type="button" className="auth-submit" onClick={() => window.location.reload()}>Vérifier à nouveau</button>}
        {state === 'login' && <a className="auth-submit" href="/login">Se connecter</a>}
        <a className="payment-home-link" href="/">Retourner au répertoire</a>
      </section>
      <footer className="footer auth-page-footer"><a className="brand" href="/"><span className="brand-mark">♫</span><span>accorda<span className="brand-dot">.</span></span></a><span>Fais de la place à chaque partie.</span></footer>
    </main>
  )
}
