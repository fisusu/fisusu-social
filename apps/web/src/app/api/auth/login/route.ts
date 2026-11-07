import { NextResponse } from 'next/server';
import { z } from 'zod';
import { backend, clientIp, sameOrigin, setTokens, type Tokens } from '@/lib/api/server';
import { createLimiter } from '@/lib/onboarding';

export const runtime = 'nodejs';
const allow = createLimiter(10, 60_000);
const schema = z.object({ identifier: z.string().trim().min(3).max(255), password: z.string().min(1).max(200) });

export async function POST(req: Request) {
  if (!sameOrigin(req)) return NextResponse.json({ error: 'Not allowed' }, { status: 403 });
  if (!allow(clientIp(req))) return NextResponse.json({ error: 'Too many attempts. Try again in a minute.' }, { status: 429 });

  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: 'Enter your email or phone number and your password.' }, { status: 400 });

  const r = await backend(
    `mutation($input: LoginInput!) { Login(input: $input) { account { id } tokens { access_token refresh_token expires_in } } }`,
    { input: parsed.data },
  );
  const login = (r.data as { Login?: { tokens: Tokens } } | null)?.Login;
  if (!login) {
    const msg = r.errors?.[0]?.message ?? '';
    const bad = /invalid|credentials|incorrect|password|not found/i.test(msg);
    return NextResponse.json({ error: bad ? 'Those details did not match. Check them and try again.' : msg || 'Could not sign in.' }, { status: bad ? 401 : 502 });
  }
  const res = NextResponse.json({ ok: true });
  setTokens(res, login.tokens);
  return res;
}
