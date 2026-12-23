import { useEffect, useState, type ReactNode } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { useStore } from '../data/store';
import { DEMO_VIEW_AS } from '../data/demo';
import { has, plansResources, rolesText, seesFinancials } from '../lib/access';
import { Icon, Plane, type IconName } from './icons';
import { Avatar } from './ui';
import { Search } from './Search';
import { Bell } from './Bell';
import { Tour } from './Tour';

export function Shell({ children }: { children: ReactNode }) {
  const { me, people, org, orgs, mode, readOnly, toast, closeToast, viewAs, reset, switchOrg, bookings } = useStore();
  const go = useNavigate();
  const [searching, setSearching] = useState(false);
  const booked = bookings.some(b => b.personId === me.id);
  const links: [string, string, IconName][] = [['/', 'Home', 'home'], ['/projects', 'Projects', 'folder']];
  if (plansResources(me) || has(me, 'Project manager')) links.push(['/resources', 'Resources', 'users']);
  if (booked || me.roles.includes('Team member')) links.push(['/my-bookings', 'My bookings', 'calendar']);
  if (seesFinancials(me)) links.push(['/financials', 'Financials', 'wallet']);

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setSearching(s => !s); }
    };
    addEventListener('keydown', key);
    return () => removeEventListener('keydown', key);
  }, []);

  return (
    <div className="app">
      <a className="skip-link" href="#main">Skip to content</a>
      <aside className="sidebar" aria-label="Sidebar">
        <div className="between" style={{ paddingRight: 4 }}>
          <NavLink to="/" className="brand"><Plane />RevPilot</NavLink>
          <Bell />
        </div>
        {orgs.length > 1 && <label className="org-switch"><span className="sr">Agency</span>
          <select value={org.id} onChange={e => { switchOrg(e.target.value); go('/'); }}>{orgs.map(o => <option key={o.id} value={o.id}>{o.name}</option>)}</select></label>}
        <button className="search-open" onClick={() => setSearching(true)} data-tour="search"><Icon name="search" size={16} /><span className="grow">Search</span><kbd>{navigator.platform.includes('Mac') ? '⌘' : 'Ctrl'} K</kbd></button>
        <nav className="nav" aria-label="Main">{links.map(([to, label, icon]) => <NavLink key={to} to={to} end={to === '/'} data-tour={label.toLowerCase().replace(' ', '-')}><Icon name={icon} />{label}</NavLink>)}</nav>
        <div className="foot">
          {readOnly && <div className="sample">Showing your real projects. Nothing can be changed here yet.</div>}
          {mode === 'demo' && <div className="sample">
            <label htmlFor="view-as">Sample data. View as</label>
            <select id="view-as" value={me.id} onChange={e => { viewAs(e.target.value); go('/'); }}>
              {people.filter(p => DEMO_VIEW_AS.includes(p.id)).map(p => <option key={p.id} value={p.id}>{p.name}, {rolesText(p.roles).toLowerCase()}</option>)}
            </select>
            <button className="link" onClick={reset}>Start the sample again</button>
          </div>}
          <nav className="nav" aria-label="Your account"><NavLink to="/settings" data-tour="settings"><Icon name="settings" />Settings</NavLink></nav>
          <div className="account"><Avatar name={me.name} /><span className="grow" style={{ minWidth: 0 }}>{me.name}<br /><span className="sub small">{org.name}</span></span></div>
        </div>
      </aside>
      <main className="main" id="main" tabIndex={-1}>{children}</main>
      {searching && <Search onClose={() => setSearching(false)} />}
      <Tour />
      <div aria-live="polite">
        {toast && toast.kind !== 'problem' && <div className="toast" role="status" key={toast.id}><Icon name="check" size={16} />{toast.text}{toast.undo && <button onClick={toast.undo}>Undo</button>}<button onClick={closeToast} aria-label="Close message" style={{ textDecoration: 'none' }}><Icon name="x" size={14} /></button></div>}
      </div>
      <div role="alert">
        {toast && toast.kind === 'problem' && <div className="toast problem" key={toast.id}><Icon name="alert" size={16} /><span>{toast.text}</span>{toast.retry && <button onClick={toast.retry}>Try again</button>}<button onClick={closeToast} aria-label="Close message" style={{ textDecoration: 'none' }}><Icon name="x" size={14} /></button></div>}
      </div>
    </div>
  );
}
