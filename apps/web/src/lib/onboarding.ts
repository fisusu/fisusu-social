import { z } from 'zod';
import { CURRENCIES, FREQUENCY_KEYS, MAX_MEMBERS, MIN_MEMBERS } from './circle';

export const ROLES = ['admin', 'treasurer', 'member'] as const;
export type Role = (typeof ROLES)[number];
export const LANGUAGES = ['English', 'Pidgin', 'Yoruba', 'Igbo', 'Hausa'] as const;
/** direct: members pay the person whose turn it is. collector: one named collector passes the pot on. */
export const RECEIVE_MODES = ['direct', 'collector'] as const;
export type ReceiveMode = (typeof RECEIVE_MODES)[number];

const groupSchema = z.object({
  name: z.string().trim().min(2, 'Give your group a name').max(80),
  members: z.number().int().min(MIN_MEMBERS).max(MAX_MEMBERS),
  amount: z.string().regex(/^[1-9][0-9]{0,9}$/, 'Enter the contribution amount'),
  currency: z.enum(CURRENCIES),
  frequency: z.enum(FREQUENCY_KEYS),
  receiveMode: z.enum(RECEIVE_MODES),
});

export const onboardingSchema = z
  .object({
    role: z.enum(ROLES),
    group: groupSchema.optional(),
    name: z.string().trim().min(2, 'Please enter your name').max(80),
    whatsapp: z
      .string()
      .transform((v) => v.replace(/[\s\-()]/g, ''))
      .pipe(z.string().regex(/^\+?[0-9]{8,15}$/, 'Enter a valid WhatsApp number, e.g. +2348012345678')),
    language: z.enum(LANGUAGES),
    consent: z.literal(true, { error: 'Please tick the box so we can message you on WhatsApp' }),
    /** Honeypot: real people leave this empty. */
    website: z.string().max(0).optional(),
  })
  .superRefine((v, ctx) => {
    if (v.role !== 'member' && !v.group) {
      ctx.addIssue({ code: 'custom', path: ['group'], message: 'Tell us about your group' });
    }
  });

export type OnboardingInput = z.infer<typeof onboardingSchema>;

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
