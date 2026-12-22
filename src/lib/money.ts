import type { Day, Milestone, Project } from './types';
import { daysBetween } from './dates';

export const money = (n: number, currency = 'USD') =>
  new Intl.NumberFormat('en-US', {
    style: 'currency', currency, currencyDisplay: 'narrowSymbol',
    minimumFractionDigits: Number.isInteger(n) ? 0 : 2, maximumFractionDigits: 2,
  }).format(n);

export const paid = (m: Milestone) => m.payments.reduce((s, p) => s + p.amount, 0);
export const owed = (m: Milestone) => Math.max(0, Math.round((m.amount - paid(m)) * 100) / 100);
export const collected = (p: Project) => p.milestones.reduce((s, m) => s + paid(m), 0);

/** Days an invoice is past its due date, or 0 when it is paid or not due. */
export const daysLate = (m: Milestone, today: Day) =>
  m.invoice?.dueOn && m.invoice.dueOn < today && owed(m) > 0 ? daysBetween(m.invoice.dueOn, today) : 0;

export const lateAmount = (p: Project, today: Day) =>
  p.milestones.reduce((s, m) => s + (daysLate(m, today) ? owed(m) : 0), 0);
