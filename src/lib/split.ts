// A project is saved as two rows: everything except money, and the money on its own.
// The database returns the money row only to people allowed to see amounts.
import type { Activity, Milestone, Project } from './types';

export interface MoneyRow {
  value: number;
  milestones: Record<string, Pick<Milestone, 'amount' | 'payments' | 'invoice'>>;
  activity: Activity[];
}

type Plain = Omit<Project, 'value' | 'milestones' | 'activity' | 'amountsShown' | 'version'> & {
  milestones: Omit<Milestone, 'amount' | 'payments' | 'invoice'>[];
  activity: Activity[];
  /** Whether an invoice has gone out, without the amounts, so health and next steps still work. */
  invoiced: Record<string, { sentOn?: string; dueOn?: string; paid: boolean; open: boolean }>;
};

export function splitProject(p: Project): { data: Plain; money: MoneyRow } {
  const { value, milestones, activity, amountsShown: _shown, version: _v, ...rest } = p;
  const invoiced: Plain['invoiced'] = {};
  const money: MoneyRow = { value, milestones: {}, activity: activity.filter(a => a.money) };
  const plainMilestones = milestones.map(({ amount, payments, invoice, ...m }) => {
    money.milestones[m.id] = { amount, payments, ...(invoice && { invoice }) };
    const paid = payments.reduce((s, x) => s + x.amount, 0);
    invoiced[m.id] = { sentOn: invoice?.sentOn, dueOn: invoice?.dueOn, paid: amount > 0 && paid >= amount, open: amount - paid > 0.005 };
    return m;
  });
  return { data: { ...rest, milestones: plainMilestones, activity: activity.filter(a => !a.money), invoiced }, money };
}

/**
 * Joins the two rows again. Without the money row, amounts are zero and `amountsShown` is false,
 * but payment due dates and "paid or not" still show, so lateness and next steps stay right.
 */
export function joinProject(data: Plain, money: MoneyRow | null, version?: number): Project {
  const { invoiced = {}, ...rest } = data;
  const milestones: Milestone[] = data.milestones.map(m => {
    const mm = money?.milestones[m.id];
    if (mm) return { ...m, amount: mm.amount, payments: mm.payments ?? [], ...(mm.invoice && { invoice: mm.invoice }) };
    const i = invoiced[m.id];
    // Placeholder amounts that keep "owed" and "late" true without showing a figure: 1 owed, or 1 of 1 paid.
    return { ...m, amount: i ? 1 : 0, payments: i?.paid ? [{ amount: 1, on: '', reference: '' }] : [], ...(i && (i.sentOn || i.dueOn) && { invoice: { sentOn: i.sentOn, dueOn: i.dueOn } }) };
  });
  const activity = [...data.activity, ...(money?.activity ?? [])].sort((a, b) => b.on.localeCompare(a.on));
  return { ...rest, milestones, activity, value: money?.value ?? 0, amountsShown: !!money, ...(version !== undefined && { version }) } as Project;
}
