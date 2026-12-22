import { useState, type FormEvent } from 'react';
import type { Milestone, Note, Project } from '../lib/types';
import { canSeeAmounts, useStore } from '../data/store';
import { draftProblem, requestDraft, useAi } from '../data/ai';
import { details, fill, type DraftKind } from '../lib/ai';
import { Icon } from './icons';
import { Field, Panel } from './ui';

/** Asks for a draft, puts the real names and amounts back, and reports problems in a message. */
export function useDraft(p: Project, milestone?: Milestone) {
  const { me, today, notify } = useStore();
  const [busy, setBusy] = useState(false);
  async function run(kind: DraftKind, points: string, done: (text: string) => void) {
    setBusy(true);
    const res = await requestDraft(kind, details(p, today, { kind, milestone, points }));
    setBusy(false);
    if ('text' in res) {
      done(fill(res.text, p, { sender: me.name, milestone, amounts: canSeeAmounts(me, p) }));
      notify(res.left !== undefined && res.left <= 3 ? `AI draft added. ${res.left} left today.` : 'AI draft added. Check it before you use it.');
    } else notify(draftProblem(res.error, res.cap), 'problem', res.error === 'busy' || res.error === 'failed' ? () => void run(kind, points, done) : undefined);
  }
  return { busy, run };
}

export function DraftButton({ busy, onClick, label = 'Draft with AI' }: { busy: boolean; onClick: () => void; label?: string }) {
  const { on } = useAi();
  if (!on) return null;
  return <button type="button" className="btn ai" onClick={onClick} disabled={busy} aria-busy={busy}><Icon name="ai" size={16} />{busy ? 'Drafting…' : label}</button>;
}

export const AiFlag = () => <p className="ai-flag"><Icon name="ai" size={14} />AI draft. Check names, dates and amounts before you use it.</p>;

export function NotePanel({ p, onClose }: { p: Project; onClose: () => void }) {
  const { me, today, update } = useStore();
  const finished = p.stage === 'completed' || p.stage === 'closed';
  const [kind, setKind] = useState<Note['kind']>(finished && !p.notes?.some(n => n.kind === 'Closure report') ? 'Closure report' : 'Status note');
  const [points, setPoints] = useState('');
  const [text, setText] = useState('');
  const [ai, setAi] = useState(false);
  const [error, setError] = useState('');
  const draft = useDraft(p);
  function save(e: FormEvent) {
    e.preventDefault();
    if (!text.trim()) return setError(`Write the ${kind.toLowerCase()} first.`);
    const note: Note = { id: crypto.randomUUID(), on: today, by: me.name, kind, text: text.trim(), ...(ai && { ai }) };
    update(p.id, x => ({ ...x, notes: [note, ...(x.notes ?? [])] }), `${kind} saved`, `${me.name} added a ${kind.toLowerCase()}`);
    onClose();
  }
  return (
    <Panel title="Write a note" sub="Saved on the project for the team." onClose={onClose}>
      <form className="form" onSubmit={save} noValidate>
        <Field label="Kind of note"><select value={kind} onChange={e => setKind(e.target.value as Note['kind'])}><option>Status note</option>{finished && <option>Closure report</option>}</select></Field>
        <Field label="Points to include (optional)"><input value={points} onChange={e => setPoints(e.target.value)} placeholder="For example: client liked the new colours" /></Field>
        <DraftButton busy={draft.busy} onClick={() => void draft.run(kind === 'Closure report' ? 'closure-report' : 'status-note', points, t => { setText(t); setAi(true); setError(''); })} />
        <Field label={kind} error={error}><textarea value={text} onChange={e => { setText(e.target.value); setError(''); }} style={{ minHeight: kind === 'Closure report' ? 320 : 168 }} /></Field>
        {ai && <AiFlag />}
        <div className="actions"><button className="btn primary wide">Save {kind.toLowerCase()}</button><button type="button" className="btn wide" onClick={onClose}>Cancel</button></div>
      </form>
    </Panel>
  );
}

export function EmailPanel({ p, onClose }: { p: Project; onClose: () => void }) {
  const name = p.contact.split(/\s+/)[0] || 'there';
  const [points, setPoints] = useState('');
  const [subject, setSubject] = useState(`${p.name}: update`);
  const [text, setText] = useState('');
  const [ai, setAi] = useState(false);
  const draft = useDraft(p);
  const url = `mailto:${p.contactEmail ?? ''}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(text)}`;
  return (
    <Panel title="Email the client" sub={`An update for ${p.contact || p.client}. It opens in your own email, so nothing is sent from RevPilot.`} onClose={onClose}>
      <div className="form">
        <Field label="Points to include (optional)"><input value={points} onChange={e => setPoints(e.target.value)} placeholder="For example: new screens arrive Friday" /></Field>
        <DraftButton busy={draft.busy} onClick={() => void draft.run('email-update', points, t => { setText(t); setAi(true); })} />
        <Field label="Subject"><input value={subject} onChange={e => setSubject(e.target.value)} /></Field>
        <Field label={`Email to ${name}`}><textarea value={text} onChange={e => setText(e.target.value)} placeholder={`Hi ${name},`} /></Field>
        {ai && <AiFlag />}
        <div className="actions">
          {text.trim() ? <a className="btn primary wide" href={url}><Icon name="mail" size={16} />Open in email</a> : <button className="btn primary wide" disabled><Icon name="mail" size={16} />Open in email</button>}
          <button type="button" className="btn wide" onClick={onClose}>Cancel</button>
        </div>
      </div>
    </Panel>
  );
}
