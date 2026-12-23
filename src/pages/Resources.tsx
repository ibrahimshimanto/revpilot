import { useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import type { Booking, TimeOff } from '../lib/types';
import { newId, useStore } from '../data/store';
import { plansResources } from '../lib/access';
import { addDays, longDay, shortDay } from '../lib/dates';
import { healthOf } from '../lib/health';
import { clashes, load, weeks, wouldClash } from '../lib/resources';
import { BookingPanel } from '../components/manage';
import { HealthKeys } from '../components/Side';
import { Avatar, Field, Panel, Tabs } from '../components/ui';
import { Icon } from '../components/icons';

type Tab = 'Team' | 'Requests' | 'Time off' | 'Workload';

export function Resources() {
  const { me, people, bookings, timeOff, projects, today } = useStore();
  const [params, setParams] = useSearchParams();
  const planner = plansResources(me);
  const tab = (params.get('tab') as Tab) || 'Team';
  const set = (k: string, v: string) => { const n = new URLSearchParams(params); v ? n.set(k, v) : n.delete(k); setParams(n, { replace: true }); };
  const requests = bookings.filter(b => b.status === 'requested' && (planner || b.requestedBy === me.id));
  const offAsks = timeOff.filter(t => t.status === 'requested');
  const book = params.get('book');
  const personId = params.get('person') ?? '';
  const [adding, setAdding] = useState(false);
  const staff = people.filter(p => p.status !== 'removed');
  const over = clashes(staff, bookings, timeOff, today, 8);
  const tabs: { id: Tab; count?: number }[] = [{ id: 'Team', ...(over.length > 0 && { count: new Set(over.map(c => c.person.id)).size }) }, { id: 'Requests', count: requests.length }, ...(planner ? [{ id: 'Time off' as Tab, count: offAsks.length }] : []), { id: 'Workload' }];
  const panel = book !== null ? <BookingPanel projectId={book && book !== 'new' ? book : undefined} personId={personId || undefined} onClose={() => set('book', '')} /> : adding ? <TimeOffPanel onClose={() => setAdding(false)} /> : null;

  return (
    <div className={`surface ${panel ? 'with-panel' : ''}`}><div className="page" style={{ gap: 20, paddingTop: 32 }}>
      <div className="between wrap"><h1>Resources</h1>
        <div className="row">{planner && tab === 'Time off' && <button className="btn" onClick={() => setAdding(true)}>Add time off</button>}<button className="btn primary" onClick={() => set('book', 'new')}><Icon name="plus" size={16} />{planner ? 'Book a person' : 'Ask for a person'}</button></div></div>
      <Tabs label="Resources" value={tab} onChange={t => set('tab', t === 'Team' ? '' : t)} items={tabs} />
      {tab === 'Team' && <TeamGrid focus={personId} />}
      {tab === 'Requests' && <Requests list={requests} />}
      {tab === 'Time off' && planner && <TimeOffList />}
      {tab === 'Workload' && <Workload />}
      {tab === 'Team' && <p className="sub small">Hours booked out of the hours each person has that week, after approved time off. <Link className="link" to="/projects">Projects</Link> show who is on each team.</p>}
      {projects.length === 0 && <p className="sub">No projects yet.</p>}
    </div>{panel}</div>
  );
}

function TeamGrid({ focus }: { focus: string }) {
  const { people, bookings, timeOff, projects, today } = useStore();
  const list = weeks(today, 8);
  const staff = people.filter(p => p.status !== 'removed' && (bookings.some(b => b.personId === p.id) || p.roles.includes('Team member')));
  const [open, setOpen] = useState(focus);
  return (
    <div className="table-wrap"><table className="grid-table">
      <thead><tr><th>Person</th>{list.map(w => <th key={w} className="right">{shortDay(w, today)}</th>)}</tr></thead>
      <tbody>{staff.map(p => {
        const row = list.map(w => load(p, bookings, timeOff, w));
        const isOpen = open === p.id;
        return [
          <tr key={p.id} className={focus === p.id ? 'focus-row' : ''}>
            <td><button className="row link-plain" aria-expanded={isOpen} onClick={() => setOpen(isOpen ? '' : p.id)}><Icon name={isOpen ? 'down' : 'right'} size={14} /><Avatar name={p.name} /><span><span className="strong">{p.name}</span><br /><span className="sub small">{p.jobTitle}</span></span></button></td>
            {row.map((l, i) => <td key={i} className="right"><span className={`load ${l.over ? 'over' : l.booked === 0 ? 'free' : ''}`} title={`${l.booked} of ${l.capacity} hours`}>{l.booked}<span className="sub">/{l.capacity}</span></span>{l.daysOff > 0 && <span className="sub small" style={{ display: 'block' }}>{l.daysOff}d off</span>}{l.over && <span className="sr">, booked for too many hours</span>}</td>)}
          </tr>,
          isOpen && <tr key={`${p.id}-x`}><td colSpan={list.length + 1} style={{ height: 'auto', padding: '8px 0 16px 40px' }}>
            {bookings.filter(b => b.personId === p.id && b.end >= today).length ? <ul className="stack" style={{ gap: 6 }}>{bookings.filter(b => b.personId === p.id && b.end >= today).map(b => <li key={b.id} className="small"><Link className="strong" to={`/projects/${b.projectId}`}>{projects.find(x => x.id === b.projectId)?.name ?? 'A project'}</Link>: {b.role}, {b.hoursPerWeek} h a week, {shortDay(b.start, today)} to {shortDay(b.end, today)}{b.status !== 'confirmed' && <span className="sub"> ({b.status})</span>}</li>)}</ul> : <p className="sub small">No bookings from today on.</p>}
          </td></tr>,
        ];
      })}</tbody>
    </table></div>
  );
}

function Requests({ list }: { list: Booking[] }) {
  const { me, people, projects, bookings, timeOff, today, put, remove, tell } = useStore();
  const planner = plansResources(me);
  if (!list.length) return <div className="empty"><h2 className="h-panel">No requests waiting</h2><p className="sub">{planner ? 'When a project manager asks for someone, it shows here.' : 'People you ask for show here until a resource manager answers.'}</p></div>;
  return (
    <ul className="box">{list.map(b => {
      const p = projects.find(x => x.id === b.projectId), who = people.find(x => x.id === b.personId), by = people.find(x => x.id === b.requestedBy);
      const clash = who ? wouldClash(who, bookings, timeOff, b) : [];
      const answer = (status: 'confirmed' | 'declined') => {
        void put('booking', { ...b, status }, status === 'confirmed' ? `${who?.name} booked on ${p?.name}` : 'Request declined').then(ok => ok && tell([b.requestedBy ?? '', ...(status === 'confirmed' ? [b.personId] : [])], status === 'confirmed' ? `${who?.name} is booked on ${p?.name}` : `Your request for ${who?.name} on ${p?.name} was declined`, `/projects/${b.projectId}?tab=Team`));
      };
      return (
        <li key={b.id} className="action">
          <div className="grow"><p className="strong">{who?.name ?? 'Someone'} for {p?.name ?? 'a project'}</p><p className="sub small">{b.role}, {b.hoursPerWeek} hours a week, {shortDay(b.start, today)} to {shortDay(b.end, today)}{by ? `. Asked by ${by.name}` : ''}</p>
            {clash.length > 0 && <p className="small late">Would be booked for {clash[0].booked} of {clash[0].capacity} hours in the week of {shortDay(clash[0].week, today)}</p>}</div>
          {planner ? <div className="row"><button className="btn" onClick={() => answer('declined')}>Decline</button><button className="btn primary" onClick={() => answer('confirmed')}>Book</button></div>
            : <button className="btn" onClick={() => void remove('booking', b.id, 'Request withdrawn')}>Withdraw</button>}
        </li>
      );
    })}</ul>
  );
}

function TimeOffList() {
  const { people, timeOff, today, put, tell } = useStore();
  const list = [...timeOff].filter(t => t.end >= addDays(today, -30)).sort((a, b) => Number(b.status === 'requested') - Number(a.status === 'requested') || a.start.localeCompare(b.start));
  if (!list.length) return <div className="empty"><h2 className="h-panel">No time off</h2></div>;
  return (
    <ul className="box">{list.map(t => {
      const who = people.find(x => x.id === t.personId);
      const answer = (status: TimeOff['status']) => void put('timeOff', { ...t, status }, status === 'approved' ? `Time off approved for ${who?.name}` : 'Time off declined').then(ok => ok && tell([t.personId], `Your time off from ${longDay(t.start, today)} was ${status}`, '/my-bookings'));
      return (
        <li key={t.id} className="action">
          <Avatar name={who?.name ?? '?'} />
          <div className="grow"><p className="strong">{who?.name}</p><p className="sub small">{t.kind}, {shortDay(t.start, today)}{t.end !== t.start ? ` to ${shortDay(t.end, today)}` : ''}{t.note ? `. ${t.note}` : ''}</p></div>
          {t.status === 'requested' ? <div className="row"><button className="btn" onClick={() => answer('declined')}>Decline</button><button className="btn primary" onClick={() => answer('approved')}>Approve</button></div> : <span className={`small ${t.status === 'declined' ? 'sub' : ''}`}>{t.status === 'approved' ? 'Approved' : 'Declined'}</span>}
        </li>
      );
    })}</ul>
  );
}

export function TimeOffPanel({ onClose, mine }: { onClose: () => void; mine?: boolean }) {
  const { me, people, today, put, tell } = useStore();
  const [who, setWho] = useState(me.id);
  const [start, setStart] = useState(addDays(today, 7));
  const [end, setEnd] = useState(addDays(today, 7));
  const [kind, setKind] = useState<TimeOff['kind']>('Holiday');
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const planner = plansResources(me) && !mine;
  function save(e: FormEvent) {
    e.preventDefault();
    if (end < start) return setError('The last day must be on or after the first day.');
    const t: TimeOff = { id: newId(), personId: planner ? who : me.id, start, end, kind, status: planner ? 'approved' : 'requested', ...(note.trim() && { note: note.trim() }) };
    void put('timeOff', t, planner ? 'Time off added' : 'Time off requested').then(ok => ok && !planner && tell(people.filter(x => x.roles.includes('Resource manager')).map(x => x.id), `${me.name} asked for time off from ${longDay(start, today)}`, '/resources?tab=Time+off'));
    onClose();
  }
  return (
    <Panel title={planner ? 'Add time off' : 'Ask for time off'} sub={planner ? 'Approved straight away.' : 'A resource manager approves it. Your bookings stay until they change them.'} onClose={onClose}>
      <form className="form" onSubmit={save} noValidate>
        {planner && <Field label="Person"><select value={who} onChange={e => setWho(e.target.value)}>{people.filter(x => x.status !== 'removed').map(x => <option key={x.id} value={x.id}>{x.name}</option>)}</select></Field>}
        <div className="grid2"><Field label="First day"><input type="date" value={start} onChange={e => setStart(e.target.value || today)} /></Field><Field label="Last day" error={error}><input type="date" min={start} value={end} onChange={e => { setEnd(e.target.value); setError(''); }} /></Field></div>
        <Field label="Kind"><select value={kind} onChange={e => setKind(e.target.value as TimeOff['kind'])}><option>Holiday</option><option>Sick</option><option>Other</option></select></Field>
        <Field label="Note (optional)"><input value={note} onChange={e => setNote(e.target.value)} /></Field>
        <div className="actions"><button className="btn primary wide">{planner ? 'Add time off' : 'Send request'}</button><button type="button" className="btn wide" onClick={onClose}>Cancel</button></div>
      </form>
    </Panel>
  );
}

function Workload() {
  const { people, projects, today } = useStore();
  const open = projects.filter(p => !['closed', 'cancelled'].includes(p.stage) && !p.archived);
  const managers = people.filter(m => open.some(p => p.managerId === m.id)).map(m => ({ m, own: open.filter(p => p.managerId === m.id) })).sort((a, b) => b.own.length - a.own.length);
  const most = Math.max(1, ...managers.map(x => x.own.length));
  return (
    <div className="stack" style={{ gap: 12 }}>
      <p className="sub small">Open projects each manager looks after, and how they are doing.</p>
      <ul className="box">{managers.map(({ m, own }) => (
        <li key={m.id}><Link className="milestone" to={`/projects?manager=${m.id}`}><Avatar name={m.name} /><span style={{ width: 180 }}><span className="strong">{m.name}</span><br /><span className="sub small">{own.length} open, {own.filter(p => healthOf(p, today) === 'Off track').length} off track</span></span>
          <span className="grow"><span className="bar-fill" style={{ width: `${(own.length / most) * 100}%`, display: 'block' }} aria-hidden="true" /></span><HealthKeys projects={own} /><Icon name="right" size={16} /></Link></li>
      ))}</ul>
    </div>
  );
}
