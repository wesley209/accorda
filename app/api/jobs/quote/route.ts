import { createClient } from '@supabase/supabase-js'

export async function POST(req: Request) {
  const admin = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SECRET_KEY!
  )
  const token = req.headers.get('authorization')?.replace('Bearer ', '')
  if (!token) return Response.json({ error: 'Connecte-toi.' }, { status: 401 })
  const { data: { user } } = await admin.auth.getUser(token)
  if (!user) return Response.json({ error: 'Session expirée.' }, { status: 401 })

  const { durationSeconds } = await req.json()
  if (typeof durationSeconds !== 'number' || !Number.isFinite(durationSeconds) || durationSeconds <= 0 || durationSeconds > 86400) {
    return Response.json({ error: 'Durée du morceau invalide.' }, { status: 400 })
  }
  const cost = Math.ceil(durationSeconds / 60)
  const { data: profile, error } = await admin.from('profiles').select('credits').eq('id', user.id).single()
  if (error) return Response.json({ error: error.message }, { status: 500 })
  if (profile.credits < cost) {
    return Response.json({ error: `Ce morceau demande ${cost} crédits. Ton solde est de ${profile.credits}. Recharge depuis le menu « crédits ».`, cost, balance: profile.credits }, { status: 402 })
  }
  return Response.json({ cost, balance: profile.credits })
}
