import 'server-only';
import { headers } from 'next/headers';
import { NextResponse } from 'next/server';

export const BACKEND_URL = process.env.BACKEND_GRAPHQL_URL ?? 'http://127.0.0.1:4000/graphql';
export const AT = 'fs_at';
export const RT = 'fs_rt';

export interface GqlResult {
  data?: Record<string, unknown> | null;
  errors?: { message: string }[];
}

/** Calls the backend. Errors are reduced to their message: stack traces and file paths never reach the browser. */
export async function backend(query: string, variables: Record<string, unknown> = {}, token?: string): Promise<GqlResult> {
  try {
    // Pass the visitor's address on, so the audit log records where an action really came from rather than this server.
    // Caddy sets X-Forwarded-For itself, replacing anything the visitor sent.
    const forwarded = ((await headers().catch(() => null))?.get('x-forwarded-for') ?? '').split(',')[0]?.trim() ?? '';
    const res = await fetch(BACKEND_URL, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        accept: 'application/json',
        ...(token ? { authorization: `Bearer ${token}` } : {}),
        ...(/^[0-9a-fA-F:.]{3,45}$/.test(forwarded) ? { 'x-forwarded-for': forwarded } : {}),
      },
      body: JSON.stringify({ query, variables }),
      cache: 'no-store',
      signal: AbortSignal.timeout(15_000),
    });
    const json = (await res.json()) as { data?: GqlResult['data']; errors?: { message?: string }[] };
    return { data: json.data ?? null, errors: json.errors?.map((e) => ({ message: String(e.message ?? 'Something went wrong') })) };
  } catch {
    return { data: null, errors: [{ message: 'Could not reach the Fisusu server. Try again in a moment.' }] };
  }
}

export interface Tokens {
  access_token: string;
  refresh_token: string;
  expires_in: number;
}

const secure = process.env.NODE_ENV === 'production';
export function setTokens(res: NextResponse, t: Tokens): void {
  res.cookies.set(AT, t.access_token, { httpOnly: true, sameSite: 'lax', secure, path: '/', maxAge: t.expires_in });
  res.cookies.set(RT, t.refresh_token, { httpOnly: true, sameSite: 'lax', secure, path: '/', maxAge: 60 * 60 * 24 * 30 });
}
export function clearTokens(res: NextResponse): void {
  res.cookies.set(AT, '', { httpOnly: true, sameSite: 'lax', secure, path: '/', maxAge: 0 });
  res.cookies.set(RT, '', { httpOnly: true, sameSite: 'lax', secure, path: '/', maxAge: 0 });
}

export const isUnauthenticated = (r: GqlResult): boolean => !!r.errors?.some((e) => /unauthenticated/i.test(e.message));

/** Blocks cross-site form posts: the Origin, when sent, must be this site. */
export function sameOrigin(req: Request): boolean {
  const origin = req.headers.get('origin');
  if (!origin) return true;
  try {
    return new URL(origin).host === (req.headers.get('x-forwarded-host') ?? req.headers.get('host'));
  } catch {
    return false;
  }
}

export function readCookie(req: Request, name: string): string | undefined {
  const header = req.headers.get('cookie') ?? '';
  for (const part of header.split(';')) {
    const [k, ...v] = part.trim().split('=');
    if (k === name) return decodeURIComponent(v.join('='));
  }
  return undefined;
}

export function clientIp(req: Request): string {
  return req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? 'unknown';
}
