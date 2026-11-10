import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { describe, expect, it } from 'vitest';
import { AdminApi, AlertLog, bearerMatches } from '../src/admin.js';
import { createWebhookServer } from '../src/server.js';
import type { WahaProvider } from '../src/messaging/waha.js';
import { harness } from './helpers.js';

const TOKEN = 'a'.repeat(32);

function setup(opts: { status?: string } = {}) {
  const h = harness();
  const calls: string[] = [];
  const gateway = {
    status: opts.status ?? 'WORKING',
    async sessionInfo() { return { status: gateway.status, number: '2348000000004' }; },
    async startSession() { calls.push('start'); },
    async stopSession() { calls.push('stop'); },
    async logoutSession() { calls.push('logout'); },
    async qrPng() { return Buffer.alloc(600, 1); },
  };
  const alerts = new AlertLog(h.now);
  const admin = new AdminApi({ store: h.store, sender: h.sender, gateway: gateway as unknown as WahaProvider, cfg: h.cfg, alerts, botStatus: () => 'WORKING', now: h.now });
  return { h, gateway, calls, alerts, admin };
}

describe('bearerMatches', () => {
  it('accepts only the exact long token', () => {
    expect(bearerMatches(`Bearer ${TOKEN}`, TOKEN)).toBe(true);
    expect(bearerMatches(`Bearer ${TOKEN}x`, TOKEN)).toBe(false);
    expect(bearerMatches(TOKEN, TOKEN)).toBe(false);
    expect(bearerMatches(undefined, TOKEN)).toBe(false);
    expect(bearerMatches('Bearer short', 'short')).toBe(false); // a short or missing token is never accepted
    expect(bearerMatches(`Bearer ${TOKEN}`, undefined)).toBe(false);
  });
});

describe('AdminApi', () => {
  it('reports status with only the last four digits of the number and no personal data', async () => {
    const { admin, h, alerts } = setup();
    h.sender.queue('2348022222222@c.us', 'hi', { kind: 'reply' });
    alerts.record('ALERT whatsapp is limiting messages');
    alerts.record('something harmless');
    const s = await admin.status();
    expect(s).toMatchObject({ whatsapp: 'WORKING', numberHint: '…0004', bot: 'WORKING', paused: false, queued: 1, groups: 0 });
    expect(s.alerts).toHaveLength(1);
    expect(JSON.stringify(s)).not.toContain('2348000000004');
    expect(JSON.stringify(s)).not.toContain('2348022222222');
  });

  it('says so when WhatsApp (WAHA) cannot be reached', async () => {
    const { admin, gateway } = setup();
    gateway.sessionInfo = async () => { throw new Error('down'); };
    expect(await admin.status()).toMatchObject({ whatsapp: 'UNREACHABLE', numberHint: null });
  });

  it('runs session actions, and re-pairing logs out then starts again', async () => {
    const { admin, calls } = setup();
    expect(await admin.action('restart')).toEqual({ ok: true });
    expect(await admin.action('logout')).toEqual({ ok: true });
    expect(calls).toEqual(['stop', 'start', 'logout', 'start']);
    expect(await admin.action('explode')).toEqual({ ok: false, reason: 'unknown_action' });
  });

  it('pausing stops every send until resumed', async () => {
    const { admin, h } = setup();
    h.sender.queue('2348022222222@c.us', 'hi', { kind: 'reply' });
    await admin.action('pause');
    expect(await h.sender.drain()).toMatchObject({ sent: 0 });
    expect(h.provider.sent).toHaveLength(0);
    await admin.action('resume');
    expect(await h.sender.drain()).toMatchObject({ sent: 1 });
  });

  it('gives the QR code only while a scan is waiting', async () => {
    const waiting = setup({ status: 'SCAN_QR_CODE' });
    expect((await waiting.admin.qr()).image).toBeTruthy();
    const working = setup();
    expect(await working.admin.qr()).toEqual({ status: 'WORKING', image: null });
  });

  it('messages one member only if they wrote to the bot recently and have not said STOP', async () => {
    const { admin, h } = setup();
    expect(admin.send('2348022222222', 'Hello')).toEqual({ ok: false, reason: 'not_reachable' }); // never met
    h.store.upsertPerson('2348022222222@c.us', { phone: '2348022222222', name: 'Folake' });
    expect(admin.send('2348022222222', 'Hello')).toEqual({ ok: false, reason: 'not_reachable' }); // met, never wrote privately
    h.store.touchPrivate('2348022222222@c.us', h.now());
    expect(admin.send('2348022222222', '   ')).toEqual({ ok: false, reason: 'empty' });
    expect(admin.send('12', 'Hello')).toEqual({ ok: false, reason: 'bad_number' });
    expect(admin.send('2348022222222', 'x'.repeat(1001))).toEqual({ ok: false, reason: 'too_long' });
    expect(admin.send('+234 802 222 2222', 'Please pay by Friday')).toEqual({ ok: true });
    expect(await h.sender.drain()).toMatchObject({ sent: 1 });
    expect(h.provider.sent.at(-1)).toMatchObject({ chatId: '2348022222222@c.us', text: 'Please pay by Friday' });
    h.store.setConsent('2348022222222@c.us', 'stopped', h.now());
    expect(admin.send('2348022222222', 'Again')).toEqual({ ok: false, reason: 'stopped' });
    const old = setup();
    old.h.store.upsertPerson('2348033333333@c.us', { phone: '2348033333333' });
    old.h.store.touchPrivate('2348033333333@c.us', old.h.now() - 40 * 86_400_000);
    expect(old.admin.send('2348033333333', 'Hello')).toEqual({ ok: false, reason: 'not_reachable' });
  });
});

describe('notices about a person’s own circle', () => {
  it('reach someone the bot may message, and are not held to the small reminder limit', async () => {
    const { admin, h } = setup();
    h.store.upsertPerson('2348022222222@c.us', { phone: '2348022222222', name: 'Folake' });
    h.store.touchPrivate('2348022222222@c.us', h.now());
    for (let i = 0; i < 8; i++) expect(admin.send('2348022222222', `Tunde ${i} says they paid`, 'notice')).toEqual({ ok: true });
    expect(await h.sender.drain()).toMatchObject({ sent: 8, deferred: 0 });
  });
  it('still never reach a stranger or someone who said STOP', async () => {
    const { admin, h } = setup();
    expect(admin.send('2348022222222', 'You have been approved', 'notice')).toEqual({ ok: false, reason: 'not_reachable' });
    h.store.upsertPerson('2348022222222@c.us', { phone: '2348022222222' });
    h.store.touchPrivate('2348022222222@c.us', h.now());
    h.store.setConsent('2348022222222@c.us', 'stopped', h.now());
    expect(admin.send('2348022222222', 'You have been approved', 'notice')).toEqual({ ok: false, reason: 'stopped' });
  });
});

describe('linking a phone with a code', () => {
  it('asks WhatsApp for a code for the given number', async () => {
    const { admin, gateway } = setup({ status: 'SCAN_QR_CODE' });
    const asked: string[] = [];
    (gateway as unknown as { requestPairingCode: (p: string) => Promise<string> }).requestPairingCode = async (p) => { asked.push(p); return 'ABCD1234'; };
    expect(await admin.pairingCode('+234 912 460 4911')).toEqual({ ok: true, code: 'ABCD1234' });
    expect(asked).toEqual(['2349124604911']);
    expect(await admin.pairingCode('12')).toEqual({ ok: false, reason: 'bad_number' });
  });
  it('reports a failure instead of crashing', async () => {
    const { admin, gateway } = setup();
    (gateway as unknown as { requestPairingCode: () => Promise<string> }).requestPairingCode = async () => { throw new Error('The WhatsApp session is WORKING, not waiting for a phone'); };
    expect(await admin.pairingCode('2349124604911')).toEqual({ ok: false, reason: 'The WhatsApp session is WORKING, not waiting for a phone' });
  });
});

describe('forgetting a WhatsApp group', () => {
  it('stops treating the group as connected, so its messages are ignored again', async () => {
    const { admin, h } = setup();
    h.backend.codes.set('CIRCLE1', { groupId: 'g-1', name: 'Ajo', adminPhone: '2348011111111' });
    await h.say('2348011111111@c.us', '/connect CIRCLE1', { group: '120363000000000001@g.us' });
    expect(h.store.link('120363000000000001@g.us')).not.toBeNull();
    expect(admin.unlink('120363000000000001@g.us')).toEqual({ ok: true });
    expect(h.store.link('120363000000000001@g.us')).toBeNull();
    const before = h.provider.sent.length;
    await h.say('2348022222222@c.us', 'yes', { group: '120363000000000001@g.us' });
    expect(h.provider.sent.length).toBe(before);
    expect(h.store.person('2348022222222@c.us')).toBeNull();
  });
});

describe('/internal routes', () => {
  async function run(token: string | undefined, fn: (call: (method: string, path: string, body?: unknown, auth?: string) => Promise<{ status: number; json: any }>) => Promise<void>) {
    const { h, admin } = setup();
    const server = createWebhookServer({ bot: h.bot, hmacKey: 'x'.repeat(16), status: async () => ({ status: 'WORKING' }), admin, adminToken: token, log: () => {} });
    await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
    const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
    try {
      await fn(async (method, path, body, auth) => {
        const res = await fetch(base + path, { method, headers: { ...(auth ? { authorization: auth } : {}), 'content-type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
        return { status: res.status, json: await res.json() };
      });
    } finally {
      server.close();
    }
  }

  it('refuses everything without the right token', async () => {
    await run(TOKEN, async (call) => {
      expect((await call('GET', '/internal/status')).status).toBe(401);
      expect((await call('GET', '/internal/status', undefined, 'Bearer wrong')).status).toBe(401);
      expect((await call('POST', '/internal/action', { action: 'pause' }, 'Bearer nope')).status).toBe(401);
    });
    await run(undefined, async (call) => {
      expect((await call('GET', '/internal/status', undefined, `Bearer ${TOKEN}`)).status).toBe(401); // no token configured: closed
    });
  });

  it('serves status, actions and sends to the API', async () => {
    await run(TOKEN, async (call) => {
      const auth = `Bearer ${TOKEN}`;
      expect((await call('GET', '/internal/status', undefined, auth)).json).toMatchObject({ whatsapp: 'WORKING', paused: false });
      expect((await call('POST', '/internal/action', { action: 'pause' }, auth)).json).toEqual({ ok: true });
      expect((await call('GET', '/internal/status', undefined, auth)).json.paused).toBe(true);
      expect((await call('POST', '/internal/send', { phone: '2348022222222', text: 'Hi' }, auth)).json).toEqual({ ok: false, reason: 'not_reachable' });
    });
  });
});
