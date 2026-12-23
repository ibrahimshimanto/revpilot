// Where the data lives. "demo" keeps sample data in this browser; "db" uses Supabase with
// sign-in and database rules; "live" reads the old app's projects without changing them.
import type { Booking, Day, Invitation, Notice, Org, Person, Project, SavedView, TimeOff } from '../lib/types';
import { DEMO_ORG, DEMO_PEOPLE, demoBookings, demoProjects, demoTimeOff } from './demo';
import { joinProject, splitProject, type MoneyRow } from '../lib/split';
import { loadLive, supabase } from './live';

export type Mode = 'demo' | 'db' | 'live';
export const MODE: Mode = (['db', 'live'].includes(import.meta.env.VITE_DATA) ? import.meta.env.VITE_DATA : 'demo') as Mode;

export interface Snapshot {
  org: Org;
  orgs: { id: string; name: string }[];
  me: Person;
  people: Person[];
  projects: Project[];
  bookings: Booking[];
  timeOff: TimeOff[];
  views: SavedView[];
  notices: Notice[];
  invitations: Invitation[];
}

export type Kind = 'project' | 'booking' | 'timeOff' | 'view' | 'notice' | 'invitation' | 'person' | 'org';
const LIST: Record<Exclude<Kind, 'org'>, keyof Snapshot> = { project: 'projects', booking: 'bookings', timeOff: 'timeOff', view: 'views', notice: 'notices', invitation: 'invitations', person: 'people' };
export const listOf = (k: Exclude<Kind, 'org'>) => LIST[k];

export class Problem extends Error {
  constructor(message: string, readonly stale = false) { super(message); }
}

/* ---------------- Sample data in this browser ---------------- */

const KEY = 'revpilot-demo-v2';
type Stored = Omit<Snapshot, 'me' | 'orgs'>;
const fresh = (): Stored => ({ org: DEMO_ORG, people: DEMO_PEOPLE, projects: demoProjects(), bookings: demoBookings(), timeOff: demoTimeOff(), views: [], notices: [], invitations: [] });
function readDemo(): Stored {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) ?? '') as Stored;
    if (s.people?.[0]?.roles) return s;
  } catch { /* first visit */ }
  return fresh();
}

export const demo = {
  load(): Snapshot {
    const s = readDemo();
    const me = s.people.find(p => p.id === localStorage.getItem('revpilot-view')) ?? s.people[0];
    return { ...s, me, orgs: [{ id: s.org.id, name: s.org.name }] };
  },
  write(s: Snapshot) {
    const { me: _me, orgs: _orgs, ...rest } = s;
    localStorage.setItem(KEY, JSON.stringify(rest));
  },
  reset() { localStorage.removeItem(KEY); },
};

/* ---------------- Supabase with database rules ---------------- */

/* eslint-disable @typescript-eslint/no-explicit-any */
const db = () => supabase();
const fail = (what: string) => (e: { message?: string; code?: string } | null) => {
  if (!e) return;
  if (e.message?.includes('stale')) throw new Problem('Someone else changed this project a moment ago. Reload the page to see their change, then try again.', true);
  if (e.code === '42501' || e.message?.includes('row-level security')) throw new Problem(`You don't have permission to ${what}.`);
  throw new Problem(`We couldn't ${what}. Check your connection and try again.`);
};

const toPerson = (r: any): Person => ({ id: r.id, name: r.name, email: r.email ?? undefined, roles: r.roles, jobTitle: r.job_title ?? '', amounts: r.amounts, status: r.status, capacity: r.capacity ?? 40 });

export const ORG_KEY = 'revpilot-org';

export const database = {
  async load(): Promise<Snapshot | null> {
    const { data: s } = await db().auth.getSession();
    if (!s.session) return null;
    const uid = s.session.user.id;
    const { data: mine, error } = await db().from('org_members').select('id, org_id, orgs(id, name)').eq('user_id', uid).eq('status', 'active');
    fail('load your agency')(error);
    if (!mine?.length) throw new Problem('This account is not a member of an agency yet. Ask your agency for an invitation link.');
    const orgs = mine.map((m: any) => ({ id: m.orgs.id, name: m.orgs.name }));
    const orgId = orgs.find(o => o.id === localStorage.getItem(ORG_KEY))?.id ?? orgs[0].id;
    const myId = mine.find((m: any) => m.org_id === orgId)!.id;

    const [org, people, projects, money, bookings, timeOff, views, notices, invitations] = await Promise.all([
      db().from('orgs').select('*').eq('id', orgId).single(),
      db().from('org_members').select('id, name, email, roles, job_title, amounts, status, capacity').eq('org_id', orgId).neq('status', 'removed').order('name'),
      db().from('projects_v2').select('id, data, version, manager_id').eq('org_id', orgId),
      db().from('project_money').select('project_id, data').eq('org_id', orgId),
      db().from('bookings').select('*').eq('org_id', orgId),
      db().from('time_off').select('*').eq('org_id', orgId),
      db().from('saved_views').select('*').eq('org_id', orgId),
      db().from('notices').select('*').eq('member_id', myId).order('created_at', { ascending: false }).limit(50),
      db().from('invitations').select('*').eq('org_id', orgId),
    ]);
    for (const r of [org, people, projects, money, bookings, timeOff, views, notices]) fail('load your projects')(r.error);
    const moneyBy = new Map((money.data ?? []).map((m: any) => [m.project_id, m.data as MoneyRow]));
    const everyone = (people.data ?? []).map(toPerson);
    return {
      org: { id: org.data.id, name: org.data.name, currency: org.data.currency, lists: org.data.lists, notifications: org.data.notifications },
      orgs,
      me: everyone.find(p => p.id === myId)!,
      people: everyone,
      projects: (projects.data ?? []).map((r: any) => joinProject({ ...r.data, id: r.id, managerId: r.manager_id }, moneyBy.get(r.id) ?? null, r.version)),
      bookings: (bookings.data ?? []).map((r: any) => ({ id: r.id, personId: r.member_id, projectId: r.project_id, role: r.role, start: r.start_on, end: r.end_on, hoursPerWeek: r.hours_per_week, status: r.status, requestedBy: r.requested_by ?? undefined, note: r.note ?? undefined })),
      timeOff: (timeOff.data ?? []).map((r: any) => ({ id: r.id, personId: r.member_id, start: r.start_on, end: r.end_on, kind: r.kind, status: r.status, note: r.note ?? undefined })),
      views: (views.data ?? []).map((r: any) => ({ id: r.id, name: r.name, ownerId: r.member_id, shared: r.shared, filters: r.filters })),
      notices: (notices.data ?? []).map((r: any) => ({ id: r.id, personId: r.member_id, on: r.created_at, text: r.text, to: r.link, read: !!r.read_at })),
      invitations: (invitations.data ?? []).map((r: any) => ({ id: r.id, email: r.email, roles: r.roles, amounts: r.amounts, token: r.token, createdBy: r.created_by, createdOn: r.created_at.slice(0, 10), expiresOn: r.expires_at.slice(0, 10), acceptedOn: r.accepted_at?.slice(0, 10), revoked: r.revoked })),
    };
  },

  async save(kind: Kind, row: any, s: Snapshot): Promise<Partial<Project> | void> {
    const org_id = s.org.id;
    if (kind === 'project') {
      const p = row as Project;
      const { data, money } = splitProject(p);
      const ids = (names: string[]) => names.map(n => s.people.find(x => x.name === n)?.id).filter(Boolean);
      const { data: version, error } = await db().rpc('save_project', {
        p_id: p.id, p_org: org_id, p_manager: p.managerId, p_team: ids(p.team), p_stage: p.stage, p_archived: !!p.archived,
        p_data: data, p_money: p.amountsShown === false ? null : money, p_version: p.version ?? 0,
      });
      fail('save this project')(error);
      return { version: version as number };
    }
    if (kind === 'booking') {
      const b = row as Booking;
      fail('save this booking')((await db().from('bookings').upsert({ id: b.id, org_id, member_id: b.personId, project_id: b.projectId, role: b.role, start_on: b.start, end_on: b.end, hours_per_week: b.hoursPerWeek, status: b.status, requested_by: b.requestedBy ?? null, note: b.note ?? null })).error);
    } else if (kind === 'timeOff') {
      const t = row as TimeOff;
      fail('save this time off')((await db().from('time_off').upsert({ id: t.id, org_id, member_id: t.personId, start_on: t.start, end_on: t.end, kind: t.kind, status: t.status, note: t.note ?? null })).error);
    } else if (kind === 'view') {
      const v = row as SavedView;
      fail('save this view')((await db().from('saved_views').upsert({ id: v.id, org_id, member_id: v.ownerId, name: v.name, shared: v.shared, filters: v.filters })).error);
    } else if (kind === 'notice') {
      const n = row as Notice;
      // A new notice is for someone else, so it is inserted; only its reader may mark it read.
      if (n.read) fail('mark this as read')((await db().from('notices').update({ read_at: new Date().toISOString() }).eq('id', n.id)).error);
      else fail('send this notification')((await db().from('notices').insert({ id: n.id, org_id, member_id: n.personId, text: n.text, link: n.to })).error);
    } else if (kind === 'invitation') {
      const i = row as Invitation;
      fail('save this invitation')((await db().from('invitations').upsert({ id: i.id, org_id, email: i.email, roles: i.roles, amounts: i.amounts, token: i.token, created_by: i.createdBy, expires_at: i.expiresOn, revoked: !!i.revoked })).error);
    } else if (kind === 'person') {
      const p = row as Person;
      fail('change this member')((await db().rpc('update_member', { p_id: p.id, p_roles: p.roles, p_amounts: p.amounts, p_job_title: p.jobTitle, p_status: p.status ?? 'active', p_capacity: p.capacity ?? 40, p_name: p.name })).error);
    } else if (kind === 'org') {
      const o = row as Org;
      fail('save the agency settings')((await db().from('orgs').update({ name: o.name, currency: o.currency, lists: o.lists, notifications: o.notifications }).eq('id', o.id)).error);
    }
  },

  async remove(kind: Kind, id: string) {
    const table = { booking: 'bookings', timeOff: 'time_off', view: 'saved_views', notice: 'notices', invitation: 'invitations' }[kind as string];
    if (!table) throw new Problem('This cannot be deleted.');
    fail('delete this')((await db().from(table).delete().eq('id', id)).error);
  },

  /** Team members may report and clear blockers without being able to edit the project. */
  async blocker(projectId: string, action: 'add' | 'clear', blocker: { id: string } & Record<string, unknown>, log: string, today: Day) {
    fail(action === 'add' ? 'report this blocker' : 'clear this blocker')((await db().rpc(action === 'add' ? 'add_blocker' : 'clear_blocker', { p_project: projectId, p_blocker: blocker, p_log: log, p_today: today })).error);
  },

  async upload(orgId: string, projectId: string, file: File) {
    const path = `${orgId}/${projectId}/${crypto.randomUUID()}-${file.name.replace(/[^\w.-]+/g, '-')}`;
    fail('upload this file')((await db().storage.from('documents').upload(path, file, { contentType: file.type || 'application/octet-stream' })).error);
    return path;
  },
  async download(path: string) {
    const { data, error } = await db().storage.from('documents').createSignedUrl(path, 60);
    fail('open this file')(error);
    return data!.signedUrl;
  },
};

export const live = { load: (today: Day) => loadLive(today) };
