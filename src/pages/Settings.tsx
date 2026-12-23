import { useState, type FormEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
import type { Invitation, Person, Role } from '../lib/types';
import { ROLES } from '../lib/types';
import { newId, useStore } from '../data/store';
import { canGrant, defaultAmounts, isOwner, managesMembers, rolesText } from '../lib/access';
import { addDays, longDay } from '../lib/dates';
import { Avatar, Facts, Field, Panel, Tabs } from '../components/ui';
import { AiSettings } from '../components/AiSettings';
import { replayTour } from '../components/Tour';
import { Icon } from '../components/icons';
import { listsOf } from '../lib/details';

type Theme = 'light' | 'dark' | 'system';
const OPTIONS: [Theme, string, string][] = [['light', 'Light', 'Bright screens'], ['dark', 'Dark', 'Easier at night'], ['system', 'Match my device', 'Follows your computer']];
export function applyTheme(t: Theme) {
  localStorage.setItem('revpilot-theme', t);
  const dark = t === 'dark' || (t === 'system' && matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
}
const AMOUNTS: Record<Person['amounts'], string> = { all: 'All projects', own: 'Projects they manage', hidden: 'Hidden' };
type Tab = 'Your details' | 'Members' | 'Agency' | 'Lists' | 'Notifications' | 'AI drafts';

export function Settings() {
  const { me } = useStore();
  const [params, setParams] = useSearchParams();
  const tabs: Tab[] = ['Your details', ...(managesMembers(me) ? ['Members', 'Lists'] as Tab[] : []), ...(isOwner(me) ? ['Agency'] as Tab[] : []), 'Notifications', ...(isOwner(me) ? ['AI drafts'] as Tab[] : [])];
  const tab = tabs.find(t => t === params.get('tab')) ?? 'Your details';
  return (
    <div className="surface"><div className="page" style={{ maxWidth: 880, gap: 24 }}>
      <h1>Settings</h1>
      <Tabs label="Settings" value={tab} onChange={t => setParams(t === 'Your details' ? {} : { tab: t }, { replace: true })} items={tabs.map(id => ({ id }))} />
      {tab === 'Your details' && <Profile />}
      {tab === 'Members' && <Members />}
      {tab === 'Agency' && <Agency />}
      {tab === 'Lists' && <Lists />}
      {tab === 'Notifications' && <Notifications />}
      {tab === 'AI drafts' && <AiSettings />}
    </div></div>
  );
}

function Profile() {
  const { me, org, mode, put, signOut } = useStore();
  const [theme, setTheme] = useState<Theme>((localStorage.getItem('revpilot-theme') as Theme) || 'system');
  const [name, setName] = useState(me.name);
  const [job, setJob] = useState(me.jobTitle);
  const changed = name.trim() !== me.name || job.trim() !== me.jobTitle;
  return (
    <div className="stack" style={{ gap: 32, maxWidth: 720 }}>
      <section className="section"><h2>Your details</h2>
        <div className="row" style={{ gap: 12 }}><Avatar name={me.name} /><span><span className="strong">{me.name}</span><br /><span className="sub small">{me.email ?? org.name}</span></span></div>
        <form className="grid2" onSubmit={e => { e.preventDefault(); if (name.trim()) void put('person', { ...me, name: name.trim(), jobTitle: job.trim() }, 'Your details saved'); }}>
          <Field label="Name" error={!name.trim() ? 'Enter your name.' : ''}><input value={name} onChange={e => setName(e.target.value)} autoComplete="name" /></Field>
          <Field label="Job title"><input value={job} onChange={e => setJob(e.target.value)} /></Field>
          {changed && <div><button className="btn primary">Save details</button></div>}
        </form>
        <Facts rows={[['Roles', rolesText(me.roles)], ['Project amounts you see', AMOUNTS[me.amounts]], ['Agency', org.name]]} />
        <p className="sub small">Only an Admin or the Owner can change roles and amounts.</p>
      </section>
      <section className="section"><h2 id="look">Appearance</h2>
        <div className="options" role="radiogroup" aria-labelledby="look">
          {OPTIONS.map(([id, label, note]) => <label className="option" key={id}><input type="radio" name="theme" checked={theme === id} onChange={() => { setTheme(id); applyTheme(id); }} /><span><span className="strong">{label}</span><br /><span className="sub small">{note}</span></span></label>)}
        </div>
      </section>
      <section className="section"><h2>Tour</h2><p className="sub">A short walk through the main pages.</p><div><button className="btn" onClick={replayTour}>Show the tour again</button></div></section>
      {mode !== 'demo' && <div><button className="btn" onClick={() => void signOut()}>Sign out</button></div>}
    </div>
  );
}

function Members() {
  const { me, people, invitations, today, mode, put, notify } = useStore();
  const [editing, setEditing] = useState<Person | null>(null);
  const [inviting, setInviting] = useState(false);
  const pending = invitations.filter(i => !i.acceptedOn && !i.revoked && i.expiresOn >= today);
  const link = (i: Invitation) => `${location.origin}/join/${i.token}`;
  const copy = async (i: Invitation) => { try { await navigator.clipboard.writeText(link(i)); notify(`Link for ${i.email} copied. Send it to them yourself.`); } catch { notify('The link could not be copied. Select it and copy it instead.', 'problem'); } };
  const active = people.filter(p => p.status !== 'removed');
  return (
    <div className={editing || inviting ? 'with-side' : ''}>
      <div className="stack" style={{ gap: 24 }}>
        <div className="between"><p className="sub">{active.length} people in the agency. Roles add up: someone can be a project manager and do finance.</p><button className="btn primary" onClick={() => { setInviting(true); setEditing(null); }}><Icon name="plus" size={16} />Invite someone</button></div>
        {pending.length > 0 && <section className="section"><h2>Invitations waiting</h2>
          <ul className="box">{pending.map(i => <li key={i.id} className="action">
            <div className="grow"><p className="strong">{i.email}</p><p className="sub small">{rolesText(i.roles)}. Link works until {longDay(i.expiresOn, today)}.</p><p className="small mono" style={{ wordBreak: 'break-all' }}>{link(i)}</p></div>
            <div className="row"><button className="btn" onClick={() => void copy(i)}><Icon name="link" size={16} />Copy link</button><button className="link" onClick={() => void put('invitation', { ...i, revoked: true }, `Invitation for ${i.email} cancelled`)}>Cancel</button></div>
          </li>)}</ul>
          {mode === 'demo' && <p className="sub small">With sample data, links can be made but not used. They work in the test and live apps.</p>}
        </section>}
        <div className="table-wrap"><table>
          <thead><tr><th>Person</th><th>Roles</th><th>Amounts</th><th><span className="sr">Change</span></th></tr></thead>
          <tbody>{active.map(p => <tr key={p.id}>
            <td><div className="row"><Avatar name={p.name} /><span><span className="strong">{p.name}{p.id === me.id && ' (you)'}</span><br /><span className="sub small">{p.jobTitle}{p.email ? `, ${p.email}` : ''}</span></span></div></td>
            <td>{rolesText(p.roles)}</td>
            <td className="sub">{AMOUNTS[p.amounts]}</td>
            <td className="right">{canGrant(me, p.roles, p.amounts) && <button className="btn" onClick={() => { setEditing(p); setInviting(false); }} aria-label={`Change ${p.name}`}>Change</button>}</td>
          </tr>)}</tbody>
        </table></div>
      </div>
      {editing && <MemberPanel person={editing} onClose={() => setEditing(null)} />}
      {inviting && <InvitePanel onClose={() => setInviting(false)} onMade={i => void copy(i)} />}
    </div>
  );
}

function RolePicker({ roles, setRoles, amounts, setAmounts }: { roles: Role[]; setRoles: (r: Role[]) => void; amounts: Person['amounts']; setAmounts: (a: Person['amounts']) => void }) {
  const { me } = useStore();
  const offered = ROLES.filter(r => isOwner(me) || (r !== 'Owner' && r !== 'Admin'));
  const teamOnly = roles.length === 1 && roles[0] === 'Team member';
  return <>
    <div className="field"><span className="label" id="roles-label">Roles</span>
      <div className="checks" role="group" aria-labelledby="roles-label">{offered.map(r => <label key={r} className="check"><input type="checkbox" checked={roles.includes(r)} onChange={e => { const next = e.target.checked ? [...roles, r] : roles.filter(x => x !== r); setRoles(next); setAmounts(defaultAmounts(next)); }} /><span>{r}</span></label>)}</div>
    </div>
    <Field label="Project amounts they see"><select value={amounts} disabled={teamOnly} onChange={e => setAmounts(e.target.value as Person['amounts'])}>
      <option value="hidden">Hidden</option><option value="own">Projects they manage</option>{(isOwner(me) || !roles.includes('Admin')) && <option value="all">All projects</option>}
    </select></Field>
    {teamOnly ? <p className="sub small">Team members never see amounts.</p> : roles.includes('Admin') && <p className="sub small">Only the Owner can show amounts to an Admin.</p>}
  </>;
}

function MemberPanel({ person, onClose }: { person: Person; onClose: () => void }) {
  const { me, people, put } = useStore();
  const [roles, setRoles] = useState<Role[]>(person.roles);
  const [amounts, setAmounts] = useState(person.amounts);
  const [job, setJob] = useState(person.jobTitle);
  const [capacity, setCapacity] = useState(String(person.capacity ?? 40));
  const [error, setError] = useState('');
  const owners = people.filter(p => p.roles.includes('Owner') && p.status !== 'removed');
  const lastOwner = person.roles.includes('Owner') && owners.length < 2;
  function save(e: FormEvent) {
    e.preventDefault();
    if (!roles.length) return setError('Give them at least one role.');
    if (lastOwner && !roles.includes('Owner')) return setError('The agency needs at least one Owner.');
    if (!canGrant(me, roles, amounts)) return setError('Only the Owner can add Owners or Admins, or show amounts to an Admin.');
    void put('person', { ...person, roles, amounts: roles.length === 1 && roles[0] === 'Team member' ? 'hidden' : amounts, jobTitle: job.trim(), capacity: Number(capacity) || 40 }, `${person.name} updated`);
    onClose();
  }
  return (
    <Panel title={person.name} sub={person.email} onClose={onClose}>
      <form className="form" onSubmit={save} noValidate>
        <RolePicker roles={roles} setRoles={r => { setRoles(r); setError(''); }} amounts={amounts} setAmounts={setAmounts} />
        <Field label="Job title"><input value={job} onChange={e => setJob(e.target.value)} /></Field>
        <Field label="Hours a week they can be booked"><input inputMode="numeric" value={capacity} onChange={e => setCapacity(e.target.value)} /></Field>
        {error && <p className="late" role="alert">{error}</p>}
        <div className="actions"><button className="btn primary wide">Save</button>
          {person.id !== me.id && !lastOwner && <button type="button" className="btn wide danger" onClick={() => { void put('person', { ...person, status: 'removed' }, `${person.name} removed from the agency`); onClose(); }}>Remove from the agency</button>}
          <button type="button" className="btn wide" onClick={onClose}>Cancel</button></div>
        <p className="sub small">Removing someone stops their sign-in to this agency. Their name stays on past work.</p>
      </form>
    </Panel>
  );
}

function InvitePanel({ onClose, onMade }: { onClose: () => void; onMade: (i: Invitation) => void }) {
  const { me, people, invitations, today, put } = useStore();
  const [email, setEmail] = useState('');
  const [roles, setRoles] = useState<Role[]>(['Team member']);
  const [amounts, setAmounts] = useState<Person['amounts']>('hidden');
  const [error, setError] = useState('');
  function save(e: FormEvent) {
    e.preventDefault();
    const address = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address)) return setError('Enter their work email, for example sami@youragency.com.');
    if (people.some(p => p.email?.toLowerCase() === address && p.status !== 'removed')) return setError('This person is already in the agency.');
    if (invitations.some(i => i.email === address && !i.acceptedOn && !i.revoked && i.expiresOn >= today)) return setError('There is already a link for this email. Copy it from the list.');
    if (!roles.length) return setError('Choose at least one role.');
    const token = Array.from(crypto.getRandomValues(new Uint8Array(24)), b => b.toString(16).padStart(2, '0')).join('');
    const i: Invitation = { id: newId(), email: address, roles, amounts, token, createdBy: me.id, createdOn: today, expiresOn: addDays(today, 14) };
    void put('invitation', i, '').then(ok => { if (ok) onMade(i); });
    onClose();
  }
  return (
    <Panel title="Invite someone" sub="RevPilot makes a link. You send it to them yourself; nothing is emailed from here." onClose={onClose}>
      <form className="form" onSubmit={save} noValidate>
        <Field label="Their work email" error={error}><input type="email" autoFocus value={email} onChange={e => { setEmail(e.target.value); setError(''); }} /></Field>
        <RolePicker roles={roles} setRoles={setRoles} amounts={amounts} setAmounts={setAmounts} />
        <div className="actions"><button className="btn primary wide">Make the link</button><button type="button" className="btn wide" onClick={onClose}>Cancel</button></div>
        <p className="sub small">The link works once, for 14 days, and only with this email.</p>
      </form>
    </Panel>
  );
}

function Agency() {
  const { org, saveOrg } = useStore();
  const [name, setName] = useState(org.name);
  const [currency, setCurrency] = useState(org.currency);
  return (
    <form className="form" style={{ maxWidth: 480 }} onSubmit={e => { e.preventDefault(); if (name.trim()) void saveOrg({ name: name.trim(), currency }, 'Agency details saved'); }}>
      <Field label="Agency name" error={!name.trim() ? 'Enter the agency name.' : ''}><input value={name} onChange={e => setName(e.target.value)} /></Field>
      <Field label="Main currency"><select value={currency} onChange={e => setCurrency(e.target.value)}>{['USD', 'BDT', 'EUR', 'GBP', 'AUD', 'CAD', 'SGD', 'AED', 'INR'].map(c => <option key={c}>{c}</option>)}</select></Field>
      <p className="sub small">New projects start in this currency. Each project can use its own, and currencies are never added together.</p>
      <div><button className="btn primary">Save</button></div>
    </form>
  );
}

function Lists() {
  const { org, saveOrg } = useStore();
  const lists = listsOf(org);
  const LABELS: [keyof typeof lists, string, string][] = [['projectTypes', 'Project types', 'Offered when starting a project'], ['industries', 'Industries', 'The client’s line of business'], ['platforms', 'Platforms', 'What the work is built for. A project can have several.'], ['jobTitles', 'Job titles', 'Offered when inviting people'], ['bookingRoles', 'Roles on a project', 'Offered when booking people']];
  return (
    <div className="stack" style={{ gap: 32, maxWidth: 640 }}>
      {LABELS.map(([k, label, note]) => <ListEditor key={k} label={label} note={note} items={lists[k]} onSave={items => void saveOrg({ lists: { ...lists, [k]: items } }, `${label} saved`)} />)}
      <p className="sub small">Removing a choice keeps it on the projects that already use it.</p>
    </div>
  );
}

function ListEditor({ label, note, items, onSave }: { label: string; note: string; items: string[]; onSave: (items: string[]) => void }) {
  const [adding, setAdding] = useState('');
  const add = (e: FormEvent) => { e.preventDefault(); const v = adding.trim(); if (v && !items.some(x => x.toLowerCase() === v.toLowerCase())) onSave([...items, v]); setAdding(''); };
  return (
    <section className="section"><h2>{label}</h2><p className="sub small">{note}</p>
      <ul className="chips">{items.map(x => <li key={x} className="chip">{x}<button aria-label={`Remove ${x}`} onClick={() => onSave(items.filter(y => y !== x))}><Icon name="x" size={12} /></button></li>)}</ul>
      <form className="row" onSubmit={add}><label className="sr" htmlFor={`add-${label}`}>Add to {label}</label><input id={`add-${label}`} className="select" style={{ fontWeight: 400 }} value={adding} onChange={e => setAdding(e.target.value)} placeholder="Add one" /><button className="btn" disabled={!adding.trim()}>Add</button></form>
    </section>
  );
}

function Notifications() {
  const { me, org, saveOrg } = useStore();
  return (
    <div className="stack" style={{ gap: 28, maxWidth: 640 }}>
      <section className="section"><h2>In RevPilot</h2><p className="sub">The bell shows what needs you today, plus bookings, approvals, handovers and blockers that involve you.</p></section>
      <section className="section"><h2>Morning email</h2>
        <label className="switch"><input type="checkbox" disabled checked={org.notifications.morningEmail} onChange={() => {}} /><span><span className="strong">A short email each morning with what needs you</span><br /><span className="sub small">Not switched on yet. The Owner decides before release 8 whether RevPilot sends email, using the free email plan.</span></span></label>
      </section>
      {isOwner(me) && <section className="section"><h2>When the Owner hears about a project</h2>
        <Field label="Working days off track before it reaches your Home"><select value={org.notifications.ownerAlertDays} onChange={e => void saveOrg({ notifications: { ...org.notifications, ownerAlertDays: Number(e.target.value) } }, 'Saved')}>{[1, 2, 3, 5].map(n => <option key={n} value={n}>{n}</option>)}</select></Field>
      </section>}
    </div>
  );
}
