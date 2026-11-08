import { MemoryBackend } from '../src/backend.js';
import { Bot } from '../src/bot.js';
import { loadConfig, type Config } from '../src/config.js';
import type { MessagingProvider, Participant } from '../src/messaging/types.js';
import { Sender } from '../src/sender.js';
import { Store } from '../src/store.js';
import type { Envelope } from '../src/webhook.js';

export const BOT_PHONE = '2349000000000';
export const ADMIN = '2348011111111@c.us';
export const MEMBER_A = '2348022222222@c.us';
export const MEMBER_B = '2348033333333@c.us';
export const GROUP = '120363000000000001@g.us';

export function testConfig(over: Record<string, string> = {}): Config {
  return loadConfig({ WAHA_API_KEY: 'key', WEBHOOK_HMAC_KEY: 'x'.repeat(16), BOT_PHONE, REPLY_DELAY_MIN_MS: '0', REPLY_DELAY_MAX_MS: '0', DIGEST_QUIET_MS: '1000', ...over });
}

export interface Sent { chatId: string; text: string; replyTo?: string }

export function fakeProvider(participants: Participant[] = []) {
  const sent: Sent[] = [];
  const calls: string[] = [];
  const p = {
    participants,
    sent,
    calls,
    failWith: null as null | (() => Error),
    async sendText(chatId: string, text: string, o: { replyTo?: string } = {}) {
      calls.push('text');
      if (p.failWith) throw p.failWith();
      sent.push({ chatId, text, replyTo: o.replyTo });
      return {};
    },
    async sendSeen() { calls.push('seen'); },
    async setTyping(_c: string, on: boolean) { calls.push(on ? 'typing-on' : 'typing-off'); },
    async groupParticipants() { return p.participants; },
    lids: {} as Record<string, string>,
    async resolvePhone(lid: string) { return p.lids[lid]; },
    async status() { return { status: 'WORKING' }; },
  };
  return p satisfies MessagingProvider & Record<string, unknown>;
}

export function harness(opts: { participants?: Participant[]; cfg?: Record<string, string> } = {}) {
  let t = 1_700_000_000_000;
  const store = new Store(':memory:');
  const provider = fakeProvider(opts.participants ?? [{ id: ADMIN, role: 'admin' }, { id: MEMBER_A, role: 'participant' }, { id: MEMBER_B, role: 'participant' }]);
  const cfg = testConfig(opts.cfg);
  const logs: string[] = [];
  const clock = { now: () => t, sleep: async () => {}, random: () => 0 };
  const sender = new Sender(store, provider, cfg, clock, (l) => logs.push(l));
  const backend = new MemoryBackend();
  const bot = new Bot({ store, provider, backend, sender, cfg, now: clock.now, log: (l) => logs.push(l) });
  let n = 0;
  const msg = (from: string, body: string, o: { group?: string; id?: string; fromMe?: boolean } = {}): Envelope => {
    n++;
    return {
      id: `evt-${n}`,
      event: 'message',
      payload: { id: o.id ?? `msg-${n}`, from: o.group ?? from, fromMe: o.fromMe ?? false, body, ...(o.group ? { participant: from } : {}) },
    };
  };
  return {
    store, provider, backend, bot, sender, cfg, logs, msg,
    advance: (ms: number) => { t += ms; },
    now: () => t,
    /** Handle one message and let the bot send what it queued. */
    async say(from: string, body: string, o: { group?: string; id?: string; fromMe?: boolean } = {}) {
      await bot.handle(msg(from, body, o));
      await bot.tick();
    },
  };
}
