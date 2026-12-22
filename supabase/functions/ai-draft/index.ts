// Drafts project notes and client emails with Gemini.
// The app sends text with client names, contacts and amounts already replaced by
// placeholders such as [Client] and [Amount due]. This function refuses anything that
// still looks like an amount or an email address, so they never reach Google.
// The Gemini key lives only in the Supabase secret GEMINI_API_KEY.
import { createClient } from 'npm:@supabase/supabase-js@2';

const MODEL = Deno.env.get('GEMINI_MODEL') ?? 'gemini-flash-lite-latest';
const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const reply = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

const KINDS: Record<string, string> = {
  'status-note': 'a short internal status note for the project file (3 to 6 sentences): where things stand, what is next, and any risk. No greeting and no sign-off',
  'closure-report': 'an internal closure report with these headings, each on its own line: Summary, What went well, What was hard, Dates, Lessons for next time. No greeting and no sign-off',
  'email-update': 'a short, friendly project update email to the client contact about progress, next steps and anything needed from them. Do not mention invoices or payments',
  'email-approval': 'a short, polite email asking the client contact to review and approve the delivered milestone. Do not mention invoices or payments',
  'email-payment': 'a short, polite email reminding the client contact about an open payment',
};

const RULES = `You write for a design agency's project managers. Plain, warm, professional English. Short sentences.
Use these placeholders exactly as written whenever you mean them, and never replace them with made-up values:
[Client] the client company, [Contact] the contact's first name, [Project] the project name, [Amount due] the open amount, [Sender] the person writing.
Never invent numbers, amounts, dates or facts that are not in the details. If something is unknown, leave it out.
Return only the text itself: no subject line, no notes about the text, no markdown.`;

// Anything that looks like an amount or an email address.
const LEAKS = [/[$৳€£₹]\s?\d/, /\b(USD|BDT|EUR|GBP|INR|Tk)\s?\d/i, /\d[\d,.]*\s?(USD|BDT|EUR|GBP|INR|Tk|taka|dollars?)\b/i, /[\w.+-]+@[\w-]+\.[\w.]+/];

Deno.serve(async req => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return reply({ error: 'failed' }, 405);

  const key = Deno.env.get('GEMINI_API_KEY');
  if (!key) return reply({ error: 'failed', why: 'The AI key is not set up.' }, 500);

  // Every database call runs as the signed-in person, so the database rules apply.
  const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!, {
    global: { headers: { Authorization: req.headers.get('Authorization') ?? '' } },
  });
  const { data: who } = await db.auth.getUser();
  if (!who.user) return reply({ error: 'not-member' }, 401);
  // Usage counts are changed only here, with the server's own key, so nobody can reset their own.
  const server = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
  const uid = who.user.id;

  let kind = '', details = '';
  try {
    const body = await req.json();
    kind = String(body.kind ?? '');
    details = String(body.details ?? '').slice(0, 6000);
  } catch { /* handled below */ }
  // Owners can check which models the key reaches. Nothing is generated, so nothing is used up.
  if (kind === 'check') {
    const { data: owner } = await db.rpc('is_owner');
    if (!owner) return reply({ error: 'not-member' }, 403);
    const res = await fetch('https://generativelanguage.googleapis.com/v1beta/models?pageSize=200', { headers: { 'x-goog-api-key': key } });
    const out = await res.json();
    return reply({ status: res.status, model: MODEL, flash: (out.models ?? []).map((m: { name: string }) => m.name).filter((n: string) => /flash/.test(n)) });
  }
  if (!KINDS[kind] || !details.trim()) return reply({ error: 'failed', why: 'Nothing to draft.' }, 400);
  if (LEAKS.some(r => r.test(details))) return reply({ error: 'private', why: 'The details still contain an amount or an email address.' }, 400);

  const { data: take, error } = await server.rpc('ai_take_draft', { uid });
  if (error) return reply({ error: 'failed' }, 500);
  if (take.status !== 'ok') return reply({ error: take.status, cap: take.cap }, 403);

  const giveBack = () => server.rpc('ai_give_back_draft', { uid });
  try {
    const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: RULES }] },
        contents: [{ role: 'user', parts: [{ text: `Write ${KINDS[kind]}.\n\nDetails:\n${details}` }] }],
        generationConfig: { temperature: 0.4, maxOutputTokens: 4096 },
      }),
      signal: AbortSignal.timeout(55000),
    });
    if (!res.ok) {
      await giveBack();
      console.error('Gemini error', res.status, (await res.text()).slice(0, 300));
      return reply({ error: res.status === 429 ? 'busy' : 'failed' }, 502);
    }
    const out = await res.json();
    const text = (out.candidates?.[0]?.content?.parts ?? []).filter((p: { thought?: boolean }) => !p.thought).map((p: { text?: string }) => p.text ?? '').join('').trim();
    if (!text) { await giveBack(); return reply({ error: 'failed' }, 502); }
    return reply({ text, left: take.left });
  } catch (e) {
    await giveBack();
    console.error('Gemini call failed', String(e));
    return reply({ error: 'busy' }, 502);
  }
});
