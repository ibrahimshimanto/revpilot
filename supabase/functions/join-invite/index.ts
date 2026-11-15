// join-invite: lets an invited teammate join straight from their invitation link.
// The invitation token is the proof of access, so no confirmation email is needed
// (this avoids Supabase's built-in email rate limit).
//   POST { action: 'lookup', token }                      -> { email, name, account }
//   POST { action: 'join', token, password, full_name }   -> { ok, email }
import { createClient } from 'npm:@supabase/supabase-js@2';

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });

const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
  auth: { persistSession: false, autoRefreshToken: false },
});

async function findUser(email: string) {
  for (let page = 1; page < 50; page++) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 200 });
    if (error) throw error;
    const u = data.users.find((x) => (x.email || '').toLowerCase() === email);
    if (u) return u;
    if (data.users.length < 200) return null;
  }
  return null;
}

async function validInvite(token: string) {
  if (!/^[a-f0-9]{48}$/.test(token)) return { error: 'This invitation link is not valid.' };
  const { data: inv } = await admin.from('invites').select('id,email,name,status,expires').eq('token', token).maybeSingle();
  if (!inv || inv.status === 'Revoked') return { error: 'This invitation is not valid. Ask a Super admin for a new link.' };
  if (inv.status === 'Pending' && new Date(inv.expires) < new Date())
    return { error: 'This invitation has expired. Ask a Super admin for a new link.' };
  return { inv };
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return json({ error: 'Method not allowed.' }, 405);
  try {
    const body = await req.json().catch(() => ({}));
    const token = String(body.token || '');
    const { inv, error } = await validInvite(token);
    if (error) return json({ error }, 400);
    const email = String(inv!.email).toLowerCase();
    const user = await findUser(email);
    const account = !user ? 'none' : user.email_confirmed_at ? 'active' : 'unconfirmed';

    if (body.action === 'lookup') {
      return json({ email, name: inv!.name, status: inv!.status, account });
    }

    if (body.action === 'join') {
      if (inv!.status !== 'Pending') return json({ error: 'This invitation has already been used. Sign in instead.' }, 400);
      if (account === 'active') return json({ error: 'You already have an account. Sign in with your password.', account }, 409);
      const password = String(body.password || '');
      const fullName = String(body.full_name || '').trim().replace(/\s+/g, ' ').slice(0, 80);
      if (password.length < 8) return json({ error: 'Password must be at least 8 characters.' }, 400);
      if (fullName.length < 2) return json({ error: 'Enter your full name.' }, 400);
      const attrs = { password, email_confirm: true, user_metadata: { full_name: fullName } };
      const res = user
        ? await admin.auth.admin.updateUserById(user.id, attrs)
        : await admin.auth.admin.createUser({ email, ...attrs });
      if (res.error) return json({ error: res.error.message }, 400);
      await admin.from('invites').update({ name: fullName }).eq('id', inv!.id);
      return json({ ok: true, email });
    }
    return json({ error: 'Unknown action.' }, 400);
  } catch (e) {
    return json({ error: 'Something went wrong. Please try again.' }, 500);
  }
});
