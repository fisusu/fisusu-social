import { describe, expect, it } from 'vitest';
import {
  can, clearFailures, consumeBackupCode, describeDevice, generateBackupCodes, hashCode, isIdle, isLocked, minutesLeft,
  needsStepUp, registerFailure, STEP_UP_VALID_MS, type Lockout,
} from './security';

describe('roles', () => {
  it('gives each role only what it needs', () => {
    expect(can('owner', 'team.manage')).toBe(true);
    expect(can('treasurer', 'payments.confirm')).toBe(true);
    expect(can('treasurer', 'payments.override')).toBe(false);
    expect(can('treasurer', 'settings.manage')).toBe(false);
    expect(can('secretary', 'members.manage')).toBe(true);
    expect(can('secretary', 'payments.confirm')).toBe(false);
    expect(can('viewer', 'reminders.send')).toBe(false);
  });
  it('asks for a fresh code on sensitive actions only, valid for 5 minutes', () => {
    expect(needsStepUp('payments.override', null)).toBe(true);
    expect(needsStepUp('payments.override', 1000, 1000 + STEP_UP_VALID_MS - 1)).toBe(false);
    expect(needsStepUp('payments.override', 1000, 1000 + STEP_UP_VALID_MS + 1)).toBe(true);
    expect(needsStepUp('payments.confirm', null)).toBe(false);
  });
});

describe('lockout', () => {
  it('locks for 15 minutes after 5 wrong codes and then recovers', () => {
    let l: Lockout = clearFailures();
    for (let i = 0; i < 4; i++) l = registerFailure(l, 0);
    expect(isLocked(l, 0)).toBe(false);
    l = registerFailure(l, 0);
    expect(isLocked(l, 1000)).toBe(true);
    expect(minutesLeft(l, 0)).toBe(15);
    expect(isLocked(l, 15 * 60_000 + 1)).toBe(false);
  });
});

describe('idle timeout', () => {
  it('flags inactivity at the chosen limit', () => {
    expect(isIdle(0, 29 * 60_000, 30)).toBe(false);
    expect(isIdle(0, 30 * 60_000, 30)).toBe(true);
  });
});

describe('backup codes', () => {
  it('generates 10 unique, well-formed codes', () => {
    const codes = generateBackupCodes();
    expect(codes).toHaveLength(10);
    expect(new Set(codes).size).toBe(10);
    for (const c of codes) expect(c).toMatch(/^[a-z2-9]{4}-[a-z2-9]{4}$/);
  });
  it('accepts a code once, ignoring case and dashes, and never twice', async () => {
    const hashes = await Promise.all(['abcd-efgh', 'jkmn-pqrs'].map(hashCode));
    const first = await consumeBackupCode(hashes, 'ABCD EFGH');
    expect(first.ok).toBe(true);
    expect(first.hashes).toHaveLength(1);
    expect((await consumeBackupCode(first.hashes, 'abcdefgh')).ok).toBe(false);
    expect((await consumeBackupCode(hashes, 'zzzz-zzzz')).ok).toBe(false);
  });
});

describe('device', () => {
  it('describes a browser and system', () => {
    expect(describeDevice('Mozilla/5.0 (Windows NT 10.0) Chrome/120 Safari/537')).toBe('Chrome on Windows');
    expect(describeDevice('Mozilla/5.0 (iPhone; CPU iPhone OS 17) Safari/604')).toBe('Safari on iOS');
  });
});
