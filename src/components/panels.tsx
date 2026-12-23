import { useState, type FormEvent } from 'react';
import type { Blocker, Milestone, Project } from '../lib/types';
import { useStore } from '../data/store';
import { addDays, days, daysBetween, longDay } from '../lib/dates';
import { daysLate, money, owed, paid } from '../lib/money';
import { Icon } from './icons';
import { Facts, Field, Panel } from './ui';
import { AiFlag, DraftButton, useDraft } from './ai';
import { InvoicePanel } from './manage';

type Common = { p: Project; onClose: () => void };
const cap = (s: string) => s[0].toUpperCase() + s.slice(1);

export function MilestonePanel({ p, m, amounts, manage, money: canMoney, onClose }: Common & { m: Milestone; amounts: boolean; manage: boolean; money: boolean }) {
  const { today } = useStore();
  const [step, setStep] = useState<'' | 'approve' | 'pay' | 'invoice'>('');
  const waiting = !!m.sentOn && !m.approved;
  const due = m.replyDue ?? m.due;
  const payLate = daysLate(m, today);
  const replyLate = waiting && due < today;
  const sub = replyLate ? `Reply is ${days(daysBetween(due, today))} late` : amounts && payLate ? `Payment is ${days(payLate)} late` : m.approved ? 'Approved' : waiting ? 'Waiting for the client' : `Due ${longDay(m.due, today)}`;
  if (step === 'approve') return <ApprovePanel p={p} m={m} onClose={() => setStep('')} />;
  if (step === 'pay') return <PaymentPanel p={p} m={m} onClose={() => setStep('')} />;
  if (step === 'invoice') return <InvoicePanel p={p} m={m} onClose={() => setStep('')} />;
  return (
    <Panel title={cap(m.name)} sub={sub} late={replyLate || (amounts && payLate > 0)} onClose={onClose}>
      <Facts rows={[
        ['Client', p.contact || p.client],
        m.sentOn ? ['Sent', longDay(m.sentOn, today)] : ['Due', longDay(m.due, today)],
        waiting && ['Reply due', longDay(due, today)],
        !!m.approvedOn && ['Approved', longDay(m.approvedOn, today)],
        amounts && ['Amount', money(m.amount, p.currency)],
        amounts && paid(m) > 0 && ['Paid so far', money(paid(m), p.currency)],
        amounts && paid(m) > 0 && owed(m) > 0 && ['Still owed', money(owed(m), p.currency), payLate > 0],
        amounts && !!m.invoice?.dueOn && owed(m) > 0 && ['Payment due', longDay(m.invoice.dueOn, today), payLate > 0],
      ]} />
      {(manage || canMoney) && (replyLate || payLate > 0) && <Reminder p={p} m={m} about={replyLate ? 'approval' : 'payment'} />}
      {(manage || canMoney) && <div className="actions">
        {manage && !m.sentOn && !m.approved && <SendButton p={p} m={m} />}
        {manage && waiting && <button className="btn wide" onClick={() => setStep('approve')}>Record approval</button>}
        {canMoney && m.approved && !m.invoice && owed(m) > 0 && <button className="btn wide" onClick={() => setStep('invoice')}>Record invoice</button>}
        {canMoney && m.invoice && owed(m) > 0 && <button className="btn wide" onClick={() => setStep('pay')}>Record payment</button>}
      </div>}
    </Panel>
  );
}

function SendButton({ p, m }: { p: Project; m: Milestone }) {
  const { today, update } = useStore();
  return <button className="btn primary wide" onClick={() => update(p.id, x => ({ ...x, milestones: x.milestones.map(y => (y.id === m.id ? { ...y, sentOn: today, replyDue: addDays(today, 5) } : y)) }), `${cap(m.name)} marked as sent`, `${cap(m.name)} sent to ${p.contact}`)}>Mark as sent to client</button>;
}

/** Starts with a plain text; the person can ask the AI for a better draft. */
function Reminder({ p, m, about }: { p: Project; m: Milestone; about: 'approval' | 'payment' }) {
  const { me, today } = useStore();
  const name = p.contact.split(' ')[0] || 'there';
  const [text, setText] = useState(about === 'approval'
    ? `Hi ${name},\n\nI sent ${m.name} over on ${longDay(m.sentOn!, today)} and would love your thoughts. If you can approve it by ${longDay(addDays(today, 2), today)}, we can keep the planned finish${p.plannedEnd && p.plannedEnd >= today ? ` on ${longDay(p.plannedEnd, today)}` : ''}.\n\nThank you,\n${me.name.split(' ')[0]}`
    : `Hi ${name},\n\nThe payment for ${m.name} was due on ${longDay(m.invoice!.dueOn!, today)}, and ${money(owed(m), p.currency)} is still open. Could you let me know when we can expect it?\n\nThank you,\n${me.name.split(' ')[0]}`);
  const [ai, setAi] = useState(false);
  const draft = useDraft(p, m);
  const url = `mailto:${p.contactEmail ?? ''}?subject=${encodeURIComponent(about === 'approval' ? `${p.name}: ${m.name}` : `${p.name}: payment for ${m.name}`)}&body=${encodeURIComponent(text)}`;
  return (
    <div className="stack" style={{ gap: 12 }}>
      <DraftButton busy={draft.busy} onClick={() => void draft.run(about === 'approval' ? 'email-approval' : 'email-payment', '', t => { setText(t); setAi(true); })} />
      <Field label={`Reminder for ${name}`}><textarea value={text} onChange={e => setText(e.target.value)} /></Field>
      {ai && <AiFlag />}
      <a className="btn primary wide" href={url}><Icon name="mail" size={16} />Open in email</a>
    </div>
  );
}

function ApprovePanel({ p, m, onClose }: Common & { m: Milestone }) {
  const { today, update } = useStore();
  const [on, setOn] = useState(today);
  const [ref, setRef] = useState('');
  const [error, setError] = useState('');
  function save(e: FormEvent) {
    e.preventDefault();
    if (!ref.trim()) return setError('Add the email subject or link that shows the approval.');
    update(p.id, x => ({ ...x, milestones: x.milestones.map(y => (y.id === m.id ? { ...y, approved: true, approvedOn: on, approvalReference: ref.trim() } : y)) }), `${cap(m.name)} approved`, `${cap(m.name)} approved by ${p.contact}`);
    onClose();
  }
  return (
    <Panel title="Record approval" sub={`${cap(m.name)}, ${p.client}`} onClose={onClose}>
      <form className="form" onSubmit={save} noValidate>
        <Field label="Approved on"><input type="date" value={on} max={today} min={m.sentOn} onChange={e => setOn(e.target.value || today)} /></Field>
        <Field label="Where is the approval?" error={error}><input value={ref} onChange={e => { setRef(e.target.value); setError(''); }} placeholder="Email subject or link" /></Field>
        <div className="actions" style={{ marginTop: 8 }}><button className="btn primary wide">Save approval</button><button type="button" className="btn wide" onClick={onClose}>Cancel</button></div>
      </form>
    </Panel>
  );
}

function PaymentPanel({ p, m, onClose }: Common & { m: Milestone }) {
  const { today, update } = useStore();
  const open = owed(m);
  const [amount, setAmount] = useState(String(open));
  const [on, setOn] = useState(today);
  const [reference, setReference] = useState('');
  const [tried, setTried] = useState(false);
  const n = Math.round(Number(amount.replace(/[^0-9.]/g, '')) * 100) / 100;
  const error = !(n > 0) ? 'Enter the amount you received.' : n > open ? `Only ${money(open, p.currency)} is owed on this invoice.` : '';
  const left = Math.round((open - (error ? 0 : n)) * 100) / 100;
  function save(e: FormEvent) {
    e.preventDefault();
    setTried(true);
    if (error) return;
    update(p.id, x => ({ ...x, milestones: x.milestones.map(y => (y.id === m.id ? { ...y, payments: [...y.payments, { amount: n, on, reference }] } : y)) }), `${money(n, p.currency)} recorded for ${p.client}`, `${money(n, p.currency)} paid for ${m.name}`, true);
    onClose();
  }
  return (
    <Panel title="Record a payment" sub={`${cap(m.name)}, ${p.client}`} onClose={onClose}>
      <form className="form" onSubmit={save} noValidate>
        <Field label={`Amount received (${p.currency})`} error={tried || n > open ? error : ''}><input inputMode="decimal" value={amount} onChange={e => setAmount(e.target.value)} /></Field>
        <Field label="Date received"><input type="date" value={on} max={today} onChange={e => setOn(e.target.value || today)} /></Field>
        <Field label="Reference"><input value={reference} onChange={e => setReference(e.target.value)} placeholder="Bank transfer number" /></Field>
        <div className="note" style={{ paddingBlock: 4 }}><Facts rows={[['Owed now', money(open, p.currency)], ['This payment', error ? '–' : money(n, p.currency)], ['Still owed', money(left, p.currency)]]} /></div>
        <div className="actions"><button className="btn primary wide">Save payment</button><button type="button" className="btn wide" onClick={onClose}>Cancel</button></div>
      </form>
    </Panel>
  );
}

export function BlockerPanel({ p, b, manage, onClose }: Common & { b: Blocker; manage: boolean }) {
  const { today, clearBlocker } = useStore();
  const over = !b.clearedOn && b.clearBy < today;
  return (
    <Panel title="Blocker" sub={b.clearedOn ? 'Cleared' : over ? `${days(daysBetween(b.clearBy, today))} late` : 'Open'} late={over} onClose={onClose}>
      <p className="strong">{cap(b.what)}</p>
      <Facts rows={[['Who will clear it', b.owner], ['Clear it by', longDay(b.clearBy, today), over], !!b.holdsUp && ['Holds up', b.holdsUp]]} />
      {manage && !b.clearedOn && <button className="btn primary wide" onClick={() => { clearBlocker(p, b); onClose(); }}>Mark as cleared</button>}
    </Panel>
  );
}

export function NewBlockerPanel({ p, onClose }: Common) {
  const { people, today, reportBlocker, tell } = useStore();
  const names = [...new Set([people.find(x => x.id === p.managerId)?.name ?? p.managerId, ...p.team])];
  const [what, setWhat] = useState('');
  const [owner, setOwner] = useState(names[0]);
  const [clearBy, setClearBy] = useState(addDays(today, 2));
  const [holdsUp, setHoldsUp] = useState(p.milestones.find(m => !m.approved)?.name ?? '');
  const [error, setError] = useState('');
  function save(e: FormEvent) {
    e.preventDefault();
    if (!what.trim()) return setError('Say what is stuck.');
    reportBlocker(p, { id: crypto.randomUUID(), what: what.trim(), owner, clearBy, holdsUp: holdsUp || undefined });
    tell(people.filter(x => x.name === owner || x.id === p.managerId).map(x => x.id), `New blocker on ${p.name}: ${what.trim()}`, `/projects/${p.id}`);
    onClose();
  }
  return (
    <Panel title="Report a blocker" sub="Say what is stuck and who can clear it." onClose={onClose}>
      <form className="form" onSubmit={save} noValidate>
        <Field label="What is stuck?" error={error}><input autoFocus value={what} onChange={e => { setWhat(e.target.value); setError(''); }} /></Field>
        <Field label="Who will clear it?"><select value={owner} onChange={e => setOwner(e.target.value)}>{names.map(n => <option key={n}>{n}</option>)}</select></Field>
        <Field label="Clear it by"><input type="date" min={today} value={clearBy} onChange={e => setClearBy(e.target.value || today)} /></Field>
        <Field label="What does it hold up?"><select value={holdsUp} onChange={e => setHoldsUp(e.target.value)}><option value="">Nothing yet</option>{p.milestones.filter(m => !m.approved).map(m => <option key={m.id} value={m.name}>{cap(m.name)}</option>)}</select></Field>
        <p className="note">If this is not cleared by {longDay(clearBy, today)}, the project turns Off track the next morning.</p>
        <div className="actions"><button className="btn primary wide">Report blocker</button><button type="button" className="btn wide" onClick={onClose}>Cancel</button></div>
      </form>
    </Panel>
  );
}

export function DatePanel({ p, manage, onClose }: Common & { manage: boolean }) {
  const { me, today, update } = useStore();
  const [to, setTo] = useState('');
  const [reason, setReason] = useState('');
  const [tried, setTried] = useState(false);
  const moved = p.plannedEnd ? daysBetween(p.originalEnd, p.plannedEnd) : 0;
  const dateError = !to ? 'Choose the new date.' : to === p.plannedEnd ? 'This is already the planned end.' : to < today ? 'Choose today or a later date.' : '';
  const reasonError = reason.trim() ? '' : 'Say why the date moved.';
  function save(e: FormEvent) {
    e.preventDefault();
    setTried(true);
    if (dateError || reasonError) return;
    update(p.id, x => ({ ...x, plannedEnd: to, confirmedEnd: undefined, dateChanges: [...x.dateChanges, { from: x.plannedEnd ?? x.originalEnd, to, reason: reason.trim(), on: today, by: me.name }] }), `Planned end moved to ${longDay(to, today)}`, `Planned end moved to ${longDay(to, today)}: ${reason.trim()}`);
    onClose();
  }
  return (
    <Panel title="Planned end" sub="The first end date is always kept." onClose={onClose}>
      <Facts rows={[['Original end', longDay(p.originalEnd, today)], ['Planned end', p.plannedEnd ? longDay(p.plannedEnd, today) : 'To confirm', !!p.plannedEnd && p.plannedEnd < today && !p.actualEnd], moved > 0 && ['Moved by', days(moved)]]} />
      {p.dateChanges.length > 0 && <section className="section"><h2>Changes</h2><ul className="note history">{[...p.dateChanges].reverse().map((c, i) => <li key={i}><span className="sub">{longDay(c.to, today).replace(/(\w{3})\w*/, '$1')}</span><span>{c.reason}</span></li>)}</ul></section>}
      {manage && p.plannedEnd && moved > 14 && p.confirmedEnd !== p.plannedEnd && p.plannedEnd >= today && <button className="btn primary wide" onClick={() => { update(p.id, x => ({ ...x, confirmedEnd: x.plannedEnd }), 'Plan confirmed', `${me.name} confirmed the planned end`); onClose(); }}>Confirm this plan</button>}
      {manage && p.stage === 'active' && <form className="form" onSubmit={save} noValidate>
        <Field label="New planned end" error={tried ? dateError : ''}><input type="date" min={today} value={to} onChange={e => setTo(e.target.value)} /></Field>
        <Field label="Why did it move?" error={tried ? reasonError : ''}><input value={reason} onChange={e => setReason(e.target.value)} /></Field>
        <button className="btn wide">Save new date</button>
      </form>}
    </Panel>
  );
}
