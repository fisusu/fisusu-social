import type { Config } from './config.js';
import type { Person } from './store.js';

/**
 * The kinds of message the bot sends:
 *   reply         an answer to something the person just sent
 *   stop-confirm  the one confirmation after STOP
 *   group         something said in a group the bot was added to
 *   digest        a single summary after members said YES
 *   reminder      a private nudge, sent without being asked (the risky one)
 *   notice        news about the person's own circle (you were approved, someone paid you). Not asked for either, so it
 *                 follows the reminder's rule about who may be reached, but it is not held to the reminder's small hourly limit
 */
export type Kind = 'reply' | 'stop-confirm' | 'group' | 'digest' | 'reminder' | 'notice';
export const PROACTIVE: Kind[] = ['reminder', 'notice'];

export type Decision = { ok: true } | { ok: false; reason: 'opted_out' | 'no_recent_conversation' };

/** Whether a message may be sent to a person right now. Groups are not people: pass null. */
export function mayMessage(person: Person | null, kind: Kind, now: number, cfg: Pick<Config, 'REMINDER_WINDOW_DAYS'>): Decision {
  if (person?.consent === 'stopped' && kind !== 'stop-confirm') return { ok: false, reason: 'opted_out' };
  if (kind === 'reminder' || kind === 'notice') {
    const recent = person?.lastPrivateAt && now - person.lastPrivateAt <= cfg.REMINDER_WINDOW_DAYS * 86_400_000;
    if (!recent) return { ok: false, reason: 'no_recent_conversation' };
  }
  return { ok: true };
}

export const HOUR = 3_600_000;
export function withinRate(
  sentLastHour: number,
  isGroup: boolean,
  cfg: Pick<Config, 'MAX_PER_CHAT_PER_HOUR' | 'MAX_PER_GROUP_PER_HOUR' | 'MAX_REPLIES_PER_CHAT_PER_HOUR'>,
  kind: Kind = 'reply',
): boolean {
  // In a group, an answer to PAID or RECEIVED must not go missing on a busy payment day; the bot's own chatter stays under the small limit.
  if (isGroup) return sentLastHour < (kind === 'reply' ? Math.max(60, cfg.MAX_PER_GROUP_PER_HOUR) : cfg.MAX_PER_GROUP_PER_HOUR);
  // A person who is talking to the bot gets answers; only things the bot starts itself are held to the small limit.
  return sentLastHour < (kind === 'reply' || kind === 'stop-confirm' || kind === 'notice' ? cfg.MAX_REPLIES_PER_CHAT_PER_HOUR : cfg.MAX_PER_CHAT_PER_HOUR);
}
