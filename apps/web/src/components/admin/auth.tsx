'use client';

/**
 * Demo auth for the admin: sign-in, 2FA, sessions, roles and step-up.
 * Enforcement here is client-side for demonstration only. Real enforcement must run in the backend;
 * the rules themselves live in lib/auth and are written to move there. State is kept in sessionStorage.
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useAdmin } from './store';
import {
  can as canRole, clearFailures, consumeBackupCode, describeDevice, generateBackupCodes, hashCode, isIdle, isLocked,
  minutesLeft, needsStepUp, registerFailure, type AdminRole, type Lockout, type Permission,
} from '@/lib/auth/security';
import { generateSecret, verifyTotp } from '@/lib/auth/totp';

export interface Session { id: string; device: string; place: string; lastActive: number; current?: boolean }
export interface SecEvent { id: number; at: number; text: string }
export interface TeamMember { id: string; name: string; phone: string; role: AdminRole; you?: boolean }
export interface Sec {
  twoFactor: { enabled: boolean; secret: string | null; backupHashes: string[] };
  idleMinutes: number;
  sessions: Session[];
  events: SecEvent[];
  team: TeamMember[];
  lockout: Lockout;
  nextId: number;
}

const NOW = () => Date.now();
const seedSec = (): Sec => ({
  twoFactor: { enabled: false, secret: null, backupHashes: [] },
  idleMinutes: 30,
  sessions: [
    { id: 's-phone', device: 'Chrome on Android', place: 'Lagos, Nigeria (example)', lastActive: NOW() - 3 * 3600_000 },
    { id: 's-laptop', device: 'Safari on macOS', place: 'Lagos, Nigeria (example)', lastActive: NOW() - 26 * 3600_000 },
  ],
  events: [{ id: 1, at: NOW() - 26 * 3600_000, text: 'Signed in on Safari on macOS' }],
  team: [
    { id: 't-you', name: 'You (group owner)', phone: '+2348012345678', role: 'owner', you: true },
    { id: 't-kemi', name: 'Kemi L.', phone: '+2347066604403', role: 'treasurer' },
    { id: 't-bisi', name: 'Bisi A.', phone: '+2348055503302', role: 'secretary' },
  ],
  lockout: clearFailures(),
  nextId: 2,
});

interface Persisted { signedIn: boolean; sessionId: string | null; role: AdminRole; sec: Sec }
const KEY = 'fs_demo_admin_auth';

interface Ctx {
  ready: boolean;
  signedIn: boolean;
  notice: string | null;
  sec: Sec;
  role: AdminRole;
  setRole: (r: AdminRole) => void;
  can: (p: Permission) => boolean;
  /** Runs `fn` only if the role allows it, after a fresh code for sensitive actions. */
  guard: (p: Permission, reason: string, fn: () => void) => Promise<void>;
  requestCode: () => string;
  verifyFirst: (code: string) => boolean;
  verifySecond: (code: string) => Promise<boolean>;
  lockedMinutes: () => number;
  completeSignIn: () => void;
  signOut: (reason?: string) => void;
  touch: () => void;
  begin2fa: () => { secret: string };
  confirm2fa: (secret: string, code: string) => Promise<string[] | null>;
  disable2fa: () => void;
  revokeSession: (id: string) => void;
  revokeOthers: () => void;
  setIdle: (m: number) => void;
  addTeam: (name: string, phone: string, role: AdminRole) => void;
  setTeamRole: (id: string, role: AdminRole) => void;
  removeTeam: (id: string) => void;
}
const C = createContext<Ctx | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const { dispatch, api } = useAdmin();
  const [ready, setReady] = useState(false);
  const [signedIn, setSignedIn] = useState(false);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [role, setRoleState] = useState<AdminRole>('owner');
  const [sec, setSec] = useState<Sec>(seedSec);
  const [notice, setNotice] = useState<string | null>(null);
  const [stepUpAt, setStepUpAt] = useState<number | null>(null);
  const [dialog, setDialog] = useState<{ reason: string; resolve: (ok: boolean) => void } | null>(null);
  const lastActive = useRef(NOW());
  const waCode = useRef('');
  const secRef = useRef(sec);
  secRef.current = sec;

  // Load once on the client.
  useEffect(() => {
    try {
      const raw = sessionStorage.getItem(KEY);
      if (raw) {
        const p = JSON.parse(raw) as Persisted;
        setSignedIn(p.signedIn);
        setSessionId(p.sessionId);
        setRoleState(p.role);
        setSec(p.sec);
      }
    } catch {
      /* private mode or corrupt data: start fresh */
    }
    setReady(true);
  }, []);
  useEffect(() => {
    if (!ready) return;
    try {
      sessionStorage.setItem(KEY, JSON.stringify({ signedIn, sessionId, role, sec } satisfies Persisted));
    } catch {
      /* ignore */
    }
  }, [ready, signedIn, sessionId, role, sec]);

  const event = useCallback((text: string) => {
    setSec((s) => ({ ...s, events: [{ id: s.nextId, at: NOW(), text }, ...s.events].slice(0, 40), nextId: s.nextId + 1 }));
  }, []);

  const signOut = useCallback(
    (reason?: string) => {
      setSec((s) => ({ ...s, sessions: s.sessions.filter((x) => !x.current) }));
      setSignedIn(false);
      setSessionId(null);
      setStepUpAt(null);
      setNotice(reason === 'idle' ? 'You were signed out after a period of inactivity.' : reason === 'revoked' ? 'This session was signed out from another device.' : null);
    },
    [],
  );

  // Idle timeout + activity tracking.
  useEffect(() => {
    if (!signedIn) return;
    const bump = () => { lastActive.current = NOW(); };
    const evs = ['mousemove', 'keydown', 'click', 'touchstart', 'scroll'] as const;
    evs.forEach((e) => window.addEventListener(e, bump, { passive: true }));
    const t = setInterval(() => {
      if (isIdle(lastActive.current, NOW(), secRef.current.idleMinutes)) {
        event(`Signed out after ${secRef.current.idleMinutes} minutes of inactivity`);
        signOut('idle');
      }
    }, 10_000);
    return () => {
      evs.forEach((e) => window.removeEventListener(e, bump));
      clearInterval(t);
    };
  }, [signedIn, signOut, event]);

  // If this session was revoked from the sessions list, sign out.
  useEffect(() => {
    if (signedIn && sessionId && !sec.sessions.some((x) => x.id === sessionId)) signOut('revoked');
  }, [signedIn, sessionId, sec.sessions, signOut]);

  // Update the ref at once so the very next check (the error message) already sees a new lockout.
  const setLockout = useCallback((lockout: Lockout) => {
    secRef.current = { ...secRef.current, lockout };
    setSec((s) => ({ ...s, lockout }));
  }, []);
  const fail = useCallback(() => setLockout(registerFailure(secRef.current.lockout)), [setLockout]);
  const ok = useCallback(() => setLockout(clearFailures()), [setLockout]);
  const lockedMinutes = useCallback(() => (isLocked(secRef.current.lockout) ? minutesLeft(secRef.current.lockout) : 0), []);

  const requestCode = useCallback(() => {
    const b = new Uint32Array(1);
    crypto.getRandomValues(b);
    waCode.current = String(100000 + (b[0]! % 900000));
    return waCode.current; // Demo only: in production this is sent on WhatsApp and never returned to the page.
  }, []);

  const verifyFirst = useCallback((code: string) => {
    if (isLocked(secRef.current.lockout)) return false;
    const good = waCode.current !== '' && code.trim() === waCode.current;
    if (good) { ok(); waCode.current = ''; } else fail();
    return good;
  }, [ok, fail]);

  const verifySecond = useCallback(async (code: string) => {
    const s = secRef.current;
    if (isLocked(s.lockout)) return false;
    let good = false;
    if (s.twoFactor.enabled && s.twoFactor.secret) {
      good = await verifyTotp(s.twoFactor.secret, code);
      if (!good) {
        const r = await consumeBackupCode(s.twoFactor.backupHashes, code);
        if (r.ok) {
          good = true;
          setSec((x) => ({ ...x, twoFactor: { ...x.twoFactor, backupHashes: r.hashes } }));
          event(`A backup code was used. ${r.hashes.length} left.`);
        }
      }
    } else {
      good = waCode.current !== '' && code.trim() === waCode.current;
    }
    if (good) ok(); else fail();
    return good;
  }, [ok, fail, event]);

  const completeSignIn = useCallback(() => {
    const id = `s-${NOW().toString(36)}`;
    const device = describeDevice(navigator.userAgent);
    setSec((s) => ({
      ...s,
      sessions: [{ id, device, place: 'This browser', lastActive: NOW(), current: true }, ...s.sessions.map((x) => ({ ...x, current: false }))],
    }));
    event(`Signed in on ${device}`);
    setSessionId(id);
    setSignedIn(true);
    setNotice(null);
    lastActive.current = NOW();
  }, [event]);

  const can = useCallback((p: Permission) => canRole(role, p), [role]);

  const guard = useCallback(
    async (p: Permission, reason: string, fn: () => void) => {
      if (!canRole(role, p)) {
        dispatch({ type: 'toast', text: 'Your role cannot do this. Ask the group owner.' });
        return;
      }
      if (needsStepUp(p, stepUpAt)) {
        const passed = await new Promise<boolean>((resolve) => setDialog({ reason, resolve }));
        setDialog(null);
        if (!passed) return;
        setStepUpAt(NOW());
        event(`Re-verified to ${reason.toLowerCase()}`);
      }
      fn();
    },
    [role, stepUpAt, dispatch, event],
  );

  const begin2fa = useCallback(() => ({ secret: generateSecret() }), []);
  const confirm2fa = useCallback(async (secret: string, code: string) => {
    if (isLocked(secRef.current.lockout)) return null;
    if (!(await verifyTotp(secret, code))) { fail(); return null; }
    ok();
    const codes = generateBackupCodes();
    const hashes = await Promise.all(codes.map(hashCode));
    setSec((s) => ({ ...s, twoFactor: { enabled: true, secret, backupHashes: hashes } }));
    event('Two-step verification turned on');
    return codes;
  }, [ok, fail, event]);
  const disable2fa = useCallback(() => {
    setSec((s) => ({ ...s, twoFactor: { enabled: false, secret: null, backupHashes: [] } }));
    event('Two-step verification turned off');
  }, [event]);

  const revokeSession = useCallback((id: string) => {
    setSec((s) => ({ ...s, sessions: s.sessions.filter((x) => x.id !== id) }));
    event('A session was signed out');
  }, [event]);
  const revokeOthers = useCallback(() => {
    setSec((s) => ({ ...s, sessions: s.sessions.filter((x) => x.current) }));
    event('All other sessions were signed out');
  }, [event]);
  const setIdle = useCallback((m: number) => { setSec((s) => ({ ...s, idleMinutes: m })); event(`Idle timeout set to ${m} minutes`); }, [event]);

  const addTeam = useCallback((name: string, phone: string, r: AdminRole) => {
    setSec((s) => ({ ...s, team: [...s.team, { id: `t-${s.nextId}`, name: name.trim(), phone: phone.replace(/\s/g, ''), role: r }], nextId: s.nextId + 1 }));
    event(`${name.trim()} was invited as ${r}`);
  }, [event]);
  const setTeamRole = useCallback((id: string, r: AdminRole) => {
    setSec((s) => ({ ...s, team: s.team.map((m) => (m.id === id && !m.you ? { ...m, role: r } : m)) }));
    event(`A team role was changed to ${r}`);
  }, [event]);
  const removeTeam = useCallback((id: string) => {
    setSec((s) => ({ ...s, team: s.team.filter((m) => m.id !== id || m.you) }));
    event('A team member was removed');
  }, [event]);

  const setRole = useCallback((r: AdminRole) => setRoleState(r), []);
  const touch = useCallback(() => { lastActive.current = NOW(); }, []);

  const value = useMemo<Ctx>(
    () => ({ ready, signedIn, notice, sec, role, setRole, can, guard, requestCode, verifyFirst, verifySecond, lockedMinutes, completeSignIn, signOut, touch, begin2fa, confirm2fa, disable2fa, revokeSession, revokeOthers, setIdle, addTeam, setTeamRole, removeTeam }),
    [ready, signedIn, notice, sec, role, setRole, can, guard, requestCode, verifyFirst, verifySecond, lockedMinutes, completeSignIn, signOut, touch, begin2fa, confirm2fa, disable2fa, revokeSession, revokeOthers, setIdle, addTeam, setTeamRole, removeTeam],
  );

  // Connected mode: the backend decides who is signed in and what they may do, so the demo's
  // sign-in, roles and re-verification prompts are replaced (a fake prompt would only mislead).
  const apiCan = useCallback(
    (p: Permission) => {
      const me = api?.me;
      if (!me) return false;
      if (me.isAdmin) return p !== 'team.manage' && p !== 'security.manage';
      return me.isReceiver && p === 'payments.confirm';
    },
    [api?.me],
  );
  const apiGuard = useCallback(
    async (p: Permission, _reason: string, fn: () => void) => {
      if (!apiCan(p)) {
        dispatch({ type: 'toast', text: 'Your role cannot do this. Ask the group admin.' });
        return;
      }
      fn();
    },
    [apiCan, dispatch],
  );
  const merged: Ctx =
    api
      ? {
          ...value,
          ready: api.session !== 'loading',
          signedIn: api.session === 'signedIn',
          notice: null,
          role: api.me?.isAdmin ? 'owner' : 'viewer',
          can: apiCan,
          guard: apiGuard,
          signOut: () => void api.signOut(),
        }
      : value;

  return (
    <C.Provider value={merged}>
      {children}
      {dialog && !api ? <StepUpDialog reason={dialog.reason} onDone={dialog.resolve} /> : null}
    </C.Provider>
  );
}

export function useAuth(): Ctx {
  const v = useContext(C);
  if (!v) throw new Error('useAuth must be used inside AuthProvider');
  return v;
}

function StepUpDialog({ reason, onDone }: { reason: string; onDone: (ok: boolean) => void }) {
  const a = useAuth();
  const [code, setCode] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const totpOn = a.sec.twoFactor.enabled;
  // Generated once: a new code on every render would never match what the person typed.
  const [demoCode] = useState(() => (totpOn ? '' : a.requestCode()));
  useEffect(() => { input.current?.focus(); }, []);
  useEffect(() => {
    const h = (e: KeyboardEvent) => { if (e.key === 'Escape') onDone(false); };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [onDone]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const left = a.lockedMinutes();
    if (left > 0) return setErr(`Too many wrong codes. Try again in ${left} minutes.`);
    setBusy(true);
    const good = await a.verifySecond(code);
    setBusy(false);
    if (good) return onDone(true);
    const l = a.lockedMinutes();
    setErr(l > 0 ? `Too many wrong codes. Locked for ${l} minutes.` : 'That code did not work. Check it and try again.');
    setCode('');
  }

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/50 p-4" role="presentation">
      <form onSubmit={submit} role="dialog" aria-modal="true" aria-labelledby="su-title" className="w-full max-w-md rounded-lg border border-line bg-surface p-6 text-ink shadow-sm">
        <h2 id="su-title" className="type-h2">Confirm it is you</h2>
        <p className="type-desc mt-2">To {reason.toLowerCase()}, enter {totpOn ? 'the 6-digit code from your authenticator app, or a backup code' : 'the 6-digit code we sent you on WhatsApp'}.</p>
        {!totpOn ? <p className="type-desc mt-3 rounded-lg bg-test-bg px-3 py-2 !text-test-fg">Demo: your code is <strong className="tabular-nums">{demoCode}</strong>. In the real product it arrives on WhatsApp only.</p> : null}
        <div className="mt-5">
          <label htmlFor="su-code" className="type-body block">Code</label>
          <input id="su-code" ref={input} value={code} onChange={(e) => setCode(e.target.value)} inputMode="numeric" autoComplete="one-time-code" className="type-body mt-1 h-[42px] w-full rounded-xl border border-line-strong bg-surface px-4 text-center text-xl tracking-[0.3em] tabular-nums text-ink shadow-input focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-400" />
        </div>
        {err ? <p role="alert" className="type-desc mt-3 !text-test-fg">{err}</p> : null}
        <div className="mt-6 flex justify-end gap-2">
          <button type="button" onClick={() => onDone(false)} className="type-btn rounded-lg border border-line-strong bg-surface px-3 py-1.5 text-ink hover:bg-canvas focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-400">Cancel</button>
          <button type="submit" disabled={busy || code.trim().length < 6} className="type-btn h-[45px] rounded-xl bg-ink px-8 py-3 text-surface hover:opacity-90 disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-400">Confirm</button>
        </div>
      </form>
    </div>
  );
}
