import type { ReactNode } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { useStore } from '../data/store';
import { Icon, Plane, type IconName } from './icons';
import { Avatar } from './ui';

export function Shell({ children }: { children: ReactNode }) {
  const { me, people, readOnly, toast, closeToast, viewAs, reset } = useStore();
  const go = useNavigate();
  const links: [string, string, IconName][] = [['/', 'Home', 'home'], ['/projects', 'Projects', 'folder'], ['/resources', 'Resources', 'users']];
  if (me.amounts !== 'hidden') links.push(['/financials', 'Financials', 'wallet']);

  return (
    <div className="app">
      <a className="skip-link" href="#main">Skip to content</a>
      <aside className="sidebar" aria-label="Sidebar">
        <NavLink to="/" className="brand"><Plane />RevPilot</NavLink>
        <nav className="nav" aria-label="Main">{links.map(([to, label, icon]) => <NavLink key={to} to={to} end={to === '/'}><Icon name={icon} />{label}</NavLink>)}</nav>
        <div className="foot">
          {readOnly
            ? <div className="sample">Showing your real projects. Nothing can be changed here yet.</div>
            : <div className="sample">
                <label htmlFor="view-as">Sample data. View as</label>
                <select id="view-as" value={me.id} onChange={e => { viewAs(e.target.value); go('/'); }}>
                  {people.slice(0, 3).map(p => <option key={p.id} value={p.id}>{p.name}, {p.role.toLowerCase()}</option>)}
                </select>
                <button className="link" onClick={reset}>Start the sample again</button>
              </div>}
          <nav className="nav" aria-label="Your account"><NavLink to="/settings"><Icon name="settings" />Settings</NavLink></nav>
          <div className="account"><Avatar name={me.name} />{me.name}</div>
        </div>
      </aside>
      <main className="main" id="main" tabIndex={-1}>{children}</main>
      <div aria-live="polite">
        {toast && toast.kind !== 'problem' && <div className="toast" role="status" key={toast.id}><Icon name="check" size={16} />{toast.text}{toast.undo && <button onClick={toast.undo}>Undo</button>}<button onClick={closeToast} aria-label="Close message" style={{ textDecoration: 'none' }}><Icon name="x" size={14} /></button></div>}
      </div>
      <div role="alert">
        {toast && toast.kind === 'problem' && <div className="toast problem" key={toast.id}><Icon name="alert" size={16} />{toast.text}{toast.retry && <button onClick={toast.retry}>Try again</button>}<button onClick={closeToast} aria-label="Close message" style={{ textDecoration: 'none' }}><Icon name="x" size={14} /></button></div>}
      </div>
    </div>
  );
}
