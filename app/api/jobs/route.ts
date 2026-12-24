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

  const { title, path, durationSeconds } = await req.json()
  if (typeof title !== 'string' || typeof path !== 'string' ||
      !path.startsWith(`${user.id}/`) || path.includes('..') ||
      typeof durationSeconds !== 'number' || !Number.isFinite(durationSeconds) || durationSeconds <= 0 || durationSeconds > 86400) {
    return Response.json({ error: 'Fichier invalide.' }, { status: 400 })
  }

  const cost = Math.ceil(durationSeconds / 60)
  const { data: profile, error: profileError } = await admin.from('profiles')
    .select('credits').eq('id', user.id).single()
  if (profileError) return Response.json({ error: profileError.message }, { status: 500 })
  if (profile.credits < cost) {
    return Response.json({ error: `Il faut ${cost} crédits pour ce morceau, mais ton solde est de ${profile.credits}. Recharge tes crédits puis réessaie.`, cost, balance: profile.credits }, { status: 402 })
  }

  const { data, error } = await admin.from('jobs')
    .insert({ user_id: user.id, title: title.slice(0, 200), source_path: path })
    .select('id').single()
  if (error) return Response.json({ error: error.message }, { status: 500 })
  return Response.json(data)
}
