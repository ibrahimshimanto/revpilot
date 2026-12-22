import { useState } from 'react';
import { useStore } from '../data/store';
import { Avatar, Facts } from '../components/ui';
import { AiSettings } from '../components/AiSettings';

type Theme = 'light' | 'dark' | 'system';
const OPTIONS: [Theme, string, string][] = [['light', 'Light', 'Bright screens'], ['dark', 'Dark', 'Easier at night'], ['system', 'Match my device', 'Follows your computer']];
export function applyTheme(t: Theme) {
  localStorage.setItem('revpilot-theme', t);
  const dark = t === 'dark' || (t === 'system' && matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
}

export function Settings() {
  const { me, readOnly, signOut } = useStore();
  const [theme, setTheme] = useState<Theme>((localStorage.getItem('revpilot-theme') as Theme) || 'system');
  return (
    <div className="surface"><div className="page" style={{ maxWidth: 720 }}>
      <h1>Settings</h1>
      <section className="section"><h2>Your details</h2>
        <div className="row" style={{ gap: 12 }}><Avatar name={me.name} /><span className="strong">{me.name}</span></div>
        <Facts rows={[['Role', me.role], me.jobTitle ? ['Job title', me.jobTitle] : false, ['Project amounts', { all: 'All projects', own: 'Own projects', hidden: 'Hidden' }[me.amounts]]]} />
      </section>
      <section className="section"><h2 id="look">Appearance</h2>
        <div className="options" role="radiogroup" aria-labelledby="look">
          {OPTIONS.map(([id, label, note]) => <label className="option" key={id}><input type="radio" name="theme" checked={theme === id} onChange={() => { setTheme(id); applyTheme(id); }} /><span><span className="strong">{label}</span><br /><span className="sub small">{note}</span></span></label>)}
        </div>
      </section>
      <AiSettings />
      {readOnly && <div><button className="btn" onClick={() => void signOut()}>Sign out</button></div>}
    </div></div>
  );
}
