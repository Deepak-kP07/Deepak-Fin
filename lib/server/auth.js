import { NextResponse } from 'next/server'
import { getRouteClient } from '@/lib/supabase/server'
import { handleCORS } from '@/lib/server/cors'

// Who is calling. By default this checks the access token's signature on this server (the project
// signs tokens with an ES256 key, and the public key is cached in memory), instead of asking
// Supabase Auth over the network — that round trip ran before every single API call's real work.
// The result carries what the token holds: id, email, user_metadata, app_metadata.
// `{ full: true }` asks Supabase Auth for the live user record instead: needed where a field the
// token doesn't carry is read (created_at, last_sign_in_at, email_confirmed_at, up-to-date
// app_metadata), and for destructive account actions, where a just-revoked session must not pass.
export async function currentUser(supabase, { full = false } = {}) {
  if (full) {
    const { data } = await supabase.auth.getUser()
    return data?.user || null
  }
  const { data, error } = await supabase.auth.getClaims()
  const c = data?.claims
  if (error || !c?.sub || c.role === 'anon') return null
  return { id: c.sub, email: c.email, phone: c.phone, role: c.role, aud: c.aud, is_anonymous: !!c.is_anonymous, user_metadata: c.user_metadata || {}, app_metadata: c.app_metadata || {} }
}

// Shared session + auth guard for real per-resource route files. Returns
// {supabase, user, cors} on success; on failure it returns {response} — a ready-to-return
// 401 — so callers can early-return without repeating the check themselves:
//   const { supabase, user, cors, response } = await requireUser(request)
//   if (response) return response
export async function requireUser(request, { full = false } = {}) {
  const { supabase, cookiesToSet } = getRouteClient(request)
  const cors = (response) => handleCORS(response, cookiesToSet)
  const user = await currentUser(supabase, { full })
  if (!user) return { response: cors(NextResponse.json({ error: 'Not authenticated' }, { status: 401 })) }
  return { supabase, user, cors }
}
