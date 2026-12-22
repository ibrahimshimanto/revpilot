import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { Day, Person, Project } from '../lib/types';
import { realToday } from '../lib/dates';
import { DEMO_PEOPLE, DEMO_TODAY, demoProjects } from './demo';
import { LIVE, loadLive, supabase } from './live';

interface Toast { id: number; text: string; undo?: () => void; kind?: 'done' | 'problem'; retry?: () => void }
interface Store {
  today: Day;
  me: Person;
  people: Person[];
  /** Only the projects this person may open. */
  projects: Project[];
  readOnly: boolean;
  toast: Toast | null;
  closeToast: () => void;
  /** A message on its own, for things that are not saved changes. Problems stay until closed. */
  notify: (text: string, kind?: 'done' | 'problem', retry?: () => void) => void;
  update: (id: string, change: (p: Project) => Project, message: string, log?: string, money?: boolean) => void;
  viewAs: (id: string) => void;
  reset: () => void;
  signOut: () => Promise<void>;
}

const Ctx = createContext<Store | null>(null);
export const useStore = () => {
  const s = useContext(Ctx);
  if (!s) throw new Error('Store is missing');
  return s;
};

const KEY = 'revpilot-demo-v1';
const read = (): Project[] => {
  try { return JSON.parse(localStorage.getItem(KEY) ?? '') as Project[]; } catch { return demoProjects(); }
};

export const canSeeAmounts = (me: Person, p: Project) => me.amounts === 'all' || (me.amounts === 'own' && p.managerId === me.id);
export const canManage = (me: Person, p: Project) => me.role === 'Owner' || me.role === 'Admin' || (me.role === 'Project manager' && p.managerId === me.id);
const canOpen = (me: Person, p: Project) =>
  me.role === 'Project manager' ? p.managerId === me.id : me.role === 'Team member' ? p.team.includes(me.name) : true;

type Loaded = { me: Person; people: Person[]; projects: Project[] };

export function StoreProvider({ children, fallback }: { children: ReactNode; fallback: (s: { loading: boolean; error?: string; retry: () => void }) => ReactNode }) {
  const today = LIVE ? realToday() : DEMO_TODAY;
  const [data, setData] = useState<Loaded | null>(() =>
    LIVE ? null : { me: DEMO_PEOPLE.find(p => p.id === localStorage.getItem('revpilot-view')) ?? DEMO_PEOPLE[0], people: DEMO_PEOPLE, projects: read() });
  const [loading, setLoading] = useState(LIVE);
  const [error, setError] = useState<string>();
  const [toast, setToast] = useState<Toast | null>(null);
  const n = useRef(0);

  const load = useCallback(async () => {
    const { data: s } = await supabase().auth.getSession();
    if (!s.session) { setData(null); setError(undefined); setLoading(false); return; }
    setLoading(true);
    try { setData(await loadLive(today)); setError(undefined); }
    catch (e) { setError(e instanceof Error ? e.message : 'The projects could not be loaded.'); }
    setLoading(false);
  }, [today]);

  useEffect(() => { if (LIVE) void load(); }, [load]);
  useEffect(() => { if (!LIVE && data) localStorage.setItem(KEY, JSON.stringify(data.projects)); }, [data]);
  useEffect(() => {
    if (!toast || toast.kind === 'problem') return; // errors stay until closed
    const t = setTimeout(() => setToast(null), 7000);
    return () => clearTimeout(t);
  }, [toast]);

  const store = useMemo<Store | null>(() => data && {
    today, me: data.me, people: data.people, readOnly: LIVE, toast,
    projects: data.projects.filter(p => canOpen(data.me, p)),
    closeToast: () => setToast(null),
    notify: (text, kind = 'done', retry) => setToast({ id: ++n.current, text, kind, retry }),
    update(id, change, message, log, money) {
      const before = data.projects.find(p => p.id === id);
      if (!before || LIVE) return;
      const next = change(before);
      const after = log ? { ...next, activity: [{ on: today, text: log, ...(money && { money }) }, ...next.activity] } : next;
      const put = (v: Project) => setData(d => d && { ...d, projects: d.projects.map(p => (p.id === id ? v : p)) });
      put(after);
      setToast({ id: ++n.current, text: message, undo: () => { put(before); setToast(null); } });
    },
    viewAs(id) {
      localStorage.setItem('revpilot-view', id);
      setData(d => d && { ...d, me: d.people.find(p => p.id === id) ?? d.me });
    },
    reset() { setData(d => d && { ...d, projects: demoProjects() }); setToast(null); },
    async signOut() { if (LIVE) { await supabase().auth.signOut(); setData(null); } },
  }, [data, today, toast]);

  if (!store) return <>{fallback({ loading, error, retry: () => void load() })}</>;
  return <Ctx.Provider value={store}>{children}</Ctx.Provider>;
}
