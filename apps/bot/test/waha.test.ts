import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { ProviderError } from '../src/messaging/types.js';
import { WahaProvider } from '../src/messaging/waha.js';

interface Seen { method: string; url: string; headers: Record<string, string | string[] | undefined>; body: unknown }

let server: Server;
let seen: Seen[];
let reply: { status: number; body: unknown; routes?: Record<string, { status: number; body: unknown }> };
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
      const r = reply.routes?.[req.url ?? ''] ?? reply;
      res.writeHead(r.status, { 'content-type': 'application/json' });
      res.end(typeof r.body === 'string' ? r.body : JSON.stringify(r.body));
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
    expect(rows).toEqual([{ id: '2348011111111@c.us', role: 'superadmin', phone: '2348011111111' }, { id: '99@lid', role: 'participant' }]);
  });

  it('takes the phone number and admin flag WhatsApp gives next to a hidden id', async () => {
    reply.body = [
      { id: '4674@lid', phoneNumber: '2349012345678@c.us', admin: 'superadmin' },
      { id: '5551@lid', phoneNumber: '2348022222222@s.whatsapp.net', admin: null },
      { id: '777@lid', admin: null },
    ];
    expect(await waha().groupParticipants('120363@g.us')).toEqual([
      { id: '4674@lid', role: 'superadmin', phone: '2349012345678' },
      { id: '5551@lid', role: 'participant', phone: '2348022222222' },
      { id: '777@lid', role: 'participant' },
    ]);
  });

  it('looks up the number behind a hidden id, and says nothing when it cannot', async () => {
    reply.body = { lid: '4674@lid', pn: '2349012345678@c.us' };
    expect(await waha().resolvePhone('4674@lid')).toBe('2349012345678');
    expect(seen.at(-1)!.url).toBe('/api/default/lids/4674%40lid');
    reply.status = 404;
    reply.body = { message: 'not found' };
    expect(await waha().resolvePhone('1@lid')).toBeUndefined();
  });

  it('finds a hidden id’s number from the member lists of shared groups when the lookup is unavailable', async () => {
    reply.routes = {
      '/api/default/lids/4674%40lid': { status: 400, body: { message: 'Enable NOWEB store' } },
      '/api/default/groups': {
        status: 200,
        body: {
          '1@g.us': { participants: [{ id: '111@lid', phoneNumber: '2348011111111@s.whatsapp.net' }] },
          '2@g.us': { participants: [{ id: '4674@lid', phoneNumber: '2348082205956@s.whatsapp.net' }] },
        },
      },
    };
    const w = waha();
    expect(await w.resolvePhone('4674@lid')).toBe('2348082205956');
    expect(await w.resolvePhone('999@lid')).toBeUndefined();
    expect(seen.filter((s) => s.url === '/api/default/groups')).toHaveLength(1); // the group list is fetched once, then kept for a minute
  });

  it('starts a failed session, waits for it to be ready, then asks for a pairing code', async () => {
    let status = 'FAILED';
    reply.routes = {
      '/api/sessions/default': { status: 200, body: { status } },
      '/api/sessions/default/stop': { status: 200, body: {} },
      '/api/sessions/default/start': { status: 200, body: {} },
      '/api/default/auth/request-code': { status: 200, body: { code: 'WXYZ-1234' } },
    };
    const w = waha();
    // After the start call the session reports it is waiting for a scan.
    let polls = 0;
    const origCall = w.sessionInfo.bind(w);
    w.sessionInfo = async () => (polls++ === 0 ? origCall() : { status: 'SCAN_QR_CODE' });
    status = 'SCAN_QR_CODE';
    expect(await w.requestPairingCode('+234 912 460 4911', async () => undefined)).toBe('WXYZ-1234');
    expect(seen.map((s) => s.url)).toEqual(['/api/sessions/default', '/api/sessions/default/stop', '/api/sessions/default/start', '/api/default/auth/request-code']);
    expect(seen.at(-1)!.body).toEqual({ phoneNumber: '2349124604911' });
  });

  it('refuses to ask for a code when the session cannot be made ready', async () => {
    reply.routes = { '/api/sessions/default': { status: 200, body: { status: 'WORKING' } } };
    await expect(waha().requestPairingCode('2349124604911', async () => undefined)).rejects.toThrow(/WORKING, not waiting/);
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
