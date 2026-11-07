import type { OpName } from './operations';

export class ApiError extends Error {
  constructor(message: string, readonly status = 0) {
    super(message);
  }
}

/** Runs one named operation through our server (which holds the sign-in cookie). */
export async function op<T = Record<string, unknown>>(name: OpName, variables: Record<string, unknown> = {}): Promise<T> {
  let res: Response;
  try {
    res = await fetch('/api/gql', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ op: name, variables }) });
  } catch {
    throw new ApiError('Could not reach Fisusu. Check your connection and try again.');
  }
  const json = (await res.json().catch(() => ({}))) as { data?: T | null; errors?: { message: string }[] };
  if (json.errors?.length) throw new ApiError(json.errors[0]!.message, res.status);
  if (!res.ok || !json.data) throw new ApiError('Something went wrong. Please try again.', res.status);
  return json.data;
}
