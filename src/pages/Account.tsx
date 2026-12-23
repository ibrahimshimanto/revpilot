import { useEffect, useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { supabase } from '../data/live';
import { MODE } from '../data/backend';
import { Plane } from '../components/icons';
import { Field } from '../components/ui';

const Frame = ({ children }: { children: React.ReactNode }) => <div className="center"><div className="brand"><Plane />RevPilot</div>{children}</div>;

/** Opening an invitation link: make an account, or join with the one you have. */
export function Join() {
  // This page sits outside the app's routes, so the token comes from the address itself.
  const token = decodeURIComponent(useLocation().pathname.replace(/^\/join\//, '').split('/')[0] ?? '');
  const go = useNavigate();
  const [invite, setInvite] = useState<{ email: string; org: string } | null>(null);
  const [problem, setProblem] = useState('');
  const [name, setName] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [signedInAs, setSignedInAs] = useState<string | null>(null);
  const [fields, setFields] = useState<{ name?: string; password?: string }>({});

  useEffect(() => {
    if (MODE !== 'db') { setProblem('Invitation links work in the test and live apps, not with sample data.'); return; }
    void supabase().auth.getSession().then(({ data }) => setSignedInAs(data.session?.user.email ?? null));
    void supabase().functions.invoke('accept-invite', { body: { token, check: true } }).then(async ({ data, error }) => {
      if (data?.email) setInvite(data);
      else setProblem((await (error as { context?: Response })?.context?.json?.().catch(() => null))?.error ?? 'This invitation link could not be opened. Check your connection and try again.');
    });
  }, [token]);

  async function create(e: FormEvent) {
    e.preventDefault();
    const f = { name: name.trim() ? '' : 'Enter your name.', password: password.length >= 8 ? '' : 'Use at least 8 characters.' };
    setFields(f);
    if (f.name || f.password || !invite) return;
    setBusy(true);
    const { data, error } = await supabase().functions.invoke('accept-invite', { body: { token, name: name.trim(), password } });
    if (!data?.email) {
      setBusy(false);
      const body = await (error as { context?: Response })?.context?.json?.().catch(() => null);
      return setProblem(body?.error ?? 'Your account could not be created. Try again.');
    }
    await supabase().auth.signInWithPassword({ email: invite.email, password });
    go('/', { replace: true });
    location.reload();
  }

  async function joinSignedIn() {
    setBusy(true);
    const { error } = await supabase().rpc('accept_invitation', { p_token: token });
    setBusy(false);
    if (error) return setProblem(error.message.replace(/^.*?: /, ''));
    go('/', { replace: true });
    location.reload();
  }

  if (problem && !invite) return <Frame><div className="card"><h1>This link doesn't work</h1><p className="sub">{problem}</p><Link className="btn" to="/">Go to sign in</Link></div></Frame>;
  if (!invite) return <Frame><p className="sub" role="status">Opening your invitation…</p></Frame>;
  if (signedInAs) return <Frame><div className="card"><div className="stack" style={{ gap: 6 }}><h1>Join {invite.org}</h1><p className="sub">You are signed in as {signedInAs}. The link was made for {invite.email}.</p></div>
    {problem && <p className="late" role="alert">{problem}</p>}
    <div className="actions"><button className="btn primary wide" disabled={busy} onClick={() => void joinSignedIn()}>Join {invite.org}</button><button className="btn wide" onClick={async () => { await supabase().auth.signOut(); setSignedInAs(null); }}>Use another account</button></div></div></Frame>;
  return (
    <Frame>
      <form className="card" onSubmit={create} noValidate>
        <div className="stack" style={{ gap: 6 }}><h1>Join {invite.org}</h1><p className="sub">Make your RevPilot account for {invite.email}.</p></div>
        <div className="form">
          <Field label="Your name" error={fields.name}><input autoComplete="name" value={name} onChange={e => setName(e.target.value)} /></Field>
          <Field label="Choose a password" error={fields.password}><input type="password" autoComplete="new-password" value={password} onChange={e => setPassword(e.target.value)} /></Field>
          <p className="sub small">At least 8 characters.</p>
        </div>
        {problem && <p className="late" role="alert">{problem}{/already/.test(problem) && <> <Link className="link" to="/">Sign in</Link></>}</p>}
        <button className="btn primary wide" disabled={busy}>{busy ? 'Making your account…' : 'Make my account'}</button>
      </form>
    </Frame>
  );
}

/** Where the password reset email lands. */
export function ResetPassword() {
  const [password, setPassword] = useState('');
  const [again, setAgain] = useState('');
  const [problem, setProblem] = useState('');
  const [done, setDone] = useState(false);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const { data } = supabase().auth.onAuthStateChange(ev => { if (ev === 'PASSWORD_RECOVERY' || ev === 'SIGNED_IN') setReady(true); });
    void supabase().auth.getSession().then(({ data: s }) => s.session && setReady(true));
    return () => data.subscription.unsubscribe();
  }, []);
  async function save(e: FormEvent) {
    e.preventDefault();
    if (password.length < 8) return setProblem('Use at least 8 characters.');
    if (password !== again) return setProblem('The two passwords are different. Type them again.');
    const { error } = await supabase().auth.updateUser({ password });
    if (error) return setProblem('Your password could not be changed. The link may have expired; ask for a new one.');
    setDone(true);
  }
  if (done) return <Frame><div className="card"><h1>Password changed</h1><p className="sub">You are signed in with your new password.</p><Link className="btn primary" to="/">Go to RevPilot</Link></div></Frame>;
  if (!ready) return <Frame><div className="card"><h1>Open the link from your email</h1><p className="sub">This page works from the password reset email. If the link has expired, ask for a new one from the sign-in page.</p><Link className="btn" to="/">Go to sign in</Link></div></Frame>;
  return (
    <Frame>
      <form className="card" onSubmit={save} noValidate>
        <h1>Choose a new password</h1>
        <div className="form">
          <Field label="New password" error={problem}><input type="password" autoComplete="new-password" value={password} onChange={e => { setPassword(e.target.value); setProblem(''); }} /></Field>
          <Field label="Type it again"><input type="password" autoComplete="new-password" value={again} onChange={e => setAgain(e.target.value)} /></Field>
        </div>
        <button className="btn primary wide">Save password</button>
      </form>
    </Frame>
  );
}
