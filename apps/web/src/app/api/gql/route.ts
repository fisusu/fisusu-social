import { NextResponse } from 'next/server';
import { isOp, OPERATIONS } from '@/lib/api/operations';
import { AT, backend, clearTokens, isUnauthenticated, readCookie, RT, sameOrigin, setTokens, type GqlResult, type Tokens } from '@/lib/api/server';

export const runtime = 'nodejs';

/** Runs one named operation as the signed-in person. Refreshes an expired access token once. */
export async function POST(req: Request) {
  if (!sameOrigin(req)) return NextResponse.json({ errors: [{ message: 'Not allowed' }] }, { status: 403 });

  const body = (await req.json().catch(() => null)) as { op?: unknown; variables?: unknown } | null;
  if (!body || !isOp(body.op)) return NextResponse.json({ errors: [{ message: 'Unknown request' }] }, { status: 400 });
  const variables = body.variables && typeof body.variables === 'object' ? (body.variables as Record<string, unknown>) : {};
  const query = OPERATIONS[body.op];

  let access = readCookie(req, AT);
  const refresh = readCookie(req, RT);
  let fresh: Tokens | null = null;

  const refreshNow = async (): Promise<boolean> => {
    if (!refresh) return false;
    const r = await backend(`mutation($t: String!) { RefreshToken(refresh_token: $t) { access_token refresh_token expires_in } }`, { t: refresh });
    const t = (r.data as { RefreshToken?: Tokens } | null)?.RefreshToken;
    if (!t) return false;
    fresh = t;
    access = t.access_token;
    return true;
  };

  if (!access && !(await refreshNow())) return NextResponse.json({ errors: [{ message: 'Unauthenticated.' }] }, { status: 401 });

  let result: GqlResult = await backend(query, variables, access);
  if (isUnauthenticated(result) && (await refreshNow())) result = await backend(query, variables, access);

  const unauth = isUnauthenticated(result);
  const res = NextResponse.json(result, { status: unauth ? 401 : 200 });
  if (fresh) setTokens(res, fresh);
  if (unauth) clearTokens(res);
  return res;
}
