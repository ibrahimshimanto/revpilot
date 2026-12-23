import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { Day, Milestone, Person, Project, Stage } from '../lib/types';
import { addDays } from '../lib/dates';

export const LIVE = import.meta.env.VITE_DATA === 'live';

let client: SupabaseClient | null = null;
export function supabase() {
  client ??= createClient(import.meta.env.VITE_SUPABASE_URL, import.meta.env.VITE_SUPABASE_KEY);
  return client;
}

/* eslint-disable @typescript-eslint/no-explicit-any */
const STAGES: Record<string, Stage> = {
  'On Hold': 'paused', 'Completed — Payment Pending': 'completed', 'Closed — Fully Paid': 'closed', Cancelled: 'cancelled',
};
const ONBOARDING_CHECKS = [6, 3, 6];

/**
 * Reads a project saved by the current app. Some things were never stored there:
 * the first end date, invoice due dates and blockers. They are left empty rather than guessed.
 */
export function fromLegacy(d: any, today: Day): Project {
  const num = (v: unknown) => Number(v) || 0;
  const milestones: Milestone[] = (d.milestones ?? []).map((m: any) => ({
    id: m.id, name: m.title || 'Milestone', due: m.due, amount: num(m.amount),
    sentOn: m.delivery === 'Awaiting Client Approval' ? m.submitted || m.due : undefined,
    replyDue: m.delivery === 'Awaiting Client Approval' ? m.due : undefined,
    approved: m.delivery === 'Approved', approvalReference: m.approval || undefined,
    invoice: m.invoice === 'Sent' ? {} : undefined,
    payments: m.invoice === 'Paid' ? [{ amount: num(m.amount), on: m.paidDate || m.due, reference: '' }] : [],
  }));
  if (num(d.upfront)) milestones.unshift({ id: 'upfront', name: 'Upfront payment', due: d.start, amount: num(d.upfront), approved: true, payments: [{ amount: num(d.upfront), on: d.start, reference: '' }] });
  const stage = STAGES[d.status] ?? (d.completed ? 'completed' : 'active');
  const started = ['In Progress', 'Awaiting Client Approval'].includes(d.status);
  const left = ONBOARDING_CHECKS.flatMap((n, g) => Array.from({ length: n }, (_, i) => `${g}-${i}`)).filter(k => !d.checks?.[k]?.done && !d.checks?.[k]?.na).length;
  const reports = ['7-0', '7-1'].some(k => !d.checks?.[k]?.done);
  return {
    id: d.id, name: d.name, client: d.company || d.client || 'No client name', contact: d.client || '', managerId: d.pm, team: (d.team ?? []).map((t: any) => t.name ?? t.person ?? '').filter(Boolean),
    stage, start: d.start, originalEnd: d.end || d.start, plannedEnd: d.end || undefined, actualEnd: d.completed || undefined, dateChanges: [],
    reviewOn: d.reviewDate || undefined, currency: d.currency || 'USD', value: num(d.value), milestones, blockers: [],
    onboardingLeft: started ? left : 0, reportsDue: stage === 'completed' && d.completed && reports ? addDays(d.completed, 7) : undefined,
    activity: (d.history ?? []).map((h: any) => ({ on: String(h.at ?? today).slice(0, 10), text: String(h.text ?? 'Updated'), money: /\$|USD|BDT|paid|payment|invoice|value|upfront/i.test(String(h.text)) })).sort((a: any, b: any) => b.on.localeCompare(a.on)),
  };
}

/** Read-only. Row-level security in the database still decides which projects come back. */
export async function loadLive(today: Day): Promise<{ me: Person; people: Person[]; projects: Project[] }> {
  const db = supabase();
  const { data: auth } = await db.auth.getUser();
  if (!auth.user) throw new Error('Sign in first.');
  const [member, rows] = await Promise.all([
    db.from('members').select('user_id,name,pm,role').eq('user_id', auth.user.id).maybeSingle(),
    db.from('projects').select('data'),
  ]);
  if (member.error || rows.error) throw new Error('The projects could not be loaded.');
  if (!member.data) throw new Error('This account is not a member of the agency yet.');
  const owner = member.data.role === 'Super admin';
  const me: Person = { id: member.data.pm, name: member.data.name, roles: [owner ? 'Owner' : 'Project manager'], jobTitle: '', amounts: owner ? 'all' : 'own' };
  const projects = rows.data.map(r => r.data).filter((d: any) => !d.archived && !d.sample).map((d: any) => fromLegacy(d, today));
  const managers = [...new Set(projects.map(p => p.managerId))].filter(id => id !== me.id).map((id): Person => ({ id, name: id, roles: ['Project manager'], jobTitle: '', amounts: 'own' }));
  return { me, people: [me, ...managers], projects };
}
