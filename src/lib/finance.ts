// Money views. Different currencies are never added together: every total is per currency.
import type { Day, Milestone, Project } from './types';
import { daysLate, owed, paid } from './money';

export type Money = Map<string, number>;
const add = (m: Money, currency: string, n: number) => { if (n) m.set(currency, Math.round(((m.get(currency) ?? 0) + n) * 100) / 100); };
export const entries = (m: Money) => [...m].filter(([, n]) => n !== 0).sort(([a], [b]) => a.localeCompare(b));

export const monthOf = (d: Day) => d.slice(0, 7);
export const addMonths = (month: string, n: number) => {
  const [y, m] = month.split('-').map(Number);
  const t = new Date(Date.UTC(y, m - 1 + n, 1));
  return t.toISOString().slice(0, 7);
};
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export const monthName = (month: string, today: Day) => {
  const [y, m] = month.split('-').map(Number);
  return `${MONTHS[m - 1]}${String(y) === today.slice(0, 4) ? '' : ` ${y}`}`;
};

/** Value, collected and remaining, per currency. Cancelled projects count only what was collected. */
export function portfolio(projects: Project[]) {
  const value: Money = new Map(), collected: Money = new Map(), remaining: Money = new Map();
  for (const p of projects) {
    const got = p.milestones.reduce((s, m) => s + paid(m), 0);
    add(collected, p.currency, got);
    if (p.stage === 'cancelled') { add(value, p.currency, got); continue; }
    add(value, p.currency, p.value);
    add(remaining, p.currency, Math.max(0, p.value - got));
  }
  return { value, collected, remaining };
}

/** Payments received in one month, per currency. */
export function collectedIn(projects: Project[], month: string): Money {
  const out: Money = new Map();
  for (const p of projects) for (const m of p.milestones) for (const x of m.payments) if (x.on && monthOf(x.on) === month) add(out, p.currency, x.amount);
  return out;
}

/**
 * Money expected each month from now on, from what is still owed: an invoice's due date, otherwise the
 * milestone's due date, but never before this month and never after the project's planned end month.
 * Late money is expected this month. Paused and cancelled projects are left out.
 */
export function forecast(projects: Project[], today: Day, months = 5): { month: string; money: Money }[] {
  const start = monthOf(today);
  const out = Array.from({ length: months }, (_, i) => ({ month: addMonths(start, i), money: new Map() as Money }));
  for (const p of projects) {
    if (!['active', 'completed'].includes(p.stage)) continue;
    for (const m of p.milestones) {
      const left = owed(m);
      if (!left) continue;
      let when = monthOf(m.invoice?.dueOn ?? m.due);
      if (when < start) when = start;
      const end = p.plannedEnd && monthOf(p.plannedEnd) >= start ? monthOf(p.plannedEnd) : null;
      if (end && when > end && !m.invoice) when = end;
      const slot = out.find(o => o.month === when);
      if (slot) add(slot.money, p.currency, left);
    }
  }
  return out;
}

export type InvoiceState = 'Late' | 'Due' | 'Not sent' | 'Paid' | 'Not yet';
export interface InvoiceRow { p: Project; m: Milestone; state: InvoiceState; owed: number; paid: number; daysLate: number }

/** Every milestone with money attached, with where its invoice stands. */
export function invoices(projects: Project[], today: Day): InvoiceRow[] {
  const rank: Record<InvoiceState, number> = { Late: 0, 'Not sent': 1, Due: 2, 'Not yet': 3, Paid: 4 };
  return projects.flatMap(p => p.milestones.filter(m => m.amount > 0).map((m): InvoiceRow => {
    const late = daysLate(m, today), left = owed(m);
    const state: InvoiceState = left === 0 ? 'Paid' : late ? 'Late' : m.invoice ? 'Due' : m.approved ? 'Not sent' : 'Not yet';
    return { p, m, state, owed: left, paid: paid(m), daysLate: late };
  })).sort((a, b) => rank[a.state] - rank[b.state] || b.daysLate - a.daysLate || (a.m.invoice?.dueOn ?? a.m.due).localeCompare(b.m.invoice?.dueOn ?? b.m.due));
}
