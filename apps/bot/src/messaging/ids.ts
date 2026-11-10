/**
 * WhatsApp chat ids as WAHA uses them:
 *   person   2348012345678@c.us
 *   hidden   12345678901234@lid   (WhatsApp may hide the phone number)
 *   group    120363012345678901@g.us
 */
export type ChatKind = 'person' | 'hidden' | 'group' | 'broadcast' | 'newsletter' | 'other';

export interface ParsedId {
  kind: ChatKind;
  /** Digits only, no plus. Known for @c.us ids, never for @lid. */
  phone?: string;
}

export function parseChatId(id: string): ParsedId {
  // Telegram chats are written tg:<id>. Telegram gives groups a negative id.
  if (id.startsWith('tg:')) return { kind: /^tg:-\d+$/.test(id) ? 'group' : 'person' };
  const [user = '', host = ''] = id.split('@');
  if (host === 'g.us') return { kind: 'group' };
  if (host === 'lid') return { kind: 'hidden' };
  if (host === 'newsletter') return { kind: 'newsletter' };
  if (host === 'broadcast' || user === 'status') return { kind: 'broadcast' };
  if (host === 'c.us' && /^[0-9]{6,15}$/.test(user)) return { kind: 'person', phone: user };
  return { kind: 'other' };
}

/** "+234 801 234 5678" -> "2348012345678@c.us". Returns null if it does not look like a phone number. */
export function phoneToChatId(phone: string): string | null {
  const digits = phone.replace(/\D/g, '');
  return /^[0-9]{8,15}$/.test(digits) ? `${digits}@c.us` : null;
}

export const isGroupId = (id: string) => parseChatId(id).kind === 'group';
export const isPersonLike = (id: string) => ['person', 'hidden'].includes(parseChatId(id).kind);
