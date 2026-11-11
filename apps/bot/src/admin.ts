import { timingSafeEqual } from 'node:crypto';
import type { Config } from './config.js';
import type { TelegramGateway } from './messaging/telegram.js';
import type { WahaProvider } from './messaging/waha.js';
import type { Sender } from './sender.js';
import type { Store } from './store.js';

/** Keeps the last few ALERT lines so the platform admin can see them without reading server logs. */
export class AlertLog {
  readonly lines: { at: number; text: string }[] = [];
  constructor(private readonly now: () => number = Date.now, private readonly keep = 30) {}
  record(line: string): void {
    if (!line.startsWith('ALERT')) return;
    this.lines.unshift({ at: this.now(), text: line.slice(0, 300) });
    this.lines.length = Math.min(this.lines.length, this.keep);
  }
}

export type SendResult = { ok: true } | { ok: false; reason: 'not_reachable' | 'stopped' | 'bad_number' | 'empty' | 'too_long' | 'paused' };

/** What the platform admin (via the API) may do with the bot. Reached only through the token-protected /internal routes. */
export class AdminApi {
  constructor(
    private readonly d: { store: Store; sender: Sender; gateway: WahaProvider; telegram?: TelegramGateway; cfg: Config; alerts: AlertLog; botStatus: () => string; now?: () => number },
  ) {}
  private now = () => (this.d.now ?? Date.now)();

  async status() {
    const { store, sender, gateway, alerts } = this.d;
    let session: { status: string; number?: string } = { status: 'UNREACHABLE' };
    try {
      session = await gateway.sessionInfo();
    } catch {
      /* WAHA is down: say so */
    }
    const now = this.now();
    return {
      whatsapp: session.status,
      // Only the last four digits: enough to tell which phone is paired.
      numberHint: session.number ? `…${session.number.slice(-4)}` : null,
      bot: this.d.botStatus(),
      paused: sender.paused,
      restrictedUntil: sender.restrictedUntil > now ? new Date(sender.restrictedUntil).toISOString() : null,
      telegram: this.d.telegram
        ? { configured: this.d.telegram.configured, username: this.d.telegram.username, error: this.d.telegram.lastError, lastOkAt: this.d.telegram.lastOkAt ? new Date(this.d.telegram.lastOkAt).toISOString() : null }
        : { configured: false, username: null, error: null, lastOkAt: null },
      ...store.stats(now),
      alerts: alerts.lines.map((a) => ({ at: new Date(a.at).toISOString(), text: a.text })),
    };
  }

  async action(name: string): Promise<{ ok: boolean; reason?: string }> {
    const { gateway, sender } = this.d;
    try {
      switch (name) {
        case 'start': await gateway.startSession(); return { ok: true };
        case 'stop': await gateway.stopSession(); return { ok: true };
        case 'restart':
          await gateway.stopSession().catch(() => undefined);
          await gateway.startSession();
          return { ok: true };
        case 'logout':
          await gateway.logoutSession();
          await gateway.startSession().catch(() => undefined); // ready to show a fresh QR code
          return { ok: true };
        case 'pause': sender.paused = true; return { ok: true };
        case 'resume': sender.paused = false; return { ok: true };
        default: return { ok: false, reason: 'unknown_action' };
      }
    } catch (e) {
      return { ok: false, reason: e instanceof Error ? e.message.slice(0, 160) : 'failed' };
    }
  }

  /** An 8-character code to type on the phone instead of scanning a QR code. */
  async pairingCode(phone: string): Promise<{ ok: true; code: string } | { ok: false; reason: string }> {
    const digits = phone.replace(/\D/g, '');
    if (!/^[0-9]{8,15}$/.test(digits)) return { ok: false, reason: 'bad_number' };
    try {
      return { ok: true, code: await this.d.gateway.requestPairingCode(digits) };
    } catch (e) {
      return { ok: false, reason: e instanceof Error ? e.message.slice(0, 160) : 'failed' };
    }
  }

  /** The API disconnected a circle from this WhatsApp group: stop treating it as connected. */
  unlink(waGroupId: string): { ok: true } {
    this.d.store.unlink(waGroupId);
    return { ok: true };
  }

  async qr(): Promise<{ status: string; image: string | null }> {
    const info = await this.d.gateway.sessionInfo().catch(() => ({ status: 'UNREACHABLE' }));
    if (info.status !== 'SCAN_QR_CODE') return { status: info.status, image: null };
    const png = await this.d.gateway.qrPng();
    return { status: info.status, image: png ? png.toString('base64') : null };
  }

  /**
   * One message from an admin to one member. It is held to the same rules as a reminder: the person must not have said
   * STOP, and must have written to the bot recently, because WhatsApp punishes numbers that message strangers.
   */
  send(phone: string, text: string, kind: 'reminder' | 'notice' = 'reminder'): SendResult {
    const { store, cfg } = this.d;
    const digits = phone.replace(/\D/g, '');
    if (!/^[0-9]{8,15}$/.test(digits)) return { ok: false, reason: 'bad_number' };
    const body = text.trim();
    if (!body) return { ok: false, reason: 'empty' };
    if (body.length > 1000) return { ok: false, reason: 'too_long' };
    const person = store.personByPhone(digits);
    if (!person) return { ok: false, reason: 'not_reachable' };
    if (person.consent === 'stopped') return { ok: false, reason: 'stopped' };
    const recent = person.lastPrivateAt && this.now() - person.lastPrivateAt <= cfg.REMINDER_WINDOW_DAYS * 86_400_000;
    if (!recent) return { ok: false, reason: 'not_reachable' };
    store.enqueue({ chatId: person.waId, text: body, kind, notBefore: this.now() }, this.now());
    return { ok: true };
  }

  /**
   * A picture for one person: proof of a payment made to them. Sent straight away rather than through the outbox, and
   * under the same rule as a notice: only someone who wrote to the bot recently and has not said STOP.
   */
  async sendImage(phone: string, caption: string, mimetype: string, base64: string): Promise<SendResult> {
    const { store, cfg } = this.d;
    const digits = phone.replace(/\D/g, '');
    if (!/^[0-9]{8,15}$/.test(digits)) return { ok: false, reason: 'bad_number' };
    const person = store.personByPhone(digits);
    if (!person) return { ok: false, reason: 'not_reachable' };
    if (person.consent === 'stopped') return { ok: false, reason: 'stopped' };
    const recent = person.lastPrivateAt && this.now() - person.lastPrivateAt <= cfg.REMINDER_WINDOW_DAYS * 86_400_000;
    if (!recent) return { ok: false, reason: 'not_reachable' };
    const data = Buffer.from(base64, 'base64');
    if (!/^image\/(jpeg|png|webp)$/.test(mimetype) || data.length === 0 || data.length > 4_000_000) return { ok: false, reason: 'empty' };
    const picture = { mimetype, data };
    if (person.waId.startsWith('tg:')) await this.d.telegram?.sendImage(person.waId, picture, caption.slice(0, 900));
    else await this.d.gateway.sendImage(person.waId, picture, caption.slice(0, 900));
    return { ok: true };
  }
}

/** Constant-time check of "Authorization: Bearer <token>". */
export function bearerMatches(header: string | undefined, token: string | undefined): boolean {
  if (!token || token.length < 24 || !header?.startsWith('Bearer ')) return false;
  const given = Buffer.from(header.slice(7));
  const want = Buffer.from(token);
  return given.length === want.length && timingSafeEqual(given, want);
}
