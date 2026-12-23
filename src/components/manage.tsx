import { useRef, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import type { Booking, Check, Milestone, Project } from '../lib/types';
import { newId, useStore } from '../data/store';
import { canArchive, canHandOver, canManage, canRecordMoney, plansResources } from '../lib/access';
import { addDays, longDay } from '../lib/dates';
import { owed } from '../lib/money';
import { closingLeft } from '../lib/checklist';
import { wouldClash } from '../lib/resources';
import { applyFields, check, fieldsOf, ProjectForm, type ProjectFields } from '../pages/NewProject';
import { Field, Panel } from './ui';
import { Icon } from './icons';

type Common = { p: Project; onClose: () => void };

export function EditPanel({ p, onClose }: Common) {
  const { me, update } = useStore();
  const [f, setF] = useState<ProjectFields>(fieldsOf(p));
  const [tried, setTried] = useState(false);
  const errors = tried ? check(f, true) : {};
  const started = p.start <= new Date().toISOString().slice(0, 10) || p.dateChanges.length > 0;
  function save(e: FormEvent) {
    e.preventDefault();
    setTried(true);
    if (Object.keys(check(f, true)).length) return;
    update(p.id, x => {
      const next = applyFields(x, f);
      // The first agreed end only changes before work starts; afterwards use "Change date".
      return started ? next : { ...next, originalEnd: f.end, plannedEnd: f.end };
    }, 'Project details saved', `${me.name} changed the project details`);
    onClose();
  }
  return (
    <Panel title="Edit project" sub={started ? 'To move the end date, use Change date, so the change is kept in the history.' : 'Work has not started, so the agreed end can still change.'} onClose={onClose}>
      <form className="form" onSubmit={save} noValidate>
        <ProjectForm f={started ? { ...f, end: p.originalEnd } : f} setF={n => setF(started ? { ...n, end: f.end } : n)} errors={errors} amounts={p.amountsShown !== false && me.amounts !== 'hidden'} chooseManager={false} />
        <div className="actions"><button className="btn primary wide">Save changes</button><button type="button" className="btn wide" onClick={onClose}>Cancel</button></div>
      </form>
    </Panel>
  );
}

export type StageAction = 'pause' | 'resume' | 'cancel' | 'complete' | 'close' | 'archive' | 'unarchive' | 'handover';

/** What this person may do to the project's stage right now. */
export function stageActions(me: Parameters<typeof canManage>[0], p: Project): [StageAction, string][] {
  if (!canManage(me, p)) return [];
  const out: [StageAction, string][] = [];
  if (p.archived) return canArchive(me, p) ? [['unarchive', 'Bring back from the archive']] : [];
  if (p.stage === 'active') out.push(['complete', 'Mark as completed'], ['pause', 'Pause the project'], ['cancel', 'Cancel the project']);
  if (p.stage === 'paused') out.push(['resume', 'Resume the project'], ['cancel', 'Cancel the project']);
  if (p.stage === 'completed') out.push(['close', 'Close the project']);
  if (canArchive(me, p)) out.push(['archive', 'Archive the project']);
  if (canHandOver(me) && !['closed', 'cancelled'].includes(p.stage)) out.push(['handover', 'Hand over to another manager']);
  return out;
}

export function StagePanel({ p, action, onClose }: Common & { action: StageAction }) {
  const { me, people, today, update, tell } = useStore();
  const go = useNavigate();
  const [date, setDate] = useState(action === 'pause' ? addDays(today, 14) : today);
  const [text, setText] = useState('');
  const [to, setTo] = useState('');
  const [error, setError] = useState('');
  const open = p.milestones.filter(m => owed(m) > 0 && p.amountsShown !== false);
  const closing = closingLeft(p);
  const managers = people.filter(x => x.status !== 'removed' && x.id !== p.managerId && x.roles.some(r => ['Project manager', 'Admin', 'Owner'].includes(r)));

  const copy: Record<StageAction, { title: string; sub: string; button: string }> = {
    pause: { title: 'Pause the project', sub: 'Health stops counting while it is paused. Pick a day to look at it again.', button: 'Pause project' },
    resume: { title: 'Resume the project', sub: 'Work starts again. Check the planned end afterwards.', button: 'Resume project' },
    cancel: { title: 'Cancel the project', sub: 'It moves to Closed. Money already collected stays in the totals.', button: 'Cancel project' },
    complete: { title: 'Mark as completed', sub: 'Record the day the final work was delivered. The closure report is due a week later.', button: 'Mark as completed' },
    close: { title: 'Close the project', sub: 'Close it when the work is delivered and the paperwork is done.', button: 'Close project' },
    archive: { title: 'Archive the project', sub: 'It leaves your lists but stays in search and in the Archived tab. You can bring it back.', button: 'Archive project' },
    unarchive: { title: 'Bring back from the archive', sub: 'It returns to the Closed tab.', button: 'Bring it back' },
    handover: { title: 'Hand over to another manager', sub: 'The new manager sees the project at once and is told about it.', button: 'Hand over' },
  };

  function save(e: FormEvent) {
    e.preventDefault();
    const day = longDay(date, today);
    if (action === 'pause') {
      if (date <= today) return setError('Choose a review date after today.');
      update(p.id, x => ({ ...x, stage: 'paused', reviewOn: date }), `${p.name} paused`, `${me.name} paused the project until ${day}${text.trim() ? `: ${text.trim()}` : ''}`);
    } else if (action === 'resume') {
      update(p.id, x => ({ ...x, stage: 'active', reviewOn: undefined }), `${p.name} resumed`, `${me.name} resumed the project`);
    } else if (action === 'cancel') {
      if (!text.trim()) return setError('Say why it was cancelled. It helps when the client comes back.');
      update(p.id, x => ({ ...x, stage: 'cancelled', cancelReason: text.trim() }), `${p.name} cancelled`, `${me.name} cancelled the project: ${text.trim()}`);
    } else if (action === 'complete') {
      if (date > today) return setError('The delivery day cannot be in the future.');
      update(p.id, x => ({ ...x, stage: 'completed', actualEnd: date, reportsDue: x.documents?.some(d => d.closureReport) ? undefined : addDays(date, 7) }), `${p.name} marked as completed`, `${me.name} marked the project as completed on ${day}`);
    } else if (action === 'close') {
      update(p.id, x => ({ ...x, stage: 'closed' }), `${p.name} closed`, `${me.name} closed the project`);
    } else if (action === 'archive' || action === 'unarchive') {
      update(p.id, x => ({ ...x, archived: action === 'archive' }), action === 'archive' ? `${p.name} archived` : `${p.name} is back in Closed`, `${me.name} ${action === 'archive' ? 'archived' : 'brought back'} the project`);
      if (action === 'archive') go('/projects?tab=Closed');
    } else if (action === 'handover') {
      const next = people.find(x => x.id === to);
      if (!next) return setError('Choose the new project manager.');
      update(p.id, x => ({ ...x, managerId: next.id, team: x.team.filter(n => n !== next.name) }), `${p.name} handed over to ${next.name}`, `${me.name} handed the project over to ${next.name}${text.trim() ? `: ${text.trim()}` : ''}`);
      tell([next.id, p.managerId], `${p.name} is now managed by ${next.name}`, `/projects/${p.id}`);
    }
    onClose();
  }

  return (
    <Panel title={copy[action].title} sub={copy[action].sub} onClose={onClose}>
      <form className="form" onSubmit={save} noValidate>
        {action === 'pause' && <Field label="Look at it again on" error={error}><input type="date" min={addDays(today, 1)} value={date} onChange={e => { setDate(e.target.value); setError(''); }} /></Field>}
        {action === 'complete' && <Field label="Final work delivered on" error={error}><input type="date" max={today} min={p.start} value={date} onChange={e => { setDate(e.target.value); setError(''); }} /></Field>}
        {action === 'handover' && <Field label="New project manager" error={error}><select value={to} onChange={e => { setTo(e.target.value); setError(''); }}><option value="">Choose a person</option>{managers.map(m => <option key={m.id} value={m.id}>{m.name}</option>)}</select></Field>}
        {['pause', 'cancel', 'handover'].includes(action) && <Field label={action === 'cancel' ? 'Why was it cancelled?' : 'Note (optional)'} error={action === 'cancel' ? error : undefined}><textarea style={{ minHeight: 96 }} value={text} onChange={e => { setText(e.target.value); setError(''); }} /></Field>}
        {action === 'close' && <div className="note stack" style={{ gap: 6 }}>
          {open.length > 0 ? <p className="late">{open.length} {open.length === 1 ? 'payment is' : 'payments are'} still open. You can close the project, and Financials keeps showing what is owed.</p> : <p>Every payment is in.</p>}
          {closing.length > 0 ? <p>{closing.length} closing {closing.length === 1 ? 'check is' : 'checks are'} not ticked: {closing.map(c => c.text.toLowerCase()).join(', ')}. You can still close it.</p> : <p>The closing checks are done.</p>}
        </div>}
        {action === 'cancel' && <p className="note">Bookings for this project stay until a resource manager removes them.</p>}
        <div className="actions"><button className={`btn wide ${action === 'cancel' ? 'danger' : 'primary'}`}>{copy[action].button}</button><button type="button" className="btn wide" onClick={onClose}>Keep it as it is</button></div>
      </form>
    </Panel>
  );
}

export function ChecklistTab({ p, manage }: { p: Project; manage: boolean }) {
  const { me, today, update } = useStore();
  const list = p.checklist ?? [];
  if (!list.length) return <p className="sub">This project was made before checklists. New projects get one automatically.</p>;
  const toggle = (c: Check, done: boolean, notNeeded = false) => update(p.id, x => ({ ...x, checklist: (x.checklist ?? []).map(y => (y.id === c.id ? { ...y, done: done ? today : undefined, by: done ? me.name : undefined, notNeeded } : y)) }),
    notNeeded ? `"${c.text}" marked as not needed` : done ? `"${c.text}" ticked` : `"${c.text}" unticked`, done || notNeeded ? `${me.name} ${notNeeded ? 'marked as not needed' : 'ticked'}: ${c.text}` : undefined);
  return (
    <div className="stack" style={{ gap: 28 }}>{(['Before work starts', 'During the project', 'Closing'] as const).map(g => {
      const items = list.filter(c => c.group === g), left = items.filter(c => !c.done && !c.notNeeded).length;
      return (
        <section key={g} className="section"><h2>{g} <span className="sub" style={{ fontWeight: 400 }}>{left ? `${left} open` : 'All done'}</span></h2>
          <ul className="box">{items.map(c => <li key={c.id} className="check-row">
            <label className="check grow"><input type="checkbox" disabled={!manage || c.notNeeded} checked={!!c.done} onChange={e => toggle(c, e.target.checked)} />
              <span className={c.notNeeded ? 'sub' : ''}>{c.text}<br /><span className="sub small">{c.done ? `${c.by}, ${longDay(c.done, today)}` : c.notNeeded ? 'Not needed for this project' : 'Not done'}</span></span></label>
            {manage && !c.done && <button className="link" onClick={() => toggle(c, false, !c.notNeeded)}>{c.notNeeded ? 'Needed after all' : 'Not needed'}</button>}
          </li>)}</ul>
        </section>
      );
    })}</div>
  );
}

export function DocumentsTab({ p, canAdd }: { p: Project; canAdd: boolean }) {
  const { me, today, update, upload, openDoc } = useStore();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [report, setReport] = useState(false);
  const docs = p.documents ?? [];
  async function add(files: FileList | null) {
    if (!files?.length) return;
    setBusy(true);
    for (const file of Array.from(files)) {
      const d = await upload(p, file, report);
      if (d) update(p.id, x => ({
        ...x, documents: [d, ...(x.documents ?? [])],
        ...(report && { reportsDue: undefined, checklist: (x.checklist ?? []).map(c => (c.text === 'Closure report uploaded' ? { ...c, done: today, by: me.name } : c)) }),
      }), report ? 'Closure report uploaded' : `${file.name} uploaded`, `${me.name} uploaded ${report ? 'the closure report' : file.name}`);
    }
    setBusy(false);
    setReport(false);
    if (input.current) input.current.value = '';
  }
  const size = (n: number) => (n > 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);
  return (
    <div className="stack" style={{ gap: 20 }}>
      {canAdd && <div className="upload">
        <input ref={input} id="doc-file" type="file" className="sr" onChange={e => void add(e.target.files)} />
        <label htmlFor="doc-file" className="btn" aria-disabled={busy}><Icon name="upload" size={16} />{busy ? 'Uploading…' : 'Upload a file'}</label>
        {['completed', 'closed'].includes(p.stage) && <label className="switch"><input type="checkbox" checked={report} onChange={e => setReport(e.target.checked)} /><span>This is the closure report</span></label>}
        <span className="sub small">Up to 10 MB each. Contracts, briefs, reports.</span>
      </div>}
      {docs.length ? <ul className="box">{docs.map(d => <li key={d.id} className="milestone">
        <Icon name="file" /><span className="grow"><button className="strong link-plain" onClick={() => void openDoc(d)}>{d.name}</button>{d.closureReport && <span className="badge" style={{ marginLeft: 8 }}>Closure report</span>}<br /><span className="sub small">{size(d.size)}, {d.by}, {longDay(d.on, today)}</span></span>
      </li>)}</ul> : <p className="sub">No files yet.{canAdd ? ' Upload the contract or brief so the team can find it.' : ''}</p>}
    </div>
  );
}

export function TeamTab({ p, manage }: { p: Project; manage: boolean }) {
  const { me, people, bookings, today, update, tell } = useStore();
  const [adding, setAdding] = useState('');
  const manager = people.find(x => x.id === p.managerId);
  const booked = bookings.filter(b => b.projectId === p.id && b.status !== 'declined');
  const free = people.filter(x => x.status !== 'removed' && x.id !== p.managerId && !p.team.includes(x.name));
  const go = useNavigate();
  return (
    <div className="stack" style={{ gap: 20 }}>
      <ul className="box">
        {manager && <li className="milestone"><span className="avatar" aria-hidden="true">{manager.name.split(' ').map(w => w[0]).join('').slice(0, 2)}</span><span className="grow"><span className="strong">{manager.name}</span><br /><span className="sub small">Project manager</span></span></li>}
        {p.team.map(name => {
          const person = people.find(x => x.name === name), mine = booked.filter(b => b.personId === person?.id);
          return <li className="milestone" key={name}><span className="avatar" aria-hidden="true">{name.split(' ').map(w => w[0]).join('').slice(0, 2)}</span>
            <span className="grow"><span className="strong">{name}</span><br /><span className="sub small">{person?.jobTitle}{mine.length ? `, ${mine.map(b => `${b.hoursPerWeek} h a week until ${longDay(b.end, today)}${b.status === 'requested' ? ' (requested)' : ''}`).join('; ')}` : ', not booked yet'}</span></span>
            {manage && <button className="link" onClick={() => update(p.id, x => ({ ...x, team: x.team.filter(n => n !== name) }), `${name} removed from the team`, `${me.name} removed ${name} from the team`)}>Remove</button>}
          </li>;
        })}
      </ul>
      {manage && <div className="row" style={{ alignItems: 'flex-end' }}>
        <Field label="Add someone to the team"><select value={adding} onChange={e => setAdding(e.target.value)}><option value="">Choose a person</option>{free.map(x => <option key={x.id} value={x.name}>{x.name}, {x.jobTitle}</option>)}</select></Field>
        <button className="btn" disabled={!adding} onClick={() => { const who = people.find(x => x.name === adding); update(p.id, x => ({ ...x, team: [...x.team, adding] }), `${adding} added to the team`, `${me.name} added ${adding} to the team`); if (who) tell([who.id], `${me.name} added you to ${p.name}`, `/projects/${p.id}`); setAdding(''); }}>Add</button>
        <button className="btn" onClick={() => go(`/resources?book=${p.id}`)}>{plansResources(me) ? 'Book someone' : 'Ask for a person'}</button>
      </div>}
    </div>
  );
}

export function InvoicePanel({ p, m, onClose }: Common & { m: Milestone }) {
  const { me, today, update } = useStore();
  const [sentOn, setSent] = useState(today);
  const [dueOn, setDue] = useState(addDays(today, 14));
  const [number, setNumber] = useState('');
  const [error, setError] = useState('');
  if (!canRecordMoney(me, p)) return null;
  function save(e: FormEvent) {
    e.preventDefault();
    if (dueOn < sentOn) return setError('The payment due date must be on or after the day it was sent.');
    update(p.id, x => ({ ...x, milestones: x.milestones.map(y => (y.id === m.id ? { ...y, invoice: { sentOn, dueOn, ...(number.trim() && { number: number.trim() }) } } : y)) }), `Invoice for ${m.name} recorded`, `${me.name} sent the invoice for ${m.name}, due ${longDay(dueOn, today)}`, true);
    onClose();
  }
  return (
    <Panel title="Record the invoice" sub={`${m.name}, ${p.client}`} onClose={onClose}>
      <form className="form" onSubmit={save} noValidate>
        <Field label="Sent on"><input type="date" max={today} value={sentOn} onChange={e => setSent(e.target.value || today)} /></Field>
        <Field label="Payment due" error={error}><input type="date" min={sentOn} value={dueOn} onChange={e => { setDue(e.target.value); setError(''); }} /></Field>
        <Field label="Invoice number (optional)"><input value={number} onChange={e => setNumber(e.target.value)} /></Field>
        <div className="actions"><button className="btn primary wide">Save invoice</button><button type="button" className="btn wide" onClick={onClose}>Cancel</button></div>
      </form>
    </Panel>
  );
}

/** Book a person (planners) or ask for one (project managers). */
export function BookingPanel({ projectId, personId, onClose }: { projectId?: string; personId?: string; onClose: () => void }) {
  const { me, people, projects, bookings, timeOff, today, org, put, tell } = useStore();
  const planner = plansResources(me);
  const [pid, setPid] = useState(projectId ?? '');
  const p = projects.find(x => x.id === pid);
  const [who, setWho] = useState(personId ?? '');
  const [role, setRole] = useState(org.lists.bookingRoles[0] ?? 'Designer');
  const [start, setStart] = useState(p && p.start > today ? p.start : today);
  const [end, setEnd] = useState(p?.plannedEnd ?? addDays(today, 28));
  const [hours, setHours] = useState('20');
  const [tried, setTried] = useState(false);
  const person = people.find(x => x.id === who);
  const h = Number(hours);
  const errors = { pid: !pid ? 'Choose the project.' : '', who: !who ? 'Choose the person.' : '', end: end < start ? 'The end must be on or after the start.' : '', hours: !(h >= 1 && h <= 80) ? 'Enter 1 to 80 hours a week.' : '' };
  const clash = person && !errors.end && h > 0 ? wouldClash(person, bookings, timeOff, { start, end, hoursPerWeek: h }) : [];
  const mine = projects.filter(x => x.stage === 'active' && (planner || canManage(me, x)));
  function save(e: FormEvent) {
    e.preventDefault();
    setTried(true);
    if (Object.values(errors).some(Boolean)) return;
    const b: Booking = { id: newId(), personId: who, projectId: pid, role, start, end, hoursPerWeek: h, status: planner ? 'confirmed' : 'requested', ...(!planner && { requestedBy: me.id }) };
    void put('booking', b, planner ? `${person!.name} booked on ${p!.name}` : `Request sent for ${person!.name}`).then(ok => {
      if (!ok) return;
      if (planner) tell([who, p!.managerId], `${person!.name} is booked on ${p!.name} from ${longDay(start, today)}`, `/projects/${pid}`);
      else tell(people.filter(x => x.roles.includes('Resource manager')).map(x => x.id), `${me.name} asked for ${person!.name} on ${p!.name}`, '/resources?tab=Requests');
    });
    onClose();
  }
  return (
    <Panel title={planner ? 'Book a person' : 'Ask for a person'} sub={planner ? 'The person and the project manager are told.' : 'A resource manager confirms or declines your request.'} onClose={onClose}>
      <form className="form" onSubmit={save} noValidate>
        <Field label="Project" error={tried ? errors.pid : ''}><select value={pid} onChange={e => setPid(e.target.value)}><option value="">Choose a project</option>{mine.map(x => <option key={x.id} value={x.id}>{x.name}, {x.client}</option>)}</select></Field>
        <Field label="Person" error={tried ? errors.who : ''}><select value={who} onChange={e => setWho(e.target.value)}><option value="">Choose a person</option>{people.filter(x => x.status !== 'removed').map(x => <option key={x.id} value={x.id}>{x.name}, {x.jobTitle}</option>)}</select></Field>
        <Field label="Role on the project"><select value={role} onChange={e => setRole(e.target.value)}>{org.lists.bookingRoles.map(r => <option key={r}>{r}</option>)}</select></Field>
        <div className="grid2"><Field label="From"><input type="date" value={start} onChange={e => setStart(e.target.value || today)} /></Field><Field label="Until" error={tried ? errors.end : errors.end && end ? errors.end : ''}><input type="date" min={start} value={end} onChange={e => setEnd(e.target.value)} /></Field></div>
        <Field label="Hours a week" error={tried ? errors.hours : ''}><input inputMode="numeric" value={hours} onChange={e => setHours(e.target.value)} /></Field>
        {clash.length > 0 && <p className="note late" role="status">{person!.name} would be booked for {clash[0].booked} of {clash[0].capacity} hours in the week of {longDay(clash[0].week, today)}{clash.length > 1 ? `, and ${clash.length - 1} more ${clash.length === 2 ? 'week' : 'weeks'}` : ''}. You can still {planner ? 'book' : 'ask'}.</p>}
        <div className="actions"><button className="btn primary wide">{planner ? 'Book' : 'Send request'}</button><button type="button" className="btn wide" onClick={onClose}>Cancel</button></div>
      </form>
    </Panel>
  );
}
