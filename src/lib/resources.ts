// Who is booked when. Weeks start on Monday.
import type { Booking, Day, Person, TimeOff } from './types';
import { addDays } from './dates';

export const mondayOf = (d: Day) => {
  const t = new Date(`${d}T12:00:00Z`);
  return addDays(d, -((t.getUTCDay() + 6) % 7));
};
export const weeks = (from: Day, n: number) => Array.from({ length: n }, (_, i) => addDays(mondayOf(from), i * 7));

const overlaps = (aStart: Day, aEnd: Day, bStart: Day, bEnd: Day) => aStart <= bEnd && bStart <= aEnd;

/** Working days of time off inside one week (Monday to Friday). */
export function daysOffInWeek(off: TimeOff[], week: Day) {
  let n = 0;
  for (let i = 0; i < 5; i++) {
    const d = addDays(week, i);
    if (off.some(t => t.status === 'approved' && t.start <= d && d <= t.end)) n++;
  }
  return n;
}

/** Hours booked for one person in one week, and what they can take after time off. */
export function load(person: Person, bookings: Booking[], off: TimeOff[], week: Day) {
  const end = addDays(week, 4);
  const mine = bookings.filter(b => b.personId === person.id && b.status === 'confirmed' && overlaps(b.start, b.end, week, end));
  const booked = mine.reduce((s, b) => s + b.hoursPerWeek, 0);
  const daysOff = daysOffInWeek(off.filter(t => t.personId === person.id), week);
  const capacity = Math.round(((person.capacity ?? 40) * (5 - daysOff)) / 5);
  return { booked, capacity, daysOff, over: booked > capacity, bookings: mine };
}

export interface Clash { person: Person; week: Day; booked: number; capacity: number; daysOff: number }

/** Weeks where someone is booked for more hours than they have. */
export function clashes(people: Person[], bookings: Booking[], off: TimeOff[], from: Day, n = 8): Clash[] {
  return people.flatMap(person => weeks(from, n).flatMap(week => {
    const l = load(person, bookings, off, week);
    return l.over ? [{ person, week, booked: l.booked, capacity: l.capacity, daysOff: l.daysOff }] : [];
  }));
}

/** What a new booking would do to someone's weeks. */
export function wouldClash(person: Person, bookings: Booking[], off: TimeOff[], b: Pick<Booking, 'start' | 'end' | 'hoursPerWeek'>) {
  const out: Clash[] = [];
  for (let week = mondayOf(b.start); week <= b.end; week = addDays(week, 7)) {
    const l = load(person, bookings, off, week);
    if (l.booked + b.hoursPerWeek > l.capacity) out.push({ person, week, booked: l.booked + b.hoursPerWeek, capacity: l.capacity, daysOff: l.daysOff });
  }
  return out;
}
