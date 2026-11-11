import type { BackendPort } from './backend.js';
import type { Bot } from './bot.js';
import { copy } from './copy.js';
import { parseCommand } from './commands.js';
import { SHARE_NUMBER, TG, withButton, type TelegramGateway, type TgMessage, type TgUpdate } from './messaging/telegram.js';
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
  async refreshConfig(): Promise<boolean> {
    const r = await this.d.backend.channelConfig();
    if (!r.ok) return false; // keep what we have: a hiccup must not switch the channel off
    const t = r.telegram;
    const was = this.d.gateway.configured;
    this.d.gateway.configure(t?.token ?? null, t?.username ?? null);
    if (this.d.gateway.configured !== was) this.d.log(`telegram channel ${this.d.gateway.configured ? 'on' : 'off'}`);
    return true;
  }

  /** At start the API may not be up yet (both restart together): ask again every few seconds instead of waiting a minute. */
  async refreshUntilAnswered(tries = 24, everyMs = 5000): Promise<void> {
    for (let i = 0; i < tries && !this.stopped; i++) {
      if (await this.refreshConfig().catch(() => false)) return;
      await this.sleep(everyMs);
    }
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
    const id = `${TG}${msg.from.id}`;
    const chatId = `${TG}${msg.chat.id}`;
    const name = [msg.from.first_name, msg.from.last_name].filter(Boolean).join(' ') || undefined;
    if (msg.chat.type === 'group' || msg.chat.type === 'supergroup') return this.onGroup(msg, id, chatId, u.update_id);
    if (msg.chat.type !== 'private') return; // channels and anything else: nothing to do

    if (msg.contact) return this.onContact(msg, id, chatId, name, u.update_id);

    const known = this.d.store.person(id)?.phone ?? undefined;
    // A "Join" button in a connected group opens this chat with the circle's id.
    const viaGroup = /^\/start\s+G_([0-9A-Za-z]{10,40})$/.exec((msg.text ?? '').trim());
    if (viaGroup) {
      this.d.store.upsertPerson(id, { name });
      this.d.store.touchPrivate(id, Date.now());
      if (!known) {
        this.d.bot.setPendingJoin(id, `G:${viaGroup[1]}`);
        this.d.sender.queue(chatId, copy.shareNumber(), { kind: 'reply', dedupeKey: `tg-share:${id}:${u.update_id}` });
        return;
      }
      return this.joinGroup(id, chatId, viaGroup[1]!, known, name, u.update_id);
    }
    const photo = msg.photo?.length ? msg.photo[msg.photo.length - 1] : undefined; // the largest size
    const text = toCommandText(msg.text ?? msg.caption ?? '');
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
      hasMedia: !!photo,
      media: photo ? { mimetype: 'image/jpeg', tgFileId: photo.file_id } : undefined,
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
    if (pending?.startsWith('G:')) return this.joinGroup(id, chatId, pending.slice(2), digits, name, updateId);
    if (pending) {
      await this.d.bot.handleInbound({ id: `${TG}u${updateId}j`, chatId, chatKind: 'person', senderId: id, senderPhone: digits, senderName: name, text: `join ${pending}`, fromMe: false, hasMedia: false });
      return;
    }
    this.d.sender.queue(chatId, copy.telegramLinked(), { kind: 'reply', dedupeKey: `tg-linked:${id}:${updateId}` });
  }

  /** Asks to join the circle behind a group's "Join" button. The admin still approves. */
  private async joinGroup(id: string, chatId: string, groupId: string, phone: string, name: string | undefined, updateId: number): Promise<void> {
    const r = (await this.d.backend.join({ groupId, waId: id, phone, name })) as { ok: boolean; reason?: string; name?: string };
    this.d.log(`telegram: join by group button ${r.ok ? 'ok' : `refused: ${r.reason}`}`);
    const text = r.ok ? copy.joinRequested(r.name ?? 'your circle') : copy.failure(r.reason === 'unknown_group' ? 'unknown_code' : (r.reason ?? 'unavailable'));
    this.d.sender.queue(chatId, text, { kind: 'reply', dedupeKey: `tg-gjoin:${id}:${updateId}` });
  }

  /**
   * A Telegram group. Telegram only shows a bot the messages that start with a slash, so the group's ordinary chat
   * never reaches us. An admin connects the group with /connect and the circle code; everything personal then happens
   * in a private chat, reached with a button.
   */
  private async onGroup(msg: TgMessage, id: string, chatId: string, updateId: number): Promise<void> {
    const raw = (msg.text ?? '').trim();
    if (!raw.startsWith('/')) return;
    const { store, sender, gateway, backend, log } = this.d;
    if (!store.firstTimeSeen(`${TG}u${updateId}`, Date.now())) return;
    const cmd = parseCommand(toCommandText(raw));
    const link = store.link(chatId);
    const hour = Math.floor(Date.now() / 3_600_000);
    const botUrl = `https://t.me/${gateway.username ?? ''}`;
    const say = (text: string, key: string) => sender.queue(chatId, text, { kind: 'group', dedupeKey: `tg-g:${chatId}:${key}` });
    log(`inbound chat=group sender=telegram command=${cmd.kind} connected=${link ? 'yes' : 'no'}`);

    if (cmd.kind === 'connecthelp') return say(copy.connectHelp(), `help:${hour}`);
    if (cmd.kind === 'connect') {
      let admin = false;
      try {
        admin = await gateway.isGroupAdmin(msg.chat.id, msg.from!.id);
      } catch {
        return say(copy.cannotCheckAdmin(), `nocheck:${updateId}`);
      }
      if (!admin) return say(copy.notAdmin(), `notadmin:${updateId}`);
      const phone = store.person(id)?.phone ?? undefined;
      if (!phone) return say(withButton(copy.telegramAdminNeedsNumber(), 'Open Fisusu', botUrl), `neednumber:${id}:${hour}`);
      const r = await backend.connectGroup({ code: cmd.code, waGroupId: chatId, adminWaId: id, adminPhone: phone });
      log(`connect ${r.ok ? 'ok' : `refused: ${r.reason}`}`);
      if (!r.ok) {
        const text = r.reason === 'unknown_code' ? copy.unknownCode() : r.reason === 'not_admin' ? copy.notAdmin() : r.reason === 'already_connected' ? copy.alreadyConnected('Telegram', r.name) : r.reason === 'chat_in_use' ? copy.chatInUse(r.name) : r.reason === 'paused' ? copy.connectPaused() : copy.unavailable();
        return say(text, `refused:${updateId}`);
      }
      store.setLink({ waGroupId: chatId, groupId: r.groupId, name: r.name, connectedBy: id, connectedAt: Date.now() });
      return say(withButton(copy.telegramConnected(r.name), 'Join this circle', `${botUrl}?start=G_${r.groupId}`), `connected:${updateId}`);
    }
    if (!link) return; // a group that is not connected: say nothing
    if (cmd.kind === 'yes' || cmd.kind === 'agree' || cmd.kind === 'joincode') return say(withButton(copy.telegramJoinHere(), 'Join this circle', `${botUrl}?start=G_${link.groupId}`), `join:${id}:${hour}`);
    if (cmd.kind === 'unknown') return;
    // Who has paid is the group's business: /paid, /received and /status are answered here. (Telegram shows a bot only
    // the messages that start with a slash, so a screenshot posted in the group never reaches us: proof goes in the private chat.)
    if (cmd.kind === 'paid' || cmd.kind === 'received' || cmd.kind === 'status') {
      const phone = store.person(id)?.phone ?? undefined;
      if (!phone) return say(withButton(copy.telegramNeedsNumber(), 'Open Fisusu', botUrl), `neednumber2:${id}:${hour}`);
      const who = { waId: id, phone };
      const r = cmd.kind === 'paid' ? await backend.reportPaid({ ...who, pick: cmd.pick, in: link.groupId }) : cmd.kind === 'received' ? await backend.confirmReceived({ ...who, from: cmd.from, in: link.groupId }) : await backend.summary({ ...who, what: 'status', in: link.groupId });
      return sender.queue(chatId, r.ok ? r.text.replace(/ [^.]*you can post a screenshot of the transfer here as proof\./, ' To add a screenshot as proof, send it to me in a private chat.') : r.reason === 'unknown_person' ? copy.notInThisCircle() : copy.failure(r.reason), { kind: 'reply', dedupeKey: `tg-g:${chatId}:money:${updateId}` });
    }
    // Balances, bank details and where to pay: never in the group.
    return say(withButton(copy.telegramPrivate(), 'Message Fisusu', botUrl), `private:${id}:${hour}`);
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
