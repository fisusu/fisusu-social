import { NextResponse } from 'next/server';
import { backend, clearTokens, readCookie, RT, sameOrigin } from '@/lib/api/server';

export const runtime = 'nodejs';

export async function POST(req: Request) {
  if (!sameOrigin(req)) return NextResponse.json({ error: 'Not allowed' }, { status: 403 });
  const rt = readCookie(req, RT);
  if (rt) await backend(`mutation($t: String!) { Logout(refresh_token: $t) }`, { t: rt });
  const res = NextResponse.json({ ok: true });
  clearTokens(res);
  return res;
}
