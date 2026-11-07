/**
 * Admin security rules: roles, lockout, idle timeout, backup codes, devices.
 * Pure functions so the same rules can run in the backend. Demo UI keeps this state in sessionStorage only.
 */

export const ROLES = ['owner', 'treasurer', 'secretary', 'viewer'] as const;
export type AdminRole = (typeof ROLES)[number];
export const ROLE_LABEL: Record<AdminRole, string> = { owner: 'Owner', treasurer: 'Treasurer', secretary: 'Secretary', viewer: 'View only' };
export const ROLE_BLURB: Record<AdminRole, string> = {
  owner: 'Everything, including the team and security.',
  treasurer: 'Confirms and rejects payments. Cannot override or change rules.',
  secretary: 'Manages members and sends reminders. Cannot touch payments.',
  viewer: 'Can look, cannot change anything.',
};

export const PERMISSIONS = [
  'payments.confirm',
  'payments.override',
  'members.manage',
  'reminders.send',
  'settings.manage',
  'team.manage',
  'security.manage',
] as const;
export type Permission = (typeof PERMISSIONS)[number];
export const PERMISSION_LABEL: Record<Permission, string> = {
  'payments.confirm': 'Record, confirm and reject payments',
  'payments.override': 'Confirm a payment on the receiver’s behalf',
  'members.manage': 'Invite and manage members',
  'reminders.send': 'Send reminders',
  'settings.manage': 'Change payout mode and rules',
  'team.manage': 'Add and change team roles',
  'security.manage': 'Manage 2FA and sessions',
};

const MATRIX: Record<AdminRole, readonly Permission[]> = {
  owner: PERMISSIONS,
  treasurer: ['payments.confirm', 'reminders.send'],
  secretary: ['members.manage', 'reminders.send'],
  viewer: [],
};
export const can = (role: AdminRole, p: Permission): boolean => MATRIX[role].includes(p);

/** Actions that need a fresh code even inside a signed-in session. */
export const STEP_UP: ReadonlySet<Permission> = new Set(['payments.override', 'settings.manage', 'team.manage', 'security.manage']);
export const STEP_UP_VALID_MS = 5 * 60_000;
export const needsStepUp = (p: Permission, stepUpAt: number | null, now = Date.now()): boolean =>
  STEP_UP.has(p) && (stepUpAt === null || now - stepUpAt > STEP_UP_VALID_MS);

/* Lockout: 5 wrong codes lock sign-in and step-up for 15 minutes. */
export const MAX_FAILURES = 5;
export const LOCK_MS = 15 * 60_000;
export interface Lockout {
  failed: number;
  lockedUntil: number | null;
}
export const isLocked = (l: Lockout, now = Date.now()): boolean => l.lockedUntil !== null && now < l.lockedUntil;
export function registerFailure(l: Lockout, now = Date.now()): Lockout {
  const failed = (isLocked(l, now) ? 0 : l.failed) + 1;
  return failed >= MAX_FAILURES ? { failed: 0, lockedUntil: now + LOCK_MS } : { failed, lockedUntil: l.lockedUntil && now < l.lockedUntil ? l.lockedUntil : null };
}
export const clearFailures = (): Lockout => ({ failed: 0, lockedUntil: null });
export const minutesLeft = (l: Lockout, now = Date.now()): number => (l.lockedUntil ? Math.max(0, Math.ceil((l.lockedUntil - now) / 60_000)) : 0);

/* Idle timeout */
export const IDLE_OPTIONS = [5, 15, 30, 60] as const;
export const isIdle = (lastActive: number, now: number, minutes: number): boolean => now - lastActive >= minutes * 60_000;

/* Backup codes: shown once, only hashes kept. Alphabet skips look-alike characters. */
const CODE_CHARS = 'abcdefghjkmnpqrstuvwxyz23456789';
export function generateBackupCodes(n = 10): string[] {
  return Array.from({ length: n }, () => {
    const b = new Uint8Array(8);
    crypto.getRandomValues(b);
    const s = Array.from(b, (x) => CODE_CHARS[x % CODE_CHARS.length]).join('');
    return `${s.slice(0, 4)}-${s.slice(4)}`;
  });
}
const normalise = (c: string) => c.toLowerCase().replace(/[\s-]/g, '');
export async function hashCode(code: string): Promise<string> {
  const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(normalise(code)));
  return Array.from(new Uint8Array(d), (x) => x.toString(16).padStart(2, '0')).join('');
}
/** Single use: returns the remaining hashes when the code matched. */
export async function consumeBackupCode(hashes: string[], code: string): Promise<{ ok: boolean; hashes: string[] }> {
  const h = await hashCode(code);
  return hashes.includes(h) ? { ok: true, hashes: hashes.filter((x) => x !== h) } : { ok: false, hashes };
}

export function describeDevice(ua: string): string {
  const browser = /Edg\//.test(ua) ? 'Edge' : /Chrome\//.test(ua) ? 'Chrome' : /Firefox\//.test(ua) ? 'Firefox' : /Safari\//.test(ua) ? 'Safari' : 'Browser';
  const os = /Windows/.test(ua) ? 'Windows' : /Android/.test(ua) ? 'Android' : /iPhone|iPad/.test(ua) ? 'iOS' : /Mac OS X/.test(ua) ? 'macOS' : /Linux/.test(ua) ? 'Linux' : 'a device';
  return `${browser} on ${os}`;
}

export const maskNumber = (p: string): string => {
  const s = p.replace(/\s/g, '');
  return s.length <= 7 ? s : `${s.slice(0, 6)}••• ••${s.slice(-3)}`;
};
