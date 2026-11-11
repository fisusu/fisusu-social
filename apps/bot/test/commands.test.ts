import { describe, expect, it } from 'vitest';
import { parseCommand } from '../src/commands.js';
import { parseChatId, phoneToChatId } from '../src/messaging/ids.js';

const kind = (s: string) => parseCommand(s).kind;

describe('parseCommand', () => {
  it('reads connect codes however they are typed', () => {
    expect(parseCommand('/connect abc123')).toEqual({ kind: 'connect', code: 'ABC123' });
    expect(parseCommand('Connect  YIVOZTSQ ')).toEqual({ kind: 'connect', code: 'YIVOZTSQ' });
    expect(kind('/connect')).toBe('connecthelp'); // an attempt with no code is answered, not ignored
    expect(kind('/connect no')).toBe('connecthelp');
  });
  it('understands yes, no and stop in plain English and Pidgin', () => {
    for (const t of ['YES', 'Yes!', 'yes o', 'Yes abeg', 'okay']) expect(kind(t)).toBe('yes');
    for (const t of ['no', 'Not interested']) expect(kind(t)).toBe('no');
    for (const t of ['STOP', 'stop.', 'Unsubscribe', 'no more messages']) expect(kind(t)).toBe('stop');
  });
  it('reads the number someone in two circles answers with', () => {
    expect(parseCommand('PAID 2')).toEqual({ kind: 'paid', pick: 2 });
    expect(parseCommand('I have paid for 1')).toEqual({ kind: 'paid', pick: 1 });
    expect(parseCommand('Agree 2')).toEqual({ kind: 'agree', pick: 2 });
    expect(parseCommand('paid')).toEqual({ kind: 'paid' });
    expect(kind('paid 0')).toBe('unknown');
  });
  it('understands money words', () => {
    for (const t of ['PAID', 'I paid', 'I have paid', 'don pay', 'I don pay o', 'transfer done']) expect(kind(t)).toBe('paid');
    for (const t of ['received', 'I received', 'don receive', 'I got it']) expect(kind(t)).toBe('received');
    for (const t of ['balance', 'My balance', 'how much']) expect(kind(t)).toBe('balance');
    for (const t of ['my turn', 'When is my turn?', 'when i go collect']) expect(kind(t)).toBe('turn');
    for (const t of ['status', 'who has paid', 'How many have paid?']) expect(kind(t)).toBe('status');
  });
  it('understands the questions about the circle', () => {
    for (const t of ['next', 'Who is next?', 'whose turn', 'who dey collect']) expect(kind(t)).toBe('next'); // who receives, not "my turn"
    for (const t of ['history', 'My payments', 'previous payments', 'payment history']) expect(kind(t)).toBe('history');
    for (const t of ['schedule', 'order of turns', 'timetable']) expect(kind(t)).toBe('schedule');
    for (const t of ['circle', 'my group', 'circle info']) expect(kind(t)).toBe('circle');
    for (const t of ['group', 'info', 'details', 'order', 'the order']) expect(kind(t)).toBe('unknown'); // too ordinary to be commands
    for (const t of ['who paid me', 'Who has paid me?', 'who don pay me']) expect(kind(t)).toBe('paidme');
    for (const t of ['owing', 'who has not paid', 'who never pay', 'who is yet to pay']) expect(kind(t)).toBe('owing');
  });
  it('does not mistake chatter for a command', () => {
    for (const t of ['good morning everyone', 'I will pay tomorrow', 'paid the shop rent', 'who is coming on friday', '']) expect(kind(t)).toBe('unknown');
  });
  it('treats greetings as help', () => {
    for (const t of ['hi', 'Hello!', 'menu', '?']) expect(kind(t)).toBe('help');
  });
});

describe('chat ids', () => {
  it('classifies WhatsApp ids', () => {
    expect(parseChatId('2348012345678@c.us')).toEqual({ kind: 'person', phone: '2348012345678' });
    expect(parseChatId('123456@lid')).toEqual({ kind: 'hidden' });
    expect(parseChatId('120363@g.us')).toEqual({ kind: 'group' });
    expect(parseChatId('status@broadcast').kind).toBe('broadcast');
    expect(parseChatId('1@newsletter').kind).toBe('newsletter');
    expect(parseChatId('nonsense').kind).toBe('other');
  });
  it('turns phone numbers into chat ids', () => {
    expect(phoneToChatId('+234 801 234 5678')).toBe('2348012345678@c.us');
    expect(phoneToChatId('12')).toBeNull();
  });

  it('tells accepting the rules (AGREE) from joining (YES), and reads RULES', () => {
    for (const t of ['AGREE', 'I agree 👍', 'yes i agree', 'accept']) expect(kind(t)).toBe('agree');
    for (const t of ['rules', 'Show rules', 'the rules?']) expect(kind(t)).toBe('rules');
  });

  it('reads which payment a receiver is confirming', () => {
    expect(parseCommand('received')).toEqual({ kind: 'received' });
    expect(parseCommand('Received from Tunde')).toEqual({ kind: 'received', from: 'tunde' });
    expect(parseCommand('received from tunde b')).toEqual({ kind: 'received', from: 'tunde b' });
    expect(kind('received from')).toBe('unknown');
  });

  it('reads VERIFY with a six-digit code, and nothing looser', () => {
    expect(parseCommand('VERIFY 483920')).toEqual({ kind: 'verify', code: '483920' });
    expect(parseCommand('verify: 483 920')).toEqual({ kind: 'verify', code: '483920' });
    expect(parseCommand('Verify 483920 please')).toEqual({ kind: 'verify', code: '483920' });
    expect(kind('verify 4839201')).toBe('unknown');
    expect(kind('verify 12345')).toBe('unknown');
    expect(kind('verify')).toBe('unknown');
  });

  it('reads JOIN with a circle code, while a bare JOIN still means yes', () => {
    expect(parseCommand('JOIN k7m2q9')).toEqual({ kind: 'joincode', code: 'K7M2Q9' });
    expect(parseCommand('join K7M2Q9 please')).toEqual({ kind: 'joincode', code: 'K7M2Q9' });
    expect(kind('join')).toBe('yes');
    expect(kind('join us')).toBe('unknown');
  });

  it('reads BANK with the bank, a 10-digit account number and the account name, keeping capitals', () => {
    expect(parseCommand('BANK GTBank 0123456789 Folake Okoro')).toEqual({ kind: 'bank', bank: 'GTBank', number: '0123456789', name: 'Folake Okoro' });
    expect(parseCommand('bank: First Bank, 0123456789, Ngozi Adeyemi-Bello')).toEqual({ kind: 'bank', bank: 'First Bank', number: '0123456789', name: 'Ngozi Adeyemi-Bello' });
    expect(kind('BANK GTBank 12345 Folake')).toBe('unknown'); // not 10 digits: do not guess
    expect(kind('bank')).toBe('bankhelp');
    expect(kind('add my bank')).toBe('bankhelp');
  });

  it('reads PAY as a request for where to pay', () => {
    for (const t of ['pay', 'PAY', 'where do I pay?', 'account details']) expect(kind(t)).toBe('pay');
    expect(kind('paid')).toBe('paid');
  });

  it('tells a /connect with a usable code from one without', () => {
    expect(parseCommand('/connect K7M2Q9')).toEqual({ kind: 'connect', code: 'K7M2Q9' });
    expect(parseCommand('/connect')).toEqual({ kind: 'connecthelp' });
    expect(parseCommand('/connect me please now')).toEqual({ kind: 'connecthelp' });
    expect(parseCommand('/Connect code: K7M2Q9 !')).toEqual({ kind: 'connecthelp' });
    expect(kind('connect K7M2Q9')).toBe('connect');
  });
});
