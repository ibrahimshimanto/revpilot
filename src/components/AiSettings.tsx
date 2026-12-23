import { useEffect, useState, type FormEvent } from 'react';
import { AI_CONFIGURED, aiClient, useAi } from '../data/ai';
import { LIVE } from '../data/live';
import { useStore } from '../data/store';
import { Field } from './ui';

const SENT = 'Sent to Google: project dates, milestone and blocker states, and any points you type.';
const NEVER = 'Never sent: client names, contact people, email addresses or amounts. RevPilot puts them back into the draft on your screen.';

export function AiSettings() {
  const { me, notify } = useStore();
  const ai = useAi();
  const [cap, setCap] = useState(String(ai.cap));
  useEffect(() => setCap(String(ai.cap)), [ai.cap]);
  // The switch moves at once; it moves back if saving fails.
  const [on, setOn] = useState(ai.on);
  useEffect(() => setOn(ai.on), [ai.on]);
  if (!AI_CONFIGURED || !me.roles.includes('Owner')) return null;

  async function change(c: { enabled?: boolean; daily_cap?: number }, done: string) {
    if (await ai.save(c)) notify(done);
    else {
      setOn(ai.on);
      notify('The AI settings could not be saved. Only an Owner can change them.', 'problem');
    }
  }
  function saveCap(e: FormEvent) {
    e.preventDefault();
    const n = Math.round(Number(cap));
    if (!(n >= 1 && n <= 200)) return notify('Choose a number of drafts from 1 to 200.', 'problem');
    void change({ daily_cap: n }, `Daily limit set to ${n} drafts`);
  }

  return (
    <section className="section"><h2>AI drafts</h2>
      <p className="sub">AI writes first drafts of project notes and client emails. People always check and edit them before they are saved or sent.</p>
      {!ai.signedIn ? <AiSignIn /> : <>
        <label className="switch">
          <input type="checkbox" checked={on} disabled={!ai.owner} onChange={e => { setOn(e.target.checked); void change({ enabled: e.target.checked }, e.target.checked ? 'AI drafts turned on' : 'AI drafts turned off'); }} />
          <span><span className="strong">Let people draft with AI</span><br /><span className="sub small">{on ? 'On for everyone who manages projects.' : 'Off. No "Draft with AI" buttons are shown.'}</span></span>
        </label>
        {ai.owner && <form className="row cap-form" onSubmit={saveCap} style={{ alignItems: 'flex-end', gap: 8 }}>
          <Field label="Drafts per person each day"><input inputMode="numeric" value={cap} onChange={e => setCap(e.target.value)} style={{ width: 120 }} /></Field>
          <button className="btn">Save limit</button>
        </form>}
        <div className="note"><p>{SENT}</p><p style={{ marginTop: 6 }}>{NEVER}</p><p style={{ marginTop: 6 }}>RevPilot uses Gemini's free plan, so Google may use what is sent to improve its products.</p></div>
        {!LIVE && <div><button className="link" onClick={() => void aiClient().auth.signOut()}>Sign out of AI drafts</button></div>}
      </>}
    </section>
  );
}

/** Only with sample data: the sample has no sign-in, so AI drafts need one of their own. */
function AiSignIn() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [problem, setProblem] = useState('');
  const [busy, setBusy] = useState(false);
  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    const { error } = await aiClient().auth.signInWithPassword({ email: email.trim(), password });
    setBusy(false);
    if (error) setProblem(error.status === 400 ? 'The email or password does not match. Try again.' : 'We could not reach RevPilot. Check your connection and try again.');
  }
  return (
    <form className="form" onSubmit={submit} style={{ maxWidth: 360 }}>
      <p className="sub small">The sample data has no sign-in. Sign in with a test account to try AI drafts.</p>
      <Field label="Email" error={problem}><input type="email" autoComplete="username" value={email} onChange={e => { setEmail(e.target.value); setProblem(''); }} /></Field>
      <Field label="Password"><input type="password" autoComplete="current-password" value={password} onChange={e => setPassword(e.target.value)} /></Field>
      <div><button className="btn primary" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button></div>
    </form>
  );
}
