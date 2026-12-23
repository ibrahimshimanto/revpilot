import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import type { Milestone, Project } from '../lib/types';
import { newId, useStore } from '../data/store';
import { has, seesPortfolio } from '../lib/access';
import { addDays, daysBetween } from '../lib/dates';
import { newChecklist } from '../lib/checklist';
import { money } from '../lib/money';
import { Field } from '../components/ui';
import { Icon } from '../components/icons';
import { lines, listsOf, safeUrl } from '../lib/details';

const CURRENCIES = ['USD', 'BDT', 'EUR', 'GBP', 'AUD', 'CAD', 'SGD', 'AED', 'INR'];
type Draft = { id: string; name: string; due: string; amount: string };
type LinkDraft = { id: string; name: string; url: string };

export interface ProjectFields {
  name: string; client: string; contact: string; contactEmail: string; type: string; currency: string;
  start: string; end: string; managerId: string; team: string[]; milestones: Draft[];
  industry: string; platforms: string[]; summary: string; inScope: string; outScope: string; links: LinkDraft[];
}

export const NO_DETAILS = { industry: '', platforms: [] as string[], summary: '', inScope: '', outScope: '', links: [] as LinkDraft[] };

export function fieldsOf(p: Project): ProjectFields {
  return { name: p.name, client: p.client, contact: p.contact, contactEmail: p.contactEmail ?? '', type: p.type ?? '', currency: p.currency, start: p.start, end: p.plannedEnd ?? p.originalEnd, managerId: p.managerId, team: p.team, milestones: p.milestones.map(m => ({ id: m.id, name: m.name, due: m.due, amount: String(m.amount) })),
    industry: p.industry ?? '', platforms: p.platforms ?? [], summary: p.summary ?? '', inScope: (p.inScope ?? []).join('\n'), outScope: (p.outScope ?? []).join('\n'), links: (p.links ?? []).map(l => ({ ...l })) };
}

export function check(f: ProjectFields, editing: boolean) {
  const e: Partial<Record<keyof ProjectFields | `m${number}` | `l${number}`, string>> = {};
  if (!f.name.trim()) e.name = 'Give the project a name.';
  if (!f.client.trim()) e.client = 'Add the client company.';
  if (f.contactEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.contactEmail.trim())) e.contactEmail = 'Check the email address, for example lena@harbor.com.';
  if (!f.start) e.start = 'Choose the start date.';
  if (!f.end) e.end = 'Choose the date you agreed to finish.';
  else if (f.start && f.end < f.start) e.end = 'The end date must be on or after the start date.';
  f.milestones.forEach((m, i) => {
    if (!m.name.trim()) e[`m${i}`] = 'Name this milestone, or remove it.';
    else if (!m.due) e[`m${i}`] = 'Choose a due date.';
    else if (m.amount && !(Number(m.amount.replace(/[^0-9.]/g, '')) >= 0)) e[`m${i}`] = 'Enter the amount as a number.';
  });
  f.links.forEach((l, i) => {
    if (!l.url.trim()) { if (l.name.trim()) e[`l${i}`] = 'Add the address, or remove this link.'; }
    else if (!safeUrl(l.url)) e[`l${i}`] = 'Use a web address, for example figma.com/design/…';
  });
  void editing;
  return e;
}

export function ProjectForm({ f, setF, errors, amounts, chooseManager }: { f: ProjectFields; setF: (f: ProjectFields) => void; errors: ReturnType<typeof check>; amounts: boolean; chooseManager: boolean }) {
  const { people, org } = useStore();
  const lists = listsOf(org);
  // Keep a choice that was removed from the list, so editing an older project doesn't drop it.
  const industries = f.industry && !lists.industries.includes(f.industry) ? [...lists.industries, f.industry] : lists.industries;
  const platforms = [...lists.platforms, ...f.platforms.filter(x => !lists.platforms.includes(x))];
  const setLink = (id: string, k: 'name' | 'url', v: string) => set('links', f.links.map(l => (l.id === id ? { ...l, [k]: v } : l)));
  const managers = people.filter(p => p.status !== 'removed' && p.roles.some(r => r === 'Project manager' || r === 'Owner' || r === 'Admin'));
  const team = people.filter(p => p.status !== 'removed' && p.id !== f.managerId);
  const set = <K extends keyof ProjectFields>(k: K, v: ProjectFields[K]) => setF({ ...f, [k]: v });
  const total = f.milestones.reduce((s, m) => s + (Number(m.amount.replace(/[^0-9.]/g, '')) || 0), 0);
  return (
    <div className="form" style={{ gap: 28 }}>
      <fieldset className="form fieldset"><legend className="h-panel">Project</legend>
        <Field label="Project name" error={errors.name}><input value={f.name} onChange={e => set('name', e.target.value)} placeholder="For example: Booking app redesign" /></Field>
        <div className="grid2">
          <Field label="Client company" error={errors.client}><input value={f.client} onChange={e => set('client', e.target.value)} /></Field>
          <Field label="Client contact"><input value={f.contact} onChange={e => set('contact', e.target.value)} placeholder="Name of the person who approves work" /></Field>
          <Field label="Contact email" error={errors.contactEmail}><input type="email" value={f.contactEmail} onChange={e => set('contactEmail', e.target.value)} /></Field>
        </div>
      </fieldset>
      <fieldset className="form fieldset"><legend className="h-panel">About the project</legend>
        <p className="sub small" style={{ marginTop: -8 }}>Optional. Everyone on the project can see this, so it never holds amounts.</p>
        <div className="grid2">
          <Field label="Industry"><select value={f.industry} onChange={e => set('industry', e.target.value)}><option value="">Choose an industry</option>{industries.map(t => <option key={t}>{t}</option>)}</select></Field>
          <Field label="Type of project"><select value={f.type} onChange={e => set('type', e.target.value)}><option value="">Choose a type</option>{org.lists.projectTypes.map(t => <option key={t}>{t}</option>)}</select></Field>
        </div>
        <div className="field"><span className="label" id="platforms-label">Platforms</span>
          <div className="chips" role="group" aria-labelledby="platforms-label">{platforms.map(x => { const on = f.platforms.includes(x); return <button type="button" key={x} className="pick" aria-pressed={on} onClick={() => set('platforms', on ? f.platforms.filter(y => y !== x) : [...f.platforms, x])}>{on && <Icon name="check" size={14} />}{x}</button>; })}</div>
        </div>
        <Field label="Summary"><textarea rows={3} maxLength={600} value={f.summary} onChange={e => set('summary', e.target.value)} placeholder="What the project is for, in a sentence or two" /></Field>
        <div className="grid2">
          <Field label="In scope" hint="One item per line"><textarea rows={4} maxLength={2000} value={f.inScope} onChange={e => set('inScope', e.target.value)} placeholder={'Research\nCore screens'} /></Field>
          <Field label="Not in scope" hint="One item per line. It helps when the client asks for extra work."><textarea rows={4} maxLength={2000} value={f.outScope} onChange={e => set('outScope', e.target.value)} placeholder={'Development'} /></Field>
        </div>
        <div className="field"><span className="label" id="links-label">Links</span>
          <div className="stack" style={{ gap: 8 }} role="group" aria-labelledby="links-label">
            {f.links.map((l, i) => (
              <div key={l.id} className="link-edit">
                <Field label={`Link ${i + 1} name`} hideLabel><input value={l.name} maxLength={60} onChange={e => setLink(l.id, 'name', e.target.value)} placeholder="Name, for example Figma file" /></Field>
                <Field label={`Link ${i + 1} address`} hideLabel error={errors[`l${i}`]}><input inputMode="url" value={l.url} maxLength={500} onChange={e => setLink(l.id, 'url', e.target.value)} placeholder="Address, for example figma.com/design/…" /></Field>
                <button type="button" className="icon-btn" aria-label={`Remove link ${i + 1}`} onClick={() => set('links', f.links.filter(x => x.id !== l.id))}><Icon name="x" /></button>
              </div>
            ))}
            {f.links.length < 10 && <div><button type="button" className="btn" onClick={() => set('links', [...f.links, { id: newId(), name: '', url: '' }])}><Icon name="plus" size={16} />Add a link</button></div>}
          </div>
        </div>
      </fieldset>
      <fieldset className="form fieldset"><legend className="h-panel">Dates</legend>
        <div className="grid2">
          <Field label="Start" error={errors.start}><input type="date" value={f.start} onChange={e => set('start', e.target.value)} /></Field>
          <Field label="Agreed end" error={errors.end}><input type="date" value={f.end} min={f.start} onChange={e => set('end', e.target.value)} /></Field>
        </div>
        <p className="sub small">The agreed end is kept as the first end date. If it moves later, both dates show.</p>
      </fieldset>
      <fieldset className="form fieldset"><legend className="h-panel">People</legend>
        {chooseManager && <Field label="Project manager"><select value={f.managerId} onChange={e => setF({ ...f, managerId: e.target.value, team: f.team.filter(n => n !== people.find(p => p.id === e.target.value)?.name) })}>{managers.map(m => <option key={m.id} value={m.id}>{m.name}</option>)}</select></Field>}
        <div className="field"><span className="label" id="team-label">Team</span>
          <div className="checks" role="group" aria-labelledby="team-label">{team.map(p => <label key={p.id} className="check"><input type="checkbox" checked={f.team.includes(p.name)} onChange={e => set('team', e.target.checked ? [...f.team, p.name] : f.team.filter(n => n !== p.name))} /><span>{p.name}<br /><span className="sub small">{p.jobTitle}</span></span></label>)}</div>
        </div>
      </fieldset>
      <fieldset className="form fieldset"><legend className="h-panel">Milestones</legend>
        {amounts && <div className="row" style={{ maxWidth: 240 }}><Field label="Currency"><select value={f.currency} onChange={e => set('currency', e.target.value)}>{[...new Set([org.currency, ...CURRENCIES])].map(c => <option key={c}>{c}</option>)}</select></Field></div>}
        {f.milestones.map((m, i) => (
          <div key={m.id} className="milestone-edit">
            <Field label={`Milestone ${i + 1}`} error={errors[`m${i}`]}><input value={m.name} onChange={e => set('milestones', f.milestones.map(x => (x.id === m.id ? { ...x, name: e.target.value } : x)))} placeholder="For example: Wireframes" /></Field>
            <Field label="Due"><input type="date" value={m.due} min={f.start} onChange={e => set('milestones', f.milestones.map(x => (x.id === m.id ? { ...x, due: e.target.value } : x)))} /></Field>
            {amounts && <Field label={`Amount (${f.currency})`}><input inputMode="decimal" value={m.amount} onChange={e => set('milestones', f.milestones.map(x => (x.id === m.id ? { ...x, amount: e.target.value } : x)))} /></Field>}
            <button type="button" className="icon-btn" style={{ alignSelf: 'end', margin: '0 0 4px' }} aria-label={`Remove milestone ${i + 1}`} onClick={() => set('milestones', f.milestones.filter(x => x.id !== m.id))}><Icon name="x" /></button>
          </div>
        ))}
        <div className="between">
          <button type="button" className="btn" onClick={() => set('milestones', [...f.milestones, { id: newId(), name: '', due: f.end || f.start, amount: '' }])}><Icon name="plus" size={16} />Add a milestone</button>
          {amounts && <span className="strong num">Project value {money(total, f.currency)}</span>}
        </div>
      </fieldset>
    </div>
  );
}

/** Turns the form into a project, keeping everything the form does not show. */
export function applyFields(base: Project, f: ProjectFields): Project {
  const milestones: Milestone[] = f.milestones.map(d => {
    const was = base.milestones.find(m => m.id === d.id);
    const amount = base.amountsShown === false && was ? was.amount : Math.round((Number(d.amount.replace(/[^0-9.]/g, '')) || 0) * 100) / 100;
    return { ...(was ?? { approved: false, payments: [] }), id: d.id, name: d.name.trim(), due: d.due, amount };
  });
  return {
    ...base, ...detailsOf(f), name: f.name.trim(), client: f.client.trim(), contact: f.contact.trim(), contactEmail: f.contactEmail.trim() || undefined, type: f.type || undefined, currency: f.currency,
    start: f.start, managerId: f.managerId, team: f.team, milestones,
    value: base.amountsShown === false ? base.value : milestones.reduce((s, m) => s + m.amount, 0),
  };
}

/** The "About this project" part of the form, ready to save. Empty values are left out. */
export function detailsOf(f: ProjectFields): Pick<Project, 'industry' | 'platforms' | 'summary' | 'inScope' | 'outScope' | 'links'> {
  const links = f.links.flatMap(l => { const url = safeUrl(l.url); return url ? [{ id: l.id, name: l.name.trim() || new URL(url).hostname, url }] : []; });
  return {
    industry: f.industry || undefined,
    platforms: f.platforms.length ? f.platforms : undefined,
    summary: f.summary.trim() || undefined,
    inScope: lines(f.inScope).length ? lines(f.inScope) : undefined,
    outScope: lines(f.outScope).length ? lines(f.outScope) : undefined,
    links: links.length ? links : undefined,
  };
}

export function NewProject() {
  const { me, people, projects, today, org, createProject, tell } = useStore();
  const go = useNavigate();
  const pickManager = seesPortfolio(me);
  const [f, setF] = useState<ProjectFields>({ name: '', client: '', contact: '', contactEmail: '', type: '', currency: org.currency, start: today, end: addDays(today, 56), managerId: has(me, 'Project manager') && !pickManager ? me.id : (people.find(p => p.roles.includes('Project manager'))?.id ?? me.id), team: [], milestones: [{ id: newId(), name: '', due: addDays(today, 56), amount: '' }], ...NO_DETAILS });
  const [tried, setTried] = useState(false);
  const [busy, setBusy] = useState(false);
  const errors = tried ? check(f, false) : {};
  const amounts = me.amounts !== 'hidden';

  function copyFrom(id: string) {
    const src = projects.find(p => p.id === id);
    if (!src) return;
    const shift = daysBetween(src.start, f.start);
    setF({ ...f, type: src.type ?? '', industry: src.industry ?? f.industry, platforms: src.platforms ?? f.platforms, currency: src.currency, team: src.team, end: addDays(src.originalEnd, shift),
      milestones: src.milestones.map(m => ({ id: newId(), name: m.name, due: addDays(m.due, shift), amount: src.amountsShown === false ? '' : String(m.amount) })) });
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    setTried(true);
    if (Object.keys(check(f, false)).length) { document.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus(); return; }
    setBusy(true);
    const base: Project = { id: newId(), name: '', client: '', contact: '', managerId: me.id, team: [], stage: 'active', start: f.start, originalEnd: f.end, plannedEnd: f.end, dateChanges: [], currency: f.currency, value: 0, milestones: [], blockers: [], onboardingLeft: 0, activity: [{ on: today, text: `${me.name} created the project` }], checklist: newChecklist(today, me.name, ['Contract signed', 'Upfront invoice sent', 'Kickoff call held', 'Shared folder set up', 'Team booked', 'Client contacts added']), notes: [], documents: [], version: 0, ...(!amounts && { amountsShown: false }) };
    const p = applyFields(base, f);
    const ok = await createProject(p, `${p.name} created`);
    setBusy(false);
    if (!ok) return;
    tell(people.filter(x => p.team.includes(x.name) || (x.id === p.managerId && x.id !== me.id)).map(x => x.id), `${me.name} added you to ${p.name}`, `/projects/${p.id}`);
    go(`/projects/${p.id}`);
  }

  return (
    <div className="surface"><form className="page" style={{ maxWidth: 820 }} onSubmit={submit} noValidate>
      <div className="stack" style={{ gap: 6 }}><Link className="link" to="/projects"><span aria-hidden="true">‹ </span>Projects</Link><h1>New project</h1><p className="sub">You can change all of this later.</p></div>
      {projects.length > 0 && <div style={{ maxWidth: 420 }}><Field label="Copy from an earlier project (optional)"><select defaultValue="" onChange={e => copyFrom(e.target.value)}><option value="">Start empty</option>{projects.map(p => <option key={p.id} value={p.id}>{p.name}, {p.client}</option>)}</select></Field>
        <p className="sub small" style={{ marginTop: 6 }}>Copies the milestones, team, type, industry, platforms and currency. Dates move to fit your start date.</p></div>}
      <ProjectForm f={f} setF={setF} errors={errors} amounts={amounts} chooseManager={pickManager} />
      {tried && Object.keys(errors).length > 0 && <p className="late" role="alert">Fix the {Object.keys(errors).length === 1 ? 'field' : `${Object.keys(errors).length} fields`} marked above.</p>}
      <div className="row"><button className="btn primary" disabled={busy}>{busy ? 'Creating…' : 'Create project'}</button><Link className="btn" to="/projects">Cancel</Link></div>
    </form></div>
  );
}
