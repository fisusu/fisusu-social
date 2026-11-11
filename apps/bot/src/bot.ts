import { banksFor } from './nuban.js';
import type { BackendPort } from './backend.js';
import { parseCommand, type Command } from './commands.js';
import type { Config } from './config.js';
import { copy } from './copy.js';
import { parseChatId } from './messaging/ids.js';
import { isTelegramId } from './messaging/telegram.js';
import type { MessagingProvider } from './messaging/types.js';
import type { Sender } from './sender.js';
import type { Store } from './store.js';
import { toInbound, type Envelope, type Inbound } from './webhook.js';

interface Deps {
  store: Store;
  provider: MessagingProvider;
  backend: BackendPort;
  sender: Sender;
  cfg: Config;
  now?: () => number;
  log?: (line: string) => void;
}

const HOUR = 3_600_000;
/** Commands that need to know who is asking, by phone number. */
const NEEDS_PHONE = new Set<Command['kind']>(['resetpw', 'bank', 'bankhelp', 'pay', 'joincode', 'verify', 'connect', 'yes', 'agree', 'paid', 'received', 'rules', 'balance', 'turn', 'status', 'next', 'history', 'schedule', 'circle', 'paidme', 'owing']);

export class Bot {
  /** Latest WhatsApp session state reported by WAHA (WORKING, SCAN_QR_CODE, FAILED, ...). */
  sessionStatus = 'UNKNOWN';
  private readonly now: () => number;
  private readonly log: (line: string) => void;

  constructor(private readonly d: Deps) {
    this.now = d.now ?? Date.now;
    this.log = d.log ?? ((l) => console.log(l));
  }

  /** Entry point for every webhook WAHA sends. Never throws: a bad message must not stop the others. */
  async handle(env: Envelope): Promise<void> {
    try {
      switch (env.event) {
        case 'message': {
          const m = toInbound(env);
          if (m) await this.onMessage(m, env.id);
          return;
        }
        case 'session.status': {
          const p = (env.payload ?? {}) as { status?: string };
          this.sessionStatus = p.status ?? 'UNKNOWN';
          if (['FAILED', 'STOPPED', 'SCAN_QR_CODE'].includes(this.sessionStatus)) this.log(`ALERT whatsapp session is ${this.sessionStatus}`);
          return;
        }
        case 'group.v2.join': {
          const g = ((env.payload ?? {}) as { group?: { id?: string } }).group;
          if (g?.id && !this.d.store.link(g.id)) this.d.sender.queue(g.id, copy.groupIntro(), { kind: 'group', dedupeKey: `intro:${g.id}` });
          return;
        }
        default:
          return;
      }
    } catch (e) {
      this.log(`ERROR handling ${env.event}: ${e instanceof Error ? e.message : String(e)}`);
    }
  }

  /** A message from any channel, already in the bot's own shape (Telegram uses this). Never throws. */
  async handleInbound(m: Inbound): Promise<void> {
    try {
      await this.onMessage(m);
    } catch (e) {
      this.log(`ERROR handling a message: ${e instanceof Error ? e.message : String(e)}`);
    }
  }

  /** Invite codes waiting for someone on Telegram to share their number first. Kept in memory: a restart only means they tap the link again. */
  private readonly pendingJoins = new Map<string, string>();
  setPendingJoin(id: string, what: string): void {
    this.pendingJoins.set(id, what);
  }
  takePendingJoin(id: string): string | undefined {
    const code = this.pendingJoins.get(id);
    this.pendingJoins.delete(id);
    return code;
  }

  /**
   * Someone part-way through adding a bank account: the bot asks for the number, the bank and the name one at a time.
   * Kept in memory for ten minutes and never logged; a restart only means they send BANK again.
   */
  private readonly bankFlows = new Map<string, { step: 'number' | 'confirm' | 'bank' | 'name'; bank?: string; number?: string; choices?: string[]; found?: { bank: string; name: string }[]; at: number }>();

  /** Who said PAID in the last few minutes, and where: a picture from them next is the proof of that payment. */
  private readonly recentPaid = new Map<string, { at: number; in?: string }>();
  private static readonly PROOF_WINDOW = 15 * 60_000;

  /** Reads the picture on a message and attaches it to the sender's payment. Always answers, so a screenshot never vanishes silently. */
  private async attachProof(m: Inbound, inCircle: string | undefined): Promise<void> {
    const kind = m.chatKind === 'group' ? 'reply' : 'reply';
    const picture = m.media ? await this.d.provider.fetchMedia?.(m.chatId, m.media) : undefined;
    if (!picture) {
      this.log(`proof: picture could not be read (type=${m.media?.mimetype ?? 'none'} url=${m.media?.url ? 'yes' : 'no'})`);
      return this.say(m.chatId, copy.proofUnreadable(), { replyTo: m.id, kind });
    }
    const r = await this.d.backend.proof({ waId: m.senderId, phone: m.senderPhone, in: inCircle, mimetype: picture.mimetype, data: picture.data.toString('base64') });
    this.log(`proof ${r.ok ? 'attached' : `refused: ${r.reason}`}`);
    if (r.ok) this.recentPaid.delete(m.senderId);
    return this.say(m.chatId, r.ok ? r.text : copy.failure(r.reason), { replyTo: m.id, kind });
  }

  private async onMessage(m: Inbound, envId?: string): Promise<void> {
    const now = this.now();
    // Operational log lines never contain numbers, names or message text: only what kind of thing arrived.
    const sender = isTelegramId(m.senderId) ? 'telegram' : m.senderId.includes('@') ? m.senderId.split('@')[1] : 'none';
    if (m.fromMe) return;
    if (m.chatKind !== 'person' && m.chatKind !== 'hidden' && m.chatKind !== 'group') return this.log(`inbound ignored: chat=${m.chatKind}`);
    if (!this.d.store.firstTimeSeen(m.id || envId || '', now)) return this.log('inbound ignored: already handled');

    const cmd = parseCommand(m.text);
    // This number can sit in many WhatsApp groups. Ignore, and never store anyone from, a group that is not connected.
    if (m.chatKind === 'group' && !this.d.store.link(m.chatId) && cmd.kind !== 'connect' && cmd.kind !== 'connecthelp') {
      // Said nothing, and remembers nothing, but leaves a trace of what kind of message it was, so "nothing happened" can be explained.
      return this.log(`inbound ignored: group not connected (command=${cmd.kind})`);
    }
    // Answers to the bank questions are not commands, but they still need to know who is answering.
    if (!m.senderPhone && m.senderId.endsWith('@lid') && (NEEDS_PHONE.has(cmd.kind) || this.bankFlows.has(m.senderId) || (m.hasMedia && this.recentPaid.has(m.senderId)))) m.senderPhone = await this.phoneOf(m);
    this.d.store.upsertPerson(m.senderId, { phone: m.senderPhone, name: m.senderName });
    this.log(`inbound chat=${m.chatKind} sender=${sender} phone=${m.senderPhone ? 'seen' : 'hidden'} command=${cmd.kind}${m.chatKind === 'group' ? ` connected=${this.d.store.link(m.chatId) ? 'yes' : 'no'}` : ''}`);
    if (m.chatKind === 'group') return this.onGroup(m, cmd, now);
    this.d.store.touchPrivate(m.senderId, now);
    return this.onPrivate(m, cmd, now);
  }

  private readonly phones = new Map<string, { phone?: string; at: number }>();

  /** WhatsApp may identify someone by a hidden @lid id. Find the phone number behind it: the group's member list first, then the gateway's lookup. */
  private async phoneOf(m: Inbound): Promise<string | undefined> {
    const now = this.now();
    const hit = this.phones.get(m.senderId);
    if (hit && (hit.phone || now - hit.at < 10 * 60_000)) return hit.phone;
    let phone: string | undefined;
    if (m.chatKind === 'group') {
      try {
        phone = (await this.d.provider.groupParticipants(m.chatId)).find((p) => p.id === m.senderId)?.phone;
      } catch {
        /* fall through to the lookup */
      }
    }
    phone ??= await this.d.provider.resolvePhone?.(m.senderId);
    this.phones.set(m.senderId, { phone, at: now });
    return phone;
  }

  private say(chatId: string, text: string, o: { kind?: 'reply' | 'stop-confirm' | 'group'; replyTo?: string; dedupeKey?: string } = {}): void {
    this.d.sender.queue(chatId, text, { kind: o.kind ?? 'reply', replyTo: o.replyTo, dedupeKey: o.dedupeKey });
  }

  /* ---------- group chats ---------- */

  private async onGroup(m: Inbound, cmd: Command, now: number): Promise<void> {
    const { store, backend, provider, cfg } = this.d;
    const link = store.link(m.chatId);

    if (cmd.kind === 'connecthelp') return this.say(m.chatId, copy.connectHelp(), { replyTo: m.id, kind: 'group', dedupeKey: `connecthelp:${m.chatId}:${Math.floor(now / HOUR)}` });

    if (cmd.kind === 'connect') {
      let participants;
      try {
        participants = await provider.groupParticipants(m.chatId);
      } catch (e) {
        this.log(`connect: could not read group participants: ${e instanceof Error ? e.message.slice(0, 120) : 'error'}`);
        return this.say(m.chatId, copy.cannotCheckAdmin(), { replyTo: m.id, kind: 'group' });
      }
      const me = participants.find((p) => p.id === m.senderId);
      if (!me) this.log(`connect: sender not found among ${participants.length} participants (sender=${m.senderId.split('@')[1] ?? 'none'}; participant ids: ${[...new Set(participants.map((p) => p.id.split('@')[1] ?? 'none'))].join(',')})`);
      if (!me) return this.say(m.chatId, copy.cannotCheckAdmin(), { replyTo: m.id, kind: 'group' });
      if (me.role !== 'admin' && me.role !== 'superadmin') return this.say(m.chatId, copy.notAdmin(), { replyTo: m.id, kind: 'group' });

      const r = await backend.connectGroup({ code: cmd.code, waGroupId: m.chatId, adminWaId: m.senderId, adminPhone: m.senderPhone });
      this.log(`connect ${r.ok ? 'ok' : `refused: ${r.reason}`}`);
      if (!r.ok) {
        const text = r.reason === 'unknown_code' ? copy.unknownCode() : r.reason === 'not_admin' ? copy.notAdmin() : r.reason === 'phone_hidden' ? copy.cannotSeeAdminNumber() : r.reason === 'already_connected' ? copy.alreadyConnected('WhatsApp', r.name) : r.reason === 'chat_in_use' ? copy.chatInUse(r.name) : r.reason === 'paused' ? copy.connectPaused() : copy.unavailable();
        return this.say(m.chatId, text, { replyTo: m.id, kind: 'group' });
      }
      store.setLink({ waGroupId: m.chatId, groupId: r.groupId, name: r.name, connectedBy: m.senderId, connectedAt: now });
      return this.say(m.chatId, copy.connected(r.name), { kind: 'group', dedupeKey: `connected:${m.chatId}:${r.groupId}:${Math.floor(now / 60_000)}` });
    }

    if (!link) return; // not connected: say nothing in groups we were only added to

    switch (cmd.kind) {
      case 'agree': // in the group, "agree" means "I join", the same as YES
      case 'yes': {
        store.setConsent(m.senderId, 'yes', now);
        if (store.markJoined(m.chatId, m.senderId, now)) {
          const r = await backend.join({ groupId: link.groupId, waId: m.senderId, phone: m.senderPhone, name: m.senderName });
          if (!r.ok) this.log(`join not recorded in backend for ${m.senderId}: ${r.reason}`);
          store.bumpDigest(m.chatId, now + cfg.DIGEST_QUIET_MS); // one summary later, not a reply to each person
        }
        return;
      }
      case 'stop':
        store.setConsent(m.senderId, 'stopped', now);
        return this.say(m.chatId, copy.stopped(), { replyTo: m.id, kind: 'stop-confirm' });
      // Paying is the group's business: PAID, RECEIVED and "how many have paid" are answered here, for everyone to see.
      // Amounts owed by one person, bank accounts and everything else about one member stay in the private chat.
      case 'paid':
      case 'received':
      case 'status': {
        const who = { waId: m.senderId, phone: m.senderPhone };
        const r =
          cmd.kind === 'paid'
            ? await backend.reportPaid({ ...who, pick: cmd.pick, in: link.groupId })
            : cmd.kind === 'received'
              ? await backend.confirmReceived({ ...who, from: cmd.from, in: link.groupId })
              : await backend.summary({ ...who, what: 'status', in: link.groupId });
        this.say(m.chatId, r.ok ? r.text : r.reason === 'unknown_person' ? copy.notInThisCircle() : copy.failure(r.reason), { replyTo: m.id, kind: 'reply' });
        if (cmd.kind === 'paid' && r.ok) {
          this.recentPaid.set(m.senderId, { at: now, in: link.groupId });
          if (m.hasMedia) await this.attachProof(m, link.groupId); // "PAID" was the caption of the screenshot
        }
        return;
      }
      case 'balance':
      case 'turn':
      case 'next':
      case 'history':
      case 'schedule':
      case 'circle':
      case 'paidme':
      case 'owing':
      case 'rules':
      case 'verify':
      case 'pay':
      case 'bank':
      case 'bankhelp':
      case 'resetpw':
        // Money talk stays private. One nudge per person per hour, so a busy group does not fill up with replies.
        return this.say(m.chatId, copy.toPrivate(cfg.BOT_PHONE), { replyTo: m.id, kind: 'group', dedupeKey: `private:${m.senderId}:${Math.floor(now / HOUR)}` });
      default: {
        // A picture right after PAID, from the same person in this group, is the proof of that payment. Any other picture is the group's own business.
        const paid = this.recentPaid.get(m.senderId);
        if (m.hasMedia && cmd.kind === 'unknown' && paid?.in === link.groupId && now - paid.at <= Bot.PROOF_WINDOW) return this.attachProof(m, link.groupId);
        return; // chatter, help and everything else in a group: stay quiet
      }
    }
  }

  /* ---------- private chats ---------- */

  private async onPrivate(m: Inbound, cmd: Command, now: number): Promise<void> {
    const { store, backend } = this.d;
    const who = { waId: m.senderId, phone: m.senderPhone };
    const reply = (text: string, kind: 'reply' | 'stop-confirm' = 'reply', dedupeKey?: string) => this.say(m.chatId, text, { replyTo: m.id, kind, dedupeKey });

    // Telegram does not show a bot anyone's number. Ask for it (a button appears with the message) before anything that needs to know who is asking.
    if (isTelegramId(m.senderId) && !m.senderPhone && NEEDS_PHONE.has(cmd.kind)) {
      if (cmd.kind === 'joincode') this.pendingJoins.set(m.senderId, cmd.code);
      return reply(copy.shareNumber());
    }

    // A picture in the private chat: proof of the payment they just reported (or are reporting, with PAID as the caption).
    if (m.hasMedia && (cmd.kind === 'unknown' || cmd.kind === 'paid')) {
      if (cmd.kind === 'paid') {
        const r = await backend.reportPaid({ ...who, pick: cmd.pick });
        reply(r.ok ? r.text : copy.failure(r.reason));
        if (r.ok || r.reason === 'already_reported') await this.attachProof(m, undefined);
        return;
      }
      const paid = this.recentPaid.get(m.senderId);
      if (paid && now - paid.at <= Bot.PROOF_WINDOW) return this.attachProof(m, paid.in);
      if (!this.bankFlows.has(m.senderId)) {
        // No PAID in the last few minutes on this side: the backend knows whether a payment is waiting for proof.
        if (!m.senderPhone && m.senderId.endsWith('@lid')) who.phone = m.senderPhone = await this.phoneOf(m);
        return this.attachProof(m, undefined);
      }
    }

    // Part-way through the three bank questions: this message is the next answer, unless it is clearly something else.
    const flow = this.bankFlows.get(m.senderId);
    if (flow && now - flow.at > 10 * 60_000) this.bankFlows.delete(m.senderId);
    else if (flow) {
      const text = m.text.trim().replace(/\s+/g, ' ');
      const manual = () => { // ask for the bank and the name the long way
        flow.step = 'bank'; flow.found = undefined;
        flow.choices = banksFor(flow.number!).slice(0, 8);
        return reply(copy.bankAskBank(flow.choices, false, true));
      };
      // "Is this your account?": the lookup found it, so YES (or the number of the right one) is all that is needed.
      if (flow.step === 'confirm' && flow.found?.length) {
        flow.at = now;
        const found = flow.found;
        const pick = found.length === 1 ? (cmd.kind === 'yes' || cmd.kind === 'agree' ? 1 : 0) : /^\d$/.test(text) ? Number(text) : 0;
        if (pick >= 1 && pick <= found.length) {
          this.bankFlows.delete(m.senderId);
          const r = await backend.saveBank({ ...who, bank: found[pick - 1]!.bank, number: flow.number!, name: found[pick - 1]!.name });
          return reply(r.ok ? r.text : copy.failure(r.reason));
        }
        if (cmd.kind === 'no' || (found.length > 1 && pick === found.length + 1)) return manual();
        if (cmd.kind === 'unknown' || cmd.kind === 'yes') return reply(copy.bankConfirm(found, true));
      }
      if (/^(cancel|stop|no|exit|quit)$/i.test(text)) {
        this.bankFlows.delete(m.senderId);
        return reply(copy.bankCancelled());
      }
      if (cmd.kind !== 'unknown' && cmd.kind !== 'bankhelp') this.bankFlows.delete(m.senderId); // they moved on: answer that instead
      else if (cmd.kind === 'unknown') {
        flow.at = now;
        if (flow.step === 'number') {
          const digits = text.replace(/[\s-]/g, '');
          if (!/^\d{10}$/.test(digits)) return reply(copy.bankAskNumber(true));
          flow.number = digits;
          // Ask the account-lookup service whose account this is. If it is off or finds nothing, ask the long way.
          const r = await backend.bankLookup({ ...who, number: digits });
          if (r.ok && r.matches.length) {
            flow.step = 'confirm'; flow.found = r.matches.slice(0, 4);
            return reply(copy.bankConfirm(flow.found));
          }
          return manual();
        }
        if (flow.step === 'bank') {
          const pick = /^\d{1,2}$/.test(text) ? Number(text) : 0;
          const choices = flow.choices ?? [];
          if (pick && choices.length && pick === choices.length + 1) { flow.choices = []; return reply(copy.bankAskBank([])); } // "Another bank"
          const bank = pick ? choices[pick - 1] : text;
          if (!bank || bank.length < 2 || bank.length > 60 || /^\d+$/.test(bank)) return reply(copy.bankAskBank(choices, true));
          flow.bank = bank; flow.step = 'name';
          return reply(copy.bankAskName());
        }
        if (flow.step === 'name') {
          if (text.length < 2 || text.length > 80 || /\d/.test(text)) return reply(copy.bankAskName(true));
          this.bankFlows.delete(m.senderId);
          const r = await backend.saveBank({ ...who, bank: flow.bank!, number: flow.number!, name: text });
          return reply(r.ok ? r.text : copy.failure(r.reason));
        }
      }
    }

    switch (cmd.kind) {
      case 'stop':
        store.setConsent(m.senderId, 'stopped', now);
        return reply(copy.stopped(), 'stop-confirm');
      case 'yes':
        store.setConsent(m.senderId, 'yes', now);
        return reply(copy.welcomeBack());
      case 'help':
        return reply(copy.help());
      case 'paid':
      case 'received':
      case 'rules':
      case 'agree':
      case 'verify':
      case 'pay':
      case 'bank':
      case 'balance':
      case 'turn':
      case 'next':
      case 'history':
      case 'schedule':
      case 'circle':
      case 'paidme':
      case 'owing':
      case 'status': {
        const r =
          cmd.kind === 'paid'
            ? await backend.reportPaid({ ...who, pick: cmd.pick })
            : cmd.kind === 'received'
              ? await backend.confirmReceived({ ...who, from: cmd.from })
              : cmd.kind === 'rules'
                ? await backend.rules(who)
                : cmd.kind === 'agree'
                  ? await backend.agree({ ...who, pick: cmd.pick })
                  : cmd.kind === 'verify'
                    ? await backend.verify({ ...who, code: cmd.code })
                    : cmd.kind === 'pay'
                      ? await backend.payInfo(who)
                      : cmd.kind === 'bank'
                        ? await backend.saveBank({ ...who, bank: cmd.bank, number: cmd.number, name: cmd.name })
                        : await backend.summary({ ...who, what: cmd.kind });
        if (cmd.kind === 'paid' && r.ok) this.recentPaid.set(m.senderId, { at: now });
        return reply(r.ok ? r.text : copy.failure(r.reason));
      }
      case 'bankhelp':
        this.bankFlows.set(m.senderId, { step: 'number', at: now });
        return reply(copy.bankStart(), 'reply', `bank:${m.senderId}:${now}`);
      case 'resetpw': {
        const r = await backend.passwordLink(who);
        return reply(r.ok ? r.text : r.reason === 'no_account' ? copy.resetNoAccount() : r.reason === 'too_many' ? copy.resetTooMany() : copy.failure(r.reason));
      }
      case 'joincode': {
        const r = await backend.joinByCode({ ...who, code: cmd.code, name: m.senderName });
        return reply(r.ok ? copy.joinRequested(r.name) : copy.failure(r.reason));
      }
      case 'connect':
      case 'connecthelp':
        return reply(copy.connectInPrivate()); // tried to connect a group from a private chat: say how it is done
      case 'no':
        return reply(copy.help());
      default:
        // At most one "I did not get that" per person per hour, so two bots (or a chatty person) cannot loop.
        return reply(copy.unknownCommand(), 'reply', `unknown:${m.senderId}:${Math.floor(now / HOUR)}`);
    }
  }

  /** Called every couple of seconds: sends the owed group summaries and drains the outbox. */
  async tick(): Promise<void> {
    const now = this.now();
    const { store, sender } = this.d;
    for (const d of store.dueDigests(now)) {
      store.clearDigest(d.waGroupId);
      const link = store.link(d.waGroupId);
      if (link) sender.queue(d.waGroupId, copy.digest(d.count, store.joinedCount(d.waGroupId), this.d.cfg.BOT_PHONE), { kind: 'digest', dedupeKey: `digest:${d.waGroupId}:${now}` });
    }
    await sender.drain();
  }

  /** Hands a private reminder to the sender. It is skipped unless the person has recently written to the bot. */
  remind(waId: string, text: string, dedupeKey: string): void {
    const parsed = parseChatId(waId);
    if (parsed.kind !== 'person' && parsed.kind !== 'hidden') return;
    this.d.sender.queue(waId, text, { kind: 'reminder', dedupeKey });
  }
}
