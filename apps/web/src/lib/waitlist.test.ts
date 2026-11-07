import { describe, expect, it } from 'vitest';
import { createLimiter, waitlistSchema } from './waitlist';

describe('waitlistSchema', () => {
  it('accepts a normal sign-up and normalises the number', () => {
    const r = waitlistSchema.parse({ name: 'Ada', whatsapp: '+234 801 234 5678', groupSize: '10 to 20' });
    expect(r.whatsapp).toBe('+2348012345678');
  });
  it('rejects bad numbers, unknown sizes and filled honeypots', () => {
    expect(waitlistSchema.safeParse({ name: 'Ada', whatsapp: 'abc', groupSize: '10 to 20' }).success).toBe(false);
    expect(waitlistSchema.safeParse({ name: 'Ada', whatsapp: '+2348012345678', groupSize: 'huge' }).success).toBe(false);
    expect(
      waitlistSchema.safeParse({ name: 'Ada', whatsapp: '+2348012345678', groupSize: 'Under 10', website: 'x' }).success,
    ).toBe(false);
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
