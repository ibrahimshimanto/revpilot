// Who may see and do what. The screens ask these questions; in the database, the same rules
// are enforced again (supabase/migrations), so hiding a button is never the only protection.
import type { Person, Project, Role } from './types';

/** Roles add up, and the Owner includes every role. */
export const has = (me: Person, role: Role) => me.roles.includes('Owner') || me.roles.includes(role);
export const hasAny = (me: Person, ...roles: Role[]) => roles.some(r => has(me, r));
export const isOwner = (me: Person) => me.roles.includes('Owner');

/** Owners and Admins look after every project. */
export const seesPortfolio = (me: Person) => hasAny(me, 'Admin');

export const canOpen = (me: Person, p: Project) =>
  hasAny(me, 'Admin', 'Finance', 'Resource manager') || (has(me, 'Project manager') && p.managerId === me.id) || p.team.includes(me.name) || p.managerId === me.id;

export const canManage = (me: Person, p: Project) => hasAny(me, 'Admin') || (has(me, 'Project manager') && p.managerId === me.id);

export const canSeeAmounts = (me: Person, p: Project) =>
  p.amountsShown !== false && (me.amounts === 'all' || (me.amounts === 'own' && p.managerId === me.id));

/** Finance records invoices and payments on any project; managers on their own. */
export const canRecordMoney = (me: Person, p: Project) => canSeeAmounts(me, p) && (has(me, 'Finance') || canManage(me, p));

export const canCreateProject = (me: Person) => hasAny(me, 'Admin', 'Project manager');
/** Only finished or cancelled projects can be archived, by their manager, an Admin or the Owner. */
export const canArchive = (me: Person, p: Project) => canManage(me, p) && ['closed', 'cancelled'].includes(p.stage);
export const canHandOver = (me: Person) => hasAny(me, 'Admin');

export const seesFinancials = (me: Person) => me.amounts !== 'hidden';
export const plansResources = (me: Person) => hasAny(me, 'Admin', 'Resource manager');
export const requestsBookings = (me: Person) => plansResources(me) || has(me, 'Project manager');

export const managesMembers = (me: Person) => hasAny(me, 'Admin');
/** Only an Owner adds Owners or Admins, or shows amounts to an Admin. */
export const canGrant = (me: Person, roles: Role[], amounts: Person['amounts']) =>
  isOwner(me) || (has(me, 'Admin') && !roles.some(r => r === 'Owner' || r === 'Admin') && amounts !== 'all');

/** What a new member may see unless the Owner says otherwise. Team members never see amounts. */
export function defaultAmounts(roles: Role[]): Person['amounts'] {
  if (roles.includes('Owner') || roles.includes('Finance')) return 'all';
  if (roles.includes('Project manager')) return 'own';
  return 'hidden';
}

/** "Project manager and Finance". */
export const rolesText = (roles: Role[]) => roles.length <= 1 ? (roles[0] ?? 'No role') : `${roles.slice(0, -1).join(', ')} and ${roles.at(-1)!.toLowerCase()}`;
