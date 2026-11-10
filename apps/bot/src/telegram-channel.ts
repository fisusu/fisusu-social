import type { BackendPort } from './backend.js';
import type { Bot } from './bot.js';
import { copy } from './copy.js';
import { SHARE_NUMBER, TG, type TelegramGateway, type TgMessage, type TgUpdate } from './messaging/telegram.js';
import type { Sender } from './sender.js';
import type { Store } from './store.js';

interface Deps {
  gateway: TelegramGateway;
  bot: Bot;
  store: Store;
  sender: Sender;
  backend: BackendPort;
  log: (line: string) => void;
  sleep?: (ms: number) => Promise<void>;
}

/**
 * Telegram as a second way to reach Fisusu. It listens by long polling (the bot asks Telegram for new messages, so
 * nothing new is opened to the internet), turns each message into the same shape WhatsApp messages have, and hands it
 * to the same Bot. Only private chats for now. Telegram does not tell a bot your phone number, and Fisusu knows people
 * by phone, so the first step is a "Share my number" button: Telegram itself confirms the number is the sender's own.
 */
export class TelegramChannel {
  private offset = 0;
  private stopped = false;
  private readonly sleep: (ms: number) => Promise<void>;

  constructor(private readonly d: Deps) {
    this.sleep = d.sleep ?? ((ms) => new Promise((r) => setTimeout(r, ms)));
  }

  /** Asks the API which Telegram bot (if any) to run. Called at start and every minute, so a change in the dashboard takes effect by itself. */
  async refreshConfig(): Promise<void> {
    const r = await this.d.backend.channelConfig();
    if (!r.ok) return; // keep what we have: a hiccup must not switch the channel off
    const t = r.telegram;
    const was = this.d.gateway.configured;
    this.d.gateway.configure(t?.token ?? null, t?.username ?? null);
    if (this.d.gateway.configured !== was) this.d.log(`telegram channel ${this.d.gateway.configured ? 'on' : 'off'}`);
  }

  stop(): void {
    this.stopped = true;
  }

  async run(): Promise<void> {
    while (!this.stopped) {
      if (!this.d.gateway.configured) {
        await this.sleep(5000);
        continue;
      }
      try {
        const updates = await this.d.gateway.getUpdates(this.offset);
        for (const u of updates) {
          this.offset = Math.max(this.offset, u.update_id + 1);
          await this.onUpdate(u);
        }
      } catch (e) {
        this.d.log(`telegram poll failed: ${e instanceof Error ? e.message.slice(0, 120) : 'error'}`);
        await this.sleep(5000);
      }
    }
  }

  async onUpdate(u: TgUpdate): Promise<void> {
    const msg = u.message;
    if (!msg?.from || msg.from.is_bot) return;
    if (msg.chat.type !== 'private') return; // groups come later; say nothing in them for now
    const id = `${TG}${msg.from.id}`;
    const chatId = `${TG}${msg.chat.id}`;
    const name = [msg.from.first_name, msg.from.last_name].filter(Boolean).join(' ') || undefined;

    if (msg.contact) return this.onContact(msg, id, chatId, name, u.update_id);

    const known = this.d.store.person(id)?.phone ?? undefined;
    const text = toCommandText(msg.text ?? '');
    if (text === 'start' && !known) {
      // A first hello: introduce ourselves and ask for the number, with the button.
      this.d.store.upsertPerson(id, { name });
      this.d.store.touchPrivate(id, Date.now());
      this.d.sender.queue(chatId, copy.telegramWelcome(), { kind: 'reply', dedupeKey: `tg-welcome:${id}:${u.update_id}` });
      return;
    }
    await this.d.bot.handleInbound({
      id: `${TG}u${u.update_id}`,
      chatId,
      chatKind: 'person',
      senderId: id,
      senderPhone: known,
      senderName: name,
      text: text === 'start' ? 'help' : text,
      fromMe: false,
      hasMedia: false,
    });
  }

  /** Someone pressed "Share my number". Only their own number counts: Telegram marks whose contact it is. */
  private async onContact(msg: TgMessage, id: string, chatId: string, name: string | undefined, updateId: number): Promise<void> {
    const c = msg.contact!;
    const digits = c.phone_number.replace(/\D/g, '');
    if (c.user_id !== msg.from!.id || !/^[0-9]{8,15}$/.test(digits)) {
      this.d.sender.queue(chatId, copy.telegramOwnNumber(SHARE_NUMBER), { kind: 'reply', dedupeKey: `tg-notown:${id}:${updateId}` });
      return;
    }
    this.d.store.upsertPerson(id, { phone: digits, name });
    this.d.store.touchPrivate(id, Date.now());
    this.d.log('telegram: a person shared their number');
    const pending = this.d.bot.takePendingJoin(id);
    if (pending) {
      await this.d.bot.handleInbound({ id: `${TG}u${updateId}j`, chatId, chatKind: 'person', senderId: id, senderPhone: digits, senderName: name, text: `join ${pending}`, fromMe: false, hasMedia: false });
      return;
    }
    this.d.sender.queue(chatId, copy.telegramLinked(), { kind: 'reply', dedupeKey: `tg-linked:${id}:${updateId}` });
  }
}

/**
 * Telegram commands look like "/balance" or "/start JOIN_K7M2Q9" (an invite link). Turn them into what a person
 * would have typed: "balance", "join K7M2Q9".
 */
export function toCommandText(text: string): string {
  const t = text.trim();
  if (!t.startsWith('/')) return t;
  const [head = '', ...rest] = t.slice(1).split(/\s+/);
  const cmd = head.split('@')[0]!.toLowerCase();
  const arg = rest.join(' ').trim();
  if (cmd === 'start') {
    const join = /^join[_-]?([a-z0-9]{4,16})$/i.exec(arg);
    return join ? `join ${join[1]}` : 'start';
  }
  if (cmd === 'connect') return t; // keeps its slash: the group connect command
  return `${cmd.replace(/_/g, ' ')}${arg ? ` ${arg}` : ''}`;
}
