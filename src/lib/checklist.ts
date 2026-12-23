import type { Check, Day, Project } from './types';

const ITEMS: [Check['group'], string][] = [
  ['Before work starts', 'Contract signed'],
  ['Before work starts', 'Upfront invoice sent'],
  ['Before work starts', 'Kickoff call held'],
  ['Before work starts', 'Shared folder set up'],
  ['Before work starts', 'Team booked'],
  ['Before work starts', 'Client contacts added'],
  ['During the project', 'Weekly update sent to the client'],
  ['During the project', 'Changes to scope written down'],
  ['Closing', 'Final files handed over'],
  ['Closing', 'Final invoice sent'],
  ['Closing', 'Closure report uploaded'],
  ['Closing', 'Client asked for feedback'],
];

/** A new project's checklist. Items in `open` stay unticked; the rest are done on `on`. */
export function newChecklist(on: Day, by: string, open?: string[]): Check[] {
  return ITEMS.map(([group, text], i) => {
    const done = open && group === 'Before work starts' && !open.includes(text);
    return { id: `c${i + 1}`, group, text, ...(done && { done: on, by }) };
  });
}

/** Onboarding checks still open. Projects without a checklist keep the number they were given. */
export const onboardingLeft = (p: Project) =>
  p.checklist ? p.checklist.filter(c => c.group === 'Before work starts' && !c.done && !c.notNeeded).length : p.onboardingLeft;

export const closingLeft = (p: Project) => (p.checklist ?? []).filter(c => c.group === 'Closing' && !c.done && !c.notNeeded);
