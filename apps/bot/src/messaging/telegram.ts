import { ProviderError, type MediaRef, type Picture } from './types.js';

/** A chat on Telegram is written `tg:<id>` everywhere in the bot, so it can never be mistaken for a WhatsApp id. */
export const TG = 'tg:';
export const isTelegramId = (id: string): boolean => id.startsWith(TG);

export interface TgUser { id: number; first_name?: string; last_name?: string; is_bot?: boolean }
export interface TgMessage {
  message_id: number;
  from?: TgUser;
  chat: { id: number; type: string; title?: string };
  text?: string;
  /** A photo arrives in several sizes, smallest first. */
  photo?: { file_id: string; file_size?: number }[];
  caption?: string;
  contact?: { phone_number: string; user_id?: number };
}
export interface TgUpdate { update_id: number; message?: TgMessage }

/** The buttons under the message box. Each one sends its label as a message, which the bot reads like typed text. */
export const MENU: string[][] = [
  ['Balance', 'Pay', 'I have paid'],
  ['Who is next', 'My turn', 'Schedule'],
  ['My payments', 'Circle', 'Help'],
  ['Rules', 'Agree', 'Bank'],
];
export const SHARE_NUMBER = 'Share my number';

const BUTTON = '\u0001button\u0001';
/** Adds one link button under a message (for example "Join this circle"). Only Telegram messages can carry it. */
export const withButton = (text: string, label: string, url: string): string => `${text}${BUTTON}${label}\u0001${url}`;
const isGroupChat = (chatId: string): boolean => /^tg:-\d+$/.test(chatId);

/**
 * Telegram's official Bot API (https://core.telegram.org/bots/api). The token comes from the platform owner and can
 * change or be removed while the bot runs, so it is set with `configure`, not in the constructor.
 */
export class TelegramGateway {
  private token: string | null = null;
  username: string | null = null;
  /** The last thing that went wrong talking to Telegram, for the platform health page. */
  lastError: string | null = null;
  lastOkAt = 0;

  constructor(
    /** Whether we already know this person's phone number: decides which buttons to show. */
    private readonly knowsPhone: (chatId: string) => boolean,
    private readonly fetchImpl: typeof fetch = fetch,
    private readonly now: () => number = Date.now,
  ) {}

  get configured(): boolean {
    return this.token !== null;
  }

  configure(token: string | null, username: string | null = null): void {
    this.token = token && token.length > 20 ? token : null;
    this.username = this.token ? username : null;
    if (!this.token) this.lastError = null;
  }

  async call<T>(method: string, body: Record<string, unknown> = {}, timeoutMs = 20_000): Promise<T> {
    if (!this.token) throw new ProviderError('Telegram is not set up', 0);
    let res: Response;
    try {
      res = await this.fetchImpl(`https://api.telegram.org/bot${this.token}/${method}`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(timeoutMs),
      });
    } catch (e) {
      // Never put the URL in an error: it contains the token.
      this.lastError = 'Telegram is unreachable';
      throw new ProviderError(`Telegram is unreachable: ${e instanceof Error ? e.name : 'error'}`, 0, false, true);
    }
    const json = (await res.json().catch(() => null)) as { ok?: boolean; result?: T; description?: string; error_code?: number } | null;
    if (!res.ok || !json?.ok) {
      this.lastError = `Telegram said ${res.status}: ${String(json?.description ?? 'no reason given').slice(0, 120)}`;
      throw new ProviderError(`Telegram ${method} failed with ${res.status}: ${String(json?.description ?? '').slice(0, 120)}`, res.status, false, res.status >= 500 || res.status === 429);
    }
    this.lastError = null;
    this.lastOkAt = this.now();
    return json.result as T;
  }

  /** Downloads a photo someone sent. The download address contains the token, so it never appears in an error or a log. */
  async fetchMedia(_chatId: string, media: MediaRef): Promise<Picture | undefined> {
    if (!media.tgFileId || !this.token) return undefined;
    try {
      const f = await this.call<{ file_path?: string; file_size?: number }>('getFile', { file_id: media.tgFileId });
      if (!f.file_path || (f.file_size ?? 0) > 4_000_000) return undefined;
      const res = await this.fetchImpl(`https://api.telegram.org/file/bot${this.token}/${f.file_path}`, { signal: AbortSignal.timeout(20_000) });
      if (!res.ok) return undefined;
      const data = Buffer.from(await res.arrayBuffer());
      const mimetype = /\.png$/i.test(f.file_path) ? 'image/png' : /\.webp$/i.test(f.file_path) ? 'image/webp' : 'image/jpeg';
      return data.length > 0 && data.length <= 4_000_000 ? { mimetype, data } : undefined;
    } catch {
      return undefined;
    }
  }

  async sendImage(chatId: string, picture: Picture, caption: string): Promise<void> {
    if (!this.token) throw new ProviderError('Telegram is not set up', 0);
    const form = new FormData();
    form.set('chat_id', chatId.replace(/^tg:/, ''));
    form.set('caption', caption.slice(0, 1000));
    form.set('photo', new Blob([new Uint8Array(picture.data)], { type: picture.mimetype }), 'proof.jpg');
    let res: Response;
    try {
      res = await this.fetchImpl(`https://api.telegram.org/bot${this.token}/sendPhoto`, { method: 'POST', body: form, signal: AbortSignal.timeout(30_000) });
    } catch (e) {
      throw new ProviderError(`Telegram is unreachable: ${e instanceof Error ? e.name : 'error'}`, 0, false, true);
    }
    if (!res.ok) throw new ProviderError(`Telegram sendPhoto failed with ${res.status}`, res.status);
  }

  /** Long polling: waits up to `waitSeconds` for new messages. */
  getUpdates(offset: number, waitSeconds = 25): Promise<TgUpdate[]> {
    return this.call<TgUpdate[]>('getUpdates', { offset, timeout: waitSeconds, allowed_updates: ['message'] }, (waitSeconds + 10) * 1000);
  }

  async sendText(chatId: string, text: string): Promise<{ id?: string }> {
    const [body = '', button] = text.split(BUTTON);
    const [label, url] = (button ?? '').split('\u0001');
    // A link button if the message carries one. Otherwise, in a private chat, the menu (or "Share my number" for someone
    // we do not know yet). Never a typing keyboard in a group: it would appear for everyone there.
    const markup = label && url
      ? { inline_keyboard: [[{ text: label, url }]] }
      : isGroupChat(chatId)
        ? undefined
        : this.knowsPhone(chatId)
          ? { keyboard: MENU.map((row) => row.map((t) => ({ text: t }))), resize_keyboard: true, is_persistent: true }
          : { keyboard: [[{ text: SHARE_NUMBER, request_contact: true }]], resize_keyboard: true, one_time_keyboard: true };
    const r = await this.call<{ message_id?: number }>('sendMessage', {
      chat_id: Number(chatId.slice(TG.length)),
      // Our texts use WhatsApp's *bold*. Sent as plain text here, so a name with an underscore can never break the message.
      text: body.replace(/\*([^*\n]+)\*/g, '$1'),
      ...(markup ? { reply_markup: markup } : {}),
    });
    return { id: r.message_id !== undefined ? String(r.message_id) : undefined };
  }

  /** Whether this person is an admin (or the creator) of a Telegram group. */
  async isGroupAdmin(chatId: number, userId: number): Promise<boolean> {
    const m = await this.call<{ status?: string }>('getChatMember', { chat_id: chatId, user_id: userId });
    return m.status === 'creator' || m.status === 'administrator';
  }

  async setTyping(chatId: string): Promise<void> {
    try {
      await this.call('sendChatAction', { chat_id: Number(chatId.slice(TG.length)), action: 'typing' });
    } catch {
      /* cosmetic */
    }
  }
}
