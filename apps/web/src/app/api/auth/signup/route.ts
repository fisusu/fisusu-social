import { NextResponse } from 'next/server';
import { z } from 'zod';
import { backend, clientIp, sameOrigin, setTokens, type Tokens } from '@/lib/api/server';
import { createLimiter } from '@/lib/onboarding';

export const runtime = 'nodejs';
const allow = createLimiter(5, 60_000);
const schema = z.object({
  first_name: z.string().trim().min(1).max(100),
  last_name: z.string().trim().min(1).max(100),
  email: z.string().trim().email().max(255),
  // With the country code. The bot recognises an admin by this number, so it must be the one they use on WhatsApp or Telegram.
  phone: z.string().trim().transform((v) => v.replace(/[\s\-()]/g, '')).pipe(z.string().regex(/^\+?[1-9][0-9]{7,14}$/)),
  password: z.string().min(8).max(200),
});

/** A new admin creates their own account. They are signed in straight away. */
export async function POST(req: Request) {
  if (!sameOrigin(req)) return NextResponse.json({ error: 'Not allowed' }, { status: 403 });
  if (!allow(clientIp(req))) return NextResponse.json({ error: 'Too many attempts. Try again in a minute.' }, { status: 429 });

  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    const field = String(parsed.error.issues[0]?.path[0] ?? '');
    const error =
      field === 'email' ? 'Enter a valid email address.'
      : field === 'phone' ? 'Enter your phone number with the country code, for example +234 801 234 5678.'
      : field === 'password' ? 'Choose a password of at least 8 characters.'
      : 'Enter your first and last name.';
    return NextResponse.json({ error }, { status: 400 });
  }
  const { phone, ...rest } = parsed.data;
  const r = await backend(
    `mutation($input: SignupInput!) { Signup(input: $input) { account { id } tokens { access_token refresh_token expires_in } } }`,
    { input: { ...rest, phone_number: phone.startsWith('+') ? phone : `+${phone}` } },
  );
  const signup = (r.data as { Signup?: { tokens: Tokens } } | null)?.Signup;
  if (!signup) {
    const msg = r.errors?.[0]?.message ?? '';
    const error =
      /email already/i.test(msg) ? 'There is already an account with that email. Sign in instead, or reset your password.'
      : /phone number already/i.test(msg) ? 'There is already an account with that phone number. Sign in instead, or reset your password.'
      : /paused/i.test(msg) ? msg
      : 'Could not create the account. Check your details and try again.';
    return NextResponse.json({ error }, { status: 400 });
  }
  const res = NextResponse.json({ ok: true });
  setTokens(res, signup.tokens);
  return res;
}
