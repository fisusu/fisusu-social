import { describe, expect, it } from 'vitest';
import { createLimiter, onboardingSchema } from './onboarding';

const group = { name: 'Ajo Lagos Traders', members: 10, amount: '20000', currency: 'NGN', frequency: 'weekly', receiveMode: 'direct' };
const base = { name: 'Ada Obi', whatsapp: '+234 801 234 5678', language: 'English', consent: true };

describe('onboardingSchema', () => {
  it('accepts an admin with a group and normalises the number', () => {
    const r = onboardingSchema.parse({ ...base, role: 'admin', group });
    expect(r.whatsapp).toBe('+2348012345678');
  });
  it('lets a member sign up without a group', () => {
    expect(onboardingSchema.safeParse({ ...base, role: 'member' }).success).toBe(true);
  });
  it('requires a group for admins and treasurers', () => {
    expect(onboardingSchema.safeParse({ ...base, role: 'admin' }).success).toBe(false);
    expect(onboardingSchema.safeParse({ ...base, role: 'treasurer' }).success).toBe(false);
  });
  it('requires explicit consent', () => {
    expect(onboardingSchema.safeParse({ ...base, role: 'member', consent: false }).success).toBe(false);
  });
  it('rejects bad numbers, filled honeypots and out-of-range groups', () => {
    expect(onboardingSchema.safeParse({ ...base, role: 'member', whatsapp: 'abc' }).success).toBe(false);
    expect(onboardingSchema.safeParse({ ...base, role: 'member', website: 'x' }).success).toBe(false);
    expect(onboardingSchema.safeParse({ ...base, role: 'admin', group: { ...group, members: 99 } }).success).toBe(false);
    expect(onboardingSchema.safeParse({ ...base, role: 'admin', group: { ...group, amount: '0' } }).success).toBe(false);
  });
});

describe('createLimiter', () => {
  it('blocks after the max within the window and recovers after it', () => {
    const allow = createLimiter(2, 1000);
    expect(allow('ip', 0)).toBe(true);
    expect(allow('ip', 10)).toBe(true);
    expect(allow('ip', 20)).toBe(false);
    expect(allow('ip', 1500)).toBe(true);
  });
});
