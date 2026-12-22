import type { Day, Person, Project } from './types';
import type { Action } from '../components/ActionList';
import { reasons, type Reason } from './health';
import { addDays, daysBetween } from './dates';
import { daysLate, owed } from './money';

const panel = (r: Reason) => r.milestoneId ? `?open=milestone:${r.milestoneId}` : r.blockerId ? `?open=blocker:${r.blockerId}` : r.kind === 'delivery' || r.kind === 'moved' ? '?open=date' : '';

/** Every problem that needs a person, most urgent first. Home, and later the bell and the email, read this one list. */
export function actions(projects: Project[], today: Day): (Action & { due: Day })[] {
  return projects.flatMap(p => reasons(p, today).map((r, i) => ({
    id: `${p.id}-${i}`, title: r.step, sub: `${p.name}, ${p.client}`, when: r.when, late: r.late, button: r.button, due: r.due, to: `/projects/${p.id}${panel(r)}`, moved: r.kind === 'moved',
  }))).sort((a, b) => Number(b.late) - Number(a.late) || (a.late ? a.due.localeCompare(b.due) : Number(a.moved) - Number(b.moved) || a.due.localeCompare(b.due)));
}

export function upcoming(projects: Project[], today: Day) {
  const end = addDays(today, 7);
  return projects.filter(p => p.stage === 'active').flatMap(p => [
    ...(p.start > today && p.start <= end ? [{ id: `${p.id}-s`, on: p.start, title: 'Kickoff', p }] : []),
    ...p.milestones.filter(m => !m.approved && !m.sentOn && m.due >= today && m.due <= end).map(m => ({ id: m.id, on: m.due, title: m.name, p })),
  ]).sort((a, b) => a.on.localeCompare(b.on)).slice(0, 4);
}

export const latePayments = (projects: Project[], today: Day) =>
  projects.flatMap(p => p.milestones.filter(m => daysLate(m, today)).map(m => ({ p, m, days: daysBetween(m.invoice!.dueOn!, today), owed: owed(m) }))).sort((a, b) => b.days - a.days);

/** Adds up each currency on its own. Different currencies are never added together. */
export function totals(items: { currency: string; amount: number }[]) {
  const by = new Map<string, number>();
  for (const i of items) by.set(i.currency, (by.get(i.currency) ?? 0) + i.amount);
  return [...by].filter(([, n]) => n > 0);
}

export const firstName = (p: Person) => p.name.split(' ')[0];
export const greeting = (hour = new Date().getHours()) => hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
