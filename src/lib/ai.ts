// What RevPilot sends to the AI, and how the answer becomes a real draft.
// Client names, contacts, email addresses and amounts never leave RevPilot for now:
// they become placeholders before sending and are put back when the draft returns.
import type { Day, Milestone, Project } from './types';
import { longDay } from './dates';
import { daysLate, money, owed } from './money';

export type DraftKind = 'status-note' | 'closure-report' | 'email-update' | 'email-approval' | 'email-payment';

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const NUM = String.raw`\d(?:[\d,.]*\d)?`;
const MONEY = new RegExp(String.raw`[$৳€£₹]\s?${NUM}|\b(?:USD|BDT|EUR|GBP|INR|Tk)\s?${NUM}|${NUM}\s?(?:USD|BDT|EUR|GBP|INR|Tk|taka|dollars?)\b`, 'gi');
const EMAIL = /[\w.+-]+@[\w-]+\.[\w.]+/g;

/** Replaces client details and amounts in free text with placeholders. */
export function scrub(text: string, p: Pick<Project, 'name' | 'client' | 'contact' | 'contactEmail'>) {
  const swaps: [string, string][] = [
    [p.name, '[Project]'], [p.client, '[Client]'], [p.contact, '[Contact]'],
    ...p.contact.split(/\s+/).filter(w => w.length >= 3).map((w): [string, string] => [w, '[Contact]']),
  ];
  let out = text.replace(EMAIL, '[email]');
  for (const [from, to] of swaps.filter(([f]) => f.trim()).sort((a, b) => b[0].length - a[0].length))
    out = out.replace(new RegExp(`\\b${escape(from.trim())}\\b`, 'gi'), to);
  return out.replace(MONEY, '[Amount]');
}

const milestoneLine = (m: Milestone, today: Day) => {
  const state = m.approved ? `approved${m.approvedOn ? ` ${longDay(m.approvedOn, today)}` : ''}`
    : m.sentOn ? `sent ${longDay(m.sentOn, today)}, waiting for the client's reply${m.replyDue ? ` (due ${longDay(m.replyDue, today)})` : ''}`
    : `due ${longDay(m.due, today)}`;
  const pay = owed(m) === 0 && m.payments.length ? ', paid'
    : daysLate(m, today) ? `, payment late since ${longDay(m.invoice!.dueOn!, today)}`
    : m.invoice?.dueOn ? `, payment due ${longDay(m.invoice.dueOn, today)}` : '';
  return `- ${m.name}: ${state}${pay}`;
};

/**
 * The details sent with a request. Dates, milestone states and blockers only:
 * no client names, contacts, email addresses or amounts.
 */
export function details(p: Project, today: Day, opts: { kind: DraftKind; milestone?: Milestone; points?: string }) {
  const s = (t: string) => scrub(t, p);
  const open = p.blockers.filter(b => !b.clearedOn);
  const lines = [
    `Today: ${longDay(today, today)}`,
    'Project: [Project], for [Client]',
    `Stage: ${p.stage}`,
    p.industry && `Industry: ${s(p.industry)}`,
    p.platforms?.length && `Platforms: ${p.platforms.map(s).join(', ')}`,
    p.type && `Type of project: ${s(p.type)}`,
    p.summary && `Summary: ${s(p.summary)}`,
    p.inScope?.length && `In scope: ${p.inScope.map(s).join('; ')}`,
    p.outScope?.length && `Not in scope: ${p.outScope.map(s).join('; ')}`,
    `Started: ${longDay(p.start, today)}`,
    `First agreed end: ${longDay(p.originalEnd, today)}`,
    p.plannedEnd && p.plannedEnd !== p.originalEnd && `Planned end now: ${longDay(p.plannedEnd, today)}`,
    p.actualEnd && `Finished: ${longDay(p.actualEnd, today)}`,
    ...p.dateChanges.map(c => `Date moved to ${longDay(c.to, today)}: ${s(c.reason)}`),
    p.milestones.length > 0 && 'Milestones:',
    ...p.milestones.map(m => s(milestoneLine(m, today))),
    open.length > 0 && 'Open blockers:',
    ...open.map(b => s(`- ${b.what}, to be cleared by ${longDay(b.clearBy, today)}`)),
    opts.milestone && s(`This email is about the milestone: ${opts.milestone.name}`),
    opts.kind === 'email-payment' && 'Open amount: [Amount due]',
    opts.kind === 'closure-report' && p.activity.length > 0 && 'History:',
    ...(opts.kind === 'closure-report' ? p.activity.filter(a => !a.money).slice(0, 12).map(a => s(`- ${longDay(a.on, today)}: ${a.text}`)) : []),
    opts.points?.trim() && `Points to include: ${s(opts.points.trim())}`,
    opts.kind.startsWith('email') && 'Sender: [Sender]',
  ];
  return lines.filter(Boolean).join('\n');
}

/** Puts the real values back into a draft. Amounts only for people who may see them. */
export function fill(text: string, p: Project, opts: { sender: string; milestone?: Milestone; amounts: boolean }) {
  const due = opts.milestone ? owed(opts.milestone) : 0;
  return text
    .replaceAll('[Project]', p.name)
    .replaceAll('[Client]', p.client)
    .replaceAll('[Contact]', p.contact.split(/\s+/)[0] || 'there')
    .replaceAll('[Sender]', opts.sender.split(/\s+/)[0])
    .replaceAll('[Amount due]', opts.amounts && due > 0 ? money(due, p.currency) : 'the open amount')
    .replaceAll('[Amount]', 'the amount')
    .replaceAll('[email]', p.contactEmail ?? 'their email');
}
