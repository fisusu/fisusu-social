import type { Config } from './config.js';
import { isGroupId } from './messaging/ids.js';
import { isTelegramId } from './messaging/telegram.js';
import { ProviderError, type MessagingProvider } from './messaging/types.js';
import { HOUR, mayMessage, PROACTIVE, withinRate, type Kind } from './policy.js';
import type { Store } from './store.js';

export interface Clock {
  now: () => number;
  sleep: (ms: number) => Promise<void>;
  random: () => number;
}
export const realClock: Clock = { now: () => Date.now(), sleep: (ms) => new Promise((r) => setTimeout(r, ms)), random: Math.random };

const MAX_ATTEMPTS = 5;
const RESTRICTED_FOR_MS = 6 * HOUR;

/** Sends queued messages the way a careful person would: seen, typing, a pause, then the text. */
export class Sender {
  /** While WhatsApp restricts messaging new contacts, private reminders wait. */
  restrictedUntil = 0;
  /** Set from the platform admin: nothing is sent while paused, and everything queued waits. */
  paused = false;
  constructor(
    private readonly store: Store,
    private readonly provider: MessagingProvider,
    private readonly cfg: Config,
    private readonly clock: Clock = realClock,
    private readonly log: (line: string) => void = (l) => console.log(l),
  ) {}

  queue(chatId: string, text: string, o: { kind: Kind; dedupeKey?: string; replyTo?: string; delayMs?: number }): void {
    const now = this.clock.now();
    this.store.enqueue({ chatId, text, kind: o.kind, dedupeKey: o.dedupeKey, replyTo: o.replyTo, notBefore: now + (o.delayMs ?? 0) }, now);
  }

  /** True while a drain is running. Sending takes seconds (typing pauses), and the ticker comes round every 2: never run two at once, or the same reply goes out twice. */
  private draining = false;

  async drain(): Promise<{ sent: number; skipped: number; deferred: number; failed: number }> {
    const out = { sent: 0, skipped: 0, deferred: 0, failed: 0 };
    if (this.draining || this.paused) return out;
    this.draining = true;
    try {
      return await this.drainOnce(out);
    } finally {
      this.draining = false;
    }
  }

  private async drainOnce(out: { sent: number; skipped: number; deferred: number; failed: number }): Promise<{ sent: number; skipped: number; deferred: number; failed: number }> {
    for (const row of this.store.due(this.clock.now(), 10)) {
      const now = this.clock.now();
      const kind = row.kind as Kind;
      const group = isGroupId(row.chatId);

      if (PROACTIVE.includes(kind) && now < this.restrictedUntil) {
        this.store.retryLater(row.id, row.attempts, this.restrictedUntil, 'whatsapp_restricted');
        out.deferred++;
        continue;
      }
      const person = group ? null : this.store.person(row.chatId);
      const decision = mayMessage(person, kind, now, this.cfg);
      if (!decision.ok) {
        this.store.markSkipped(row.id, decision.reason);
        this.log(`message not sent (${row.kind}): ${decision.reason}`);
        out.skipped++;
        continue;
      }
      if (!withinRate(this.store.sentSince(row.chatId, now - HOUR), group, this.cfg, kind)) {
        this.log(`message delayed (${row.kind}): rate limit`);
        this.store.retryLater(row.id, row.attempts, now + 5 * 60_000, 'rate_limited');
        out.deferred++;
        continue;
      }

      try {
        if (isTelegramId(row.chatId)) {
          // Telegram is an official bot channel: no need to act like a person typing, so answer straight away.
          await this.provider.sendText(row.chatId, row.text);
        } else {
          if (row.replyTo) await this.provider.sendSeen(row.chatId, [row.replyTo]);
          await this.provider.setTyping(row.chatId, true);
          const span = Math.max(0, this.cfg.REPLY_DELAY_MAX_MS - this.cfg.REPLY_DELAY_MIN_MS);
          await this.clock.sleep(this.cfg.REPLY_DELAY_MIN_MS + Math.floor(this.clock.random() * span));
          await this.provider.setTyping(row.chatId, false);
          await this.provider.sendText(row.chatId, row.text, { replyTo: row.replyTo ?? undefined });
        }
        this.store.markSent(row.id, row.chatId, this.clock.now());
        out.sent++;
      } catch (e) {
        const err = e instanceof ProviderError ? e : new ProviderError(e instanceof Error ? e.message : 'unknown', 0, false, true);
        if (err.restricted) {
          this.restrictedUntil = now + RESTRICTED_FOR_MS;
          this.store.deferKinds(PROACTIVE, this.restrictedUntil);
          this.log(`ALERT whatsapp is limiting messages to new contacts; private reminders paused until ${new Date(this.restrictedUntil).toISOString()}`);
        }
        const attempts = row.attempts + 1;
        if (err.retryable && attempts < MAX_ATTEMPTS) {
          this.store.retryLater(row.id, attempts, now + Math.min(60_000 * 2 ** attempts, 15 * 60_000), err.message);
          out.deferred++;
        } else {
          this.store.markFailed(row.id, err.message);
          this.log(`ALERT message ${row.id} (${row.kind}) failed: ${err.message}`);
          out.failed++;
        }
      }
    }
    return out;
  }
}
