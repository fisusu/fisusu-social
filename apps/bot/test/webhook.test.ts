import { createHmac } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { parseEnvelope, timestampFresh, toInbound, verifyHmac } from '../src/webhook.js';

const sign = (raw: string, key: string) => createHmac('sha512', key).update(raw).digest('hex');

describe('verifyHmac', () => {
  const key = 'a-long-shared-secret';
  const raw = '{"event":"message","session":"default","engine":"NOWEB"}';
  it('accepts the signature of the raw body', () => {
    expect(verifyHmac(raw, sign(raw, key), key)).toBe(true);
    expect(verifyHmac(Buffer.from(raw), sign(raw, key).toUpperCase(), key)).toBe(true);
  });
  it('rejects a tampered body, another key, a missing or malformed header', () => {
    expect(verifyHmac(raw + ' ', sign(raw, key), key)).toBe(false);
    expect(verifyHmac(raw, sign(raw, 'other-secret-key-123'), key)).toBe(false);
    expect(verifyHmac(raw, undefined, key)).toBe(false);
    expect(verifyHmac(raw, 'not hex at all', key)).toBe(false);
    expect(verifyHmac(raw, '', key)).toBe(false);
  });
});

describe('timestampFresh', () => {
  it('allows a recent or missing timestamp and rejects old or bad ones', () => {
    const now = 1_700_000_000_000;
    expect(timestampFresh(String(now - 1000), now)).toBe(true);
    expect(timestampFresh(undefined, now)).toBe(true);
    expect(timestampFresh(String(now - 10 * 60_000), now)).toBe(false);
    expect(timestampFresh('soon', now)).toBe(false);
  });
});

describe('toInbound', () => {
  const env = (payload: object, event = 'message') => parseEnvelope({ id: 'evt_1', event, session: 'default', payload })!;

  it('reads a private message', () => {
    const m = toInbound(env({ id: 'false_2348012345678@c.us_AAA', from: '2348012345678@c.us', fromMe: false, body: 'PAID', hasMedia: false, timestamp: 1 }))!;
    expect(m).toMatchObject({ chatKind: 'person', chatId: '2348012345678@c.us', senderId: '2348012345678@c.us', senderPhone: '2348012345678', text: 'PAID', fromMe: false });
  });
  it('finds the sender of a group message in the places engines put it', () => {
    const base = { id: 'g1', from: '120363@g.us', fromMe: false, body: 'YES' };
    expect(toInbound(env({ ...base, participant: '2348022222222@c.us' }))).toMatchObject({ chatKind: 'group', chatId: '120363@g.us', senderId: '2348022222222@c.us', senderPhone: '2348022222222' });
    expect(toInbound(env({ ...base, _data: { author: '2348033333333@c.us' } }))?.senderId).toBe('2348033333333@c.us');
    expect(toInbound(env({ ...base, _data: { key: { participant: '2348044444444@c.us' } } }))?.senderId).toBe('2348044444444@c.us');
  });
  it('has no phone number when WhatsApp hides it', () => {
    const m = toInbound(env({ id: 'g2', from: '120363@g.us', participant: '99887766@lid', body: 'yes' }))!;
    expect(m.senderId).toBe('99887766@lid');
    expect(m.senderPhone).toBeUndefined();
  });
  it('uses the other side for our own messages and ignores other events and broken payloads', () => {
    expect(toInbound(env({ id: 'o1', from: '2349000000000@c.us', to: '2348012345678@c.us', fromMe: true, body: 'x' }))).toMatchObject({ fromMe: true, chatId: '2348012345678@c.us' });
    expect(toInbound(env({ id: 'x' }, 'session.status'))).toBeNull();
    expect(toInbound(env({ body: 'no id or from' }))).toBeNull();
    expect(parseEnvelope({ nope: true })).toBeNull();
  });
});
