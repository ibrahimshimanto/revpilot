import { describe, expect, it } from 'vitest';
import type { Booking, Person, Project } from './types';
import { canArchive, canGrant, canManage, canOpen, canRecordMoney, canSeeAmounts, defaultAmounts, has } from './access';
import { collectedIn, entries, forecast, invoices, portfolio } from './finance';
import { clashes, load, mondayOf, wouldClash } from './resources';
import { joinProject, splitProject } from './split';
import { toCsv } from './csv';
import { demoProjects, DEMO_PEOPLE, DEMO_TODAY } from '../data/demo';

const person = (roles: Person['roles'], amounts: Person['amounts'] = defaultAmounts(roles), id = 'x', name = 'X Person'): Person => ({ id, name, roles, jobTitle: '', amounts, capacity: 40 });
const projects = demoProjects();
const booking = projects.find(p => p.id === 'booking-app')!;

describe('who may see and do what', () => {
  it('the Owner includes every role', () => {
    const owner = person(['Owner']);
    expect(has(owner, 'Finance')).toBe(true);
    expect(canManage(owner, booking)).toBe(true);
    expect(canSeeAmounts(owner, booking)).toBe(true);
  });
  it('roles add up: a project manager with Finance sees amounts on every project', () => {
    const both = person(['Project manager', 'Finance'], 'all', 'nadia2');
    expect(canOpen(both, projects.find(p => p.managerId === 'daniel')!)).toBe(true);
    expect(canRecordMoney(both, projects.find(p => p.managerId === 'daniel')!)).toBe(true);
    expect(canManage(both, projects.find(p => p.managerId === 'daniel')!)).toBe(false);
  });
  it('a project manager opens and manages only their own projects', () => {
    const nadia = DEMO_PEOPLE.find(p => p.id === 'nadia')!;
    expect(canOpen(nadia, booking)).toBe(true);
    expect(canOpen(nadia, projects.find(p => p.managerId === 'daniel')!)).toBe(false);
  });
  it('team members never see amounts and open only their projects', () => {
    const sami = DEMO_PEOPLE.find(p => p.id === 'sami')!;
    expect(canSeeAmounts(sami, booking)).toBe(false);
    expect(canOpen(sami, booking)).toBe(true);
    expect(canOpen(sami, projects.find(p => p.id === 'rebrand')!)).toBe(false);
    expect(defaultAmounts(['Team member'])).toBe('hidden');
  });
  it('an Admin with hidden amounts manages projects without seeing money', () => {
    const admin = person(['Admin'], 'hidden');
    expect(canManage(admin, booking)).toBe(true);
    expect(canSeeAmounts(admin, booking)).toBe(false);
  });
  it('only the Owner adds Admins or shows amounts to an Admin', () => {
    expect(canGrant(person(['Admin'], 'hidden'), ['Admin'], 'hidden')).toBe(false);
    expect(canGrant(person(['Admin'], 'hidden'), ['Project manager'], 'all')).toBe(false);
    expect(canGrant(person(['Admin'], 'hidden'), ['Project manager'], 'own')).toBe(true);
    expect(canGrant(person(['Owner']), ['Admin'], 'all')).toBe(true);
  });
  it('only closed or cancelled projects can be archived', () => {
    const nadia = DEMO_PEOPLE.find(p => p.id === 'nadia')!;
    expect(canArchive(nadia, booking)).toBe(false);
    expect(canArchive(nadia, projects.find(p => p.stage === 'closed')!)).toBe(true);
  });
});

describe('money', () => {
  const thb: Project = { ...booking, id: 'bdt', currency: 'BDT', value: 3000000, milestones: [{ id: 'b1', name: 'All', due: '2027-03-20', amount: 3000000, approved: true, payments: [{ amount: 1800000, on: '2027-03-02', reference: '' }] }] };
  it('never adds currencies together', () => {
    const t = portfolio([booking, thb]);
    expect(entries(t.collected)).toEqual([['BDT', 1800000], ['USD', 18000]]);
    expect(t.remaining.get('BDT')).toBe(1200000);
  });
  it('counts payments in the month they arrived', () => {
    expect(collectedIn([booking, thb], '2027-03').get('USD')).toBe(6000);
    expect(collectedIn([booking, thb], '2027-03').get('BDT')).toBe(1800000);
  });
  it('expects late money this month and other money by its due date', () => {
    const f = forecast([booking], DEMO_TODAY, 3);
    expect(f[0].month).toBe('2027-03');
    // Design system: 4,000 late. Core screens and Handoff: due in March.
    expect(f[0].money.get('USD')).toBe(4000 + 14000 + 12000);
    expect(f[1].money.get('USD')).toBeUndefined();
  });
  it('puts late invoices first', () => {
    const rows = invoices(projects, DEMO_TODAY);
    expect(rows[0].state).toBe('Late');
    expect(rows.filter(r => r.state === 'Late').map(r => r.daysLate)).toEqual([...rows.filter(r => r.state === 'Late').map(r => r.daysLate)].sort((a, b) => b - a));
  });
});

describe('people and bookings', () => {
  const maya = DEMO_PEOPLE.find(p => p.id === 'maya')!;
  const b = (h: number, start = '2027-03-08', end = '2027-03-26'): Booking => ({ id: String(h), personId: 'maya', projectId: 'p', role: 'Designer', start, end, hoursPerWeek: h, status: 'confirmed' });
  it('weeks start on Monday', () => expect(mondayOf('2027-03-10')).toBe('2027-03-08'));
  it('adds up confirmed bookings in a week', () => expect(load(maya, [b(24), b(24)], [], '2027-03-08').booked).toBe(48));
  it('time off lowers what someone can take', () => {
    const l = load(maya, [b(24)], [{ id: 't', personId: 'maya', start: '2027-03-15', end: '2027-03-19', kind: 'Holiday', status: 'approved' }], '2027-03-15');
    expect(l.capacity).toBe(0);
    expect(l.over).toBe(true);
  });
  it('finds people booked for more hours than they have', () => {
    expect(clashes([maya], [b(24), b(24)], [], '2027-03-08', 2).length).toBe(2);
    expect(wouldClash(maya, [b(30)], [], { start: '2027-03-08', end: '2027-03-12', hoursPerWeek: 20 })).toHaveLength(1);
  });
  it('ignores requested bookings until they are confirmed', () => expect(load(maya, [{ ...b(40), status: 'requested' }], [], '2027-03-08').booked).toBe(0));
});

describe('saving a project as two rows', () => {
  it('keeps every amount out of the plain row', () => {
    const { data } = splitProject(booking);
    expect(JSON.stringify(data)).not.toMatch(/12000|10000|6000|14000|48000/);
  });
  it('joins back to the same project', () => {
    const { data, money } = splitProject(booking);
    const back = joinProject(data, money);
    expect(back.value).toBe(booking.value);
    expect(back.milestones.map(m => [m.amount, m.payments.length])).toEqual(booking.milestones.map(m => [m.amount, m.payments.length]));
  });
  it('without the money row, lateness still works but no figures show', () => {
    const { data } = splitProject(booking);
    const hidden = joinProject(data, null);
    expect(hidden.amountsShown).toBe(false);
    expect(hidden.value).toBe(0);
    expect(hidden.milestones[1].invoice?.dueOn).toBe('2027-02-26');
    expect(splitProject(hidden).data.invoiced).toEqual(data.invoiced);
  });
});

describe('CSV export', () => {
  it('quotes commas and stops formulas', () => {
    expect(toCsv([['Olive & Rye, Ltd', '=SUM(A1)', -5, 'say "hi"']])).toBe('\uFEFF"Olive & Rye, Ltd",\'=SUM(A1),-5,"say ""hi"""');
  });
});
