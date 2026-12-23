import { Fragment, useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import type { Project, SavedView } from '../lib/types';
import { newId, useStore } from '../data/store';
import { canCreateProject, canSeeAmounts, has, seesPortfolio } from '../lib/access';
import { healthOf, nextStep } from '../lib/health';
import { addDays, days, daysBetween, longDay, shortDay } from '../lib/dates';
import { collected, lateAmount, money } from '../lib/money';
import { download, toCsv } from '../lib/csv';
import { HEALTH, HealthKeys } from '../components/Side';
import { Avatar, Field, Status, Tabs } from '../components/ui';
import { Icon } from '../components/icons';

const ORDER = ['Off track', 'At risk', 'On track', 'Paused', 'Completed', 'Cancelled'];
type Tab = 'Open' | 'Needs attention' | 'Paused' | 'Closed' | 'Archived';
type Layout = 'List' | 'By manager' | 'Board' | 'Timeline';

export function Projects() {
  const { me, people, projects, today, views, put, remove, notify } = useStore();
  const [params, setParams] = useSearchParams();
  const tab = (params.get('tab') as Tab) || 'Open';
  const query = params.get('q') ?? '';
  const portfolio = seesPortfolio(me);
  const layout = (params.get('layout') as Layout) || (portfolio ? 'By manager' : 'List');
  const managerId = params.get('manager') ?? '';
  const person = params.get('person') ?? '';
  const [shut, setShut] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const set = (change: Record<string, string>) => {
    const next = new URLSearchParams(params);
    for (const [k, v] of Object.entries(change)) v ? next.set(k, v) : next.delete(k);
    next.delete('view');
    setParams(next, { replace: true });
  };
  const manager = people.find(p => p.id === managerId);
  const scope = projects.filter(p => (!manager || p.managerId === manager.id) && (!person || p.team.includes(person) || people.find(x => x.id === p.managerId)?.name === person));
  const inTab: Record<Tab, (p: Project) => boolean> = {
    Open: p => !p.archived && !['closed', 'cancelled'].includes(p.stage),
    'Needs attention': p => !p.archived && ['Off track', 'At risk'].includes(healthOf(p, today)),
    Paused: p => !p.archived && p.stage === 'paused',
    Closed: p => !p.archived && ['closed', 'cancelled'].includes(p.stage),
    Archived: p => !!p.archived,
  };
  const tabs = (Object.keys(inTab) as Tab[]).filter(t => t !== 'Archived' || scope.some(inTab.Archived));
  const q = query.trim().toLowerCase();
  const match = (p: Project) => !q || `${p.name} ${p.client} ${p.contact}`.toLowerCase().includes(q);
  const rows = scope.filter(p => inTab[tab](p) && match(p)).sort((a, b) => ORDER.indexOf(healthOf(a, today)) - ORDER.indexOf(healthOf(b, today)) || (a.plannedEnd ?? '9').localeCompare(b.plannedEnd ?? '9'));
  const elsewhere = q && !rows.length ? scope.filter(match).length : 0;
  const grouped = portfolio && !manager && layout === 'By manager';
  const showManager = (portfolio || !has(me, 'Project manager')) && !manager && !grouped;
  const managers = people.filter(m => projects.some(p => p.managerId === m.id));
  const groups = [...new Set(rows.map(p => p.managerId))];
  const showMoney = scope.some(p => canSeeAmounts(me, p));
  const managerName = (id: string) => people.find(x => x.id === id)?.name ?? id;
  const layouts: Layout[] = portfolio && !manager ? ['By manager', 'List', 'Board', 'Timeline'] : ['List', 'Board', 'Timeline'];
  const myViews = views.filter(v => v.ownerId === me.id || v.shared);
  const current = myViews.find(v => v.id === params.get('view'));

  function exportCsv() {
    const head = ['Project', 'Client', 'Manager', 'Health', 'Next step', 'Start', 'Original end', 'Planned end', 'Actual end', 'Currency', 'Value', 'Collected'];
    const body = rows.map(p => {
      const amounts = canSeeAmounts(me, p);
      return [p.name, p.client, managerName(p.managerId), healthOf(p, today), nextStep(p, today), p.start, p.originalEnd, p.plannedEnd ?? '', p.actualEnd ?? '', p.currency, amounts ? p.value : '', amounts ? collected(p) : ''];
    });
    download(`projects-${tab.toLowerCase().replace(' ', '-')}-${today}.csv`, toCsv([head, ...body]));
    notify(`${rows.length} ${rows.length === 1 ? 'project' : 'projects'} exported`);
  }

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
      <div className="between wrap" style={{ minHeight: 36 }}>
        <h1>{manager ? `${manager.name}'s projects` : person ? `Projects with ${person}` : 'Projects'}</h1>
        <div className="row">
          <button className="btn" onClick={exportCsv} disabled={!rows.length}><Icon name="upload" size={16} />Export</button>
          {canCreateProject(me) && <Link className="btn primary" to="/projects/new"><Icon name="plus" size={16} />New project</Link>}
        </div>
      </div>
      <Tabs label="Projects" value={tab} onChange={t => set({ tab: t === 'Open' ? '' : t })} items={tabs.map(id => ({ id, count: scope.filter(inTab[id]).length }))} />
      <div className="between toolbar">
        <div className="row">
          <label className="search"><Icon name="search" size={16} /><span className="sr">Search projects</span><input placeholder="Search projects" value={query} onChange={e => set({ q: e.target.value })} />{query && <button onClick={() => set({ q: '' })} aria-label="Clear search"><Icon name="x" size={14} /></button>}</label>
          {portfolio && <select className="select" aria-label="Project manager" value={managerId} onChange={e => set({ manager: e.target.value })}>
            <option value="">All managers</option>{managers.map(m => <option key={m.id} value={m.id}>{m.name}</option>)}
          </select>}
          {person && <button className="btn" onClick={() => set({ person: '' })}><Icon name="x" size={14} />{person}</button>}
          <select className="select" aria-label="Saved views" value={current?.id ?? ''} onChange={e => {
            const v = myViews.find(x => x.id === e.target.value);
            if (!v) return setParams({}, { replace: true });
            const f = v.filters, next = new URLSearchParams({ view: v.id });
            if (f.tab) next.set('tab', f.tab); if (f.manager) next.set('manager', f.manager); if (f.layout) next.set('layout', f.layout); if (f.query) next.set('q', f.query);
            setParams(next, { replace: true });
          }}>
            <option value="">Saved views</option>{myViews.map(v => <option key={v.id} value={v.id}>{v.name}{v.shared && v.ownerId !== me.id ? ' (shared)' : ''}</option>)}
          </select>
          <button className="btn" onClick={() => setSaving(true)}>Save view</button>
          {current && current.ownerId === me.id && <button className="link" onClick={() => { void remove('view', current.id, `"${current.name}" deleted`); setParams({}, { replace: true }); }}>Delete view</button>}
        </div>
        <div className="segment" role="group" aria-label="Layout">{layouts.map(l => <button key={l} aria-pressed={layout === l} onClick={() => set({ layout: l === (portfolio ? 'By manager' : 'List') ? '' : l })}>{l}</button>)}</div>
      </div>
      {saving && <SaveView onClose={() => setSaving(false)} onSave={(name, shared) => {
        const v: SavedView = { id: newId(), name, ownerId: me.id, shared, filters: { tab, manager: managerId || undefined, layout, query: query || undefined } };
        void put('view', v, `View "${name}" saved`).then(ok => ok && setParams(new URLSearchParams({ view: v.id, ...(tab !== 'Open' && { tab }), ...(managerId && { manager: managerId }), ...(layout && { layout }), ...(query && { q: query }) }), { replace: true }));
        setSaving(false);
      }} />}
      {rows.length ? <>
        {layout === 'Board' ? <Board rows={rows} /> : layout === 'Timeline' ? <Timeline rows={rows} /> : <div className="table-wrap"><table>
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
        </table></div>}
        <p className="sub small">{rows.length} {rows.length === 1 ? 'project' : 'projects'}{grouped ? `, ${groups.length} project ${groups.length === 1 ? 'manager' : 'managers'}` : ''}, most urgent first</p>
      </> : <div className="empty">
        <h2 className="h-panel">{q ? `No ${tab === 'Open' ? 'open ' : ''}project matches “${query.trim()}”` : tab === 'Needs attention' ? 'Nothing needs attention' : tab === 'Archived' ? 'No archived projects' : `No ${tab.toLowerCase()} projects`}</h2>
        {!q && tab === 'Open' && canCreateProject(me) && <><p className="sub">Start your first project to see its dates, milestones and health here.</p><div className="row"><Link className="btn primary" to="/projects/new">New project</Link></div></>}
        {q && <p className="sub">{elsewhere ? `${elsewhere} in another tab matches.` : 'Check the spelling, or try the client name.'}</p>}
        {q && <div className="row"><button className="btn" onClick={() => set({ q: '' })}>Clear search</button>{elsewhere > 0 && <button className="btn" onClick={() => set({ tab: scope.some(p => match(p) && inTab.Archived(p)) ? 'Archived' : scope.some(p => match(p) && inTab.Closed(p)) ? 'Closed' : '' })}>Show {elsewhere === 1 ? 'it' : 'them'}</button>}</div>}
      </div>}
    </div></div>
  );
}

function SaveView({ onClose, onSave }: { onClose: () => void; onSave: (name: string, shared: boolean) => void }) {
  const [name, setName] = useState('');
  const [shared, setShared] = useState(false);
  const [error, setError] = useState('');
  const submit = (e: FormEvent) => { e.preventDefault(); if (!name.trim()) return setError('Give the view a name.'); onSave(name.trim(), shared); };
  return (
    <form className="inline-form" onSubmit={submit}>
      <Field label="Name this view" error={error}><input autoFocus value={name} onChange={e => { setName(e.target.value); setError(''); }} placeholder="For example: Nadia's late projects" /></Field>
      <label className="switch"><input type="checkbox" checked={shared} onChange={e => setShared(e.target.checked)} /><span>Share with everyone in the agency</span></label>
      <div className="row"><button className="btn primary">Save view</button><button type="button" className="btn" onClick={onClose}>Cancel</button></div>
    </form>
  );
}

function Board({ rows }: { rows: Project[] }) {
  const { people, today } = useStore();
  return (
    <div className="board">{HEALTH.map(([h, label, c]) => {
      const col = rows.filter(p => healthOf(p, today) === h);
      return (
        <section key={h} className="board-col" aria-label={`${h}, ${col.length}`}>
          <h2 className="row"><i className="dot" style={{ background: c }} />{h}<span className="sub" style={{ fontWeight: 400 }}>{col.length}</span></h2>
          {col.map(p => <Link key={p.id} className="card-item" to={`/projects/${p.id}`}><span className="strong">{p.name}</span><span className="sub small">{p.client}</span><span className="small">{nextStep(p, today)}</span><span className="sub small">{people.find(x => x.id === p.managerId)?.name}{p.plannedEnd ? `, ends ${shortDay(p.plannedEnd, today)}` : ''}</span></Link>)}
          {!col.length && <p className="sub small">No {label} projects</p>}
        </section>
      );
    })}</div>
  );
}

function Timeline({ rows }: { rows: Project[] }) {
  const { today } = useStore();
  const ends = rows.map(p => p.actualEnd ?? p.plannedEnd ?? p.originalEnd);
  const from = [...rows.map(p => p.start)].sort()[0], to = [...ends, today].sort().at(-1)!;
  const span = Math.max(daysBetween(from, to), 1);
  const x = (d: string) => `${(daysBetween(from, d) / span) * 100}%`;
  const months: string[] = [];
  for (let d = `${from.slice(0, 7)}-01`; d <= to; d = addDays(`${d.slice(0, 7)}-28`, 4).slice(0, 7) + '-01') months.push(d);
  return (
    <div className="gantt" role="table" aria-label="Project timeline">
      <div className="gantt-head" role="row"><span role="columnheader">Project</span><div className="gantt-track" role="columnheader">{months.map(m => m >= from && <span key={m} style={{ left: x(m) }}>{shortDay(m, today).split(' ')[1]}</span>)}<i className="gantt-today" style={{ left: x(today) }} title={`Today, ${longDay(today, today)}`} /></div></div>
      {rows.map(p => {
        const end = p.actualEnd ?? p.plannedEnd ?? p.originalEnd, h = healthOf(p, today);
        return (
          <div className="gantt-row" role="row" key={p.id}>
            <Link role="cell" to={`/projects/${p.id}`}><span className="strong">{p.name}</span><br /><span className="sub small">{p.client}</span></Link>
            <div className="gantt-track" role="cell" aria-label={`${shortDay(p.start, today)} to ${shortDay(end, today)}, first agreed end ${shortDay(p.originalEnd, today)}, ${h}`}>
              <i className="gantt-bar" data-health={h} style={{ left: x(p.start), width: `calc(${x(end)} - ${x(p.start)})` }} />
              {p.originalEnd !== end && <i className="gantt-orig" style={{ left: x(p.originalEnd) }} title={`First agreed end ${shortDay(p.originalEnd, today)}`} />}
              <i className="gantt-today" style={{ left: x(today) }} />
            </div>
          </div>
        );
      })}
      <p className="sub small" style={{ paddingTop: 8 }}>Bars run from the start to the planned end (or the actual end). The thin line marks the first agreed end.</p>
    </div>
  );
}
