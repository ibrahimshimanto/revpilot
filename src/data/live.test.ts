import { expect, it } from 'vitest';
import { fromLegacy } from './live';
import { healthOf } from '../lib/health';
import { collected, lateAmount } from '../lib/money';

const today = '2027-03-10';
const legacy = (extra = {}) => ({
  id: 'x', name: 'Site', company: 'Acme', client: 'Jo', pm: 'A', start: '2027-01-01', end: '2027-04-01', status: 'In Progress', value: '3000', upfront: '500', currency: 'USD',
  checks: Object.fromEntries([6, 3, 6].flatMap((n, g) => Array.from({ length: n }, (_, i) => [`${g}-${i}`, { done: true }]))),
  milestones: [
    { id: '1', title: 'One', due: '2027-02-01', amount: 1000, delivery: 'Approved', invoice: 'Paid', paidDate: '2027-02-05', approval: 'mail' },
    { id: '2', title: 'Two', due: '2027-03-20', amount: 1500, delivery: 'In Progress', invoice: 'Sent', paidDate: '' },
  ], ...extra,
});

it('reads a project saved by the current app', () => {
  const p = fromLegacy(legacy(), today);
  expect(p.client).toBe('Acme');
  expect(collected(p)).toBe(1500);
  expect(healthOf(p, today)).toBe('On track');
});
it('never calls an invoice late when the old app stored no due date', () => expect(lateAmount(fromLegacy(legacy(), today), today)).toBe(0));
it('maps the old statuses', () => {
  expect(fromLegacy(legacy({ status: 'On Hold' }), today).stage).toBe('paused');
  expect(fromLegacy(legacy({ status: 'Closed — Fully Paid', completed: '2027-02-01' }), today).stage).toBe('closed');
});
it('is at risk when onboarding checks are open', () => expect(healthOf(fromLegacy(legacy({ checks: {} }), today), today)).toBe('At risk'));
