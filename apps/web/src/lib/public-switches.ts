import 'server-only';

export interface PublicSwitches { signups: boolean; new_circles: boolean; collector_mode: boolean; onboarding_form: boolean }

/**
 * The yes/no switches the platform owner controls, read from the API for the public pages. Always read fresh (the API
 * itself keeps the answer for 30 seconds): a cached answer would let a switch that is off go on working. If the API
 * cannot be reached the site stays open: a broken lookup must never close the front door.
 */
export async function getPublicSwitches(): Promise<PublicSwitches> {
  const open: PublicSwitches = { signups: true, new_circles: true, collector_mode: true, onboarding_form: true };
  const url = process.env.BACKEND_GRAPHQL_URL;
  if (!url) return open;
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'content-type': 'application/json', accept: 'application/json' },
      body: JSON.stringify({ query: '{ PublicSwitches { signups new_circles collector_mode onboarding_form } }' }),
      cache: 'no-store',
      signal: AbortSignal.timeout(4000),
    });
    const json = (await res.json()) as { data?: { PublicSwitches?: Partial<PublicSwitches> } };
    return { ...open, ...(json.data?.PublicSwitches ?? {}) };
  } catch {
    return open;
  }
}
