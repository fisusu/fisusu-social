import { NextResponse } from 'next/server';
import { OPERATIONS } from '@/lib/api/operations';
import { AT, backend, clearTokens, isUnauthenticated, readCookie, RT, setTokens, type Tokens } from '@/lib/api/server';

export const runtime = 'nodejs';

/** Who is signed in. Used by the admin on load. */
export async function GET(req: Request) {
  let access = readCookie(req, AT);
  const refresh = readCookie(req, RT);
  let fresh: Tokens | null = null;

  const refreshNow = async () => {
    if (!refresh) return false;
    const r = await backend(`mutation($t: String!) { RefreshToken(refresh_token: $t) { access_token refresh_token expires_in } }`, { t: refresh });
    const t = (r.data as { RefreshToken?: Tokens } | null)?.RefreshToken;
    if (!t) return false;
    fresh = t;
    access = t.access_token;
    return true;
  };

  if (!access && !(await refreshNow())) return NextResponse.json({ user: null });
  let r = await backend(OPERATIONS.Me, {}, access);
  if (isUnauthenticated(r) && (await refreshNow())) r = await backend(OPERATIONS.Me, {}, access);

  const me = (r.data as { Me?: { id: string; email: string; phone_number?: string; profile?: { first_name: string; last_name: string } } } | null)?.Me;
  if (!me) {
    const res = NextResponse.json({ user: null });
    clearTokens(res);
    return res;
  }
  const res = NextResponse.json({
    user: { id: me.id, email: me.email, name: [me.profile?.first_name, me.profile?.last_name].filter(Boolean).join(' ') || me.email },
  });
  if (fresh) setTokens(res, fresh);
  return res;
}
