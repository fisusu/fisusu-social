import { ProviderError, type MediaRef, type MessagingProvider, type Participant, type Picture } from './types.js';

export const MAX_PICTURE_BYTES = 4_000_000;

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

  /** WAHA keeps a received file for a few minutes at /api/files/…; its URL names WAHA's own host, so only the path is used. */
  async fetchMedia(_chatId: string, media: MediaRef): Promise<Picture | undefined> {
    if (!media.url || !/^image\/(jpeg|png|webp)$/.test(media.mimetype ?? '')) return undefined;
    let path: string;
    try {
      const u = new URL(media.url);
      path = u.pathname + u.search;
    } catch {
      return undefined;
    }
    if (!path.startsWith('/api/files/')) return undefined;
    try {
      const res = await this.fetchImpl(`${this.baseUrl.replace(/\/$/, '')}${path}`, { headers: { 'x-api-key': this.apiKey }, signal: AbortSignal.timeout(this.timeoutMs) });
      if (!res.ok) return undefined;
      const data = Buffer.from(await res.arrayBuffer());
      return data.length > 0 && data.length <= MAX_PICTURE_BYTES ? { mimetype: media.mimetype!, data } : undefined;
    } catch {
      return undefined;
    }
  }

  async sendImage(chatId: string, picture: Picture, caption: string): Promise<void> {
    const ext = picture.mimetype === 'image/png' ? 'png' : picture.mimetype === 'image/webp' ? 'webp' : 'jpg';
    await this.call('POST', '/api/sendImage', { session: this.session, chatId, file: { mimetype: picture.mimetype, filename: `proof.${ext}`, data: picture.data.toString('base64') }, caption });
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
    const rows = await this.call<{ id: string; role?: Participant['role']; admin?: string | null; phoneNumber?: string; pn?: string }[]>(
      'GET',
      `/api/${encodeURIComponent(this.session)}/groups/${encodeURIComponent(groupId)}/participants/v2`,
    );
    if (!Array.isArray(rows)) return [];
    return rows
      .filter((r) => typeof r.id === 'string')
      .map((r) => {
        const phone = digitsOf(r.phoneNumber ?? r.pn ?? (r.id.endsWith('@c.us') ? r.id : undefined));
        return { id: r.id, role: r.role ?? roleOf(r.admin), ...(phone ? { phone } : {}) };
      });
  }

  /** Groups and their members, kept for a minute so a burst of private messages does not fetch them each time. */
  private groupsCache: { at: number; rows: { participants?: { id?: string; phoneNumber?: string; pn?: string }[] }[] } | null = null;

  /**
   * The phone number behind a hidden @lid id. WAHA's own lookup needs its "store" switched on, which pulls in chat
   * history we do not want, so fall back to the member lists of groups this number shares with the person.
   */
  async resolvePhone(lid: string): Promise<string | undefined> {
    try {
      const r = await this.call<{ pn?: string | null; phoneNumber?: string | null }>('GET', `/api/${encodeURIComponent(this.session)}/lids/${encodeURIComponent(lid)}`);
      const found = digitsOf(r?.pn ?? r?.phoneNumber ?? undefined);
      if (found) return found;
    } catch {
      /* the store is off: use the groups */
    }
    try {
      if (!this.groupsCache || Date.now() - this.groupsCache.at > 60_000) {
        const all = await this.call<Record<string, { participants?: { id?: string; phoneNumber?: string; pn?: string }[] }> | { participants?: { id?: string; phoneNumber?: string; pn?: string }[] }[]>(
          'GET',
          `/api/${encodeURIComponent(this.session)}/groups`,
        );
        this.groupsCache = { at: Date.now(), rows: Array.isArray(all) ? all : Object.values(all ?? {}) };
      }
      for (const g of this.groupsCache.rows) {
        const hit = (g.participants ?? []).find((p) => p.id === lid);
        const phone = digitsOf(hit?.phoneNumber ?? hit?.pn);
        if (phone) return phone;
      }
    } catch {
      /* nothing more to try */
    }
    return undefined;
  }

  /* ---- the WhatsApp session itself (platform admin) ---- */

  async sessionInfo(): Promise<{ status: string; number?: string }> {
    try {
      const r = await this.call<{ status?: string; me?: { id?: string } | null }>('GET', `/api/sessions/${encodeURIComponent(this.session)}`);
      return { status: r.status ?? 'UNKNOWN', number: digitsOf(r.me?.id) };
    } catch (e) {
      if (e instanceof ProviderError && e.httpStatus === 404) return { status: 'NOT_CREATED' };
      throw e;
    }
  }

  /** Starts the session, creating it first if WAHA does not know it. */
  async startSession(): Promise<void> {
    try {
      await this.call('POST', `/api/sessions/${encodeURIComponent(this.session)}/start`);
    } catch (e) {
      if (!(e instanceof ProviderError) || e.httpStatus !== 404) throw e;
      await this.call('POST', '/api/sessions', { name: this.session, start: true });
    }
  }
  async stopSession(): Promise<void> {
    await this.call('POST', `/api/sessions/${encodeURIComponent(this.session)}/stop`);
  }
  /** Unlinks the phone. The number must be paired again with a new QR code. */
  async logoutSession(): Promise<void> {
    await this.call('POST', `/api/sessions/${encodeURIComponent(this.session)}/logout`);
  }

  /**
   * Links a phone with the 8-character code WhatsApp shows ("Link with phone number instead"), as an alternative to the
   * QR code. The session must be waiting to be paired, so a stopped or failed one is started first.
   */
  async requestPairingCode(phone: string, wait: (ms: number) => Promise<void> = (ms) => new Promise((r) => setTimeout(r, ms))): Promise<string> {
    let info = await this.sessionInfo();
    if (info.status !== 'SCAN_QR_CODE') {
      if (['FAILED', 'STOPPED', 'NOT_CREATED'].includes(info.status)) {
        await this.stopSession().catch(() => undefined);
        await this.startSession();
      }
      for (let i = 0; i < 20 && info.status !== 'SCAN_QR_CODE'; i++) {
        await wait(1000);
        info = await this.sessionInfo();
      }
    }
    if (info.status !== 'SCAN_QR_CODE') throw new ProviderError(`The WhatsApp session is ${info.status}, not waiting for a phone`, 409);
    const digits = phone.replace(/\D/g, '');
    const r = await this.call<{ code?: string }>('POST', `/api/${encodeURIComponent(this.session)}/auth/request-code`, { phoneNumber: digits });
    if (!r.code) throw new ProviderError('WhatsApp did not give a code', 502);
    return r.code;
  }

  /** The pairing QR code as a PNG, only while the session waits for a scan. */
  async qrPng(): Promise<Buffer | null> {
    try {
      const res = await this.fetchImpl(`${this.baseUrl.replace(/\/$/, '')}/api/${encodeURIComponent(this.session)}/auth/qr?format=image`, {
        headers: { 'x-api-key': this.apiKey, accept: 'image/png' },
        signal: AbortSignal.timeout(this.timeoutMs),
      });
      if (!res.ok) return null;
      const buf = Buffer.from(await res.arrayBuffer());
      return buf.length > 500 ? buf : null;
    } catch {
      return null;
    }
  }

  async status(): Promise<{ status: string }> {
    const r = await this.call<{ status?: string }>('GET', `/api/sessions/${encodeURIComponent(this.session)}`);
    return { status: r.status ?? 'UNKNOWN' };
  }
}

/** "2348012345678@c.us" or "2348012345678@s.whatsapp.net" or plain digits -> digits, if it looks like a phone number. */
function digitsOf(v: string | undefined | null): string | undefined {
  const d = (v ?? '').split('@')[0]!.replace(/\D/g, '');
  return /^[0-9]{8,15}$/.test(d) ? d : undefined;
}

/** WAHA's NOWEB engine reports `admin: 'admin' | 'superadmin' | null`. */
function roleOf(admin: string | null | undefined): Participant['role'] {
  return admin === 'admin' || admin === 'superadmin' ? admin : 'participant';
}
