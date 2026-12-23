import { useEffect, useRef, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import type { Milestone, Project } from '../lib/types';
import { useStore } from '../data/store';
import { canManage, canRecordMoney, canSeeAmounts } from '../lib/access';
import { healthOf, nextStep, reasons } from '../lib/health';
import { days, daysBetween, longDay } from '../lib/dates';
import { onboardingLeft } from '../lib/checklist';
import { collected, daysLate, lateAmount, money, owed, paid } from '../lib/money';
import { PaymentLate, Status, Tabs } from '../components/ui';
import { Icon } from '../components/icons';
import { Timeline } from '../components/Timeline';
import { BlockerPanel, DatePanel, MilestonePanel, NewBlockerPanel } from '../components/panels';
import { EmailPanel, NotePanel } from '../components/ai';
import { ChecklistTab, DocumentsTab, EditPanel, InvoicePanel, StagePanel, TeamTab, stageActions, type StageAction } from '../components/manage';
import { NotFound } from './Other';
import { hasDetails, safeUrl, shortUrl } from '../lib/details';

type Tab = 'Overview' | 'Checklist' | 'Documents' | 'Team' | 'Activity';

export function ProjectPage() {
  const { id } = useParams();
  const { me, people, projects, today, readOnly } = useStore();
  const [params, setParams] = useSearchParams();
  const tab = (params.get('tab') as Tab) || 'Overview';
  const [menu, setMenu] = useState(false);
  const p = projects.find(x => x.id === id);
  if (!p) return <NotFound />;

  const [kind, key] = (params.get('open') ?? '').split(/:(.*)/);
  const open = (v: string) => { const n = new URLSearchParams(params); v ? n.set('open', v) : n.delete('open'); setParams(n, { replace: true }); setMenu(false); };
  const setTab = (t: Tab) => { const n = new URLSearchParams(); if (t !== 'Overview') n.set('tab', t); setParams(n, { replace: true }); };
  const close = () => open('');
  const manage = canManage(me, p) && !readOnly && !p.archived;
  const amounts = canSeeAmounts(me, p);
  const moneyRights = canRecordMoney(me, p) && !readOnly;
  const list = reasons(p, today);
  const actions = readOnly ? [] : stageActions(me, p);
  const milestone = kind === 'milestone' ? p.milestones.find(m => m.id === key) : undefined;
  const blocker = kind === 'blocker' ? p.blockers.find(b => b.id === key) : undefined;
  const panel =
    milestone ? <MilestonePanel key={key} p={p} m={milestone} amounts={amounts} manage={manage} money={moneyRights} onClose={close} />
    : kind === 'invoice' && p.milestones.some(m => m.id === key) ? <InvoicePanel p={p} m={p.milestones.find(m => m.id === key)!} onClose={close} />
    : blocker ? <BlockerPanel p={p} b={blocker} manage={!readOnly && (manage || blocker.owner === me.name)} onClose={close} />
    : kind === 'new-blocker' && !readOnly ? <NewBlockerPanel p={p} onClose={close} />
    : kind === 'date' ? <DatePanel p={p} manage={manage} onClose={close} />
    : kind === 'note' && manage ? <NotePanel p={p} onClose={close} />
    : kind === 'email' && manage ? <EmailPanel p={p} onClose={close} />
    : kind === 'edit' && manage ? <EditPanel p={p} onClose={close} />
    : kind === 'stage' && actions.some(([a]) => a === key) ? <StagePanel key={key} p={p} action={key as StageAction} onClose={close} /> : null;
  const target = (r: (typeof list)[number]) => r.milestoneId ? `milestone:${r.milestoneId}` : r.blockerId ? `blocker:${r.blockerId}` : r.kind === 'delivery' || r.kind === 'moved' ? 'date' : '';
  const goTab = (r: (typeof list)[number]) => r.kind === 'onboarding' ? 'Checklist' : r.kind === 'reports' ? 'Documents' : r.kind === 'staffing' ? 'Team' : null;
  const left = onboardingLeft(p);
  const tabs: { id: Tab; count?: number }[] = [{ id: 'Overview' }, { id: 'Checklist', ...(left > 0 && { count: left }) }, { id: 'Documents', ...((p.documents?.length ?? 0) > 0 && { count: p.documents!.length }) }, { id: 'Team' }, { id: 'Activity' }];

  return (
    <div className={`surface ${panel ? 'with-panel' : ''}`}>
      <div className="page" style={{ paddingTop: 32 }}>
        {p.archived && <div className="note row"><Icon name="folder" size={16} /><span className="grow">This project is archived. It stays here for reference.</span>{actions.length > 0 && <button className="link" onClick={() => open('stage:unarchive')}>Bring it back</button>}</div>}
        <header className="between wrap" style={{ alignItems: 'flex-start', flexWrap: 'wrap' }}>
          <div className="stack" style={{ gap: 4, flex: '1 1 380px' }}>
            <div className="row" style={{ flexWrap: 'wrap' }}><h1>{p.name}</h1><Status health={healthOf(p, today)} />{amounts && lateAmount(p, today) > 0 && <PaymentLate />}</div>
            <p className="sub">{p.client}{p.managerId !== me.id && `, managed by ${people.find(x => x.id === p.managerId)?.name ?? 'someone else'}`}{p.stage === 'cancelled' && p.cancelReason ? `. Cancelled: ${p.cancelReason}` : ''}</p>
          </div>
          {!readOnly && !p.archived && <div className="row" style={{ flexWrap: 'wrap' }}>
            <button className="btn" onClick={() => open('new-blocker')}>Report a blocker</button>
            {manage && p.stage === 'active' && <button className="btn" onClick={() => open('date')}>Change date</button>}
            {manage && <button className="btn" onClick={() => open('note')}>Write a note</button>}
            {manage && <button className="btn" onClick={() => open('email')}>Email the client</button>}
            {(manage || actions.length > 0) && <More open={menu} setOpen={setMenu} items={[...(manage ? [['edit', 'Edit project details'] as [string, string]] : []), ...actions.map(([a, label]) => [`stage:${a}`, label] as [string, string])]} onPick={open} />}
          </div>}
        </header>
        <Tabs label="Project" value={tab} onChange={setTab} items={tabs} />

        {tab === 'Overview' && <>
          <section className="reasons" aria-label="What needs attention">
            {list.length ? list.map((r, i) => {
              const to = target(r), t = goTab(r);
              const body = <><Icon name={r.kind === 'blocker' ? 'clock' : 'alert'} size={16} className={r.level === 'off' ? 'off' : 'risk'} /><span className="grow"><span className="strong">{r.title}</span><br /><span className="sub small">{r.why}</span></span></>;
              return to ? <button className="reason" key={i} onClick={() => open(to)}>{body}<Icon name="right" size={16} /></button> : t ? <button className="reason" key={i} onClick={() => setTab(t)}>{body}<Icon name="right" size={16} /></button> : <div className="reason" key={i}>{body}</div>;
            }) : <div className="reason"><Icon name="check" size={16} /><span className="grow"><span className="strong">Nothing is late or blocked</span><br /><span className="sub small">Next: {nextStep(p, today)}</span></span></div>}
          </section>
          <Timeline p={p} />
          <section className="section" style={{ gap: 10 }}>
            <div className="between"><h2>Milestones</h2>{amounts && <span className="sub small num">{money(collected(p), p.currency)}{p.value > 0 && ` of ${money(p.value, p.currency)}`} collected</span>}</div>
            {p.milestones.length ? <div className="box">{p.milestones.map(m => <MilestoneRow key={m.id} p={p} m={m} amounts={amounts} open={milestone?.id === m.id} onOpen={() => open(`milestone:${m.id}`)} />)}</div> : <p className="sub">No milestones yet.{manage && <> <button className="link" onClick={() => open('edit')}>Add milestones</button></>}</p>}
          </section>
          <About p={p} onEdit={manage ? () => open('edit') : undefined} />
        </>}
        {tab === 'Checklist' && <ChecklistTab p={p} manage={manage} />}
        {tab === 'Documents' && <DocumentsTab p={p} canAdd={!readOnly && !p.archived} />}
        {tab === 'Team' && <TeamTab p={p} manage={manage} />}
        {tab === 'Activity' && <>
          {!!p.notes?.length && <section className="section" style={{ gap: 12 }}><h2>Notes</h2>{p.notes.map(n => <article className="note" key={n.id}><p className="sub small" style={{ marginBottom: 6 }}>{n.kind}, {n.by}, {longDay(n.on, today)}{n.ai && ', drafted with AI'}</p><p style={{ whiteSpace: 'pre-wrap' }}>{n.text}</p></article>)}</section>}
          {p.activity.length ? <ul className="history" style={{ gap: 14 }}>{p.activity.filter(a => amounts || !a.money).map((a, i) => <li key={i} style={{ gridTemplateColumns: '110px 1fr' }}><span className="sub">{longDay(a.on, today)}</span><span>{a.text}</span></li>)}</ul> : <p className="sub">Nothing recorded yet.</p>}
        </>}
        <p className="sub small"><Link className="link" to="/projects">Back to projects</Link></p>
      </div>
      {panel}
    </div>
  );
}

function More({ open, setOpen, items, onPick }: { open: boolean; setOpen: (v: boolean) => void; items: [string, string][]; onPick: (v: string) => void }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const away = (e: MouseEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    addEventListener('mousedown', away); addEventListener('keydown', esc);
    box.current?.querySelector<HTMLElement>('[role="menuitem"]')?.focus();
    return () => { removeEventListener('mousedown', away); removeEventListener('keydown', esc); };
  }, [open, setOpen]);
  if (!items.length) return null;
  return (
    <div className="menu" ref={box}>
      <button className="btn" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen(!open)} aria-label="More actions"><Icon name="more" size={16} /></button>
      {open && <div className="popover" role="menu" style={{ left: 'auto', right: 0 }} onKeyDown={e => {
        const all = [...(box.current?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? [])], i = all.indexOf(document.activeElement as HTMLElement);
        if (e.key === 'ArrowDown') { e.preventDefault(); all[(i + 1) % all.length]?.focus(); }
        if (e.key === 'ArrowUp') { e.preventDefault(); all[(i - 1 + all.length) % all.length]?.focus(); }
      }}>
        {items.map(([v, label]) => <button key={v} role="menuitem" className={`menu-item ${/cancel/i.test(label) ? 'late' : ''}`} onClick={() => onPick(v)}>{label}</button>)}
      </div>}
    </div>
  );
}

function MilestoneRow({ p, m, amounts, open, onOpen }: { p: Project; m: Milestone; amounts: boolean; open: boolean; onOpen: () => void }) {
  const { today } = useStore();
  const late = daysLate(m, today);
  const delivery = m.approved ? (m.approvedOn ? `Approved ${longDay(m.approvedOn, today)}` : 'Approved') : m.sentOn ? 'Waiting for client' : m.due < today && p.stage === 'active' ? `${days(daysBetween(m.due, today))} late` : `Due ${longDay(m.due, today)}`;
  const pay = owed(m) === 0 ? 'Paid' : late ? `${money(owed(m), p.currency)} late` : m.invoice ? (m.invoice.dueOn ? `Payment due ${longDay(m.invoice.dueOn, today)}` : 'Invoice sent') : paid(m) ? `${money(owed(m), p.currency)} left` : m.approved ? 'Not invoiced' : 'After approval';
  return (
    <button className="milestone" aria-expanded={open} onClick={onOpen}>
      <span className="grow"><span className="strong">{m.name[0].toUpperCase() + m.name.slice(1)}</span><br /><span className="sub small">{delivery}</span></span>
      {amounts && <span className="right"><span className="strong num">{money(m.amount, p.currency)}</span><br /><span className={`small num ${late ? 'late' : 'sub'}`}>{pay}</span></span>}
      <Icon name="right" size={16} />
    </button>
  );
}

/** What the project is: client, industry, platforms, summary, scope and links. Never amounts. */
function About({ p, onEdit }: { p: Project; onEdit?: () => void }) {
  const filled = hasDetails(p);
  const links = (p.links ?? []).flatMap(l => { const url = safeUrl(l.url); return url ? [{ ...l, url }] : []; });
  return (
    <section className="section" style={{ gap: 10 }} aria-labelledby="about-title">
      <div className="between"><h2 id="about-title">About this project</h2>{onEdit && filled && <button className="link" onClick={onEdit}>Edit details</button>}</div>
      {filled ? <dl className="box about">
        <div><dt>Client</dt><dd>{p.client}{(p.contact || p.contactEmail) && <><br /><span className="sub small">{[p.contact, p.contactEmail].filter(Boolean).join(', ')}</span></>}</dd></div>
        {p.industry && <div><dt>Industry</dt><dd>{p.industry}</dd></div>}
        {!!p.platforms?.length && <div><dt>Platforms</dt><dd><ul className="tags">{p.platforms.map(x => <li key={x} className="tag">{x}</li>)}</ul></dd></div>}
        {p.type && <div><dt>Type of project</dt><dd>{p.type}</dd></div>}
        {p.summary && <div><dt>Summary</dt><dd className="summary">{p.summary}</dd></div>}
        {(!!p.inScope?.length || !!p.outScope?.length) && <div><dt>Scope</dt><dd className="scope">
          <div><span className="sub small strong">In scope</span>{p.inScope?.length ? <ul>{p.inScope.map((x, i) => <li key={i}><Icon name="check" size={14} className="on" />{x}</li>)}</ul> : <p className="sub small" style={{ marginTop: 8 }}>Not written yet</p>}</div>
          <div><span className="sub small strong">Not in scope</span>{p.outScope?.length ? <ul>{p.outScope.map((x, i) => <li key={i}><Icon name="x" size={14} />{x}</li>)}</ul> : <p className="sub small" style={{ marginTop: 8 }}>Not written yet</p>}</div>
        </dd></div>}
        {links.length > 0 && <div><dt>Links</dt><dd><ul className="links">{links.map(l => <li key={l.id}><Icon name="link" size={14} /><a className="link" href={l.url} target="_blank" rel="noopener noreferrer">{l.name}<span className="sr"> (opens in a new tab)</span></a><span className="sub small">{shortUrl(l.url)}</span></li>)}</ul></dd></div>}
      </dl>
      : <div className="box about-empty">
        <span className="strong">Nothing added yet</span>
        <p className="sub">{onEdit ? 'Add the industry, platforms, scope and useful links, so everyone on the project knows what it covers and what it doesn’t.' : 'The project manager hasn’t added the industry, platforms, scope or links yet.'}</p>
        {onEdit && <button className="btn" onClick={onEdit}><Icon name="plus" size={16} />Add project details</button>}
      </div>}
    </section>
  );
}
