import { describe, expect, it } from 'vitest';
import { demoProjects, DEMO_TODAY } from '../data/demo';
import { details, fill, scrub, type DraftKind } from './ai';

const projects = demoProjects();
const kinds: DraftKind[] = ['status-note', 'closure-report', 'email-update', 'email-approval', 'email-payment'];
// The same checks the server makes before anything reaches Google.
const LEAKS = [/[$৳€£₹]\s?\d/, /\b(USD|BDT|EUR|GBP|INR|Tk)\s?\d/i, /\d[\d,.]*\s?(USD|BDT|EUR|GBP|INR|Tk|taka|dollars?)\b/i, /[\w.+-]+@[\w-]+\.[\w.]+/];

describe('what is sent to the AI', () => {
  it('never contains a client name, contact, email address or amount, for any sample project', () => {
    for (const p of projects) for (const kind of kinds) {
      const text = details(p, DEMO_TODAY, { kind, milestone: p.milestones[0], points: `Call ${p.contact} at ${p.contactEmail ?? 'x@y.example'} about the $4,500 and ৳3,000,000 for ${p.client}` });
      const words = [p.client, ...p.contact.split(' ').filter(w => w.length >= 3)];
      for (const w of words) expect(text.toLowerCase(), `${p.id} ${kind} has "${w}"`).not.toContain(w.toLowerCase());
      for (const r of LEAKS) expect(r.test(text), `${p.id} ${kind} matches ${r}`).toBe(false);
    }
  });

  it('keeps the dates and states that make a draft useful', () => {
    const p = projects.find(x => x.id === 'booking-app')!;
    const text = details(p, DEMO_TODAY, { kind: 'status-note' });
    expect(text).toContain('Today: 10 March');
    expect(text).toContain('Project: [Project], for [Client]');
    expect(text).toContain('Open blockers:');
  });

  it('replaces names in free text, longest first and as whole words', () => {
    const p = { name: 'Harbor app', client: 'Harbor Hotels', contact: 'Lena Ortiz' };
    expect(scrub('Lena from Harbor Hotels liked the Harbor app. Lenatron is a tool.', p)).toBe('[Contact] from [Client] liked the [Project]. Lenatron is a tool.');
  });

  it('removes amounts in any currency', () => {
    const p = { name: 'X', client: 'Y', contact: 'Z' };
    expect(scrub('Paid $1,200.50, then BDT 3000 and 500 taka, plus ৳1,800,000.', p)).toBe('Paid [Amount], then [Amount] and [Amount], plus [Amount].');
  });
});

describe('putting the real values back', () => {
  const p = projects.find(x => x.id === 'booking-app')!;
  const m = { ...p.milestones[0], amount: 4500, payments: [] };
  const draft = 'Hi [Contact],\n\n[Project] for [Client]: [Amount due] is open.\n\n[Sender]';

  it('fills the client, contact, project, sender and amount', () => {
    expect(fill(draft, p, { sender: 'Nadia Rahman', milestone: m, amounts: true })).toBe('Hi Lena,\n\nBooking app redesign for Harbor Hotels: $4,500 is open.\n\nNadia');
  });

  it('leaves the amount out for people who cannot see amounts', () => {
    expect(fill(draft, p, { sender: 'Nadia Rahman', milestone: m, amounts: false })).toContain('the open amount is open');
  });
});
