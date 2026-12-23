import type { Booking, Milestone, Org, Person, Project, TimeOff } from '../lib/types';
import { newChecklist } from '../lib/checklist';

/** Fictional sample data. "Today" is fixed so the sample always tells the same story. */
export const DEMO_TODAY = '2027-03-10';

export const DEMO_PEOPLE: Person[] = [
  { id: 'nadia', name: 'Nadia Rahman', email: 'nadia@studionorth.example', roles: ['Project manager'], jobTitle: 'Lead project manager', amounts: 'own', capacity: 40 },
  { id: 'farah', name: 'Farah Siddiqui', email: 'farah@studionorth.example', roles: ['Owner'], jobTitle: 'Managing director', amounts: 'all', capacity: 40 },
  { id: 'sami', name: 'Sami Noor', email: 'sami@studionorth.example', roles: ['Team member'], jobTitle: 'UI designer', amounts: 'hidden', capacity: 40 },
  { id: 'tanvir', name: 'Tanvir Hasan', email: 'tanvir@studionorth.example', roles: ['Admin'], jobTitle: 'Operations lead', amounts: 'hidden', capacity: 40 },
  { id: 'leo', name: 'Leo Martins', email: 'leo@studionorth.example', roles: ['Finance'], jobTitle: 'Finance manager', amounts: 'all', capacity: 40 },
  { id: 'elena', name: 'Elena Petrova', email: 'elena@studionorth.example', roles: ['Resource manager'], jobTitle: 'Resource manager', amounts: 'hidden', capacity: 40 },
  { id: 'daniel', name: 'Daniel Cho', email: 'daniel@studionorth.example', roles: ['Project manager'], jobTitle: 'Project manager', amounts: 'own', capacity: 40 },
  { id: 'priya', name: 'Priya Nair', email: 'priya@studionorth.example', roles: ['Project manager'], jobTitle: 'Project manager', amounts: 'own', capacity: 40 },
  { id: 'marcus', name: 'Marcus Webb', email: 'marcus@studionorth.example', roles: ['Project manager'], jobTitle: 'Project manager', amounts: 'own', capacity: 40 },
  { id: 'maya', name: 'Maya Torres', email: 'maya@studionorth.example', roles: ['Team member'], jobTitle: 'Product designer', amounts: 'hidden', capacity: 40 },
  { id: 'omar', name: 'Omar Haddad', email: 'omar@studionorth.example', roles: ['Team member'], jobTitle: 'Developer', amounts: 'hidden', capacity: 40 },
  { id: 'aisha', name: 'Aisha Bello', email: 'aisha@studionorth.example', roles: ['Team member'], jobTitle: 'UX researcher', amounts: 'hidden', capacity: 32 },
  { id: 'hana', name: 'Hana Kim', email: 'hana@studionorth.example', roles: ['Team member'], jobTitle: 'Brand designer', amounts: 'hidden', capacity: 40 },
  { id: 'theo', name: 'Theo Grant', email: 'theo@studionorth.example', roles: ['Team member'], jobTitle: 'Developer', amounts: 'hidden', capacity: 40 },
  { id: 'lucas', name: 'Lucas Ferreira', email: 'lucas@studionorth.example', roles: ['Team member'], jobTitle: 'Product designer', amounts: 'hidden', capacity: 40 },
];

/** People offered in the "View as" menu, so each role can be tried. */
export const DEMO_VIEW_AS = ['nadia', 'farah', 'tanvir', 'leo', 'elena', 'sami'];

export const DEMO_ORG: Org = {
  id: 'studio-north', name: 'Studio North', currency: 'USD',
  lists: {
    jobTitles: ['Managing director', 'Operations lead', 'Lead project manager', 'Project manager', 'Finance manager', 'Resource manager', 'Product designer', 'UI designer', 'Brand designer', 'UX researcher', 'Developer'],
    projectTypes: ['App', 'Website', 'Brand', 'Dashboard', 'Audit'],
    bookingRoles: ['Designer', 'Developer', 'Researcher', 'Brand designer'],
    industries: ['Hospitality', 'Banking', 'Food and drink', 'Health', 'Logistics', 'Retail', 'Travel', 'Finance', 'Real estate', 'Education'],
    platforms: ['Web', 'iOS', 'Android', 'Webflow', 'Shopify', 'Figma only'],
  },
  notifications: { morningEmail: false, ownerAlertDays: 3 },
};

const b = (id: string, personId: string, projectId: string, role: string, start: string, end: string, hoursPerWeek: number, status: Booking['status'] = 'confirmed', requestedBy?: string): Booking =>
  ({ id, personId, projectId, role, start, end, hoursPerWeek, status, ...(requestedBy && { requestedBy }) });

export const demoBookings = (): Booking[] => [
  b('bk1', 'maya', 'booking-app', 'Designer', '2027-01-04', '2027-03-26', 24),
  b('bk2', 'sami', 'booking-app', 'Designer', '2027-02-01', '2027-03-26', 16),
  b('bk3', 'omar', 'booking-app', 'Developer', '2027-02-15', '2027-03-26', 32),
  b('bk4', 'aisha', 'loyalty-portal', 'Researcher', '2026-12-07', '2027-03-09', 24),
  b('bk5', 'hana', 'brand-refresh', 'Brand designer', '2027-01-11', '2027-04-02', 32),
  b('bk6', 'sami', 'clinic-dashboard', 'Designer', '2027-03-08', '2027-04-30', 24),
  b('bk7', 'theo', 'grocery-app', 'Developer', '2027-02-08', '2027-04-16', 40),
  b('bk8', 'lucas', 'grocery-app', 'Designer', '2027-02-08', '2027-04-16', 32),
  b('bk9', 'maya', 'system-audit', 'Designer', '2027-02-15', '2027-03-22', 24),
  b('bk10', 'omar', 'property-portal', 'Developer', '2026-11-16', '2027-03-12', 16),
  b('bk11', 'lucas', 'fleet-tracker', 'Designer', '2027-03-15', '2027-05-28', 24, 'requested', 'nadia'),
  b('bk12', 'hana', 'rebrand', 'Brand designer', '2027-03-15', '2027-03-31', 16, 'requested', 'priya'),
];

export const demoTimeOff = (): TimeOff[] => [
  { id: 'to1', personId: 'maya', start: '2027-03-15', end: '2027-03-19', kind: 'Holiday', status: 'approved' },
  { id: 'to2', personId: 'sami', start: '2027-03-29', end: '2027-03-31', kind: 'Holiday', status: 'requested', note: 'Family visit' },
  { id: 'to3', personId: 'omar', start: '2027-03-11', end: '2027-03-11', kind: 'Sick', status: 'approved' },
];

type M = Partial<Milestone> & Pick<Milestone, 'name' | 'due' | 'amount'>;
const done = (name: string, due: string, amount: number, extra: Partial<Milestone> = {}): M =>
  ({ name, due, amount, approved: true, approvedOn: due, payments: [{ amount, on: due, reference: 'Bank transfer' }], ...extra });

function project(p: Partial<Project> & Pick<Project, 'id' | 'name' | 'client' | 'contact' | 'managerId' | 'start' | 'originalEnd'>, milestones: M[]): Project {
  return {
    team: [], stage: 'active', plannedEnd: p.originalEnd, dateChanges: [], currency: 'USD', blockers: [], onboardingLeft: 0,
    activity: [{ on: p.start, text: 'Project created' }],
    value: milestones.reduce((s, m) => s + m.amount, 0),
    ...p,
    milestones: milestones.map((m, i) => ({ id: `${p.id}-${i + 1}`, approved: false, payments: [], ...m })),
  };
}

export const demoProjects = (): Project[] => [
  project({
    id: 'booking-app', name: 'Booking app redesign', client: 'Harbor Hotels', contact: 'Lena Ortiz', contactEmail: 'lena@harborhotels.example', managerId: 'nadia',
    team: ['Maya Torres', 'Sami Noor', 'Omar Haddad'], start: '2027-01-04', originalEnd: '2027-02-26', plannedEnd: '2027-03-26',
    dateChanges: [
      { from: '2027-02-26', to: '2027-03-12', reason: 'Client content arrived late', on: '2027-02-08', by: 'Nadia Rahman' },
      { from: '2027-03-12', to: '2027-03-26', reason: 'Two pages were added to the scope', on: '2027-02-22', by: 'Nadia Rahman' },
    ],
    confirmedEnd: '2027-03-26',
    type: 'App', industry: 'Hospitality', platforms: ['iOS', 'Android', 'Web'],
    summary: 'Redesign the hotel booking app so guests can book a room in under two minutes, and give front desk staff a simple web view of each day’s bookings.',
    inScope: ['Research and UX audit', 'Design system', 'Core booking screens', 'Handoff files for developers'],
    outScope: ['Front-end development', 'Loyalty programme screens', 'Marketing website'],
    links: [{ id: 'l1', name: 'Figma file', url: 'https://www.figma.com/design/harbor-booking' }, { id: 'l2', name: 'Staging site', url: 'https://staging.harborhotels.example' }, { id: 'l3', name: 'Contract', url: 'https://drive.google.com/harbor-contract' }],
    blockers: [{ id: 'b1', what: 'waiting for payment API keys', owner: 'Omar Haddad', clearBy: '2027-03-12', holdsUp: 'Handoff and launch' }],
    activity: [
      { on: '2027-03-09', text: 'Omar Haddad reported a blocker: waiting for payment API keys' },
      { on: '2027-03-03', text: 'Core screens sent to Lena Ortiz' },
      { on: '2027-03-01', text: '$6,000 paid for Design system', money: true },
      { on: '2027-02-22', text: 'Planned end moved to 26 March: two pages were added to the scope' },
      { on: '2027-02-08', text: 'Planned end moved to 12 March: client content arrived late' },
      { on: '2027-01-04', text: 'Project created' },
    ],
  }, [
    done('Research and UX', '2027-01-22', 12000),
    { name: 'Design system', due: '2027-02-12', amount: 10000, approved: true, approvedOn: '2027-02-12', invoice: { sentOn: '2027-02-12', dueOn: '2027-02-26' }, payments: [{ amount: 6000, on: '2027-03-01', reference: 'Bank transfer HH-2204' }] },
    { name: 'Core screens', due: '2027-03-03', amount: 14000, sentOn: '2027-03-03', replyDue: '2027-03-08' },
    { name: 'Handoff and launch', due: '2027-03-26', amount: 12000 },
  ]),
  project({ id: 'loyalty-portal', name: 'Loyalty portal', client: 'Northbank', contact: 'Joel Marsh', contactEmail: 'joel@northbank.example', managerId: 'nadia', team: ['Aisha Bello'], start: '2026-12-07', originalEnd: '2027-03-09', type: 'Website', industry: 'Banking', platforms: ['Web'], summary: 'A members’ portal where Northbank customers see and spend their loyalty points.', inScope: ['Member research', 'Portal screens', 'Design handoff'], outScope: ['Points calculation rules'] }, [
    done('Discovery', '2026-12-21', 8000), done('Design', '2027-01-29', 12000),
    { name: 'Launch', due: '2027-03-09', amount: 15000, invoice: { sentOn: '2027-02-21', dueOn: '2027-03-07' } },
  ]),
  project({
    id: 'brand-refresh', name: 'Brand refresh', client: 'Olive & Rye', contact: 'Bea Lindqvist', contactEmail: 'bea@oliveandrye.example', managerId: 'nadia', team: ['Hana Kim'], start: '2027-01-11', originalEnd: '2027-02-12', plannedEnd: '2027-04-02',
    dateChanges: [
      { from: '2027-02-12', to: '2027-02-26', reason: 'Photography was delayed', on: '2027-02-01', by: 'Nadia Rahman' },
      { from: '2027-02-26', to: '2027-03-19', reason: 'Client asked for a second logo round', on: '2027-02-19', by: 'Nadia Rahman' },
      { from: '2027-03-19', to: '2027-04-02', reason: 'Packaging was added to the scope', on: '2027-03-05', by: 'Nadia Rahman' },
    ],
  }, [done('Strategy', '2027-01-29', 9000), { name: 'Homepage review', due: '2027-03-12', amount: 4000 }, { name: 'Guidelines', due: '2027-04-02', amount: 5000 }]),
  project({ id: 'clinic-dashboard', name: 'Clinic dashboard', client: 'CareWell', contact: 'Tom Adeyemi', managerId: 'nadia', team: ['Sami Noor'], start: '2027-03-08', originalEnd: '2027-04-30', onboardingLeft: 2, checklist: newChecklist('2027-03-05', 'Nadia Rahman', ['Kickoff call held', 'Shared folder set up']) }, [
    done('Upfront', '2027-03-05', 6000), { name: 'Wireframes', due: '2027-03-26', amount: 8000 }, { name: 'Final screens', due: '2027-04-30', amount: 10000 },
  ]),
  project({ id: 'fleet-tracker', name: 'Fleet tracker app', client: 'Volta', contact: 'Iris Novak', managerId: 'nadia', start: '2027-03-15', originalEnd: '2027-05-28', unstaffedRole: 'designer', type: 'App', industry: 'Logistics', platforms: ['iOS', 'Android', 'Web'], summary: 'A driver app and a dispatcher dashboard to track deliveries live and cut late drop-offs.', inScope: ['Discovery workshops', 'Driver app screens', 'Dispatcher dashboard', 'Design handoff'], outScope: ['App development', 'Branding and logo'], links: [{ id: 'l1', name: 'Figma file', url: 'https://www.figma.com/design/volta-fleet' }] }, [
    { name: 'Discovery', due: '2027-04-02', amount: 7000 }, { name: 'Design', due: '2027-04-30', amount: 25000 }, { name: 'Handoff', due: '2027-05-28', amount: 20000 },
  ]),
  project({ id: 'grocery-app', name: 'Grocery app', client: 'Freshly', contact: 'Ana Ruiz', managerId: 'nadia', team: ['Theo Grant', 'Lucas Ferreira'], start: '2027-02-08', originalEnd: '2027-04-16' }, [
    done('Research', '2027-02-26', 12000), { name: 'Wireframes', due: '2027-03-11', amount: 10000 }, { name: 'Final screens', due: '2027-04-16', amount: 18000 },
  ]),
  project({ id: 'system-audit', name: 'Design system audit', client: 'Lumen', contact: 'Karl Weiss', managerId: 'nadia', team: ['Maya Torres'], start: '2027-02-15', originalEnd: '2027-03-22' }, [
    done('Review', '2027-03-01', 7500), { name: 'the audit', due: '2027-03-22', amount: 7500 },
  ]),
  project({ id: 'travel-marketplace', name: 'Travel marketplace', client: 'Wayfare', contact: 'Noor Ali', managerId: 'nadia', stage: 'paused', reviewOn: '2027-03-20', plannedEnd: undefined, start: '2027-01-18', originalEnd: '2027-03-26' }, [
    done('Discovery', '2027-02-05', 10000), { name: 'Design', due: '2027-03-12', amount: 25000 }, { name: 'Build', due: '2027-03-26', amount: 25000 },
  ]),
  project({ id: 'investor-website', name: 'Investor website', client: 'Alder Capital', contact: 'Grace Alder', managerId: 'nadia', stage: 'completed', actualEnd: '2027-03-08', reportsDue: '2027-03-15', start: '2027-01-25', originalEnd: '2027-03-05' }, [
    done('Design', '2027-02-12', 10000), done('Build', '2027-03-05', 12000),
  ]),
  project({ id: 'property-portal', name: 'Property portal', client: 'Keystone', contact: 'Ines Moreau', contactEmail: 'ines@keystone.example', managerId: 'daniel', team: ['Omar Haddad'], start: '2026-11-16', originalEnd: '2027-03-01' }, [
    done('Discovery', '2026-12-04', 9000), { name: 'Build', due: '2027-01-29', amount: 12000, approved: true, approvedOn: '2027-02-01', invoice: { sentOn: '2027-02-03', dueOn: '2027-02-17' } }, { name: 'Launch', due: '2027-03-01', amount: 10000 },
  ]),
  project({ id: 'learning-app', name: 'Learning app', client: 'Studely', contact: 'Priit Kask', managerId: 'daniel', start: '2027-01-11', originalEnd: '2027-03-12' }, [done('Design', '2027-02-12', 14000), { name: 'Final delivery', due: '2027-03-12', amount: 9000 }]),
  project({ id: 'clinic-portal', name: 'Clinic portal', client: 'Medora', contact: 'Elif Kaya', managerId: 'daniel', start: '2027-02-01', originalEnd: '2027-04-23' }, [
    { name: 'Discovery', due: '2027-02-19', amount: 2000, approved: true, approvedOn: '2027-02-18', invoice: { sentOn: '2027-02-18', dueOn: '2027-03-04' } }, { name: 'Dashboard handoff', due: '2027-03-11', amount: 16000 }, { name: 'Final delivery', due: '2027-04-23', amount: 14000 },
  ]),
  project({ id: 'rebrand', name: 'Rebrand', client: 'Solace Spa', contact: 'Mina Park', contactEmail: 'mina@solacespa.example', managerId: 'priya', start: '2027-01-18', originalEnd: '2027-03-31' }, [
    { name: 'Moodboards', due: '2027-02-12', amount: 3500, approved: true, approvedOn: '2027-02-15', invoice: { sentOn: '2027-02-16', dueOn: '2027-03-02' } }, { name: 'Brand guide', due: '2027-02-26', amount: 9000, sentOn: '2027-02-26', replyDue: '2027-03-04' }, { name: 'Launch kit', due: '2027-03-31', amount: 6000 },
  ]),
  project({ id: 'museum-site', name: 'Museum website', client: 'Tidewater Museum', contact: 'Owen Blake', managerId: 'priya', start: '2027-02-22', originalEnd: '2027-05-14' }, [done('Discovery', '2027-03-05', 6000), { name: 'Design', due: '2027-04-09', amount: 12000 }, { name: 'Build', due: '2027-05-14', amount: 14000 }]),
  project({ id: 'podcast-site', name: 'Podcast website', client: 'Loud Room', contact: 'Dee Walsh', managerId: 'nadia', stage: 'closed', start: '2026-10-05', originalEnd: '2026-11-27', plannedEnd: '2026-12-04', actualEnd: '2026-12-02' }, [done('Design and build', '2026-12-02', 11000)]),
];
