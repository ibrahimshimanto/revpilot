/** Dates are plain 'YYYY-MM-DD' strings, so a day never shifts with the time zone. */
export type Day = string;

export type Role = 'Owner' | 'Admin' | 'Project manager' | 'Finance' | 'Resource manager' | 'Team member';

export interface Person {
  id: string;
  name: string;
  role: Role;
  jobTitle: string;
  amounts: 'all' | 'own' | 'hidden';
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
  invoice?: { sentOn?: Day; dueOn?: Day };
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

/** A note written on the project, such as a status note or the closure report. */
export interface Note { id: string; on: Day; by: string; kind: 'Status note' | 'Closure report'; text: string; ai?: boolean }

export type Stage = 'active' | 'paused' | 'completed' | 'closed' | 'cancelled';

/** `money` entries are hidden from people who cannot see project amounts. */
export interface Activity { on: Day; text: string; money?: boolean }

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
}

export type Health = 'On track' | 'At risk' | 'Off track' | 'Paused' | 'Completed' | 'Cancelled';
