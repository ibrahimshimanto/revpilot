import { Fragment, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import type { Project } from '../lib/types';
import { canSeeAmounts, useStore } from '../data/store';
import { healthOf, nextStep } from '../lib/health';
import { days, daysBetween, shortDay } from '../lib/dates';
import { collected, lateAmount, money } from '../lib/money';
import { HealthKeys } from '../components/Side';
import { Avatar, Status, Tabs } from '../components/ui';
import { Icon } from '../components/icons';

const ORDER = ['Off track', 'At risk', 'On track', 'Paused', 'Completed', 'Cancelled'];
type View = 'Open' | 'Needs attention' | 'Paused' | 'Closed';

export function Projects() {
  const { me, people, projects, today } = useStore();
  const [params, setParams] = useSearchParams();
  const [view, setView] = useState<View>('Open');
  const [query, setQuery] = useState('');
  const [layout, setLayout] = useState<'By manager' | 'List'>('By manager');
  const [shut, setShut] = useState<string[]>([]);
  const manager = people.find(p => p.id === params.get('manager'));

  const scope = manager ? projects.filter(p => p.managerId === manager.id) : projects;
  const inView: Record<View, (p: Project) => boolean> = {
    Open: p => !['closed', 'cancelled'].includes(p.stage),
    'Needs attention': p => ['Off track', 'At risk'].includes(healthOf(p, today)),
    Paused: p => p.stage === 'paused',
    Closed: p => ['closed', 'cancelled'].includes(p.stage),
  };
  const q = query.trim().toLowerCase();
  const match = (p: Project) => !q || `${p.name} ${p.client} ${p.contact}`.toLowerCase().includes(q);
  const rows = scope.filter(p => inView[view](p) && match(p)).sort((a, b) => ORDER.indexOf(healthOf(a, today)) - ORDER.indexOf(healthOf(b, today)) || (a.plannedEnd ?? '9').localeCompare(b.plannedEnd ?? '9'));
  const elsewhere = q && !rows.length ? scope.filter(match).length : 0;
  const overview = me.role === 'Owner' || me.role === 'Admin';
  const grouped = overview && !manager && layout === 'By manager';
  const showManager = me.role !== 'Project manager' && !manager && !grouped;
  const managers = people.filter(m => projects.some(p => p.managerId === m.id));
  const groups = [...new Set(rows.map(p => p.managerId))];
  const showMoney = scope.some(p => canSeeAmounts(me, p));
  const managerName = (id: string) => people.find(x => x.id === id)?.name ?? id;

  const row = (p: Project) => {
    const h = healthOf(p, today);
    const overdue = p.plannedEnd && p.plannedEnd < today && !p.actualEnd && p.stage === 'active' ? daysBetween(p.plannedEnd, today) : 0;
    const moved = p.plannedEnd ? daysBetween(p.originalEnd, p.plannedEnd) : 0;
    const gap = p.actualEnd && p.plannedEnd ? daysBetween(p.plannedEnd, p.actualEnd) : 0;
    const late = lateAmount(p, today);
    return (
      <tr key={p.id}>
        <td><Link className="strong" to={`/projects/${p.id}`}>{p.name}</Link><br /><span className="sub small">{p.client}</span></td>
        <td><Status health={h} /></td>
        <td>{nextStep(p, today)}</td>
        {showManager && <td className="sub">{managerName(p.managerId)}</td>}
        <td className="sub">{shortDay(p.originalEnd, today)}</td>
        <td className={overdue ? 'late' : ''}>{p.plannedEnd ? shortDay(p.plannedEnd, today) : 'To confirm'}{overdue ? <><br /><span className="small">{days(overdue)} late</span></> : moved > 0 && <><br /><span className="sub small">{days(moved)} later</span></>}</td>
        <td className="sub">{p.actualEnd ? shortDay(p.actualEnd, today) : <><span aria-hidden="true">–</span><span className="sr">Not finished</span></>}{gap > 0 && <><br /><span className="small">{days(gap)} later</span></>}</td>
        {showMoney && <td className="right num">{canSeeAmounts(me, p) ? <>{money(collected(p), p.currency)}{p.value > 0 && ` of ${money(p.value, p.currency)}`}{late > 0 && <><br /><span className="small late">{money(late, p.currency)} late</span></>}</> : 'Hidden'}</td>}
      </tr>
    );
  };

  return (
    <div className="surface"><div className="page" style={{ gap: 20, paddingTop: 32 }}>
      <div className="between" style={{ minHeight: 36 }}><h1>Projects</h1></div>
      <Tabs label="Projects" value={view} onChange={setView} items={(Object.keys(inView) as View[]).map(id => ({ id, count: scope.filter(inView[id]).length }))} />
      <div className="between toolbar">
        <div className="row">
          <label className="search"><Icon name="search" size={16} /><span className="sr">Search projects</span><input placeholder="Search projects" value={query} onChange={e => setQuery(e.target.value)} />{query && <button onClick={() => setQuery('')} aria-label="Clear search"><Icon name="x" size={14} /></button>}</label>
          {overview && <select className="select" aria-label="Project manager" value={manager?.id ?? ''} onChange={e => setParams(e.target.value ? { manager: e.target.value } : {})}>
            <option value="">All managers</option>{managers.map(m => <option key={m.id} value={m.id}>{m.name}</option>)}
          </select>}
        </div>
        {overview && !manager && <div className="segment" role="group" aria-label="View">{(['By manager', 'List'] as const).map(l => <button key={l} aria-pressed={layout === l} onClick={() => setLayout(l)}>{l}</button>)}</div>}
      </div>
      {rows.length ? <>
        <div className="table-wrap"><table>
          <thead><tr><th>Project</th><th>Health</th><th>Next step</th>{showManager && <th>Manager</th>}<th>Original end</th><th>Planned end</th><th>Actual end</th>{showMoney && <th className="right">Collected</th>}</tr></thead>
          <tbody>{grouped ? groups.map(id => {
            const own = rows.filter(p => p.managerId === id), open = !shut.includes(id);
            return (
              <Fragment key={id}>
                <tr className="group"><th colSpan={showMoney ? 7 : 6} scope="colgroup"><button aria-expanded={open} onClick={() => setShut(open ? [...shut, id] : shut.filter(x => x !== id))}>
                  <Icon name={open ? 'down' : 'right'} size={16} /><Avatar name={managerName(id)} /><span className="strong">{managerName(id)}</span><span className="sub small grow">{own.length} {own.length === 1 ? 'project' : 'projects'}</span><HealthKeys projects={own} />
                </button></th></tr>
                {open && own.map(row)}
              </Fragment>
            );
          }) : rows.map(row)}</tbody>
        </table></div>
        <p className="sub small">{rows.length} {rows.length === 1 ? 'project' : 'projects'}{grouped ? `, ${groups.length} project ${groups.length === 1 ? 'manager' : 'managers'}` : ''}, most urgent first</p>
      </> : <div className="empty">
        <h2 className="h-panel">{q ? `No ${view === 'Open' ? 'open ' : ''}project matches “${query.trim()}”` : view === 'Needs attention' ? 'Nothing needs attention' : `No ${view.toLowerCase()} projects`}</h2>
        {q && <p className="sub">{elsewhere ? `${elsewhere} in another tab matches.` : 'Check the spelling, or try the client name.'}</p>}
        {q && <div className="row"><button className="btn" onClick={() => setQuery('')}>Clear search</button>{elsewhere > 0 && <button className="btn" onClick={() => setView(scope.some(p => match(p) && inView.Closed(p)) ? 'Closed' : 'Open')}>Show {elsewhere === 1 ? 'it' : 'them'}</button>}</div>}
      </div>}
    </div></div>
  );
}
