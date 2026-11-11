import { describe, expect, it } from 'vitest';
import { HttpBackend } from '../src/backend.js';

const TOKEN = 't'.repeat(32);
function setup(reply: (url: string, init: RequestInit) => Response | Promise<Response>) {
  const calls: { url: string; body: Record<string, unknown>; auth: string | null }[] = [];
  const logs: string[] = [];
  const fetchFn = (async (url: URL | string, init: RequestInit) => {
    const headers = new Headers(init.headers);
    calls.push({ url: String(url), body: JSON.parse(String(init.body)), auth: headers.get('authorization') });
    return reply(String(url), init);
  }) as typeof fetch;
  return { calls, logs, backend: new HttpBackend('http://api:8080', TOKEN, 1000, fetchFn, (l) => logs.push(l)) };
}
const json = (o: unknown, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'content-type': 'application/json' } });

describe('HttpBackend', () => {
  it('sends the service token and the person’s phone, and returns the backend’s answer', async () => {
    const { backend, calls } = setup(() => json({ ok: true, text: 'Thanks.' }));
    const r = await backend.reportPaid({ waId: '2348022222222@c.us', phone: '2348022222222' });
    expect(r).toEqual({ ok: true, text: 'Thanks.' });
    expect(calls[0]).toMatchObject({ url: 'http://api:8080/bot/paid', auth: `Bearer ${TOKEN}`, body: { phone: '2348022222222' } });
  });

  it('maps each command to its endpoint', async () => {
    const { backend, calls } = setup(() => json({ ok: true, text: 'x', groupId: 'g', name: 'n' }));
    await backend.connectGroup({ code: 'ABC123', waGroupId: '1@g.us', adminWaId: 'a', adminPhone: '2348011111111' });
    await backend.join({ groupId: 'g', waId: 'a', phone: '2348022222222', name: 'Folake' });
    await backend.joinByCode({ code: 'K7M2Q9', waId: 'a', phone: '2348044444444', name: 'Zainab' });
    await backend.confirmReceived({ waId: 'a', phone: '2348022222222', from: 'tunde' });
    await backend.rules({ waId: 'a', phone: '2348022222222' });
    await backend.agree({ waId: 'a', phone: '2348022222222' });
    await backend.verify({ waId: 'a', phone: '2348082205956', code: '483920' });
    await backend.saveBank({ waId: 'a', phone: '2348022222222', bank: 'GTBank', number: '0123456789', name: 'Folake Okoro' });
    await backend.payInfo({ waId: 'a', phone: '2348033333333' });
    await backend.summary({ waId: 'a', phone: '2348022222222', what: 'turn' });
    expect(calls.map((c) => c.url.replace('http://api:8080', ''))).toEqual(['/bot/connect', '/bot/join', '/bot/join', '/bot/received', '/bot/rules', '/bot/agree', '/bot/verify', '/bot/bank', '/bot/pay', '/bot/summary']);
    expect(calls[0]!.body).toEqual({ code: 'ABC123', wa_group_id: '1@g.us', admin_phone: '2348011111111' });
    expect(calls[2]!.body).toEqual({ code: 'K7M2Q9', phone: '2348044444444', name: 'Zainab' });
    expect(calls[3]!.body).toEqual({ phone: '2348022222222', from: 'tunde', in: null });
    expect(calls[6]!.body).toEqual({ phone: '2348082205956', code: '483920' });
    expect(calls[7]!.body).toEqual({ phone: '2348022222222', bank_name: 'GTBank', account_number: '0123456789', account_name: 'Folake Okoro' });
    expect(calls[8]!.body).toEqual({ phone: '2348033333333' });
    expect(calls[9]!.body).toEqual({ phone: '2348022222222', what: 'turn', in: null });
  });

  it('does not ask the backend about someone whose number WhatsApp hides', async () => {
    const { backend, calls } = setup(() => json({ ok: true, text: 'x' }));
    expect(await backend.reportPaid({ waId: '999@lid' })).toEqual({ ok: false, reason: 'phone_hidden' });
    expect(await backend.summary({ waId: '999@lid', what: 'status' })).toEqual({ ok: false, reason: 'phone_hidden' });
    expect(calls).toHaveLength(0);
  });

  it('passes the backend’s reasons through', async () => {
    const { backend } = setup(() => json({ ok: false, reason: 'nothing_due' }));
    expect(await backend.reportPaid({ waId: 'a', phone: '2348022222222' })).toEqual({ ok: false, reason: 'nothing_due' });
  });

  it('says unavailable, and raises an alert, when the backend rejects the token', async () => {
    const { backend, logs } = setup(() => json({ ok: false, reason: 'unauthorized' }, 401));
    expect(await backend.reportPaid({ waId: 'a', phone: '2348022222222' })).toEqual({ ok: false, reason: 'unavailable' });
    expect(logs[0]).toMatch(/^ALERT/);
  });

  it('says unavailable when the backend is down, slow or answers nonsense, and never retries a payment', async () => {
    for (const reply of [() => { throw new Error('connect ECONNREFUSED'); }, () => new Response('<html>502</html>', { status: 502 }), () => json({ nope: 1 })]) {
      const { backend, calls } = setup(reply);
      expect(await backend.reportPaid({ waId: 'a', phone: '2348022222222' })).toEqual({ ok: false, reason: 'unavailable' });
      expect(calls).toHaveLength(1);
    }
  });
});
