import { createClient } from '@supabase/supabase-js'
import { saspayRequest } from '../../../../lib/saspay'

export async function POST(req: Request) {
  const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SECRET_KEY!)
  const token = req.headers.get('authorization')?.replace('Bearer ', '')
  if (!token) return Response.json({ error: 'Connecte-toi pour vérifier ce paiement.' }, { status: 401 })
  const { data: { user } } = await admin.auth.getUser(token)
  if (!user) return Response.json({ error: 'Session expirée.' }, { status: 401 })

  let body: { paymentId?: string }
  try { body = await req.json() } catch { return Response.json({ error: 'Requête invalide.' }, { status: 400 }) }
  if (!body.paymentId || !/^[0-9a-f-]{36}$/i.test(body.paymentId)) {
    return Response.json({ error: 'Référence de paiement invalide.' }, { status: 400 })
  }
  const { data: payment, error: paymentError } = await admin.from('payments')
    .select('id, status, provider, provider_ref, user_id')
    .eq('id', body.paymentId).eq('user_id', user.id).single()
  if (paymentError || !payment || payment.provider !== 'saspay') {
    return Response.json({ error: 'Paiement introuvable.' }, { status: 404 })
  }
  if (payment.status === 'paid') {
    const { data: profile } = await admin.from('profiles').select('credits').eq('id', user.id).single()
    return Response.json({ status: 'paid', credits: profile?.credits ?? null })
  }
  if (!payment.provider_ref) return Response.json({ error: 'La session SasPay n’est pas encore prête.' }, { status: 409 })

  try {
    const { response, data } = await saspayRequest(`/checkout-sessions/${encodeURIComponent(payment.provider_ref)}/status/`)
    if (!response.ok) return Response.json({ error: data.message || 'Statut SasPay indisponible.' }, { status: 502 })
    if (data.status === 'PAID' && data.transaction_status === 'SUCCESS') {
      const { error } = await admin.rpc('confirm_payment', { p_payment: payment.id })
      if (error) return Response.json({ error: error.message }, { status: 500 })
      const { data: profile } = await admin.from('profiles').select('credits').eq('id', user.id).single()
      return Response.json({ status: 'paid', credits: profile?.credits ?? null })
    }
    return Response.json({ status: 'pending' })
  } catch (error) {
    return Response.json({ error: (error as Error).message || 'Vérification SasPay impossible.' }, { status: 502 })
  }
}
