import { useState } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import type { Milestone, Project } from '../lib/types';
import { canManage, canSeeAmounts, useStore } from '../data/store';
import { healthOf, nextStep, reasons } from '../lib/health';
import { days, daysBetween, longDay } from '../lib/dates';
import { collected, daysLate, lateAmount, money, owed, paid } from '../lib/money';
import { Avatar, PaymentLate, Status, Tabs } from '../components/ui';
import { Icon } from '../components/icons';
import { Timeline } from '../components/Timeline';
import { BlockerPanel, DatePanel, MilestonePanel, NewBlockerPanel } from '../components/panels';
import { NotFound } from './Other';
import { EmailPanel, NotePanel } from '../components/ai';

export function ProjectPage() {
  const { id } = useParams();
  const { me, people, projects, today, readOnly } = useStore();
  const [params, setParams] = useSearchParams();
  const [tab, setTab] = useState<'Overview' | 'Team' | 'Activity'>('Overview');
  const p = projects.find(x => x.id === id);
  if (!p) return <NotFound />;

  const [kind, key] = (params.get('open') ?? '').split(/:(.*)/);
  const open = (v: string) => setParams(v ? { open: v } : {}, { replace: true });
  const close = () => open('');
  const manage = canManage(me, p) && !readOnly;
  const amounts = canSeeAmounts(me, p);
  const list = reasons(p, today);
  const milestone = kind === 'milestone' ? p.milestones.find(m => m.id === key) : undefined;
  const blocker = kind === 'blocker' ? p.blockers.find(b => b.id === key) : undefined;
  const panel =
    milestone ? <MilestonePanel key={key} p={p} m={milestone} amounts={amounts} manage={manage} onClose={close} />
    : blocker ? <BlockerPanel p={p} b={blocker} manage={!readOnly && (manage || blocker.owner === me.name)} onClose={close} />
    : kind === 'new-blocker' && !readOnly ? <NewBlockerPanel p={p} onClose={close} />
    : kind === 'date' ? <DatePanel p={p} manage={manage} onClose={close} />
    : kind === 'note' && manage ? <NotePanel p={p} onClose={close} />
    : kind === 'email' && manage ? <EmailPanel p={p} onClose={close} /> : null;
  const target = (r: (typeof list)[number]) => r.milestoneId ? `milestone:${r.milestoneId}` : r.blockerId ? `blocker:${r.blockerId}` : r.kind === 'delivery' || r.kind === 'moved' ? 'date' : '';

  return (
    <div className={`surface ${panel ? 'with-panel' : ''}`}>
      <div className="page" style={{ paddingTop: 32 }}>
        <header className="between wrap" style={{ alignItems: 'flex-start', flexWrap: 'wrap' }}>
          <div className="stack" style={{ gap: 4, flex: '1 1 380px' }}>
            <div className="row" style={{ flexWrap: 'wrap' }}><h1>{p.name}</h1><Status health={healthOf(p, today)} />{amounts && lateAmount(p, today) > 0 && <PaymentLate />}</div>
            <p className="sub">{p.client}{p.managerId !== me.id && `, managed by ${people.find(x => x.id === p.managerId)?.name ?? p.managerId}`}</p>
          </div>
          {!readOnly && <div className="row"><button className="btn" onClick={() => open('new-blocker')}>Report a blocker</button>{manage && p.stage === 'active' && <button className="btn" onClick={() => open('date')}>Change date</button>}{manage && <button className="btn" onClick={() => open('note')}>Write a note</button>}{manage && <button className="btn" onClick={() => open('email')}>Email the client</button>}</div>}
        </header>
        <Tabs label="Project" value={tab} onChange={setTab} items={[{ id: 'Overview' }, { id: 'Team' }, { id: 'Activity' }]} />

        {tab === 'Overview' && <>
          <section className="reasons" aria-label="What needs attention">
            {list.length ? list.map((r, i) => {
              const to = target(r);
              const body = <><Icon name={r.kind === 'blocker' ? 'clock' : 'alert'} size={16} className={r.level === 'off' ? 'off' : 'risk'} /><span className="grow"><span className="strong">{r.title}</span><br /><span className="sub small">{r.why}</span></span></>;
              return to ? <button className="reason" key={i} onClick={() => open(to)}>{body}<Icon name="right" size={16} /></button> : <div className="reason" key={i}>{body}</div>;
            }) : <div className="reason"><Icon name="check" size={16} /><span className="grow"><span className="strong">Nothing is late or blocked</span><br /><span className="sub small">Next: {nextStep(p, today)}</span></span></div>}
          </section>
          <Timeline p={p} />
          <section className="section" style={{ gap: 10 }}>
            <div className="between"><h2>Milestones</h2>{amounts && <span className="sub small num">{money(collected(p), p.currency)}{p.value > 0 && ` of ${money(p.value, p.currency)}`} collected</span>}</div>
            {p.milestones.length ? <div className="box">{p.milestones.map(m => <MilestoneRow key={m.id} p={p} m={m} amounts={amounts} open={milestone?.id === m.id} onOpen={() => open(`milestone:${m.id}`)} />)}</div> : <p className="sub">No milestones yet.</p>}
          </section>
        </>}
        {tab === 'Team' && <ul className="box">
          {[{ name: people.find(x => x.id === p.managerId)?.name ?? p.managerId, note: 'Project manager' }, ...p.team.map(name => ({ name, note: 'Booked on this project' }))].map(t => <li className="milestone" key={t.name}><Avatar name={t.name} /><span><span className="strong">{t.name}</span><br /><span className="sub small">{t.note}</span></span></li>)}
        </ul>}
        {tab === 'Activity' && !!p.notes?.length && <section className="section" style={{ gap: 12 }}><h2>Notes</h2>{p.notes.map(n => <article className="note" key={n.id}><p className="sub small" style={{ marginBottom: 6 }}>{n.kind}, {n.by}, {longDay(n.on, today)}{n.ai && ', drafted with AI'}</p><p style={{ whiteSpace: 'pre-wrap' }}>{n.text}</p></article>)}</section>}
        {tab === 'Activity' && (p.activity.length ? <ul className="history" style={{ gap: 14 }}>{p.activity.filter(a => amounts || !a.money).map((a, i) => <li key={i} style={{ gridTemplateColumns: '110px 1fr' }}><span className="sub">{longDay(a.on, today)}</span><span>{a.text}</span></li>)}</ul> : <p className="sub">Nothing recorded yet.</p>)}
      </div>
      {panel}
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
