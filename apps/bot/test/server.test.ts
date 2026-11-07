import { createHmac } from 'node:crypto';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { MemoryBackend } from '../src/backend.js';
import { Bot } from '../src/bot.js';
import { WahaProvider } from '../src/messaging/waha.js';
import { Sender } from '../src/sender.js';
import { createWebhookServer } from '../src/server.js';
import { Store } from '../src/store.js';
import { ADMIN, GROUP, MEMBER_A, testConfig } from './helpers.js';

const KEY = 'x'.repeat(16);
let wahaServer: Server;
let botServer: Server;
let wahaCalls: { url: string; body: any }[];
let botUrl: string;
let bot: Bot;
let backend: MemoryBackend;
let wahaStatus = 'WORKING';

const listen = (s: Server) => new Promise<number>((r) => s.listen(0, '127.0.0.1', () => r((s.address() as AddressInfo).port)));
const close = (s: Server) => new Promise<void>((r) => s.close(() => r()));

beforeEach(async () => {
  wahaCalls = [];
  wahaStatus = 'WORKING';
  wahaServer = createServer((req, res) => {
    const chunks: Buffer[] = [];
    req.on('data', (c) => chunks.push(c));
    req.on('end', () => {
      const raw = Buffer.concat(chunks).toString();
      wahaCalls.push({ url: req.url ?? '', body: raw ? JSON.parse(raw) : undefined });
      res.writeHead(200, { 'content-type': 'application/json' });
      if (req.url?.includes('/participants/v2')) res.end(JSON.stringify([{ id: ADMIN, role: 'admin' }, { id: MEMBER_A, role: 'participant' }]));
      else if (req.url?.startsWith('/api/sessions/')) res.end(JSON.stringify({ status: wahaStatus }));
      else res.end(JSON.stringify({ id: 'sent-1' }));
    });
  });
  const wahaPort = await listen(wahaServer);

  const cfg = testConfig();
  const store = new Store(':memory:');
  const provider = new WahaProvider(`http://127.0.0.1:${wahaPort}`, 'k', 'default');
  const sender = new Sender(store, provider, cfg, { now: Date.now, sleep: async () => {}, random: () => 0 }, () => {});
  backend = new MemoryBackend();
  backend.codes.set('CIRCLE1', { groupId: 'g-1', name: 'Ajo Lagos Traders', adminPhone: '' });
  backend.members.set('2348022222222', { name: 'Ngozi', owes: 20000, receiving: false });
  bot = new Bot({ store, provider, backend, sender, cfg, log: () => {} });
  botServer = createWebhookServer({ bot, hmacKey: KEY, status: () => provider.status(), log: () => {} });
  botUrl = `http://127.0.0.1:${await listen(botServer)}`;
});
afterEach(async () => {
  await close(botServer);
  await close(wahaServer);
});

const post = (body: unknown, o: { key?: string; ts?: string; raw?: string; sign?: boolean } = {}) => {
  const raw = o.raw ?? JSON.stringify(body);
  const headers: Record<string, string> = { 'content-type': 'application/json' };
  if (o.sign !== false) headers['x-webhook-hmac'] = createHmac('sha512', o.key ?? KEY).update(raw).digest('hex');
  headers['x-webhook-hmac-algorithm'] = 'sha512';
  if (o.ts) headers['x-webhook-timestamp'] = o.ts;
  return fetch(`${botUrl}/webhook`, { method: 'POST', headers, body: raw });
};
const settle = async () => {
  await new Promise((r) => setTimeout(r, 50));
  await bot.tick();
};
const message = (from: string, body: string, group?: string) => ({
  id: `evt_${Math.random()}`,
  event: 'message',
  session: 'default',
  payload: { id: `msg_${Math.random()}`, from: group ?? from, fromMe: false, body, ...(group ? { participant: from } : {}) },
});

describe('webhook server', () => {
  it('turns a signed private message into a real reply through WAHA', async () => {
    const res = await post(message(MEMBER_A, 'PAID'), { ts: String(Date.now()) });
    expect(res.status).toBe(200);
    await settle();
    const send = wahaCalls.find((c) => c.url === '/api/sendText');
    expect(send?.body).toMatchObject({ session: 'default', chatId: MEMBER_A });
    expect(send?.body.text).toContain('Thanks');
    expect(backend.paid).toEqual(['2348022222222']);
  });

  it('connects a group end to end: admin check through WAHA, link stored, reply in the group', async () => {
    await post(message(ADMIN, '/connect CIRCLE1', GROUP));
    await settle();
    expect(wahaCalls.some((c) => c.url.includes('/participants/v2'))).toBe(true);
    const send = wahaCalls.find((c) => c.url === '/api/sendText');
    expect(send?.body.chatId).toBe(GROUP);
    expect(send?.body.text).toContain('Connected to Ajo Lagos Traders');
  });

  it('rejects a wrong signature, a missing signature, a stale timestamp and bad JSON without acting', async () => {
    expect((await post(message(MEMBER_A, 'PAID'), { key: 'a-different-secret-key' })).status).toBe(401);
    expect((await post(message(MEMBER_A, 'PAID'), { sign: false })).status).toBe(401);
    expect((await post(message(MEMBER_A, 'PAID'), { ts: String(Date.now() - 3_600_000) })).status).toBe(401);
    expect((await post(null, { raw: '{not json' })).status).toBe(400);
    expect((await post({ unrelated: true })).status).toBe(400);
    await settle();
    expect(wahaCalls.filter((c) => c.url === '/api/sendText')).toHaveLength(0);
    expect(backend.paid).toHaveLength(0);
  });

  it('answers WAHA at once and handles messages in the order they arrived', async () => {
    for (const t of ['help', 'balance', 'my turn']) await post(message(MEMBER_A, t));
    await settle();
    const texts = wahaCalls.filter((c) => c.url === '/api/sendText').map((c) => c.body.text as string);
    expect(texts).toHaveLength(3);
    expect(texts[0]).toContain('BALANCE');
    expect(texts[1]).toContain('₦20,000');
    expect(texts[2]).toContain('round 3');
  });

  it('reports health from the WhatsApp session', async () => {
    expect((await fetch(`${botUrl}/health`)).status).toBe(200);
    wahaStatus = 'SCAN_QR_CODE';
    const res = await fetch(`${botUrl}/health`);
    expect(res.status).toBe(503);
    expect(await res.json()).toMatchObject({ ok: false, whatsapp: 'SCAN_QR_CODE' });
    expect((await fetch(`${botUrl}/nope`)).status).toBe(404);
  });
});
