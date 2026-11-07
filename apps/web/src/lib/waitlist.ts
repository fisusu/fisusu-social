import { z } from 'zod';

export const GROUP_SIZES = ['Under 10', '10 to 20', '21 to 50', 'Over 50', 'Several groups'] as const;

export const waitlistSchema = z.object({
  name: z.string().trim().min(2, 'Please enter your name').max(80),
  whatsapp: z
    .string()
    .transform((v) => v.replace(/[\s\-()]/g, ''))
    .pipe(z.string().regex(/^\+?[0-9]{8,15}$/, 'Enter a valid WhatsApp number, e.g. +2348012345678')),
  groupSize: z.enum(GROUP_SIZES),
  /** Honeypot: real people leave this empty. */
  website: z.string().max(0).optional(),
});

export type WaitlistInput = z.infer<typeof waitlistSchema>;

/** Naive in-memory limiter: n requests per window per key. Good enough for a single VPS. */
export function createLimiter(max: number, windowMs: number) {
  const hits = new Map<string, number[]>();
  return (key: string, now = Date.now()): boolean => {
    const recent = (hits.get(key) ?? []).filter((t) => now - t < windowMs);
    if (recent.length >= max) {
      hits.set(key, recent);
      return false;
    }
    recent.push(now);
    hits.set(key, recent);
    return true;
  };
}
