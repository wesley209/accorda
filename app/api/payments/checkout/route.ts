import { createClient } from '@supabase/supabase-js'
import { getSasPayConfig, saspayRequest } from '../../../../lib/saspay'

export async function POST(req: Request) {
  const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SECRET_KEY!)
  const token = req.headers.get('authorization')?.replace('Bearer ', '')
  if (!token) return Response.json({ error: 'Connecte-toi pour recharger tes crédits.' }, { status: 401 })
  const { data: { user } } = await admin.auth.getUser(token)
  if (!user) return Response.json({ error: 'Session expirée.' }, { status: 401 })

  let body: { packId?: number }
  try { body = await req.json() } catch { return Response.json({ error: 'Requête invalide.' }, { status: 400 }) }
  if (!Number.isInteger(body.packId)) return Response.json({ error: 'Pack de crédits invalide.' }, { status: 400 })

  const { data: pack, error: packError } = await admin.from('credit_packs')
    .select('id, name, credits, price_xof, active').eq('id', body.packId).eq('active', true).single()
  if (packError || !pack) return Response.json({ error: 'Ce pack n’est plus disponible.' }, { status: 404 })

  let config: ReturnType<typeof getSasPayConfig>
  try { config = getSasPayConfig() } catch (error) {
    return Response.json({ error: (error as Error).message }, { status: 503 })
  }

  const { data: payment, error: paymentError } = await admin.from('payments').insert({
    user_id: user.id,
    pack_id: pack.id,
    amount_xof: pack.price_xof,
    credits: pack.credits,
    provider: 'saspay',
    status: 'pending',
  }).select('id').single()
  if (paymentError) return Response.json({ error: paymentError.message }, { status: 500 })

  const returnUrl = new URL('/paiement/retour', req.url)
  returnUrl.searchParams.set('paymentId', payment.id)
  const profile = await admin.from('profiles').select('full_name').eq('id', user.id).single()
  try {
    const { response, data } = await saspayRequest('/checkout-sessions/', {
      method: 'POST',
      body: JSON.stringify({
        amount: Number(pack.price_xof).toFixed(2),
        currency: 'XOF',
        description: `Accorda · ${pack.name} · ${pack.credits} crédits`,
        country: config.country,
        customer_email: user.email,
        customer_name: profile.data?.full_name || user.email || 'Client Accorda',
        return_url: returnUrl.toString(),
        metadata: { accorda_payment_id: payment.id },
      }),
    })
    if (!response.ok || !data.id || !data.checkout_url) {
      await admin.from('payments').update({ status: 'failed' }).eq('id', payment.id)
      return Response.json({ error: data.message || 'SasPay n’a pas pu créer le paiement.' }, { status: 502 })
    }
    const { error: updateError } = await admin.from('payments').update({ provider_ref: data.id }).eq('id', payment.id)
    if (updateError) return Response.json({ error: 'Paiement créé, mais son suivi n’a pas pu être enregistré. Contacte le support avant de recommencer.' }, { status: 500 })
    return Response.json({ checkoutUrl: data.checkout_url })
  } catch (error) {
    await admin.from('payments').update({ status: 'failed' }).eq('id', payment.id)
    return Response.json({ error: (error as Error).message || 'SasPay est momentanément indisponible.' }, { status: 502 })
  }
}
