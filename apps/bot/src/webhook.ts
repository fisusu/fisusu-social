import type { MediaRef } from './messaging/types.js';
import { createHmac, timingSafeEqual } from 'node:crypto';
import { z } from 'zod';
import { parseChatId, type ChatKind } from './messaging/ids.js';

/** WAHA signs the raw POST body: X-Webhook-Hmac = hex(HMAC-SHA512(body, key)). Check the raw bytes, never re-serialised JSON. */
export function verifyHmac(raw: Buffer | string, header: string | undefined, key: string): boolean {
  if (!header) return false;
  const expected = createHmac('sha512', key).update(raw).digest();
  let given: Buffer;
  try {
    given = Buffer.from(header.trim(), 'hex');
  } catch {
    return false;
  }
  return given.length === expected.length && timingSafeEqual(given, expected);
}

/** Rejects replays: X-Webhook-Timestamp is Unix milliseconds. A missing header is allowed (older WAHA). */
export function timestampFresh(header: string | undefined, now: number, toleranceMs = 5 * 60_000): boolean {
  if (header === undefined) return true;
  const t = Number(header);
  return Number.isFinite(t) && Math.abs(now - t) <= toleranceMs;
}

const envelopeSchema = z.object({
  id: z.string().optional(),
  event: z.string(),
  session: z.string().optional(),
  payload: z.unknown().optional(),
});
export type Envelope = z.infer<typeof envelopeSchema>;

export function parseEnvelope(json: unknown): Envelope | null {
  const r = envelopeSchema.safeParse(json);
  return r.success ? r.data : null;
}

export interface Inbound {
  /** Unique id used to ignore duplicates (WAHA retries on failure). */
  id: string;
  chatId: string;
  chatKind: ChatKind;
  /** Who wrote it. In a group this is the member, not the group. */
  senderId: string;
  senderPhone?: string;
  senderName?: string;
  text: string;
  fromMe: boolean;
  hasMedia: boolean;
  /** Where the picture is, when the message carries one the gateway downloaded. */
  media?: MediaRef;
  timestamp?: number;
}

const str = (v: unknown): string | undefined => (typeof v === 'string' && v.length > 0 ? v : undefined);
const rec = (v: unknown): Record<string, unknown> => (v && typeof v === 'object' ? (v as Record<string, unknown>) : {});

/**
 * Reads a `message` event. WAHA's docs do not show a group example, so the sender of a group message
 * is looked for in the places engines put it (`participant`, then `_data.author` / `_data.key.participant`).
 * Confirm against a real payload when the first group is connected.
 */
export function toInbound(env: Envelope): Inbound | null {
  if (env.event !== 'message' && env.event !== 'message.any') return null;
  const p = rec(env.payload);
  const id = str(p.id) ?? env.id;
  const from = str(p.from);
  if (!id || !from) return null;
  const fromMe = p.fromMe === true;
  const chatId = fromMe ? (str(p.to) ?? from) : from;
  const chatKind = parseChatId(chatId).kind;
  const data = rec(p._data);
  const key = rec(data.key);
  const senderId = chatKind === 'group' ? (str(p.participant) ?? str(data.author) ?? str(key.participant) ?? from) : from;
  const parsed = parseChatId(senderId);
  return {
    id,
    chatId,
    chatKind,
    senderId,
    senderPhone: parsed.phone,
    senderName: str(data.pushName) ?? str(data.notifyName),
    text: typeof p.body === 'string' ? p.body : '',
    fromMe,
    hasMedia: p.hasMedia === true,
    media: p.hasMedia === true ? { mimetype: str(rec(p.media).mimetype), url: str(rec(p.media).url) } : undefined,
    timestamp: typeof p.timestamp === 'number' ? p.timestamp : undefined,
  };
}
