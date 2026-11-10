import { describe, expect, it } from 'vitest';
import { MENU, SHARE_NUMBER, TelegramGateway, withButton, type TgUpdate } from '../src/messaging/telegram.js';
import { RouterProvider } from '../src/messaging/router.js';
import type { WahaProvider } from '../src/messaging/waha.js';
import { TelegramChannel, toCommandText } from '../src/telegram-channel.js';
import { harness } from './helpers.js';

const TOKEN = '123456789:AAExampleTokenForTestsOnly_abcdefghij';

function gatewayWith(reply: (method: string, body: any) => unknown, knows = false) {
  const calls: { method: string; body: any; url: string }[] = [];
  const fetchImpl = (async (url: URL | string, init: RequestInit) => {
    const method = String(url).split('/').pop()!;
    const body = JSON.parse(String(init.body));
    calls.push({ method, body, url: String(url) });
    const r = reply(method, body);
    if (r instanceof Response) return r;
    return new Response(JSON.stringify({ ok: true, result: r }), { status: 200 });
  }) as typeof fetch;
  const g = new TelegramGateway(() => knows, fetchImpl, () => 1_700_000_000_000);
  g.configure(TOKEN, 'FisusuBot');
  return { g, calls };
}

describe('toCommandText', () => {
  it('turns Telegram commands and invite links into what a person would type', () => {
    expect(toCommandText('/balance')).toBe('balance');
    expect(toCommandText('/balance@FisusuBot')).toBe('balance');
    expect(toCommandText('/my_turn')).toBe('my turn');
    expect(toCommandText('/start')).toBe('start');
    expect(toCommandText('/start JOIN_K7M2Q9')).toBe('join K7M2Q9');
    expect(toCommandText('/start something-else')).toBe('start');
    expect(toCommandText('Who is next')).toBe('Who is next');
    expect(toCommandText('/connect K7M2Q9')).toBe('/connect K7M2Q9');
  });
});

describe('TelegramGateway', () => {
  it('shows the "Share my number" button to someone it does not know yet, and the menu to someone it does', async () => {
    const unknown = gatewayWith(() => ({ message_id: 5 }), false);
    await unknown.g.sendText('tg:42', 'Hello');
    expect(unknown.calls[0]).toMatchObject({ method: 'sendMessage', body: { chat_id: 42, text: 'Hello' } });
    expect(unknown.calls[0]!.body.reply_markup.keyboard).toEqual([[{ text: SHARE_NUMBER, request_contact: true }]]);

    const known = gatewayWith(() => ({ message_id: 6 }), true);
    await known.g.sendText('tg:42', 'Hello');
    expect(known.calls[0]!.body.reply_markup.keyboard.flat().map((b: { text: string }) => b.text)).toEqual(MENU.flat());
    expect(known.calls[0]!.body.reply_markup.keyboard.flat().some((b: any) => b.request_contact)).toBe(false);
  });

  it('sends plain text, so a name with odd characters cannot break a message', async () => {
    const { g, calls } = gatewayWith(() => ({ message_id: 1 }), true);
    await g.sendText('tg:42', '*Ajo_Lagos*\nYou owe ₦20,000');
    expect(calls[0]!.body.text).toBe('Ajo_Lagos\nYou owe ₦20,000');
    expect(calls[0]!.body.parse_mode).toBeUndefined();
  });

  it('never puts the token in an error or its own state', async () => {
    const down = new TelegramGateway(() => false, (async () => { throw new Error(`connect failed to https://api.telegram.org/bot${TOKEN}/getMe`); }) as typeof fetch);
    down.configure(TOKEN);
    const e1 = (await down.call('getMe').catch((e: unknown) => e)) as Error;
    expect(String(e1.message)).not.toContain(TOKEN);
    expect(String(down.lastError)).not.toContain(TOKEN);
    const refused = gatewayWith(() => new Response(JSON.stringify({ ok: false, description: 'Unauthorized' }), { status: 401 }));
    const e2 = (await refused.g.call('getMe').catch((e: unknown) => e)) as Error;
    expect(e2.message).toContain('401');
    expect(String(e2.message) + refused.g.lastError).not.toContain(TOKEN);
  });

  it('is off until it has a token, and off again when the token is removed', async () => {
    const g = new TelegramGateway(() => false);
    expect(g.configured).toBe(false);
    await expect(g.call('getMe')).rejects.toThrow(/not set up/);
    g.configure(TOKEN, 'FisusuBot');
    expect(g.configured).toBe(true);
    g.configure(null);
    expect(g.configured).toBe(false);
    expect(g.username).toBeNull();
  });
});

describe('messages with a link button, and groups', () => {
  it('sends a link button when the message carries one, and never a typing keyboard into a group', async () => {
    const { g, calls } = gatewayWith(() => ({ message_id: 1 }), false);
    await g.sendText('tg:-100123', withButton('Connected to Ajo.', 'Join this circle', 'https://t.me/FisusuBot?start=G_01ABC'));
    expect(calls[0]!.body).toMatchObject({ chat_id: -100123, text: 'Connected to Ajo.', reply_markup: { inline_keyboard: [[{ text: 'Join this circle', url: 'https://t.me/FisusuBot?start=G_01ABC' }]] } });
    await g.sendText('tg:-100123', 'Only a group admin can connect this group.');
    expect(calls[1]!.body.reply_markup).toBeUndefined(); // no "Share my number" keyboard shown to a whole group
  });
});

describe('RouterProvider', () => {
  it('sends tg: chats through Telegram and everything else through WhatsApp', async () => {
    const wa: string[] = [];
    const whatsapp = { sendText: async (c: string) => { wa.push(c); return {}; }, sendSeen: async () => { wa.push('seen'); }, setTyping: async () => {}, groupParticipants: async () => [], resolvePhone: async () => undefined, status: async () => ({ status: 'WORKING' }) } as unknown as WahaProvider;
    const { g, calls } = gatewayWith(() => ({ message_id: 1 }), true);
    const r = new RouterProvider(whatsapp, g);
    await r.sendText('tg:42', 'a');
    await r.sendText('2348022222222@c.us', 'b');
    await r.sendSeen('tg:42', ['x']);
    expect(calls.map((c) => c.method)).toEqual(['sendMessage']);
    expect(wa).toEqual(['2348022222222@c.us']);
  });
});

describe('TelegramChannel', () => {
  const msg = (text: string, o: Partial<{ from: number; chat: number; type: string; id: number }> = {}): TgUpdate => ({
    update_id: o.id ?? Math.floor(Math.random() * 1e9),
    message: { message_id: 1, from: { id: o.from ?? 42, first_name: 'Folake', last_name: 'Okoro' }, chat: { id: o.chat ?? o.from ?? 42, type: o.type ?? 'private' }, text },
  });
  const contact = (phone: string, o: { from?: number; of?: number } = {}): TgUpdate => ({
    update_id: Math.floor(Math.random() * 1e9),
    message: { message_id: 2, from: { id: o.from ?? 42, first_name: 'Folake' }, chat: { id: o.from ?? 42, type: 'private' }, contact: { phone_number: phone, user_id: o.of ?? o.from ?? 42 } },
  });
  function setup() {
    const h = harness();
    const gateway = new TelegramGateway((c) => !!h.store.person(c)?.phone);
    const channel = new TelegramChannel({ gateway, bot: h.bot, store: h.store, sender: h.sender, backend: h.backend, log: (l) => h.logs.push(l), sleep: async () => {} });
    const texts = () => h.provider.sent.map((s) => s.text);
    const run = async (u: TgUpdate) => { await channel.onUpdate(u); await h.bot.tick(); };
    return { h, gateway, channel, texts, run };
  }

  it('greets a new person and asks for their number before anything else', async () => {
    const { run, texts, h } = setup();
    await run(msg('/start'));
    expect(texts()).toHaveLength(1);
    expect(texts()[0]).toContain('Share my number');
    expect(h.provider.sent[0]!.chatId).toBe('tg:42');
    await run(msg('Balance'));
    expect(texts()[1]).toContain('I need to know who you are');
    expect(h.backend.paid).toEqual([]);
  });

  it('accepts only the sender’s own number, then answers like on WhatsApp', async () => {
    const { run, texts, h } = setup();
    h.backend.members.set('2348022222222', { name: 'Folake', owes: 20000, receiving: false });
    await run(contact('+234 802 222 2222', { of: 999 })); // someone else's contact card
    expect(texts().at(-1)).toContain('not your own number');
    expect(h.store.person('tg:42')?.phone ?? null).toBeNull();

    await run(contact('+234 802 222 2222'));
    expect(h.store.person('tg:42')?.phone).toBe('2348022222222');
    expect(texts().at(-1)).toContain('Thank you');

    await run(msg('Balance'));
    expect(texts().at(-1)).toBe('You owe ₦20,000 this round.');
    await run(msg('/paid'));
    expect(h.backend.paid).toEqual(['2348022222222']);
  });

  it('finishes an invite link after the number is shared', async () => {
    const { run, texts, h } = setup();
    h.backend.codes.set('K7M2Q9', { groupId: 'g-1', name: 'Ajo Lagos Traders', adminPhone: '2348011111111' });
    await run(msg('/start JOIN_K7M2Q9'));
    expect(texts().at(-1)).toContain('I need to know who you are');
    expect(h.backend.joined).toEqual([]);
    await run(contact('2348022222222'));
    expect(h.backend.joined).toEqual(['2348022222222']);
    expect(texts().at(-1)).toContain('asked the admin of Ajo Lagos Traders to approve you');
  });

  it('respects STOP on Telegram too, and says nothing in Telegram groups for now', async () => {
    const { run, texts, h } = setup();
    await run(contact('2348022222222'));
    await run(msg('STOP'));
    expect(texts().at(-1)).toContain('I will not message you again');
    const before = texts().length;
    await run(msg('Balance'));
    expect(texts().length).toBe(before); // stopped: no reply
    await run(msg('hello', { from: 7, chat: -100123, type: 'supergroup' }));
    expect(texts().length).toBe(before);
    expect(h.store.person('tg:7')).toBeNull();
  });

  it('keeps asking at start until the API answers, so a restart does not leave Telegram off for a minute', async () => {
    const { channel, gateway, h } = setup();
    let calls = 0;
    h.backend.channelConfig = async () => (++calls < 3 ? { ok: false as const, reason: 'unavailable' } : { ok: true as const, telegram: { token: TOKEN, username: 'FisusuBot' } });
    await channel.refreshUntilAnswered(10, 1);
    expect(calls).toBe(3);
    expect(gateway.configured).toBe(true);
  });

  it('turns on and off by itself as the owner sets or removes the bot, and survives an API hiccup', async () => {
    const { channel, gateway, h } = setup();
    await channel.refreshConfig();
    expect(gateway.configured).toBe(false);
    h.backend.telegram = { token: TOKEN, username: 'FisusuBot' };
    await channel.refreshConfig();
    expect(gateway.configured).toBe(true);
    expect(gateway.username).toBe('FisusuBot');
    h.backend.channelConfig = async () => ({ ok: false as const, reason: 'unavailable' });
    await channel.refreshConfig();
    expect(gateway.configured).toBe(true); // a failed lookup does not switch the channel off
    h.backend.channelConfig = async () => ({ ok: true as const, telegram: null });
    await channel.refreshConfig();
    expect(gateway.configured).toBe(false);
    expect(h.logs.filter((l) => l.startsWith('telegram channel'))).toEqual(['telegram channel on', 'telegram channel off']);
  });

  describe('in a Telegram group', () => {
    const GROUP = -1001234;
    const inGroup = (text: string, from = 42): TgUpdate => ({ update_id: Math.floor(Math.random() * 1e9), message: { message_id: 3, from: { id: from, first_name: 'Ada' }, chat: { id: GROUP, type: 'supergroup', title: 'Ajo' }, text } });
    function groupSetup(admin = true) {
      const s = setup();
      s.gateway.configure(TOKEN, 'FisusuBot');
      s.gateway.isGroupAdmin = async () => admin;
      s.h.backend.codes.set('K7M2Q9', { groupId: '01GROUPID0000000000000000', name: 'Ajo Lagos Traders', adminPhone: '2348011111111' });
      return s;
    }
    const last = (s: ReturnType<typeof setup>) => s.h.provider.sent.at(-1)!;

    it('connects when a group admin who has shared their number sends /connect, and posts a Join button', async () => {
      const s = groupSetup();
      await s.run(contact('2348011111111'));
      await s.run(inGroup('/connect K7M2Q9'));
      expect(s.h.store.link('tg:-1001234')).toMatchObject({ groupId: '01GROUPID0000000000000000', name: 'Ajo Lagos Traders' });
      expect(last(s).chatId).toBe('tg:-1001234');
      expect(last(s).text).toContain('Connected to Ajo Lagos Traders');
      expect(last(s).text).toContain('Join this circle');
      expect(last(s).text).toContain('https://t.me/FisusuBot?start=G_01GROUPID0000000000000000');
    });

    it('tells an admin it does not know yet how to introduce themselves, with a button', async () => {
      const s = groupSetup();
      await s.run(inGroup('/connect K7M2Q9'));
      expect(s.h.store.link('tg:-1001234')).toBeNull();
      expect(last(s).text).toContain('I need to know who you are');
      expect(last(s).text).toContain('https://t.me/FisusuBot');
    });

    it('refuses someone who is not an admin of the group, and explains a /connect with no code', async () => {
      const s = groupSetup(false);
      await s.run(contact('2348011111111'));
      await s.run(inGroup('/connect K7M2Q9'));
      expect(last(s).text).toBe('Only a group admin can connect this group.');
      expect(s.h.store.link('tg:-1001234')).toBeNull();
      await s.run(inGroup('/connect'));
      expect(last(s).text).toContain('/connect K7M2Q9');
    });

    it('explains exactly what to do when the circle or the group is already connected elsewhere', async () => {
      const s = groupSetup();
      await s.run(contact('2348011111111'));
      s.h.backend.connectGroup = async () => ({ ok: false as const, reason: 'already_connected', name: 'Ajo Lagos Traders' });
      await s.run(inGroup('/connect K7M2Q9'));
      expect(last(s).text).toContain('Ajo Lagos Traders already has a different Telegram group connected');
      expect(last(s).text).toContain('Press “Disconnect” next to Telegram');
      expect(last(s).text).not.toContain('WhatsApp');
      s.h.backend.connectGroup = async () => ({ ok: false as const, reason: 'chat_in_use', name: 'Second Circle' });
      await s.run(inGroup('/connect K7M2Q9'));
      expect(last(s).text).toContain('already connected to another circle (Second Circle)');
    });

    it('ignores ordinary chat and unconnected groups, and keeps money talk out of a connected group', async () => {
      const s = groupSetup();
      const before = s.h.provider.sent.length;
      await s.run(inGroup('good morning everyone'));
      await s.run(inGroup('/balance'));
      expect(s.h.provider.sent.length).toBe(before); // not connected yet: silent
      await s.run(contact('2348011111111'));
      await s.run(inGroup('/connect K7M2Q9'));
      await s.run(inGroup('/balance', 77));
      expect(last(s).text).toContain('private chat');
      expect(last(s).text).toContain('Message Fisusu');
      await s.run(inGroup('/yes', 78));
      expect(last(s).text).toContain('Join this circle');
      expect(s.h.store.person('tg:77')).toBeNull(); // nobody is remembered just for speaking in a group
    });

    it('joins someone who taps the group’s Join button, asking for their number first if needed', async () => {
      const s = groupSetup();
      const joins: unknown[] = [];
      s.h.backend.join = async (i) => { joins.push(i); return { ok: true as const, name: 'Ajo Lagos Traders' } as { ok: true }; };
      await s.run(msg('/start G_01GROUPID0000000000000000', { from: 55 }));
      expect(last(s).text).toContain('I need to know who you are');
      expect(joins).toHaveLength(0);
      await s.run(contact('2348022222222', { from: 55 }));
      expect(joins).toEqual([{ groupId: '01GROUPID0000000000000000', waId: 'tg:55', phone: '2348022222222', name: 'Folake' }]);
      expect(last(s).text).toContain('asked the admin of Ajo Lagos Traders to approve you');
    });
  });
});
