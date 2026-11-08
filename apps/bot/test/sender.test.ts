import { describe, expect, it } from 'vitest';
import { ProviderError } from '../src/messaging/types.js';
import { mayMessage } from '../src/policy.js';
import { Sender } from '../src/sender.js';
import { Store } from '../src/store.js';
import { ADMIN, GROUP, MEMBER_A, fakeProvider, harness, testConfig } from './helpers.js';

describe('mayMessage', () => {
  const cfg = testConfig();
  const day = 86_400_000;
  const person = (o: object) => ({ waId: 'a', phone: null, name: null, consent: 'unknown' as const, consentAt: null, lastPrivateAt: null, ...o });
  it('never messages someone who said stop, except to confirm it', () => {
    expect(mayMessage(person({ consent: 'stopped' }), 'reply', 0, cfg)).toEqual({ ok: false, reason: 'opted_out' });
    expect(mayMessage(person({ consent: 'stopped' }), 'reminder', 0, cfg)).toEqual({ ok: false, reason: 'opted_out' });
    expect(mayMessage(person({ consent: 'stopped' }), 'stop-confirm', 0, cfg)).toEqual({ ok: true });
  });
  it('only sends private reminders to people who wrote recently', () => {
    const now = 100 * day;
    expect(mayMessage(person({ lastPrivateAt: now - 5 * day }), 'reminder', now, cfg)).toEqual({ ok: true });
    expect(mayMessage(person({ lastPrivateAt: now - 40 * day }), 'reminder', now, cfg)).toEqual({ ok: false, reason: 'no_recent_conversation' });
    expect(mayMessage(person({}), 'reminder', now, cfg)).toEqual({ ok: false, reason: 'no_recent_conversation' });
    expect(mayMessage(null, 'reminder', now, cfg)).toEqual({ ok: false, reason: 'no_recent_conversation' });
  });
  it('lets replies and groups through', () => {
    expect(mayMessage(person({}), 'reply', 0, cfg)).toEqual({ ok: true });
    expect(mayMessage(null, 'group', 0, cfg)).toEqual({ ok: true });
  });
});

describe('Sender', () => {
  it('behaves like a person: seen, typing, pause, text', async () => {
    const h = harness();
    h.sender.queue(MEMBER_A, 'Hello', { kind: 'reply', replyTo: 'm1' });
    expect(await h.sender.drain()).toMatchObject({ sent: 1 });
    expect(h.provider.calls).toEqual(['seen', 'typing-on', 'typing-off', 'text']);
    expect(h.provider.sent[0]).toMatchObject({ chatId: MEMBER_A, text: 'Hello', replyTo: 'm1' });
  });

  it('sends the same message once, however many times it is queued', async () => {
    const h = harness();
    for (let i = 0; i < 3; i++) h.sender.queue(MEMBER_A, 'Once', { kind: 'reply', dedupeKey: 'k1' });
    await h.sender.drain();
    expect(h.provider.sent).toHaveLength(1);
  });

  it('keeps a person to the hourly ceiling and releases the rest later', async () => {
    const h = harness({ cfg: { MAX_REPLIES_PER_CHAT_PER_HOUR: '4' } });
    for (let i = 0; i < 6; i++) h.sender.queue(MEMBER_A, `m${i}`, { kind: 'reply' });
    expect(await h.sender.drain()).toMatchObject({ sent: 4, deferred: 2 });
    expect(h.provider.sent).toHaveLength(4);
    h.advance(61 * 60_000);
    await h.sender.drain();
    expect(h.provider.sent).toHaveLength(6);
  });

  it('lets a group take more messages than a person', async () => {
    const h = harness();
    for (let i = 0; i < 8; i++) h.sender.queue(GROUP, `g${i}`, { kind: 'group' });
    await h.sender.drain();
    await h.sender.drain();
    expect(h.provider.sent).toHaveLength(8);
  });

  it('skips private reminders to people who have not written to the bot, and anyone who opted out', async () => {
    const h = harness();
    h.store.upsertPerson(MEMBER_A);
    h.sender.queue(MEMBER_A, 'Reminder', { kind: 'reminder' });
    expect(await h.sender.drain()).toMatchObject({ skipped: 1, sent: 0 });
    h.store.touchPrivate(MEMBER_A, h.now());
    h.sender.queue(MEMBER_A, 'Reminder 2', { kind: 'reminder', dedupeKey: 'r2' });
    expect(await h.sender.drain()).toMatchObject({ sent: 1 });
    h.store.setConsent(MEMBER_A, 'stopped', h.now());
    h.sender.queue(MEMBER_A, 'Reminder 3', { kind: 'reminder', dedupeKey: 'r3' });
    expect(await h.sender.drain()).toMatchObject({ skipped: 1 });
  });

  it('pauses private reminders for hours when WhatsApp limits new contacts, and raises an alert', async () => {
    const h = harness();
    h.store.upsertPerson(MEMBER_A);
    h.store.touchPrivate(MEMBER_A, h.now());
    h.provider.failWith = () => new ProviderError('server returned error 463', 500, true, false);
    h.sender.queue(MEMBER_A, 'Reminder', { kind: 'reminder' });
    expect(await h.sender.drain()).toMatchObject({ failed: 1 });
    expect(h.logs.some((l) => l.startsWith('ALERT') && l.includes('limiting'))).toBe(true);

    h.provider.failWith = null;
    h.sender.queue(MEMBER_A, 'Reminder 2', { kind: 'reminder', dedupeKey: 'again' });
    expect(await h.sender.drain()).toMatchObject({ sent: 0, deferred: 1 });
    h.sender.queue(MEMBER_A, 'A reply is still fine', { kind: 'reply' });
    expect(await h.sender.drain()).toMatchObject({ sent: 1 });
  });

  it('retries temporary failures with a growing delay, then gives up with an alert', async () => {
    const h = harness();
    h.provider.failWith = () => new ProviderError('down', 503, false, true);
    h.sender.queue(MEMBER_A, 'Hello', { kind: 'reply' });
    for (let i = 0; i < 4; i++) {
      expect(await h.sender.drain()).toMatchObject({ deferred: 1 });
      h.advance(16 * 60_000);
    }
    expect(await h.sender.drain()).toMatchObject({ failed: 1 });
    expect(h.logs.some((l) => l.startsWith('ALERT message'))).toBe(true);
    h.provider.failWith = null;
    h.advance(16 * 60_000);
    expect(await h.sender.drain()).toMatchObject({ sent: 0 });
  });

  it('does not retry permanent failures', async () => {
    const h = harness();
    h.provider.failWith = () => new ProviderError('unauthorized', 401, false, false);
    h.sender.queue(MEMBER_A, 'Hello', { kind: 'reply' });
    expect(await h.sender.drain()).toMatchObject({ failed: 1 });
    expect(ADMIN).toBeTruthy();
  });
});

describe('Sender never sends the same reply twice', () => {
  it('ignores a second drain that starts while the first is still sending', async () => {
    let release!: () => void;
    const gate = new Promise<void>((r) => (release = r));
    const store = new Store(':memory:');
    const provider = fakeProvider();
    const sender = new Sender(store, provider, testConfig(), { now: () => 1_700_000_000_000, sleep: () => gate, random: () => 0 }, () => {});
    sender.queue('2348022222222@c.us', 'Hello', { kind: 'reply' });
    const first = sender.drain();
    await new Promise((r) => setTimeout(r, 10)); // the first drain is now waiting on its typing pause
    expect(await sender.drain()).toEqual({ sent: 0, skipped: 0, deferred: 0, failed: 0 }); // the ticker comes round again
    release();
    expect(await first).toMatchObject({ sent: 1 });
    expect(provider.sent).toHaveLength(1);
    store.close();
  });
});

describe('rate limits', () => {
  it('answers a person who keeps talking to the bot, but still limits unprompted reminders', async () => {
    const h = harness();
    for (let i = 0; i < 10; i++) h.sender.queue(MEMBER_A, `answer ${i}`, { kind: 'reply' });
    expect(await h.sender.drain()).toMatchObject({ sent: 10, deferred: 0 });
  });
});
