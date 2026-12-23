import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useStore } from '../data/store';
import { canCreateProject, plansResources, seesFinancials, has } from '../lib/access';
import { Icon, type IconName } from './icons';

interface Hit { id: string; group: 'Projects' | 'People' | 'Go to'; title: string; sub: string; to: string; icon: IconName }

export function Search({ onClose }: { onClose: () => void }) {
  const { me, people, projects } = useStore();
  const go = useNavigate();
  const [q, setQ] = useState('');
  const [at, setAt] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const back = useRef<Element | null>(document.activeElement);

  useEffect(() => {
    input.current?.focus();
    const was = back.current;
    return () => { if (was instanceof HTMLElement) was.focus(); };
  }, []);

  const pages = useMemo(() => {
    const list: Hit[] = [{ id: 'home', group: 'Go to', title: 'Home', sub: 'What needs you today', to: '/', icon: 'home' }, { id: 'projects', group: 'Go to', title: 'Projects', sub: 'All your projects', to: '/projects', icon: 'folder' }];
    if (canCreateProject(me)) list.push({ id: 'new', group: 'Go to', title: 'New project', sub: 'Start a project', to: '/projects/new', icon: 'plus' });
    if (plansResources(me) || has(me, 'Project manager')) list.push({ id: 'resources', group: 'Go to', title: 'Resources', sub: 'Who is booked when', to: '/resources', icon: 'users' });
    if (seesFinancials(me)) list.push({ id: 'financials', group: 'Go to', title: 'Financials', sub: 'Invoices, payments, profit and loss', to: '/financials', icon: 'wallet' });
    list.push({ id: 'archived', group: 'Go to', title: 'Archived projects', sub: 'Finished projects put away', to: '/projects?tab=Archived', icon: 'folder' });
    list.push({ id: 'settings', group: 'Go to', title: 'Settings', sub: 'Your details, members and agency', to: '/settings', icon: 'settings' });
    return list;
  }, [me]);

  const hits = useMemo(() => {
    const t = q.trim().toLowerCase();
    if (!t) return pages;
    const match = (s: string) => s.toLowerCase().includes(t);
    const p: Hit[] = projects.filter(x => match(`${x.name} ${x.client} ${x.contact}`)).slice(0, 6)
      .map(x => ({ id: x.id, group: 'Projects', title: x.name, sub: x.archived ? `${x.client}, archived` : x.client, to: `/projects/${x.id}`, icon: 'folder' }));
    const ppl: Hit[] = people.filter(x => x.status !== 'removed' && match(`${x.name} ${x.jobTitle}`)).slice(0, 4)
      .map(x => ({ id: x.id, group: 'People', title: x.name, sub: x.jobTitle, to: plansResources(me) ? `/resources?person=${x.id}` : `/projects?person=${encodeURIComponent(x.name)}`, icon: 'users' }));
    return [...p, ...ppl, ...pages.filter(x => match(`${x.title} ${x.sub}`))];
  }, [q, projects, people, pages, me]);

  const open = (h: Hit) => { onClose(); go(h.to); };
  useEffect(() => setAt(0), [q]);

  return (
    <div className="scrim" onMouseDown={e => e.target === e.currentTarget && onClose()}>
      <div className="palette" role="dialog" aria-modal="true" aria-label="Search">
        <label className="palette-input"><Icon name="search" size={18} /><span className="sr">Search projects, clients, people and pages</span>
          <input ref={input} value={q} placeholder="Search projects, clients, people and pages" role="combobox" aria-expanded="true" aria-controls="search-results" aria-activedescendant={hits[at] ? `hit-${hits[at].group}-${hits[at].id}` : undefined}
            onChange={e => setQ(e.target.value)}
            onKeyDown={e => {
              if (e.key === 'Escape') onClose();
              else if (e.key === 'ArrowDown') { e.preventDefault(); setAt(i => Math.min(i + 1, hits.length - 1)); }
              else if (e.key === 'ArrowUp') { e.preventDefault(); setAt(i => Math.max(i - 1, 0)); }
              else if (e.key === 'Enter' && hits[at]) open(hits[at]);
              else if (e.key === 'Tab') e.preventDefault();
            }} />
          <kbd>Esc</kbd></label>
        <ul id="search-results" role="listbox" aria-label="Results" className="palette-list">
          {hits.map((h, i) => <li key={`${h.group}-${h.id}`}>
            {(i === 0 || hits[i - 1].group !== h.group) && <p className="palette-group" aria-hidden="true">{h.group}</p>}
            <div id={`hit-${h.group}-${h.id}`} role="option" aria-selected={i === at} className="palette-hit" onMouseEnter={() => setAt(i)} onClick={() => open(h)}>
              <Icon name={h.icon} size={16} /><span className="grow"><span className="strong">{h.title}</span><br /><span className="sub small">{h.sub}</span></span>{i === at && <Icon name="right" size={14} />}
            </div>
          </li>)}
        </ul>
        {!hits.length && <div className="palette-empty"><p className="strong">Nothing matches “{q.trim()}”</p><p className="sub small">Try a project name, a client or a person.</p></div>}
      </div>
    </div>
  );
}
