// Talks to the ai-draft server function. The Gemini key never reaches the browser.
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { DraftKind } from '../lib/ai';
import { supabase } from './live';

const URL = import.meta.env.VITE_AI_URL || import.meta.env.VITE_SUPABASE_URL;
const KEY = import.meta.env.VITE_AI_KEY || import.meta.env.VITE_SUPABASE_KEY;
/** AI drafts need a Supabase project with the ai-draft function. */
export const AI_CONFIGURED = !!URL && !!KEY;

let client: SupabaseClient | null = null;
/** The same project as the data when they match, so one sign-in covers both. */
export function aiClient() {
  if (URL === import.meta.env.VITE_SUPABASE_URL) return supabase();
  client ??= createClient(URL, KEY);
  return client;
}

export type DraftError = 'off' | 'cap' | 'busy' | 'failed' | 'private' | 'not-member' | 'signed-out';
export type DraftResult = { text: string; left?: number } | { error: DraftError; cap?: number };

export async function requestDraft(kind: DraftKind, details: string): Promise<DraftResult> {
  const db = aiClient();
  const { data: s } = await db.auth.getSession();
  if (!s.session) return { error: 'signed-out' };
  const { data, error } = await db.functions.invoke('ai-draft', { body: { kind, details } });
  if (!error && data?.text) return { text: data.text, left: data.left };
  // Error replies carry a reason in their body.
  const body = await (error as { context?: Response } | null)?.context?.json?.().catch(() => null);
  return { error: (body?.error as DraftError) ?? 'busy', cap: body?.cap };
}

export const draftProblem = (e: DraftError, cap?: number) => ({
  cap: `You've used today's ${cap ?? 20} AI drafts. You can write it yourself, or try again tomorrow.`,
  off: 'AI drafts are turned off for your agency. You can write it yourself.',
  'signed-out': 'Sign in to use AI drafts. You can write it yourself.',
  'not-member': 'Your account cannot use AI drafts. You can write it yourself.',
  private: 'This draft was stopped because it still had a client detail or amount in it. You can write it yourself.',
  busy: 'AI drafts are unavailable right now. You can write it yourself.',
  failed: 'AI drafts are unavailable right now. You can write it yourself.',
}[e]);

interface Ai {
  /** Show the "Draft with AI" buttons. */
  on: boolean;
  signedIn: boolean;
  owner: boolean;
  cap: number;
  refresh: () => Promise<void>;
  save: (change: { enabled?: boolean; daily_cap?: number }) => Promise<boolean>;
}
const Ctx = createContext<Ai>({ on: false, signedIn: false, owner: false, cap: 20, refresh: async () => {}, save: async () => false });
export const useAi = () => useContext(Ctx);

export function AiProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState({ on: false, signedIn: false, owner: false, cap: 20 });
  const refresh = useCallback(async () => {
    if (!AI_CONFIGURED) return;
    const db = aiClient();
    const { data: s } = await db.auth.getSession();
    if (!s.session) return setState({ on: false, signedIn: false, owner: false, cap: 20 });
    const [settings, owner] = await Promise.all([db.from('ai_settings').select('enabled,daily_cap').maybeSingle(), db.rpc('is_owner')]);
    setState({ on: !!settings.data?.enabled, signedIn: true, owner: owner.data === true, cap: settings.data?.daily_cap ?? 20 });
  }, []);
  useEffect(() => {
    void refresh();
    if (!AI_CONFIGURED) return;
    const { data } = aiClient().auth.onAuthStateChange(() => void refresh());
    return () => data.subscription.unsubscribe();
  }, [refresh]);
  const save = useCallback(async (change: { enabled?: boolean; daily_cap?: number }) => {
    const { data: s } = await aiClient().auth.getSession();
    // The database only lets an Owner change this row; for anyone else no row comes back.
    const { data, error } = await aiClient().from('ai_settings').update({ ...change, updated_at: new Date().toISOString(), updated_by: s.session?.user.id }).eq('id', 1).select('id');
    await refresh();
    return !error && !!data?.length;
  }, [refresh]);
  const value = useMemo(() => ({ ...state, refresh, save }), [state, refresh, save]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
