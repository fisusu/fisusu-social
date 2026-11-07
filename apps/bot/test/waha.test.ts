import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { ProviderError } from '../src/messaging/types.js';
import { WahaProvider } from '../src/messaging/waha.js';

interface Seen { method: string; url: string; headers: Record<string, string | string[] | undefined>; body: unknown }

let server: Server;
let seen: Seen[];
let reply: { status: number; body: unknown };
let base: string;

beforeEach(async () => {
  seen = [];
  reply = { status: 200, body: {} };
  server = createServer((req, res) => {
    const chunks: Buffer[] = [];
    req.on('data', (c) => chunks.push(c));
    req.on('end', () => {
      const raw = Buffer.concat(chunks).toString();
      seen.push({ method: req.method ?? '', url: req.url ?? '', headers: req.headers, body: raw ? JSON.parse(raw) : undefined });
      res.writeHead(reply.status, { 'content-type': 'application/json' });
      res.end(typeof reply.body === 'string' ? reply.body : JSON.stringify(reply.body));
    });
  });
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
afterEach(() => new Promise<void>((r) => server.close(() => r())));

const waha = () => new WahaProvider(base, 'secret-key', 'default');

describe('WahaProvider', () => {
  it('sends text with the API key header and the documented body', async () => {
    reply.body = { id: 'true_2348012345678@c.us_ABC' };
    const r = await waha().sendText('2348012345678@c.us', 'Hello', { replyTo: 'false_x_1' });
    expect(r.id).toBe('true_2348012345678@c.us_ABC');
    expect(seen[0]).toMatchObject({ method: 'POST', url: '/api/sendText', body: { session: 'default', chatId: '2348012345678@c.us', text: 'Hello', reply_to: 'false_x_1' } });
    expect(seen[0]!.headers['x-api-key']).toBe('secret-key');
    expect(seen[0]!.headers['content-type']).toBe('application/json');
  });

  it('omits reply_to when there is none', async () => {
    await waha().sendText('120363@g.us', 'Hi group');
    expect(seen[0]!.body).toEqual({ session: 'default', chatId: '120363@g.us', text: 'Hi group' });
  });

  it('reads group participants from the v2 endpoint', async () => {
    reply.body = [{ id: '2348011111111@c.us', role: 'superadmin' }, { id: '99@lid', role: 'participant' }];
    const rows = await waha().groupParticipants('120363@g.us');
    expect(seen[0]).toMatchObject({ method: 'GET', url: '/api/default/groups/120363%40g.us/participants/v2' });
    expect(rows).toEqual([{ id: '2348011111111@c.us', role: 'superadmin' }, { id: '99@lid', role: 'participant' }]);
  });

  it('reports the session status', async () => {
    reply.body = { name: 'default', status: 'WORKING' };
    expect(await waha().status()).toEqual({ status: 'WORKING' });
    expect(seen[0]!.url).toBe('/api/sessions/default');
  });

  it('marks messages seen and typing without ever throwing', async () => {
    await waha().sendSeen('2348012345678@c.us', ['m1']);
    await waha().setTyping('2348012345678@c.us', true);
    await waha().setTyping('2348012345678@c.us', false);
    expect(seen.map((s) => s.url)).toEqual(['/api/sendSeen', '/api/startTyping', '/api/stopTyping']);
    reply = { status: 500, body: 'boom' };
    await expect(waha().setTyping('x@c.us', true)).resolves.toBeUndefined();
    await expect(waha().sendSeen('x@c.us', ['m'])).resolves.toBeUndefined();
  });

  it('flags WhatsApp sending limits as restricted', async () => {
    reply = { status: 500, body: '{"message":"server returned error 463"}' };
    const e = await waha().sendText('2348012345678@c.us', 'x').catch((x) => x as ProviderError);
    expect(e).toBeInstanceOf(ProviderError);
    expect(e).toMatchObject({ restricted: true, httpStatus: 500 });
    reply = { status: 500, body: 'server returned error 475' };
    expect(await waha().sendText('1@c.us', 'x').catch((x) => x as ProviderError)).toMatchObject({ restricted: true });
  });

  it('separates retryable from permanent failures', async () => {
    reply = { status: 503, body: 'down' };
    expect(await waha().sendText('1@c.us', 'x').catch((x) => x as ProviderError)).toMatchObject({ retryable: true, restricted: false });
    reply = { status: 401, body: '{"message":"Unauthorized"}' };
    expect(await waha().sendText('1@c.us', 'x').catch((x) => x as ProviderError)).toMatchObject({ retryable: false, httpStatus: 401 });
    const down = new WahaProvider('http://127.0.0.1:1', 'k', 'default');
    expect(await down.sendText('1@c.us', 'x').catch((x) => x as ProviderError)).toMatchObject({ retryable: true, httpStatus: 0 });
  });
});
