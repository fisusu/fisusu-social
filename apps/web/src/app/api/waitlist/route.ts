import { appendFile, mkdir } from 'node:fs/promises';
import path from 'node:path';
import { NextResponse } from 'next/server';
import { createLimiter, waitlistSchema } from '@/lib/waitlist';

export const runtime = 'nodejs';

const allow = createLimiter(5, 60_000);
const FILE = process.env.WAITLIST_FILE ?? path.join(process.cwd(), 'data', 'waitlist.jsonl');

export async function POST(req: Request) {
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? 'unknown';
  if (!allow(ip)) {
    return NextResponse.json({ error: 'Too many attempts. Please try again in a minute.' }, { status: 429 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid request' }, { status: 400 });
  }

  const parsed = waitlistSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? 'Please check your details' },
      { status: 400 },
    );
  }

  const { name, whatsapp, groupSize } = parsed.data;
  try {
    await mkdir(path.dirname(FILE), { recursive: true });
    await appendFile(FILE, JSON.stringify({ name, whatsapp, groupSize, at: new Date().toISOString() }) + '\n');
  } catch (e) {
    console.error('ALERT waitlist write failed', e instanceof Error ? e.message : 'unknown');
    return NextResponse.json({ error: 'Something went wrong. Please try again.' }, { status: 500 });
  }
  return NextResponse.json({ ok: true });
}
