import { appendFile, mkdir } from 'node:fs/promises';
import path from 'node:path';
import { NextResponse } from 'next/server';
import { createLimiter, onboardingSchema } from '@/lib/onboarding';
import { getPublicSwitches } from '@/lib/public-switches';

export const runtime = 'nodejs';

const allow = createLimiter(5, 60_000);
const FILE = process.env.ONBOARDING_FILE ?? path.join(process.cwd(), 'data', 'onboarding.jsonl');

export async function POST(req: Request) {
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? 'unknown';
  if (!allow(ip)) {
    return NextResponse.json({ error: 'Too many attempts. Please try again in a minute.' }, { status: 429 });
  }

  // The platform owner can pause the form. The page says so too, but this is the check that counts.
  if (!(await getPublicSwitches()).onboarding_form) {
    return NextResponse.json({ error: 'Sign-ups are paused right now. Please check back soon.' }, { status: 503 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid request' }, { status: 400 });
  }

  const parsed = onboardingSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? 'Please check your details' },
      { status: 400 },
    );
  }

  const { website: _honeypot, ...record } = parsed.data;
  try {
    await mkdir(path.dirname(FILE), { recursive: true });
    await appendFile(FILE, JSON.stringify({ ...record, consentAt: new Date().toISOString() }) + '\n');
  } catch (e) {
    // Never log the record itself: it holds a phone number.
    console.error('ALERT onboarding write failed', e instanceof Error ? e.message : 'unknown');
    return NextResponse.json({ error: 'Something went wrong. Please try again.' }, { status: 500 });
  }
  return NextResponse.json({ ok: true });
}
