/** Dates are plain 'YYYY-MM-DD' strings, so a day never shifts with the time zone. */
export type Day = string;

export type Role = 'Owner' | 'Admin' | 'Project manager' | 'Finance' | 'Resource manager' | 'Team member';
export const ROLES: Role[] = ['Owner', 'Admin', 'Project manager', 'Finance', 'Resource manager', 'Team member'];

export interface Person {
  id: string;
  name: string;
  email?: string;
  /** Roles add up. The Owner includes every role. */
  roles: Role[];
  jobTitle: string;
  /** Who may see project amounts: all projects, only the projects they manage, or none. */
  amounts: 'all' | 'own' | 'hidden';
  status?: 'active' | 'invited' | 'removed';
  /** Hours a week this person can be booked. */
  capacity?: number;
}

export interface Payment { amount: number; on: Day; reference: string }

export interface Milestone {
  id: string;
  name: string;
  due: Day;
  amount: number;
  /** When it went to the client, and when their answer is due. */
  sentOn?: Day;
  replyDue?: Day;
  approved: boolean;
  approvedOn?: Day;
  approvalReference?: string;
  invoice?: { sentOn?: Day; dueOn?: Day; number?: string };
  payments: Payment[];
}

export interface Blocker {
  id: string;
  what: string;
  owner: string;
  clearBy: Day;
  holdsUp?: string;
  clearedOn?: Day;
}

export interface DateChange { from: Day; to: Day; reason: string; on: Day; by: string }

export type Stage = 'active' | 'paused' | 'completed' | 'closed' | 'cancelled';

/** `money` entries are hidden from people who cannot see project amounts. */
export interface Activity { on: Day; text: string; money?: boolean }

/** A note written on the project, such as a status note or the closure report. */
export interface Note { id: string; on: Day; by: string; kind: 'Status note' | 'Closure report'; text: string; ai?: boolean }

export interface Check { id: string; group: 'Before work starts' | 'During the project' | 'Closing'; text: string; done?: Day; by?: string; notNeeded?: boolean }

export interface Doc { id: string; name: string; size: number; kind: string; on: Day; by: string; path?: string; closureReport?: boolean }

export interface Project {
  id: string;
  name: string;
  client: string;
  contact: string;
  contactEmail?: string;
  managerId: string;
  team: string[];
  stage: Stage;
  start: Day;
  /** First end date agreed with the client. Never changes once work starts. */
  originalEnd: Day;
  plannedEnd?: Day;
  actualEnd?: Day;
  dateChanges: DateChange[];
  /** The planned end that the manager last confirmed, if it moved a long way. */
  confirmedEnd?: Day;
  reviewOn?: Day;
  currency: string;
  value: number;
  milestones: Milestone[];
  blockers: Blocker[];
  onboardingLeft: number;
  /** A role nobody is booked for yet. */
  unstaffedRole?: string;
  reportsDue?: Day;
  activity: Activity[];
  notes?: Note[];
  checklist?: Check[];
  documents?: Doc[];
  archived?: boolean;
  cancelReason?: string;
  type?: string;
  /** What the client does, from the agency's Industries list. */
  industry?: string;
  /** What the work is built for, from the agency's Platforms list. */
  platforms?: string[];
  summary?: string;
  inScope?: string[];
  outScope?: string[];
  /** Useful links, such as the design file, staging site or contract. Only http and https addresses are kept. */
  links?: ProjectLink[];
  /** False when this person may not see the amounts; the amounts are then zero, not real. */
  amountsShown?: boolean;
  version?: number;
}

export interface ProjectLink { id: string; name: string; url: string }

export type Health = 'On track' | 'At risk' | 'Off track' | 'Paused' | 'Completed' | 'Cancelled';

/** Time booked for one person on one project. */
export interface Booking {
  id: string;
  personId: string;
  projectId: string;
  role: string;
  start: Day;
  end: Day;
  hoursPerWeek: number;
  status: 'requested' | 'confirmed' | 'declined';
  requestedBy?: string;
  note?: string;
}

export interface TimeOff {
  id: string;
  personId: string;
  start: Day;
  end: Day;
  kind: 'Holiday' | 'Sick' | 'Other';
  status: 'requested' | 'approved' | 'declined';
  note?: string;
}

export interface SavedView { id: string; name: string; ownerId: string; shared: boolean; filters: { tab?: string; manager?: string; layout?: string; query?: string; health?: string } }

export interface Notice { id: string; personId: string; on: string; text: string; to: string; read?: boolean }

export interface Invitation { id: string; email: string; roles: Role[]; amounts: Person['amounts']; token: string; createdBy: string; createdOn: Day; expiresOn: Day; acceptedOn?: Day; revoked?: boolean }

export interface Org {
  id: string;
  name: string;
  currency: string;
  /** Choices offered in forms; each agency edits them in Settings. */
  lists: { jobTitles: string[]; projectTypes: string[]; bookingRoles: string[]; industries?: string[]; platforms?: string[] };
  notifications: { morningEmail: boolean; ownerAlertDays: number };
}
