import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { Blocker, Day, Doc, Person, Project } from '../lib/types';
import { realToday } from '../lib/dates';
import { canManage, canOpen } from '../lib/access';
import { DEMO_TODAY } from './demo';
import { database, demo, listOf, live, MODE, ORG_KEY, Problem, type Kind, type Snapshot } from './backend';
import { supabase } from './live';

export { canManage, canSeeAmounts } from '../lib/access';

interface Toast { id: number; text: string; undo?: () => void; kind?: 'done' | 'problem'; retry?: () => void }
type Row = { id: string };

interface Store extends Omit<Snapshot, 'projects'> {
  today: Day;
  mode: typeof MODE;
  /** Only the projects this person may open. */
  projects: Project[];
  readOnly: boolean;
  toast: Toast | null;
  closeToast: () => void;
  /** A message on its own, for things that are not saved changes. Problems stay until closed. */
  notify: (text: string, kind?: 'done' | 'problem', retry?: () => void) => void;
  update: (id: string, change: (p: Project) => Project, message: string, log?: string, money?: boolean) => void;
  createProject: (p: Project, message: string) => Promise<boolean>;
  put: <T extends Row>(kind: Exclude<Kind, 'project' | 'org'>, row: T, message: string, undoable?: boolean) => Promise<boolean>;
  remove: (kind: Exclude<Kind, 'project' | 'org' | 'person'>, id: string, message: string) => Promise<boolean>;
  saveOrg: (change: Partial<Snapshot['org']>, message: string) => Promise<boolean>;
  reportBlocker: (p: Project, b: Blocker) => void;
  clearBlocker: (p: Project, b: Blocker) => void;
  /** Sends an in-app notification to other people. */
  tell: (personIds: string[], text: string, to: string) => void;
  upload: (p: Project, file: File, closureReport?: boolean) => Promise<Doc | null>;
  openDoc: (d: Doc) => Promise<void>;
  viewAs: (id: string) => void;
  reset: () => void;
  reload: () => Promise<void>;
  switchOrg: (id: string) => void;
  signOut: () => Promise<void>;
}

const Ctx = createContext<Store | null>(null);
export const useStore = () => {
  const s = useContext(Ctx);
  if (!s) throw new Error('Store is missing');
  return s;
};

const message = (e: unknown) => (e instanceof Problem ? e.message : 'Something went wrong while saving. Try again.');
export const newId = () => crypto.randomUUID();

export function StoreProvider({ children, fallback }: { children: ReactNode; fallback: (s: { loading: boolean; error?: string; retry: () => void; mode: typeof MODE }) => ReactNode }) {
  const today = MODE === 'demo' ? DEMO_TODAY : realToday();
  const [snap, setSnap] = useState<Snapshot | null>(() => (MODE === 'demo' ? demo.load() : null));
  const [loading, setLoading] = useState(MODE !== 'demo');
  const [error, setError] = useState<string>();
  const [toast, setToast] = useState<Toast | null>(null);
  const n = useRef(0);
  const ref = useRef(snap);
  ref.current = snap;
  const queue = useRef(new Map<string, Promise<unknown>>());

  const load = useCallback(async () => {
    if (MODE === 'demo') { setSnap(demo.load()); return; }
    setLoading(true);
    try {
      if (MODE === 'live') {
        const { data: s } = await supabase().auth.getSession();
        if (!s.session) { setSnap(null); setError(undefined); setLoading(false); return; }
        const l = await live.load(today);
        setSnap({ ...l, org: { id: 'live', name: 'RevPilot', currency: 'USD', lists: { jobTitles: [], projectTypes: [], bookingRoles: [] }, notifications: { morningEmail: false, ownerAlertDays: 3 } }, orgs: [], bookings: [], timeOff: [], views: [], notices: [], invitations: [] });
      } else setSnap(await database.load());
      setError(undefined);
    } catch (e) { setError(e instanceof Error ? e.message : 'The projects could not be loaded.'); setSnap(null); }
    setLoading(false);
  }, [today]);

  useEffect(() => { if (MODE !== 'demo') void load(); }, [load]);
  useEffect(() => { if (MODE === 'demo' && snap) demo.write(snap); }, [snap]);
  useEffect(() => {
    if (!toast || toast.kind === 'problem') return; // errors stay until closed
    const t = setTimeout(() => setToast(null), 7000);
    return () => clearTimeout(t);
  }, [toast]);

  const store = useMemo<Store | null>(() => {
    if (!snap) return null;
    const notify: Store['notify'] = (text, kind = 'done', retry) => setToast({ id: ++n.current, text, kind, retry });
    const setProject = (p: Project) => setSnap(s => s && { ...s, projects: s.projects.some(x => x.id === p.id) ? s.projects.map(x => (x.id === p.id ? p : x)) : [p, ...s.projects] });
    const setRow = (kind: Exclude<Kind, 'org'>, row: Row | null, id: string) => setSnap(s => {
      if (!s) return s;
      const key = listOf(kind);
      const list = s[key] as unknown as Row[];
      const next = row ? (list.some(x => x.id === id) ? list.map(x => (x.id === id ? row : x)) : [row, ...list]) : list.filter(x => x.id !== id);
      return { ...s, [key]: next, ...(kind === 'person' && row && s.me.id === id ? { me: row as Person } : {}) };
    });

    /** Saves the latest copy of a project, one save at a time per project so versions stay in order. */
    const persist = (id: string, onFail: () => void, retry: () => void) => {
      if (MODE === 'demo') return Promise.resolve(true);
      const run = (queue.current.get(id) ?? Promise.resolve()).then(async () => {
        const p = ref.current?.projects.find(x => x.id === id);
        if (!p || !ref.current) return true;
        try {
          const out = await database.save('project', p, ref.current);
          if (out?.version !== undefined) setSnap(s => s && { ...s, projects: s.projects.map(x => (x.id === id ? { ...x, version: out.version } : x)) });
          return true;
        } catch (e) {
          onFail();
          notify(message(e), 'problem', e instanceof Problem && e.stale ? () => void load() : retry);
          return false;
        }
      });
      queue.current.set(id, run);
      return run;
    };

    const update: Store['update'] = (id, change, msg, log, money) => {
      const before = snap.projects.find(p => p.id === id);
      if (!before || MODE === 'live') return;
      const next = change(before);
      const after = log ? { ...next, activity: [{ on: today, text: log, ...(money && { money }) }, ...next.activity] } : next;
      setProject(after);
      const undo = () => {
        const current = ref.current?.projects.find(p => p.id === id);
        setProject({ ...before, version: current?.version });
        setToast(null);
        void persist(id, () => current && setProject(current), undo);
      };
      setToast({ id: ++n.current, text: msg, undo });
      void persist(id, () => setProject(before), () => update(id, change, msg, log, money));
    };

    const put: Store['put'] = async (kind, row, msg, undoable = true) => {
      const before = (snap[listOf(kind)] as unknown as Row[]).find(x => x.id === row.id) ?? null;
      setRow(kind, row, row.id);
      try {
        if (MODE === 'db') await database.save(kind, row, snap);
        const undo = undoable ? () => {
          setRow(kind, before, row.id); setToast(null);
          if (MODE === 'db') void (before ? database.save(kind, before, snap) : database.remove(kind, row.id)).catch(e => notify(message(e), 'problem'));
        } : undefined;
        if (msg) setToast({ id: ++n.current, text: msg, undo });
        return true;
      } catch (e) {
        setRow(kind, before, row.id);
        notify(message(e), 'problem', () => void put(kind, row, msg, undoable));
        return false;
      }
    };

    async function createProject(p: Project, msg: string): Promise<boolean> {
      setProject(p);
      const ok = await persist(p.id, () => setSnap(s => s && { ...s, projects: s.projects.filter(x => x.id !== p.id) }), () => void createProject(p, msg));
      if (ok) notify(msg);
      return ok;
    }

    return {
      ...snap, today, mode: MODE, readOnly: MODE === 'live', toast, notify,
      projects: snap.projects.filter(p => canOpen(snap.me, p)),
      closeToast: () => setToast(null),
      update,
      createProject,
      put,
      async remove(kind, id, msg) {
        const before = (snap[listOf(kind)] as unknown as Row[]).find(x => x.id === id) ?? null;
        setRow(kind, null, id);
        try {
          if (MODE === 'db') await database.remove(kind, id);
          if (msg) setToast({ id: ++n.current, text: msg, undo: before ? () => { void put(kind, before, '', false); setToast(null); } : undefined });
          return true;
        } catch (e) {
          setRow(kind, before, id);
          notify(message(e), 'problem');
          return false;
        }
      },
      async saveOrg(change, msg) {
        const before = snap.org, after = { ...snap.org, ...change };
        setSnap(s => s && { ...s, org: after });
        try {
          if (MODE === 'db') await database.save('org', after, snap);
          notify(msg);
          return true;
        } catch (e) {
          setSnap(s => s && { ...s, org: before });
          notify(message(e), 'problem');
          return false;
        }
      },
      reportBlocker(p, b) {
        const log = `${snap.me.name} reported a blocker: ${b.what}`;
        if (MODE !== 'db' || canManage(snap.me, p)) return update(p.id, x => ({ ...x, blockers: [...x.blockers, b] }), 'Blocker reported', log);
        setProject({ ...p, blockers: [...p.blockers, b], activity: [{ on: today, text: log }, ...p.activity] });
        database.blocker(p.id, 'add', b as unknown as { id: string }, log, today).then(() => { notify('Blocker reported'); void load(); }, e => { setProject(p); notify(message(e), 'problem'); });
      },
      clearBlocker(p, b) {
        const log = `Blocker cleared: ${b.what}`;
        if (MODE !== 'db' || canManage(snap.me, p)) return update(p.id, x => ({ ...x, blockers: x.blockers.map(y => (y.id === b.id ? { ...y, clearedOn: today } : y)) }), 'Blocker cleared', log);
        setProject({ ...p, blockers: p.blockers.map(y => (y.id === b.id ? { ...y, clearedOn: today } : y)) });
        database.blocker(p.id, 'clear', { id: b.id }, log, today).then(() => { notify('Blocker cleared'); void load(); }, e => { setProject(p); notify(message(e), 'problem'); });
      },
      tell(personIds, text, to) {
        // Telling colleagues never gets in the way: the change itself is already saved.
        for (const personId of new Set(personIds)) {
          if (!personId || personId === snap.me.id) continue;
          const notice = { id: newId(), personId, on: new Date().toISOString(), text, to };
          if (MODE === 'db') void database.save('notice', notice, snap).catch(() => undefined);
          else setRow('notice', notice, notice.id);
        }
      },
      async upload(p, file, closureReport) {
        if (file.size > 10 * 1024 * 1024) { notify(`${file.name} is larger than 10 MB. Make it smaller, or share a link instead.`, 'problem'); return null; }
        try {
          const path = MODE === 'db' ? await database.upload(snap.org.id, p.id, file) : undefined;
          return { id: newId(), name: file.name, size: file.size, kind: file.type || 'file', on: today, by: snap.me.name, ...(path && { path }), ...(closureReport && { closureReport }) };
        } catch (e) { notify(message(e), 'problem'); return null; }
      },
      async openDoc(d) {
        if (MODE !== 'db' || !d.path) return notify('Sample files cannot be opened. With real data the file opens in a new tab.');
        try { window.open(await database.download(d.path), '_blank', 'noopener'); } catch (e) { notify(message(e), 'problem'); }
      },
      viewAs(id) {
        localStorage.setItem('revpilot-view', id);
        setSnap(s => s && { ...s, me: s.people.find(p => p.id === id) ?? s.me });
      },
      reset() { demo.reset(); setSnap(demo.load()); setToast(null); },
      reload: load,
      switchOrg(id) { localStorage.setItem(ORG_KEY, id); void load(); },
      async signOut() { if (MODE !== 'demo') { await supabase().auth.signOut(); setSnap(null); } },
    };
  }, [snap, today, toast, load]);

  if (!store) return <>{fallback({ loading, error, retry: () => void load(), mode: MODE })}</>;
  return <Ctx.Provider value={store}>{children}</Ctx.Provider>;
}
