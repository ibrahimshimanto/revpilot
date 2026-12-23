// Joining an agency with an invitation link, without a confirmation email.
// The link itself proves the email: only the person it was made for receives it.
import { createClient } from 'npm:@supabase/supabase-js@2';

const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type', 'Access-Control-Allow-Methods': 'POST, OPTIONS' };
const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

Deno.serve(async req => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return reply({ error: 'Use POST.' }, 405);
  const server = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
  let token = '', name = '', password = '', check = false;
  try { ({ token = '', name = '', password = '', check = false } = await req.json()); } catch { /* handled below */ }
  if (!token) return reply({ error: 'This invitation link is not complete. Ask for a new one.' }, 400);

  const { data: invite } = await server.from('invitations').select('id, org_id, email, roles, amounts, expires_at, accepted_at, revoked, orgs(name)').eq('token', token).maybeSingle();
  if (!invite || invite.revoked || invite.accepted_at || new Date(invite.expires_at) < new Date())
    return reply({ error: 'This invitation link has expired or was already used. Ask your agency for a new one.' }, 410);
  if (check) return reply({ email: invite.email, org: (invite.orgs as { name: string } | null)?.name ?? 'your agency', roles: invite.roles });

  name = String(name).trim().slice(0, 80);
  if (!name) return reply({ error: 'Enter your name.', field: 'name' }, 400);
  if (String(password).length < 8) return reply({ error: 'Use at least 8 characters for your password.', field: 'password' }, 400);

  const { data: made, error } = await server.auth.admin.createUser({ email: invite.email, password, email_confirm: true, user_metadata: { name } });
  if (error) {
    const exists = /already|registered|exists/i.test(error.message);
    return reply({ error: exists ? 'You already have a RevPilot account. Sign in, then open this link again.' : 'Your account could not be created. Try again.', exists }, exists ? 409 : 500);
  }
  const { error: joinError } = await server.from('org_members').insert({ org_id: invite.org_id, user_id: made.user.id, name, email: invite.email, roles: invite.roles, amounts: invite.amounts });
  if (joinError) {
    await server.auth.admin.deleteUser(made.user.id);
    return reply({ error: 'Your account could not be added to the agency. Try again.' }, 500);
  }
  await server.from('invitations').update({ accepted_at: new Date().toISOString() }).eq('id', invite.id);
  return reply({ email: invite.email });
});
