import { describe, expect, it } from 'vitest';
import type { Milestone, Project } from './types';
import { healthOf, needsOwner, offTrackFor, reasons } from './health';
import { daysLate, lateAmount, money, owed } from './money';
import { daysBetween, workingDaysBetween } from './dates';

const today = '2027-03-10';
const milestone = (m: Partial<Milestone> = {}): Milestone => ({ id: 'm1', name: 'Core screens', due: '2027-03-20', amount: 1000, approved: false, payments: [], ...m });
const project = (p: Partial<Project> = {}): Project => ({
  id: 'p', name: 'P', client: 'C', contact: 'L', managerId: 'x', team: [], stage: 'active', start: '2027-01-04', originalEnd: '2027-03-26', plannedEnd: '2027-03-26',
  dateChanges: [], currency: 'USD', value: 1000, milestones: [milestone()], blockers: [], onboardingLeft: 0, activity: [], ...p,
});

describe('project health', () => {
  it('is on track when nothing is late or blocked', () => expect(healthOf(project(), today)).toBe('On track'));

  it('goes off track the morning after the client reply was due, not on the day', () => {
    const p = (replyDue: string) => project({ milestones: [milestone({ sentOn: '2027-03-03', replyDue })] });
    expect(healthOf(p('2027-03-10'), today)).toBe('On track');
    expect(healthOf(p('2027-03-09'), today)).toBe('Off track');
    expect(reasons(p('2027-03-08'), today)[0].title).toBe('Core screens approval is 2 days late');
  });

  it('is at risk while a blocker is open, and off track once its date passes', () => {
    const p = (clearBy: string, clearedOn?: string) => project({ blockers: [{ id: 'b', what: 'waiting for keys', owner: 'Omar', clearBy, clearedOn }] });
    expect(healthOf(p('2027-03-12'), today)).toBe('At risk');
    expect(healthOf(p('2027-03-09'), today)).toBe('Off track');
    expect(healthOf(p('2027-03-09', today), today)).toBe('On track');
  });

  it('warns 5 days before the start when nobody is booked', () => {
    expect(healthOf(project({ start: '2027-03-15', unstaffedRole: 'designer' }), today)).toBe('At risk');
    expect(healthOf(project({ start: '2027-03-16', unstaffedRole: 'designer' }), today)).toBe('On track');
  });

  it('warns when the plan moves more than 2 weeks or 3 times, until it is confirmed', () => {
    const change = { from: '2027-03-26', to: '2027-03-27', reason: 'x', on: '2027-03-01', by: 'N' };
    expect(healthOf(project({ plannedEnd: '2027-04-09' }), today)).toBe('On track');
    expect(healthOf(project({ plannedEnd: '2027-04-10' }), today)).toBe('At risk');
    expect(healthOf(project({ plannedEnd: '2027-03-27', dateChanges: [change, change, change] }), today)).toBe('At risk');
    expect(healthOf(project({ plannedEnd: '2027-04-10', confirmedEnd: '2027-04-10' }), today)).toBe('On track');
  });

  it('checks onboarding from the start date only', () => {
    expect(healthOf(project({ onboardingLeft: 2, start: '2027-03-11' }), today)).toBe('On track');
    expect(healthOf(project({ onboardingLeft: 2, start: today }), today)).toBe('At risk');
  });

  it('keeps late payments out of health', () => {
    const p = project({ milestones: [milestone({ approved: true, invoice: { dueOn: '2027-02-26' } })] });
    expect(healthOf(p, today)).toBe('On track');
    expect(lateAmount(p, today)).toBe(1000);
  });

  it('shows paused and closed projects without problems', () => {
    expect(healthOf(project({ stage: 'paused', plannedEnd: undefined }), today)).toBe('Paused');
    expect(reasons(project({ stage: 'closed', plannedEnd: '2027-01-01' }), today)).toEqual([]);
  });

  it('tells the Owner after 3 working days off track, skipping the weekend', () => {
    const p = (replyDue: string) => project({ milestones: [milestone({ sentOn: '2027-02-01', replyDue })] });
    expect(offTrackFor(p('2027-03-04'), today)).toBe(4); // Fri 5, Mon 8, Tue 9, Wed 10
    expect(needsOwner(p('2027-03-04'), today)).toBe('stuck');
    expect(offTrackFor(p('2027-03-08'), today)).toBe(2);
    expect(needsOwner(p('2027-03-08'), today)).toBeNull();
  });
});

describe('money', () => {
  it('keeps the balance after a part payment, and stays late until it is cleared', () => {
    const m = milestone({ amount: 10000, invoice: { dueOn: '2027-02-26' }, payments: [{ amount: 6000, on: '2027-03-01', reference: '' }] });
    expect(owed(m)).toBe(4000);
    expect(daysLate(m, today)).toBe(12);
    m.payments.push({ amount: 4000, on: today, reference: '' });
    expect(owed(m)).toBe(0);
    expect(daysLate(m, today)).toBe(0);
  });
  it('formats each currency on its own', () => {
    expect(money(48000)).toBe('$48,000');
    expect(money(1500, 'BDT')).toContain('1,500');
  });
});

it('counts days', () => {
  expect(daysBetween('2027-02-26', '2027-03-26')).toBe(28);
  expect(workingDaysBetween('2027-03-05', '2027-03-08')).toBe(1);
});
