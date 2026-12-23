import { useState, type FormEvent } from 'react';
import { supabase } from '../data/live';
import { Plane } from '../components/icons';
import { Field } from '../components/ui';

export function SignIn({ loading, error, retry }: { loading: boolean; error?: string; retry: () => void }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState('');
  const [forgot, setForgot] = useState(false);
  const [sent, setSent] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true); setProblem('');
    const { error } = await supabase().auth.signInWithPassword({ email: email.trim(), password });
    setBusy(false);
    if (error) setProblem(error.status === 400 ? 'The email or password does not match. Try again.' : 'We could not reach RevPilot. Check your connection and try again.');
    else retry();
  }
  async function reset(e: FormEvent) {
    e.preventDefault();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) return setProblem('Enter the email you sign in with.');
    setBusy(true);
    const { error } = await supabase().auth.resetPasswordForEmail(email.trim(), { redirectTo: `${location.origin}/reset` });
    setBusy(false);
    // The same message either way, so the page never reveals which emails have accounts.
    if (error && error.status !== 400 && error.status !== 429) return setProblem('We could not reach RevPilot. Check your connection and try again.');
    setSent(true);
  }

  return (
    <div className="center">
      <div className="brand"><Plane />RevPilot</div>
      {loading ? <p className="sub" role="status">Loading your projects…</p> : error
        ? <div className="card"><div className="stack" style={{ gap: 6 }}><h1>Your projects did not load</h1><p className="sub">{error}</p></div>
            <div className="actions"><button className="btn primary wide" onClick={retry}>Try again</button><button className="btn wide" onClick={async () => { await supabase().auth.signOut(); retry(); }}>Sign out</button></div></div>
        : forgot ? (sent
          ? <div className="card"><h1>Check your email</h1><p className="sub">If {email.trim()} has a RevPilot account, a link to choose a new password is on its way. It works for one hour.</p><button className="btn" onClick={() => { setForgot(false); setSent(false); }}>Back to sign in</button></div>
          : <form className="card" onSubmit={reset} noValidate>
              <div className="stack" style={{ gap: 6 }}><h1>Reset your password</h1><p className="sub">We'll email you a link to choose a new one.</p></div>
              <Field label="Work email" error={problem}><input type="email" autoComplete="email" value={email} onChange={e => { setEmail(e.target.value); setProblem(''); }} /></Field>
              <div className="actions"><button className="btn primary wide" disabled={busy}>Send the link</button><button type="button" className="btn wide" onClick={() => { setForgot(false); setProblem(''); }}>Back to sign in</button></div>
            </form>)
        : <form className="card" onSubmit={submit}>
            <div className="stack" style={{ gap: 6 }}><h1>Sign in to RevPilot</h1><p className="sub">Use the email your agency invited.</p></div>
            <div className="form">
              <Field label="Work email"><input type="email" autoComplete="email" required value={email} onChange={e => setEmail(e.target.value)} /></Field>
              <Field label="Password" error={problem}><input type="password" autoComplete="current-password" required value={password} onChange={e => setPassword(e.target.value)} /></Field>
              <button type="button" className="link" style={{ alignSelf: 'flex-start' }} onClick={() => { setForgot(true); setProblem(''); }}>Forgot your password?</button>
            </div>
            <button className="btn primary wide" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
            <p className="sub small">New here? Ask your agency for an invitation link.</p>
          </form>}
    </div>
  );
}
