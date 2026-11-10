import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { DatabaseSync } from 'node:sqlite';

export type Consent = 'unknown' | 'yes' | 'stopped';
export interface Person {
  waId: string;
  phone: string | null;
  name: string | null;
  consent: Consent;
  consentAt: number | null;
  /** Last time this person wrote to the bot in a private chat. Reminders by private message depend on it. */
  lastPrivateAt: number | null;
}
export interface Link {
  waGroupId: string;
  groupId: string;
  name: string;
  connectedBy: string;
  connectedAt: number;
}
export interface OutboxRow {
  id: number;
  chatId: string;
  text: string;
  kind: string;
  replyTo: string | null;
  notBefore: number;
  attempts: number;
}

const SCHEMA = `
create table if not exists events_seen (id text primary key, at integer not null);
create table if not exists people (
  wa_id text primary key, phone text, name text,
  consent text not null default 'unknown', consent_at integer, last_private_at integer
);
create table if not exists links (
  wa_group_id text primary key, group_id text not null, name text not null,
  connected_by text not null, connected_at integer not null
);
create table if not exists joined (
  wa_group_id text not null, wa_id text not null, at integer not null, primary key (wa_group_id, wa_id)
);
create table if not exists digest (wa_group_id text primary key, due_at integer not null, count integer not null);
create table if not exists outbox (
  id integer primary key autoincrement, chat_id text not null, text text not null, kind text not null,
  reply_to text, dedupe_key text unique, not_before integer not null,
  attempts integer not null default 0, status text not null default 'queued', error text, created_at integer not null
);
create table if not exists sent (chat_id text not null, at integer not null);
create index if not exists sent_chat_at on sent (chat_id, at);
create index if not exists outbox_due on outbox (status, not_before);
`;

/** Everything the bot remembers. SQLite on one disk is plenty for a single VM; move to Postgres when there are several. */
export class Store {
  readonly db: DatabaseSync;
  constructor(path: string) {
    if (path !== ':memory:') mkdirSync(dirname(path), { recursive: true });
    this.db = new DatabaseSync(path);
    this.db.exec('pragma journal_mode = wal; pragma foreign_keys = on;');
    this.db.exec(SCHEMA);
  }

  /** True the first time an event id is seen. */
  firstTimeSeen(id: string, now: number): boolean {
    return this.db.prepare('insert or ignore into events_seen (id, at) values (?, ?)').run(id, now).changes === 1;
  }

  upsertPerson(waId: string, extra: { phone?: string; name?: string } = {}): void {
    this.db
      .prepare(
        `insert into people (wa_id, phone, name) values (?, ?, ?)
         on conflict(wa_id) do update set phone = coalesce(excluded.phone, phone), name = coalesce(excluded.name, name)`,
      )
      .run(waId, extra.phone ?? null, extra.name ?? null);
  }

  person(waId: string): Person | null {
    const r = this.db.prepare('select * from people where wa_id = ?').get(waId) as Record<string, unknown> | undefined;
    return r ? { waId: r.wa_id as string, phone: (r.phone as string) ?? null, name: (r.name as string) ?? null, consent: r.consent as Consent, consentAt: (r.consent_at as number) ?? null, lastPrivateAt: (r.last_private_at as number) ?? null } : null;
  }

  setConsent(waId: string, consent: Consent, now: number): void {
    this.db.prepare('update people set consent = ?, consent_at = ? where wa_id = ?').run(consent, now, waId);
  }

  touchPrivate(waId: string, now: number): void {
    this.db.prepare('update people set last_private_at = ? where wa_id = ?').run(now, waId);
  }

  setLink(l: Link): void {
    this.db
      .prepare('insert or replace into links (wa_group_id, group_id, name, connected_by, connected_at) values (?, ?, ?, ?, ?)')
      .run(l.waGroupId, l.groupId, l.name, l.connectedBy, l.connectedAt);
  }

  link(waGroupId: string): Link | null {
    const r = this.db.prepare('select * from links where wa_group_id = ?').get(waGroupId) as Record<string, unknown> | undefined;
    return r ? { waGroupId: r.wa_group_id as string, groupId: r.group_id as string, name: r.name as string, connectedBy: r.connected_by as string, connectedAt: r.connected_at as number } : null;
  }

  linkForGroup(groupId: string): Link | null {
    const r = this.db.prepare('select * from links where group_id = ?').get(groupId) as Record<string, unknown> | undefined;
    return r ? { waGroupId: r.wa_group_id as string, groupId: r.group_id as string, name: r.name as string, connectedBy: r.connected_by as string, connectedAt: r.connected_at as number } : null;
  }

  markJoined(waGroupId: string, waId: string, now: number): boolean {
    return this.db.prepare('insert or ignore into joined (wa_group_id, wa_id, at) values (?, ?, ?)').run(waGroupId, waId, now).changes === 1;
  }

  joinedCount(waGroupId: string): number {
    return (this.db.prepare('select count(*) as n from joined where wa_group_id = ?').get(waGroupId) as { n: number }).n;
  }

  /** Remember that a summary is owed to the group once things go quiet. */
  bumpDigest(waGroupId: string, dueAt: number): void {
    this.db
      .prepare('insert into digest (wa_group_id, due_at, count) values (?, ?, 1) on conflict(wa_group_id) do update set due_at = excluded.due_at, count = count + 1')
      .run(waGroupId, dueAt);
  }

  dueDigests(now: number): { waGroupId: string; count: number }[] {
    return (this.db.prepare('select wa_group_id, count from digest where due_at <= ?').all(now) as { wa_group_id: string; count: number }[]).map((r) => ({ waGroupId: r.wa_group_id, count: r.count }));
  }

  clearDigest(waGroupId: string): void {
    this.db.prepare('delete from digest where wa_group_id = ?').run(waGroupId);
  }

  /** Forget a WhatsApp group: its link to a circle, who said yes in it, and any summary still owed to it. */
  unlink(waGroupId: string): void {
    this.db.prepare('delete from links where wa_group_id = ?').run(waGroupId);
    this.db.prepare('delete from joined where wa_group_id = ?').run(waGroupId);
    this.db.prepare('delete from digest where wa_group_id = ?').run(waGroupId);
  }

  /** Numbers for the platform admin: nothing in here identifies a person. */
  stats(now: number): { queued: number; failed: number; skipped: number; sentLastHour: number; sentLastDay: number; groups: number; people: number } {
    const n = (sql: string, ...a: number[]) => (this.db.prepare(sql).get(...a) as { n: number }).n;
    return {
      queued: n("select count(*) as n from outbox where status = 'queued'"),
      failed: n("select count(*) as n from outbox where status = 'failed' and created_at > ?", now - 86_400_000),
      skipped: n("select count(*) as n from outbox where status = 'skipped' and created_at > ?", now - 86_400_000),
      sentLastHour: n('select count(*) as n from sent where at > ?', now - 3_600_000),
      sentLastDay: n('select count(*) as n from sent where at > ?', now - 86_400_000),
      groups: n('select count(*) as n from links'),
      people: n('select count(*) as n from people'),
    };
  }

  /** Someone the bot has met, found by phone number (digits). */
  personByPhone(phone: string): Person | null {
    const r = this.db.prepare('select * from people where phone = ? order by last_private_at desc limit 1').get(phone) as Record<string, unknown> | undefined;
    return r ? { waId: r.wa_id as string, phone: (r.phone as string) ?? null, name: (r.name as string) ?? null, consent: r.consent as Consent, consentAt: (r.consent_at as number) ?? null, lastPrivateAt: (r.last_private_at as number) ?? null } : null;
  }

  /** Queue a message. A repeated dedupe key is ignored, so retries and replays never double-send. */
  enqueue(m: { chatId: string; text: string; kind: string; dedupeKey?: string; replyTo?: string; notBefore: number }, now: number): number | null {
    const r = this.db
      .prepare('insert or ignore into outbox (chat_id, text, kind, reply_to, dedupe_key, not_before, created_at) values (?, ?, ?, ?, ?, ?, ?)')
      .run(m.chatId, m.text, m.kind, m.replyTo ?? null, m.dedupeKey ?? null, m.notBefore, now);
    return r.changes === 1 ? Number(r.lastInsertRowid) : null;
  }

  due(now: number, limit = 20): OutboxRow[] {
    return (this.db.prepare("select * from outbox where status = 'queued' and not_before <= ? order by id limit ?").all(now, limit) as Record<string, unknown>[]).map((r) => ({
      id: r.id as number, chatId: r.chat_id as string, text: r.text as string, kind: r.kind as string, replyTo: (r.reply_to as string) ?? null, notBefore: r.not_before as number, attempts: r.attempts as number,
    }));
  }

  markSent(id: number, chatId: string, now: number): void {
    this.db.prepare("update outbox set status = 'sent' where id = ?").run(id);
    this.db.prepare('insert into sent (chat_id, at) values (?, ?)').run(chatId, now);
  }
  markSkipped(id: number, reason: string): void {
    this.db.prepare("update outbox set status = 'skipped', error = ? where id = ?").run(reason, id);
  }
  retryLater(id: number, attempts: number, notBefore: number, error: string): void {
    this.db.prepare("update outbox set attempts = ?, not_before = ?, error = ? where id = ?").run(attempts, notBefore, error, id);
  }
  markFailed(id: number, error: string): void {
    this.db.prepare("update outbox set status = 'failed', error = ? where id = ?").run(error, id);
  }
  sentSince(chatId: string, since: number): number {
    return (this.db.prepare('select count(*) as n from sent where chat_id = ? and at > ?').get(chatId, since) as { n: number }).n;
  }
  /** Push every queued message that is not a reply back, used when WhatsApp restricts sending. */
  deferKinds(kinds: string[], notBefore: number): void {
    const q = kinds.map(() => '?').join(',');
    this.db.prepare(`update outbox set not_before = ? where status = 'queued' and kind in (${q})`).run(notBefore, ...kinds);
  }

  /** Housekeeping: forget old event ids and finished messages. */
  purge(now: number, days = 14): void {
    const cut = now - days * 86_400_000;
    this.db.prepare('delete from events_seen where at < ?').run(cut);
    this.db.prepare("delete from outbox where status != 'queued' and created_at < ?").run(cut);
    this.db.prepare('delete from sent where at < ?').run(now - 2 * 86_400_000);
  }

  close(): void {
    this.db.close();
  }
}
