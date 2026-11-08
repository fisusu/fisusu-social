'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { ApiError, op } from '@/lib/api/client';
import { toAdminState, type Me, type RawDashboard, type RawGroup } from '@/lib/api/adapt';
import { reducer, seed, type Action, type AdminState } from '@/lib/admin/model';

export type DataMode = 'demo' | 'api';

export interface CreateGroupInput {
  name: string;
  category: string;
  currency: 'NGN' | 'USD';
  contribution_amount: number;
  contribution_frequency: 'weekly' | 'biweekly' | 'monthly';
  start_date: string;
  receive_mode: 'direct' | 'collector';
}

/** Present only when the dashboard is connected to the Fisusu backend. */
export interface ApiInfo {
  session: 'loading' | 'signedOut' | 'signedIn';
  user?: { id: string; name: string; email: string };
  status: 'idle' | 'loading' | 'ready' | 'error' | 'empty';
  error?: string;
  me?: Me;
  groups: RawGroup[];
  busy: boolean;
  signIn: (identifier: string, password: string) => Promise<string | null>;
  signOut: () => Promise<void>;
  selectGroup: (id: string) => void;
  refresh: () => Promise<void>;
  createGroup: (input: CreateGroupInput) => Promise<boolean>;
  activate: () => Promise<void>;
}

interface Store {
  state: AdminState;
  dispatch: (a: Action) => void;
  api?: ApiInfo;
}
const Ctx = createContext<Store | null>(null);

export function AdminProvider({ children, mode = 'demo' }: { children: React.ReactNode; mode?: DataMode }) {
  return mode === 'api' ? <ApiProvider>{children}</ApiProvider> : <DemoProvider>{children}</DemoProvider>;
}

/** Demo store: seeded data and a local reducer. */
function DemoProvider({ children }: { children: React.ReactNode }) {
  const [state, dispatch] = useReducer(reducer, undefined, seed);
  useEffect(() => {
    if (!state.toast) return;
    const t = setTimeout(() => dispatch({ type: 'dismissToast' }), 3600);
    return () => clearTimeout(t);
  }, [state.toast]);
  const value = useMemo(() => ({ state, dispatch }), [state]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

const emptyState = (): AdminState => ({
  group: { name: '', currency: 'NGN', amount: 0n, frequency: 'weekly', startISO: new Date().toISOString().slice(0, 10), round: 1, receiveMode: 'direct', graceDays: 0 },
  members: [],
  payments: [],
  activity: [],
  nextId: 1,
  toast: null,
});

const message = (e: unknown) => (e instanceof Error ? e.message : 'Something went wrong. Please try again.');
const STORE_KEY = 'fs_group';

/** Connected store: reads the signed-in person's group from the backend and turns actions into mutations. */
function ApiProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<ApiInfo['session']>('loading');
  const [user, setUser] = useState<ApiInfo['user']>();
  const [groups, setGroups] = useState<RawGroup[]>([]);
  const [groupId, setGroupId] = useState<string | null>(null);
  const [snap, setSnap] = useState<{ state: AdminState; me: Me } | null>(null);
  const [status, setStatus] = useState<ApiInfo['status']>('idle');
  const [error, setError] = useState<string>();
  const [toast, setToast] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const snapRef = useRef(snap);
  snapRef.current = snap;
  const groupRef = useRef(groupId);
  groupRef.current = groupId;

  const loadSession = useCallback(async () => {
    try {
      const r = await fetch('/api/auth/session', { cache: 'no-store' });
      const j = (await r.json()) as { user: ApiInfo['user'] | null };
      if (j.user) { setUser(j.user); setSession('signedIn'); } else { setUser(undefined); setSession('signedOut'); }
    } catch {
      setSession('signedOut');
    }
  }, []);
  useEffect(() => { void loadSession(); }, [loadSession]);

  const load = useCallback(async (wanted?: string | null) => {
    if (!user) return;
    if (!snapRef.current) setStatus('loading');
    try {
      const { MyGroups } = await op<{ MyGroups: RawGroup[] }>('MyGroups');
      setGroups(MyGroups);
      let stored: string | null = null;
      try { stored = localStorage.getItem(STORE_KEY); } catch { /* ignore */ }
      const g = MyGroups.find((x) => x.id === (wanted ?? groupRef.current ?? stored)) ?? MyGroups.find((x) => x.status === 'active') ?? MyGroups[0];
      if (!g) { setSnap(null); setGroupId(null); setStatus('empty'); return; }
      const raw = await op<RawDashboard>('Dashboard', { id: g.id, cycle: Math.max(1, g.current_cycle) });
      setSnap(toAdminState(raw, user.id));
      setGroupId(g.id);
      try { localStorage.setItem(STORE_KEY, g.id); } catch { /* ignore */ }
      setError(undefined);
      setStatus('ready');
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) { setSession('signedOut'); return; }
      setError(message(e));
      setStatus('error');
    }
  }, [user]);
  useEffect(() => { if (session === 'signedIn' && user) void load(); }, [session, user, load]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3600);
    return () => clearTimeout(t);
  }, [toast]);

  /** Runs a change, then reloads so the screen shows what the backend now says. */
  const act = useCallback(async (fn: () => Promise<string | void>) => {
    setBusy(true);
    try {
      const done = await fn();
      await load();
      if (done) setToast(done);
    } catch (e) {
      setToast(message(e));
    } finally {
      setBusy(false);
    }
  }, [load]);

  const dispatch = useCallback((a: Action) => {
    const s = snapRef.current;
    const gid = groupRef.current;
    if (a.type === 'toast') return setToast(a.text);
    if (a.type === 'dismissToast') return setToast(null);
    if (!s || !gid) return;
    const payment = (id: string) => s.state.payments.find((p) => p.memberId === id);

    switch (a.type) {
      case 'confirm':
        return void act(async () => {
          const ref = payment(a.memberId)?.ref;
          if (!ref) throw new Error('That payment was not found.');
          await op('ConfirmContribution', { id: ref });
          return s.me.isReceiver ? 'Confirmed. The member was told.' : 'Confirmed as admin. The receiver was told.';
        });
      case 'reject':
        return void act(async () => {
          const ref = payment(a.memberId)?.ref;
          if (!ref) throw new Error('That payment was not found.');
          await op('RejectContribution', { id: ref, reason: a.reason });
          return 'They were asked to pay again.';
        });
      case 'remind':
        return void act(async () => {
          const ids = a.memberIds.filter((id) => s.state.members.find((m) => m.id === id)?.status === 'active');
          if (!ids.length) return 'Nobody to remind. Invited members have not joined yet.';
          for (const id of ids) await op('RemindMember', { group: gid, member: id });
          return `Reminder sent to ${ids.length}.`;
        });
      case 'addMember':
        return void act(async () => {
          await op('InviteMembers', { input: { group_id: gid, phone_numbers: [a.phone.replace(/[\s\-()]/g, '')] } });
          return 'Invite saved. Send them the message below from your own WhatsApp.';
        });
      case 'approveMember':
        return void act(async () => { await op('ApproveMember', { id: a.memberId }); return 'Approved. They now accept the group rules.'; });
      case 'setReceiveMode':
        return void act(async () => { await op('SetReceiveMode', { id: gid, mode: a.mode }); return 'Saved. Members will be told.'; });
      case 'updateCircle':
        return void act(async () => {
          const p = a.patch;
          const input: Record<string, unknown> = {};
          if (p.name !== undefined) input.name = p.name.trim();
          if (p.amount !== undefined) input.contribution_amount = Number(p.amount);
          if (p.frequency !== undefined && p.frequency !== 'daily') input.contribution_frequency = p.frequency;
          if (p.startISO !== undefined) input.start_date = p.startISO;
          if (p.graceDays !== undefined) input.grace_period_days = p.graceDays;
          if (p.maxMembers !== undefined) input.max_members = p.maxMembers;
          if (!Object.keys(input).length) return 'Nothing to save.';
          await op('UpdateCircle', { id: gid, input });
          return 'Saved.';
        });
      case 'removeMember':
        return void act(async () => {
          if (a.memberId.startsWith('invite-')) throw new Error('An invitation cannot be removed yet. It expires on its own.');
          await op('RemoveMember', { id: a.memberId, reason: a.reason });
          return 'Removed. They were told.';
        });
      case 'report':
        return setToast('Members mark their own payment as paid, on WhatsApp or the app.');
      case 'resendInvite':
        return setToast('Resending invites is coming soon.');
    }
  }, [act]);

  const signIn = useCallback(async (identifier: string, password: string) => {
    try {
      const r = await fetch('/api/auth/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ identifier, password }) });
      const j = (await r.json().catch(() => ({}))) as { error?: string };
      if (!r.ok) return j.error ?? 'Could not sign in.';
      await loadSession();
      return null;
    } catch {
      return 'Could not reach Fisusu. Check your connection and try again.';
    }
  }, [loadSession]);

  const signOut = useCallback(async () => {
    try { await fetch('/api/auth/logout', { method: 'POST' }); } catch { /* sign out locally anyway */ }
    setSnap(null); setGroups([]); setGroupId(null); setStatus('idle'); setUser(undefined); setSession('signedOut');
  }, []);

  const createGroup = useCallback(async (input: CreateGroupInput) => {
    setBusy(true);
    try {
      const { CreateGroup } = await op<{ CreateGroup: RawGroup }>('CreateGroup', { input: { ...input, payment_method: 'manual', min_members: 3, max_members: 30 } });
      await load(CreateGroup.id);
      setToast('Circle created. Invite your members next.');
      return true;
    } catch (e) {
      setToast(message(e));
      return false;
    } finally {
      setBusy(false);
    }
  }, [load]);

  const activate = useCallback(() => act(async () => {
    if (!groupRef.current) return;
    await op('ActivateGroup', { id: groupRef.current });
    return 'The circle is active. The schedule is set.';
  }), [act]);

  const api: ApiInfo = {
    session, user, status, error, me: snap?.me, groups, busy, signIn, signOut, refresh: () => load(), activate, createGroup,
    selectGroup: (id) => void load(id),
  };
  const state = useMemo(() => ({ ...(snap?.state ?? emptyState()), toast }), [snap, toast]);
  const value = { state, dispatch, api };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAdmin(): Store {
  const v = useContext(Ctx);
  if (!v) throw new Error('useAdmin must be used inside AdminProvider');
  return v;
}
