import type { Day, Health, Project } from './types';
import { addDays, days, daysBetween, longDay, workingDaysBetween } from './dates';
import { onboardingLeft } from './checklist';

/** Standard agency timings. Each agency will be able to change these in Settings. */
export const TIMINGS = { staffingDays: 5, movedDays: 14, movedTimes: 3, ownerWorkingDays: 3, reportDays: 2 };

export type ReasonKind = 'approval' | 'milestone' | 'delivery' | 'blocker' | 'onboarding' | 'staffing' | 'moved' | 'review' | 'reports';

export interface Reason {
  kind: ReasonKind;
  level: 'off' | 'risk' | 'info';
  /** What is wrong, and why it matters. */
  title: string;
  why: string;
  /** The one step that clears it, as Home and the button say it. */
  step: string;
  /** Says "Open project" where the page that does the step is not built yet. */
  button: string;
  when: string;
  late: boolean;
  due: Day;
  /** First day the problem counted, used to tell the Owner. */
  since: Day;
  milestoneId?: string;
  blockerId?: string;
}

const late = (from: Day, today: Day) => `${days(daysBetween(from, today))} late`;

/** Everything that needs someone on this project, worst first. Rule-based: AI never decides health. */
export function reasons(p: Project, today: Day): Reason[] {
  if (p.stage === 'cancelled' || p.stage === 'closed') return [];
  const out: Reason[] = [];
  const day = (d: Day) => longDay(d, today);

  if (p.stage === 'paused') {
    if (p.reviewOn && p.reviewOn <= today)
      out.push({ kind: 'review', level: 'info', title: 'The review date has arrived', why: 'Resume the work, set a new date or cancel', step: 'Review the paused project', button: 'Open project', when: 'Today', late: false, due: p.reviewOn, since: p.reviewOn });
    return out;
  }
  if (p.stage === 'completed') {
    if (p.reportsDue && daysBetween(today, p.reportsDue) <= TIMINGS.reportDays + 3)
      out.push({ kind: 'reports', level: 'info', title: 'The closure report is not uploaded', why: 'The project can still be closed without it', step: 'Upload the closure report', button: 'Open project', when: p.reportsDue < today ? late(p.reportsDue, today) : p.reportsDue === today ? 'Today' : `Due ${day(p.reportsDue)}`, late: p.reportsDue < today, due: p.reportsDue, since: p.reportsDue });
    return out;
  }

  const holdsUp = p.plannedEnd && p.plannedEnd >= today ? `It holds up the planned end on ${day(p.plannedEnd)}` : 'It holds up the final delivery';

  if (p.plannedEnd && p.plannedEnd < today && !p.actualEnd)
    out.push({ kind: 'delivery', level: 'off', title: `Final delivery is ${late(p.plannedEnd, today)}`, why: 'The client has no new date yet', step: 'Agree a new delivery date', button: 'Change date', when: late(p.plannedEnd, today), late: true, due: p.plannedEnd, since: addDays(p.plannedEnd, 1) });

  for (const m of p.milestones) {
    if (m.approved) continue;
    if (m.sentOn) {
      const due = m.replyDue ?? m.due;
      if (due < today)
        out.push({ kind: 'approval', level: 'off', title: `${m.name} approval is ${late(due, today)}`, why: holdsUp, step: `Get approval for ${m.name}`, button: 'Write reminder', when: late(due, today), late: true, due, since: addDays(due, 1), milestoneId: m.id });
    } else if (m.due < today && !(p.plannedEnd && p.plannedEnd < today && m.due >= p.plannedEnd)) {
      // The last milestone is the final delivery, which is already listed above.
      out.push({ kind: 'milestone', level: 'off', title: `${m.name} is ${late(m.due, today)}`, why: holdsUp, step: `Deliver ${m.name}`, button: 'Open', when: late(m.due, today), late: true, due: m.due, since: addDays(m.due, 1), milestoneId: m.id });
    }
  }

  for (const b of p.blockers) {
    if (b.clearedOn) continue;
    const over = b.clearBy < today;
    out.push({ kind: 'blocker', level: over ? 'off' : 'risk', title: `Blocked: ${b.what}`, why: over ? `${b.owner} was due to clear it on ${day(b.clearBy)}` : `${b.owner} will clear it by ${day(b.clearBy)}`, step: `Clear a blocker: ${b.what}`, button: 'Open blocker', when: over ? late(b.clearBy, today) : b.clearBy === today ? 'Today' : `By ${day(b.clearBy)}`, late: over, due: b.clearBy, since: over ? addDays(b.clearBy, 1) : today, blockerId: b.id });
  }

  const left = onboardingLeft(p);
  if (left > 0 && p.start <= today)
    out.push({ kind: 'onboarding', level: 'risk', title: `${left} onboarding ${left === 1 ? 'check is' : 'checks are'} not finished`, why: 'Work has started without them', step: `Finish ${left} onboarding ${left === 1 ? 'check' : 'checks'}`, button: 'Open project', when: 'Today', late: false, due: today, since: p.start });

  if (p.unstaffedRole && daysBetween(today, p.start) <= TIMINGS.staffingDays)
    out.push({ kind: 'staffing', level: 'risk', title: `No ${p.unstaffedRole} is booked`, why: p.start > today ? `Work starts on ${day(p.start)}` : 'Work has already started', step: `Book a ${p.unstaffedRole}`, button: 'Open project', when: p.start > today ? `Starts ${day(p.start)}` : 'Today', late: false, due: p.start > today ? p.start : today, since: addDays(p.start, -TIMINGS.staffingDays) });

  if (p.plannedEnd && p.confirmedEnd !== p.plannedEnd) {
    const moved = daysBetween(p.originalEnd, p.plannedEnd);
    if (p.dateChanges.length >= TIMINGS.movedTimes || moved > TIMINGS.movedDays)
      out.push({ kind: 'moved', level: 'risk', title: `The planned end has moved ${days(moved)}`, why: 'Agree the plan or the scope again', step: 'Confirm the new plan', button: 'Review plan', when: `Moved ${days(moved)}`, late: false, due: today, since: p.dateChanges.at(-1)?.on ?? today });
  }

  const rank = { off: 0, risk: 1, info: 2 };
  // A plan that moved matters less than anything actually late or blocked, so it goes last in its group.
  return out.sort((a, b) => rank[a.level] - rank[b.level] || Number(a.kind === 'moved') - Number(b.kind === 'moved') || a.due.localeCompare(b.due));
}

export function healthOf(p: Project, today: Day): Health {
  if (p.stage === 'cancelled') return 'Cancelled';
  if (p.stage === 'paused') return 'Paused';
  if (p.stage === 'completed' || p.stage === 'closed') return 'Completed';
  const r = reasons(p, today);
  return r.some(x => x.level === 'off') ? 'Off track' : r.some(x => x.level === 'risk') ? 'At risk' : 'On track';
}

/** Working days the project has been off track, or 0. */
export function offTrackFor(p: Project, today: Day) {
  const off = reasons(p, today).filter(r => r.level === 'off');
  if (!off.length) return 0;
  const first = off.map(r => r.since).sort()[0];
  return workingDaysBetween(addDays(first, -1), today);
}

/** The Owner hears about a project when it stays stuck, or when its plan keeps moving. */
export const needsOwner = (p: Project, today: Day, workingDays = TIMINGS.ownerWorkingDays) =>
  offTrackFor(p, today) > workingDays - 1 ? 'stuck' : reasons(p, today).some(r => r.kind === 'moved') ? 'moved' : null;

/** What the projects table shows as the next step. */
export function nextStep(p: Project, today: Day): string {
  const r = reasons(p, today)[0];
  if (r) return r.kind === 'approval' ? 'Get client approval' : r.kind === 'blocker' ? 'Clear a blocker' : r.step;
  if (p.stage === 'paused') return p.reviewOn ? `Review on ${longDay(p.reviewOn, today)}` : 'Set a review date';
  if (p.stage === 'closed') return 'Nothing to do';
  if (p.stage === 'cancelled') return 'Cancelled';
  if (p.stage === 'completed') return 'Close the project';
  const m = p.milestones.filter(x => !x.approved).sort((a, b) => a.due.localeCompare(b.due))[0];
  return m ? (m.sentOn ? `Wait for ${m.name} approval` : `Deliver ${m.name}`) : 'Record the final delivery';
}
