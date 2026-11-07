import { ProviderError, type MessagingProvider, type Participant } from './types.js';

/**
 * WAHA (https://waha.devlike.pro) over its REST API. Endpoints used:
 *   POST /api/sendText   { session, chatId, text, reply_to? }
 *   POST /api/sendSeen   { session, chatId, messageIds, participant? }
 *   POST /api/startTyping | /api/stopTyping   { session, chatId }
 *   GET  /api/{session}/groups/{id}/participants/v2
 *   GET  /api/sessions/{session}
 * Auth is the X-Api-Key header. Never expose WAHA on a public network.
 */
export class WahaProvider implements MessagingProvider {
  constructor(
    private readonly baseUrl: string,
    private readonly apiKey: string,
    private readonly session: string,
    private readonly fetchImpl: typeof fetch = fetch,
    private readonly timeoutMs = 20_000,
  ) {}

  private async call<T>(method: 'GET' | 'POST', path: string, body?: unknown): Promise<T> {
    let res: Response;
    try {
      res = await this.fetchImpl(`${this.baseUrl.replace(/\/$/, '')}${path}`, {
        method,
        headers: { 'x-api-key': this.apiKey, accept: 'application/json', ...(body ? { 'content-type': 'application/json' } : {}) },
        body: body ? JSON.stringify(body) : undefined,
        signal: AbortSignal.timeout(this.timeoutMs),
      });
    } catch (e) {
      throw new ProviderError(`WAHA is unreachable: ${e instanceof Error ? e.message : 'unknown error'}`, 0, false, true);
    }
    const text = await res.text();
    if (!res.ok) {
      // WhatsApp limits: 463 = reachout timelock, 475 = message capping. Both mean "stop messaging new contacts".
      const restricted = /\b(463|475)\b/.test(text);
      throw new ProviderError(`WAHA ${method} ${path} failed with ${res.status}: ${text.slice(0, 200)}`, res.status, restricted, res.status >= 500 || res.status === 429);
    }
    return (text ? JSON.parse(text) : {}) as T;
  }

  async sendText(chatId: string, text: string, opts: { replyTo?: string } = {}): Promise<{ id?: string }> {
    const r = await this.call<{ id?: string | { _serialized?: string } }>('POST', '/api/sendText', {
      session: this.session,
      chatId,
      text,
      ...(opts.replyTo ? { reply_to: opts.replyTo } : {}),
    });
    return { id: typeof r.id === 'string' ? r.id : r.id?._serialized };
  }

  async sendSeen(chatId: string, messageIds: string[], participant?: string): Promise<void> {
    try {
      await this.call('POST', '/api/sendSeen', { session: this.session, chatId, messageIds, ...(participant ? { participant } : {}) });
    } catch {
      /* cosmetic */
    }
  }

  async setTyping(chatId: string, on: boolean): Promise<void> {
    try {
      await this.call('POST', on ? '/api/startTyping' : '/api/stopTyping', { session: this.session, chatId });
    } catch {
      /* cosmetic */
    }
  }

  async groupParticipants(groupId: string): Promise<Participant[]> {
    const rows = await this.call<{ id: string; role: Participant['role'] }[]>(
      'GET',
      `/api/${encodeURIComponent(this.session)}/groups/${encodeURIComponent(groupId)}/participants/v2`,
    );
    return Array.isArray(rows) ? rows.filter((r) => typeof r.id === 'string').map((r) => ({ id: r.id, role: r.role ?? 'participant' })) : [];
  }

  async status(): Promise<{ status: string }> {
    const r = await this.call<{ status?: string }>('GET', `/api/sessions/${encodeURIComponent(this.session)}`);
    return { status: r.status ?? 'UNKNOWN' };
  }
}
