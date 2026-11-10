import { NextResponse } from 'next/server';
import { z } from 'zod';
import { backend, clientIp, sameOrigin } from '@/lib/api/server';
import { createLimiter } from '@/lib/onboarding';

export const runtime = 'nodejs';
const allow = createLimiter(10, 60_000);
const schema = z.object({ token: z.string().trim().min(20).max(100), password: z.string().min(8).max(200) });

/** Sets a new password with the one-time link the bot sent. */
export async function POST(req: Request) {
  if (!sameOrigin(req)) return NextResponse.json({ error: 'Not allowed' }, { status: 403 });
  if (!allow(clientIp(req))) return NextResponse.json({ error: 'Too many attempts. Try again in a minute.' }, { status: 429 });
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: 'Choose a password of at least 8 characters.' }, { status: 400 });
  const r = await backend(`mutation($t: String!, $p: String!) { ResetPasswordWithLink(token: $t, new_password: $p) }`, { t: parsed.data.token, p: parsed.data.password });
  if ((r.data as { ResetPasswordWithLink?: boolean } | null)?.ResetPasswordWithLink) return NextResponse.json({ ok: true });
  return NextResponse.json({ error: r.errors?.[0]?.message ?? 'That link did not work. Ask Fisusu for a new one.' }, { status: 400 });
}
