import type { Day } from './types';

const at = (d: Day) => Date.parse(`${d}T12:00:00Z`);
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

/** Whole days from a to b. Positive when b is later. */
export const daysBetween = (a: Day, b: Day) => Math.round((at(b) - at(a)) / 86_400_000);

export const addDays = (d: Day, n: number): Day => new Date(at(d) + n * 86_400_000).toISOString().slice(0, 10);

const weekday = (d: Day) => new Date(at(d)).getUTCDay();

/** Working days (Monday to Friday) after a, up to and including b. */
export function workingDaysBetween(a: Day, b: Day) {
  let n = 0;
  for (let d = addDays(a, 1); d <= b; d = addDays(d, 1)) if (weekday(d) % 6 !== 0) n++;
  return n;
}

/** "26 March" or, when the year differs from today's, "26 March 2026". */
export function longDay(d: Day, today: Day) {
  const [y, m, n] = d.split('-').map(Number);
  return `${n} ${MONTHS[m - 1]}${y === Number(today.slice(0, 4)) ? '' : ` ${y}`}`;
}

/** "26 Mar", with the year only when it differs from today's. */
export function shortDay(d: Day, today: Day) {
  const [y, m, n] = d.split('-').map(Number);
  return `${n} ${MONTHS[m - 1].slice(0, 3)}${y === Number(today.slice(0, 4)) ? '' : ` ${y}`}`;
}

export const days = (n: number) => `${n} ${n === 1 ? 'day' : 'days'}`;

export const realToday = (timeZone = 'Asia/Dhaka'): Day =>
  new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
