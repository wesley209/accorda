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

  const { title, path } = await req.json()
  if (typeof title !== 'string' || typeof path !== 'string' ||
      !path.startsWith(`${user.id}/`) || path.includes('..')) {
    return Response.json({ error: 'Fichier invalide.' }, { status: 400 })
  }

  const { data, error } = await admin.from('jobs')
    .insert({ user_id: user.id, title: title.slice(0, 200), source_path: path })
    .select('id').single()
  if (error) return Response.json({ error: error.message }, { status: 500 })
  return Response.json(data)
}
