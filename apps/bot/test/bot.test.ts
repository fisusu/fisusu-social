import { banksFor, checkDigit } from '../src/nuban.js';
import { describe, expect, it } from 'vitest';
import { ADMIN, BOT_PHONE, GROUP, MEMBER_A, MEMBER_B, harness } from './helpers.js';

const texts = (h: ReturnType<typeof harness>) => h.provider.sent.map((s) => s.text);

function connected() {
  const h = harness();
  h.backend.codes.set('CIRCLE1', { groupId: 'g-1', name: 'Ajo Lagos Traders', adminPhone: '2348011111111' });
  return h;
}

describe('connecting a group', () => {
  it('connects when a WhatsApp group admin sends the code, and explains what happens next', async () => {
    const h = connected();
    await h.say(ADMIN, '/connect circle1', { group: GROUP });
    expect(h.store.link(GROUP)).toMatchObject({ groupId: 'g-1', name: 'Ajo Lagos Traders', connectedBy: ADMIN });
    expect(h.provider.sent).toHaveLength(1);
    expect(h.provider.sent[0]!.chatId).toBe(GROUP);
    expect(h.provider.sent[0]!.text).toContain('Connected to Ajo Lagos Traders');
    expect(h.provider.sent[0]!.text).toContain('reply YES');
    expect(h.provider.sent[0]!.text).toContain('STOP');
  });

  it('refuses someone who is not a group admin', async () => {
    const h = connected();
    await h.say(MEMBER_A, '/connect CIRCLE1', { group: GROUP });
    expect(h.store.link(GROUP)).toBeNull();
    expect(texts(h)).toEqual(['Only a group admin can connect this group.']);
  });

  it('refuses when it cannot tell who is an admin, instead of guessing', async () => {
    const h = connected();
    await h.say('99887766@lid', '/connect CIRCLE1', { group: GROUP });
    expect(h.store.link(GROUP)).toBeNull();
    expect(texts(h)[0]).toContain('could not check');
  });

  it('says so when the code is wrong', async () => {
    const h = connected();
    await h.say(ADMIN, '/connect NOPE1234', { group: GROUP });
    expect(h.store.link(GROUP)).toBeNull();
    expect(texts(h)[0]).toContain('could not find that code');
  });

  it('stays quiet when the admin check fails on WhatsApp’s side', async () => {
    const h = connected();
    h.provider.groupParticipants = async () => { throw new Error('rate-overlimit'); };
    await h.say(ADMIN, '/connect CIRCLE1', { group: GROUP });
    expect(h.store.link(GROUP)).toBeNull();
    expect(texts(h)[0]).toContain('try again');
  });

  it('introduces itself once when added to a group, and does not talk in groups it is not connected to', async () => {
    const h = connected();
    await h.bot.handle({ id: 'e1', event: 'group.v2.join', payload: { group: { id: GROUP } } });
    await h.bot.handle({ id: 'e2', event: 'group.v2.join', payload: { group: { id: GROUP } } });
    await h.bot.tick();
    expect(texts(h)).toHaveLength(1);
    expect(texts(h)[0]).toContain('/connect');
    await h.say(MEMBER_A, 'YES', { group: GROUP });
    await h.say(MEMBER_A, 'balance', { group: GROUP });
    expect(texts(h)).toHaveLength(1);
  });
});

describe('members joining', () => {
  async function circle() {
    const h = connected();
    await h.say(ADMIN, '/connect CIRCLE1', { group: GROUP });
    h.provider.sent.length = 0;
    return h;
  }

  it('records each YES, tells the backend, and sends one summary instead of replying to everyone', async () => {
    const h = await circle();
    await h.say(MEMBER_A, 'YES', { group: GROUP });
    await h.say(MEMBER_B, 'Yes please', { group: GROUP });
    expect(h.provider.sent).toHaveLength(0);
    expect(h.backend.joined).toEqual([MEMBER_A, MEMBER_B]);
    expect(h.store.person(MEMBER_A)).toMatchObject({ consent: 'yes', phone: '2348022222222' });

    h.advance(1500);
    await h.bot.tick();
    expect(h.provider.sent).toHaveLength(1);
    expect(h.provider.sent[0]!.text).toContain('2 more members have asked to join. 2 in total have said yes.');
    expect(h.provider.sent[0]!.text).toContain('your group admin approves each person'); // says what happens next
    expect(h.provider.sent[0]!.text).toContain(`wa.me/${BOT_PHONE}`);
    await h.bot.tick();
    expect(h.provider.sent).toHaveLength(1);
  });

  it('counts a repeated YES once', async () => {
    const h = await circle();
    await h.say(MEMBER_A, 'YES', { group: GROUP });
    await h.say(MEMBER_A, 'yes', { group: GROUP });
    expect(h.backend.joined).toEqual([MEMBER_A]);
    expect(h.store.joinedCount(GROUP)).toBe(1);
  });

  it('answers PAID in the group for everyone to see, and keeps one person’s details private', async () => {
    const h = await circle();
    h.backend.members.set('2348022222222', { name: 'Folake', owes: 20000, receiving: false });
    await h.say(MEMBER_A, 'PAID', { group: GROUP });
    expect(h.provider.sent).toHaveLength(1);
    expect(h.provider.sent[0]!.chatId).toBe(GROUP);
    expect(h.provider.sent[0]!.replyTo).toBeTruthy();
    expect(h.backend.paid).toEqual(['2348022222222']);
    // Balance, bank and where to pay are about one person: a pointer to the private chat, once an hour.
    await h.say(MEMBER_A, 'balance', { group: GROUP });
    await h.say(MEMBER_A, 'pay', { group: GROUP });
    expect(h.provider.sent).toHaveLength(2);
    expect(h.provider.sent[1]!.text).toContain(`wa.me/${BOT_PHONE}`);
    // Someone in the group chat who is not in the circle is told how to join, not ignored.
    await h.say(MEMBER_B, 'paid', { group: GROUP });
    expect(h.provider.sent[2]!.text).toContain('Reply YES here to join');
  });

  it('a busy payment day does not silence the group: every PAID gets its answer', async () => {
    const h = await circle();
    h.backend.members.set('2348022222222', { name: 'Folake', owes: 20000, receiving: false });
    for (let i = 0; i < 25; i++) await h.say(MEMBER_A, 'status', { group: GROUP, id: `busy-${i}` });
    expect(h.provider.sent).toHaveLength(25);
  });

  it('ignores ordinary chatter in the group', async () => {
    const h = await circle();
    await h.say(MEMBER_A, 'good morning everyone, see you friday', { group: GROUP });
    await h.say(MEMBER_B, 'hello', { group: GROUP });
    expect(h.provider.sent).toHaveLength(0);
  });

  it('stops messaging someone who says STOP in the group, and confirms once', async () => {
    const h = await circle();
    await h.say(MEMBER_A, 'YES', { group: GROUP });
    await h.say(MEMBER_A, 'STOP', { group: GROUP });
    expect(h.store.person(MEMBER_A)?.consent).toBe('stopped');
    expect(texts(h)).toContain('Done. I will not message you again. Send YES any time to come back.');
    h.store.touchPrivate(MEMBER_A, h.now());
    h.bot.remind(MEMBER_A, 'Round 4 is due', 'r4');
    await h.bot.tick();
    expect(texts(h).filter((t) => t.includes('Round 4'))).toHaveLength(0);
  });
});

describe('private chats', () => {
  it('answers PAID from the backend, privately and as a reply', async () => {
    const h = harness();
    h.backend.members.set('2348022222222', { name: 'Ngozi', owes: 20000, receiving: false });
    await h.say(MEMBER_A, 'PAID', { id: 'wamid-1' });
    expect(h.backend.paid).toEqual(['2348022222222']);
    expect(h.provider.sent[0]).toMatchObject({ chatId: MEMBER_A, replyTo: 'wamid-1' });
    expect(h.provider.sent[0]!.text).toContain('Thanks');
    expect(h.store.person(MEMBER_A)?.lastPrivateAt).toBe(h.now());
  });

  it('lets the receiver confirm, and refuses anyone else', async () => {
    const h = harness();
    h.backend.members.set('2348011111111', { name: 'Folake', owes: 0, receiving: true });
    h.backend.members.set('2348022222222', { name: 'Ngozi', owes: 20000, receiving: false });
    await h.say(ADMIN, 'received');
    await h.say(MEMBER_A, 'received');
    expect(h.backend.confirmed).toEqual(['2348011111111']);
    expect(texts(h)[0]).toBe('Recorded. Thank you for confirming.');
    expect(texts(h)[1]).toBe('Only the member receiving this round can confirm payments.');
  });

  it('answers balance, turn and status', async () => {
    const h = harness();
    h.backend.members.set('2348022222222', { name: 'Ngozi', owes: 20000, receiving: false });
    await h.say(MEMBER_A, 'my balance');
    await h.say(MEMBER_A, 'whose turn');
    await h.say(MEMBER_A, 'who has paid');
    expect(texts(h)).toHaveLength(3);
    expect(texts(h)[0]).toContain('₦20,000');
  });

  it('explains when it does not know the person, or cannot see their number', async () => {
    const h = harness();
    await h.say(MEMBER_A, 'balance');
    await h.say('99887766@lid', 'balance');
    expect(texts(h)[0]).toContain('could not find you');
    expect(texts(h)[1]).toContain('could not find you');
  });

  it('is honest when no backend is connected', async () => {
    const h = harness();
    const { UnavailableBackend } = await import('../src/backend.js');
    const { Bot } = await import('../src/bot.js');
    const bot = new Bot({ store: h.store, provider: h.provider, backend: new UnavailableBackend(), sender: h.sender, cfg: h.cfg, now: h.now, log: () => {} });
    await bot.handle(h.msg(MEMBER_A, 'PAID'));
    await bot.tick();
    expect(texts(h)[0]).toBe('I cannot do that yet. Your group admin can see everything on the Fisusu dashboard.');
  });

  it('opts out on STOP with one confirmation, then stays silent', async () => {
    const h = harness();
    await h.say(MEMBER_A, 'STOP');
    expect(texts(h)).toEqual(['Done. I will not message you again. Send YES any time to come back.']);
    h.bot.remind(MEMBER_A, 'Reminder', 'r1');
    await h.bot.tick();
    expect(texts(h)).toHaveLength(1);
    await h.say(MEMBER_A, 'YES');
    expect(h.store.person(MEMBER_A)?.consent).toBe('yes');
    expect(texts(h)[1]).toContain('Welcome');
  });

  it('sends a private reminder only to someone who has written recently', async () => {
    const h = harness();
    h.bot.remind(MEMBER_B, 'Round 4 is due Friday', 'r-b');
    await h.bot.tick();
    expect(texts(h)).toHaveLength(0);
    await h.say(MEMBER_A, 'hi');
    h.bot.remind(MEMBER_A, 'Round 4 is due Friday', 'r-a');
    await h.bot.tick();
    expect(texts(h).at(-1)).toBe('Round 4 is due Friday');
  });

  it('does not loop on things it does not understand', async () => {
    const h = harness();
    await h.say(MEMBER_A, 'asdf');
    await h.say(MEMBER_A, 'qwerty');
    await h.say(MEMBER_A, 'lorem ipsum');
    expect(texts(h)).toHaveLength(1);
    expect(texts(h)[0]).toContain('Send HELP');
  });
});

describe('safety', () => {
  it('acts once per message even if WAHA delivers it twice', async () => {
    const h = harness();
    await h.say(MEMBER_A, 'help', { id: 'same-id' });
    await h.say(MEMBER_A, 'help', { id: 'same-id' });
    expect(texts(h)).toHaveLength(1);
  });

  it('ignores its own messages, status updates and channels', async () => {
    const h = harness();
    await h.say(MEMBER_A, 'help', { fromMe: true });
    await h.bot.handle({ id: 'b', event: 'message', payload: { id: 'm-b', from: 'status@broadcast', body: 'help' } });
    await h.bot.handle({ id: 'c', event: 'message', payload: { id: 'm-c', from: '1@newsletter', body: 'help' } });
    await h.bot.tick();
    expect(texts(h)).toHaveLength(0);
  });

  it('survives a bad event and keeps working', async () => {
    const h = harness();
    await h.bot.handle({ id: 'x', event: 'message', payload: 'garbage' });
    await h.bot.handle({ id: 'y', event: 'something.else', payload: {} });
    await h.say(MEMBER_A, 'help');
    expect(texts(h)).toHaveLength(1);
  });

  it('raises an alert when the WhatsApp session drops', async () => {
    const h = harness();
    await h.bot.handle({ id: 's', event: 'session.status', payload: { status: 'FAILED' } });
    expect(h.bot.sessionStatus).toBe('FAILED');
    expect(h.logs.some((l) => l.startsWith('ALERT whatsapp session is FAILED'))).toBe(true);
  });
});

describe('rules and agreeing', () => {
  it('RULES and AGREE go to the backend in a private chat', async () => {
    const h = connected();
    h.backend.members.set('2348022222222', { name: 'Folake', owes: 0, receiving: false });
    await h.say(MEMBER_A, 'RULES');
    await h.say(MEMBER_A, 'I agree');
    expect(texts(h)).toEqual(['Rules.', 'You have joined.']);
  });

  it('AGREE in the group still just means "I join", and RULES is sent to a private chat', async () => {
    const h = connected();
    await h.say(ADMIN, '/connect CIRCLE1', { group: GROUP });
    await h.say(MEMBER_A, 'agree', { group: GROUP });
    expect(h.backend.joined).toEqual([MEMBER_A]);
    await h.say(MEMBER_B, 'rules', { group: GROUP });
    expect(texts(h).at(-1)).toContain(`wa.me/${BOT_PHONE}`);
  });

  it('explains when the backend cannot place the person', async () => {
    const h = connected();
    await h.say(MEMBER_B, 'RULES');
    expect(texts(h)).toEqual(['I could not find you in any circle yet. Ask your group admin for their invite link, tap it, and send the message it opens.']);
  });
});

describe('people WhatsApp identifies by a hidden id', () => {
  const LID_ADMIN = '4674@lid';
  const LID_MEMBER = '5551@lid';
  const lidHarness = () => {
    const h = harness({ participants: [{ id: LID_ADMIN, role: 'superadmin', phone: '2348011111111' }, { id: LID_MEMBER, role: 'participant', phone: '2348022222222' }] });
    h.backend.codes.set('CIRCLE1', { groupId: 'g-1', name: 'Ajo Lagos Traders', adminPhone: '2348011111111' });
    return h;
  };

  it('finds the admin’s number from the group’s member list when connecting', async () => {
    const h = lidHarness();
    await h.say(LID_ADMIN, '/connect CIRCLE1', { group: GROUP });
    expect(h.store.link(GROUP)).toMatchObject({ groupId: 'g-1' });
  });

  it('passes a member’s real number to the backend when they say YES', async () => {
    const h = lidHarness();
    await h.say(LID_ADMIN, '/connect CIRCLE1', { group: GROUP });
    const joins: unknown[] = [];
    h.backend.join = async (i) => { joins.push(i); return { ok: true as const }; };
    await h.say(LID_MEMBER, 'yes', { group: GROUP });
    expect(joins).toEqual([{ groupId: 'g-1', waId: LID_MEMBER, phone: '2348022222222', name: undefined }]);
  });

  it('uses the gateway’s lookup for a private chat from a hidden id', async () => {
    const h = lidHarness();
    h.provider.lids['999@lid'] = '2348022222222';
    h.backend.members.set('2348022222222', { name: 'Folake', owes: 20000, receiving: false });
    await h.say('999@lid', 'balance');
    expect(texts(h)).toEqual(['You owe ₦20,000 this round.']);
  });
});

describe('groups the bot is not connected to', () => {
  it('ignores them completely and remembers nobody from them', async () => {
    const h = connected();
    await h.say(MEMBER_A, 'yes', { group: GROUP });
    await h.say(MEMBER_A, 'paid', { group: GROUP });
    expect(h.provider.sent).toHaveLength(0);
    expect(h.store.person(MEMBER_A)).toBeNull();
  });
});

describe('changing the number on an account', () => {
  it('VERIFY goes to the backend privately, with the number it came from', async () => {
    const h = connected();
    await h.say(MEMBER_A, 'verify 123456');
    expect(texts(h)).toEqual(['Done.']);
    await h.say(MEMBER_A, 'verify 000000');
    expect(texts(h).at(-1)).toContain('does not match');
  });

  it('keeps a verification code out of the group', async () => {
    const h = connected();
    await h.say(ADMIN, '/connect CIRCLE1', { group: GROUP });
    await h.say(MEMBER_A, 'verify 123456', { group: GROUP });
    expect(texts(h).at(-1)).toContain(`wa.me/${BOT_PHONE}`);
  });
});

describe('joining from an invite link', () => {
  it('JOIN <code> in a private chat asks the admin for approval and says what happens next', async () => {
    const h = connected();
    await h.say(MEMBER_A, 'JOIN CIRCLE1');
    expect(h.backend.joined).toEqual(['2348022222222']);
    expect(texts(h)[0]).toContain('asked the admin of Ajo Lagos Traders to approve you');
    expect(texts(h)[0]).toContain('RULES');
  });
  it('explains a wrong code', async () => {
    const h = connected();
    await h.say(MEMBER_A, 'JOIN NOPE1234');
    expect(texts(h)[0]).toContain('could not find a circle with that code');
  });
});

describe('bank details and where to pay', () => {
  it('BANK asks three questions and offers the banks the number could belong to', async () => {
    const h = connected();
    h.backend.members.set('2348022222222', { name: 'Folake', owes: 20000, receiving: false });
    const number = `223344556${checkDigit('058', '223344556')}`; // a number that fits GTBank
    expect(banksFor(number)).toContain('GTBank');
    await h.say(MEMBER_A, 'bank');
    expect(texts(h).at(-1)).toContain('What is your 10-digit account number');
    await h.say(MEMBER_A, '12345'); // too short: asked again
    expect(texts(h).at(-1)).toContain('10 digits');
    await h.say(MEMBER_A, `${number.slice(0, 4)} ${number.slice(4)}`);
    const list = texts(h).at(-1)!;
    expect(list).toContain('Which bank is it with');
    expect(list).toContain('GTBank');
    expect(list).toContain('Another bank');
    const n = Number(/(\d+)\. GTBank/.exec(list)![1]);
    await h.say(MEMBER_A, String(n));
    expect(texts(h).at(-1)).toContain('Last question');
    expect(h.backend.banks.size).toBe(0);
    await h.say(MEMBER_A, 'Folake Okoro');
    expect(h.backend.banks.get('2348022222222')).toEqual({ bank: 'GTBank', number, name: 'Folake Okoro' });
    expect(texts(h).join(' ')).not.toContain(number);
    expect(h.logs.join(' ')).not.toContain(number);
  });

  it('a bank that is not on the list can be typed, straight away or after choosing Another bank', async () => {
    const h = connected();
    h.backend.members.set('2348022222222', { name: 'Folake', owes: 20000, receiving: false });
    const number = `223344556${checkDigit('058', '223344556')}`;
    await h.say(MEMBER_A, 'bank');
    await h.say(MEMBER_A, number);
    const count = banksFor(number).length;
    await h.say(MEMBER_A, String(count + 1)); // Another bank
    expect(texts(h).at(-1)).toContain('Type its name');
    await h.say(MEMBER_A, 'OPay');
    await h.say(MEMBER_A, 'Folake Okoro');
    expect(h.backend.banks.get('2348022222222')?.bank).toBe('OPay');
    // Typing the name while the list is showing works too.
    await h.say(MEMBER_A, 'bank');
    await h.say(MEMBER_A, number);
    await h.say(MEMBER_A, 'Kuda');
    await h.say(MEMBER_A, 'Folake Okoro');
    expect(h.backend.banks.get('2348022222222')?.bank).toBe('Kuda');
  });

  it('the bank questions can be cancelled, or left by asking something else', async () => {
    const h = connected();
    h.backend.members.set('2348022222222', { name: 'Folake', owes: 20000, receiving: false });
    await h.say(MEMBER_A, 'bank');
    await h.say(MEMBER_A, 'cancel');
    expect(texts(h).at(-1)).toContain('Nothing was saved');
    await h.say(MEMBER_A, 'bank');
    await h.say(MEMBER_A, 'balance'); // a real command: answer it and drop the questions
    expect(texts(h).at(-1)).toContain('You owe');
    await h.say(MEMBER_A, '2233445566');
    expect(h.backend.banks.size).toBe(0);
  });

  it('with the lookup on, the bot names the bank and the account holder and only needs a YES', async () => {
    const h = connected();
    h.backend.members.set('2348022222222', { name: 'Folake', owes: 20000, receiving: false });
    h.backend.lookups.set('2233445566', [{ bank: 'Guaranty Trust Bank', name: 'FOLAKE OKORO' }]);
    await h.say(MEMBER_A, 'bank');
    await h.say(MEMBER_A, '2233445566');
    expect(texts(h).at(-1)).toContain('Guaranty Trust Bank\nFOLAKE OKORO');
    expect(texts(h).at(-1)).not.toContain('2233445566');
    await h.say(MEMBER_A, 'maybe'); // not an answer: asked again, nothing saved
    expect(texts(h).at(-1)).toContain('Please reply YES or NO');
    expect(h.backend.banks.size).toBe(0);
    await h.say(MEMBER_A, 'Yes');
    expect(h.backend.banks.get('2348022222222')).toEqual({ bank: 'Guaranty Trust Bank', number: '2233445566', name: 'FOLAKE OKORO' });
  });

  it('NO to the found account, or an account the lookup cannot find, falls back to the questions', async () => {
    const h = connected();
    h.backend.members.set('2348022222222', { name: 'Folake', owes: 20000, receiving: false });
    h.backend.lookups.set('2233445566', [{ bank: 'Guaranty Trust Bank', name: 'SOMEONE ELSE' }]);
    await h.say(MEMBER_A, 'bank');
    await h.say(MEMBER_A, '2233445566');
    await h.say(MEMBER_A, 'no');
    expect(texts(h).at(-1)).toContain('Which bank is it with');
    expect(h.backend.banks.size).toBe(0);
    await h.say(MEMBER_A, 'OPay');
    await h.say(MEMBER_A, 'Folake Okoro');
    expect(h.backend.banks.get('2348022222222')).toEqual({ bank: 'OPay', number: '2233445566', name: 'Folake Okoro' });
    // A number the lookup does not know goes straight to the questions.
    await h.say(MEMBER_A, 'bank');
    await h.say(MEMBER_A, '9988776655');
    expect(texts(h).at(-1)).toContain('Which bank is it with');
  });

  it('a number found at two banks is picked by number', async () => {
    const h = connected();
    h.backend.members.set('2348022222222', { name: 'Folake', owes: 20000, receiving: false });
    h.backend.lookups.set('2233445566', [{ bank: 'GTBank', name: 'A PERSON' }, { bank: 'OPay', name: 'FOLAKE OKORO' }]);
    await h.say(MEMBER_A, 'bank');
    await h.say(MEMBER_A, '2233445566');
    expect(texts(h).at(-1)).toContain('2. OPay, FOLAKE OKORO');
    expect(texts(h).at(-1)).toContain('3. None of these');
    await h.say(MEMBER_A, '2');
    expect(h.backend.banks.get('2348022222222')?.bank).toBe('OPay');
  });

  it('works for someone WhatsApp shows only by a hidden id: every answer is tied to their number', async () => {
    const h = connected();
    const LID = '99887766554433@lid';
    h.provider.lids[LID] = '2348022222222';
    h.backend.members.set('2348022222222', { name: 'Folake', owes: 20000, receiving: false });
    h.backend.lookups.set('2233445566', [{ bank: 'Guaranty Trust Bank', name: 'FOLAKE OKORO' }]);
    await h.say(LID, 'BANK');
    await h.say(LID, '2233445566');
    expect(texts(h).at(-1)).toContain('Guaranty Trust Bank\nFOLAKE OKORO');
    await h.say(LID, 'yes');
    expect(h.backend.banks.get('2348022222222')).toEqual({ bank: 'Guaranty Trust Bank', number: '2233445566', name: 'FOLAKE OKORO' });
  });

  it('the one-line form still works', async () => {
    const h = connected();
    h.backend.members.set('2348022222222', { name: 'Folake', owes: 20000, receiving: false });
    await h.say(MEMBER_A, 'BANK GTBank 0123456789 Folake Okoro');
    expect(h.backend.banks.get('2348022222222')).toEqual({ bank: 'GTBank', number: '0123456789', name: 'Folake Okoro' });
    expect(texts(h).at(-1)).not.toContain('0123456789');
  });

  it('PAY answers privately with the receiver’s details', async () => {
    const h = connected();
    h.backend.members.set('2348022222222', { name: 'Folake', owes: 20000, receiving: false });
    await h.say(MEMBER_A, 'pay');
    expect(texts(h)[0]).toContain('GTBank 0123456789');
  });

  it('never handles bank details in a group: it asks for a private chat and stores nothing', async () => {
    const h = connected();
    h.backend.members.set('2348022222222', { name: 'Folake', owes: 0, receiving: false });
    await h.say(ADMIN, '/connect CIRCLE1', { group: GROUP });
    await h.say(MEMBER_A, 'BANK GTBank 0123456789 Folake Okoro', { group: GROUP });
    expect(h.backend.banks.size).toBe(0);
    expect(texts(h).at(-1)).toContain(`wa.me/${BOT_PHONE}`);
    await h.say(MEMBER_B, 'pay', { group: GROUP });
    expect(texts(h).at(-1)).toContain(`wa.me/${BOT_PHONE}`);
  });
});

describe('when the platform owner switches something off', () => {
  it('says connecting is paused, instead of a vague error', async () => {
    const h = connected();
    h.backend.connectGroup = async () => ({ ok: false as const, reason: 'paused' });
    await h.say(ADMIN, '/connect CIRCLE1', { group: GROUP });
    expect(h.store.link(GROUP)).toBeNull();
    expect(texts(h)).toEqual(['Connecting WhatsApp groups is paused right now. Please try again later.']);
  });
  it('says sign-ups are paused when a new person tries to join by code', async () => {
    const h = connected();
    h.backend.joinByCode = async () => ({ ok: false as const, reason: 'closed' });
    await h.say(MEMBER_A, 'JOIN CIRCLE1');
    expect(texts(h)).toEqual(['New sign-ups are paused right now. Please try again later.']);
  });
});

describe('a /connect the bot cannot use', () => {
  it('says what it expects, once an hour, instead of staying silent', async () => {
    const h = connected();
    await h.say(ADMIN, '/connect', { group: GROUP });
    await h.say(ADMIN, '/connect please', { group: GROUP });
    expect(texts(h)).toHaveLength(1);
    expect(texts(h)[0]).toContain('/connect K7M2Q9');
    expect(h.store.link(GROUP)).toBeNull();
  });
  it('leaves a trace of other messages it ignores in an unconnected group, without storing anyone', async () => {
    const h = connected();
    await h.say(MEMBER_A, 'hello everyone', { group: GROUP });
    expect(h.logs.some((l) => l.includes('group not connected (command=unknown)'))).toBe(true);
    expect(h.store.person(MEMBER_A)).toBeNull();
    expect(texts(h)).toHaveLength(0);
  });
});

describe('connecting the same group again', () => {
  it('confirms every time it is connected, not only the first, but never twice for one attempt', async () => {
    const h = connected();
    await h.say(ADMIN, '/connect CIRCLE1', { group: GROUP });
    expect(texts(h).filter((t) => t.startsWith('Connected to'))).toHaveLength(1);
    // The circle is disconnected from the group and connected again later (for example with a new bot number).
    h.store.unlink(GROUP);
    h.advance(10 * 60_000);
    await h.say(ADMIN, '/connect CIRCLE1', { group: GROUP });
    expect(texts(h).filter((t) => t.startsWith('Connected to'))).toHaveLength(2);
    expect(h.store.link(GROUP)).not.toBeNull();
  });
});

describe('more questions', () => {
  it('asks the backend for each one privately, and keeps them out of the group', async () => {
    const h = connected();
    const asked: string[] = [];
    h.backend.summary = async (i) => { asked.push(i.what); return { ok: true as const, text: `answer:${i.what}` }; };
    for (const q of ['who is next', 'my payments', 'schedule', 'circle', 'who paid me', 'who has not paid']) await h.say(MEMBER_A, q);
    expect(asked).toEqual(['next', 'history', 'schedule', 'circle', 'paidme', 'owing']);
    expect(texts(h).slice(-6)).toEqual(['answer:next', 'answer:history', 'answer:schedule', 'answer:circle', 'answer:paidme', 'answer:owing']);
    await h.say(ADMIN, '/connect CIRCLE1', { group: GROUP });
    const before = asked.length;
    await h.say(MEMBER_B, 'who has not paid', { group: GROUP });
    expect(asked.length).toBe(before);
    expect(texts(h).at(-1)).toContain(`wa.me/${BOT_PHONE}`);
  });
  it('tells someone whose circle has not started that it has not', async () => {
    const h = connected();
    h.backend.summary = async () => ({ ok: false as const, reason: 'not_started' });
    await h.say(MEMBER_A, 'schedule');
    expect(texts(h)).toEqual(['Your circle has not started yet. I will have more to tell you once your group admin starts it.']);
  });
});

describe('trying to connect a group from a private chat', () => {
  it('explains that it is done inside the group, step by step', async () => {
    const h = connected();
    await h.say(MEMBER_A, '/connect CIRCLE1');
    expect(texts(h)[0]).toContain('from inside the group');
    expect(texts(h)[0]).toContain('1) Add me to your group');
    await h.say(MEMBER_B, '/connect');
    expect(texts(h)[1]).toContain('from inside the group');
  });
});

describe('a forgotten dashboard password', () => {
  it('gets a one-time link privately, and never in a group', async () => {
    const h = connected();
    h.backend.members.set('2348022222222', { name: 'Folake', owes: 0, receiving: false });
    await h.say(MEMBER_A, 'Forgot my password');
    expect(texts(h)[0]).toContain('/admin/reset?code=');
    await h.say(MEMBER_B, 'reset password');
    expect(texts(h)[1]).toContain('no Fisusu dashboard account with this phone number');
    await h.say(ADMIN, '/connect CIRCLE1', { group: GROUP });
    await h.say(MEMBER_A, 'reset password', { group: GROUP });
    expect(texts(h).at(-1)).toContain(`wa.me/${BOT_PHONE}`);
    expect(texts(h).at(-1)).not.toContain('reset?code');
  });
});

describe('proof of payment', () => {
  async function circle() {
    const h = connected();
    await h.say(ADMIN, '/connect CIRCLE1', { group: GROUP });
    h.provider.sent.length = 0;
    return h;
  }
  const PIC = { mimetype: 'image/jpeg', data: Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3]) };
  /** One message carrying a picture, as WAHA delivers it. */
  const photo = async (h: Awaited<ReturnType<typeof circle>>, from: string, caption: string, group?: string) => {
    const env = h.msg(from, caption, group ? { group } : {});
    Object.assign(env.payload as object, { hasMedia: true, media: { url: 'http://localhost:3000/api/files/x.jpg', mimetype: 'image/jpeg' } });
    await h.bot.handle(env);
    await h.bot.tick();
  };
  const withPictures = async () => {
    const h = await circle();
    h.backend.members.set('2348022222222', { name: 'Folake', owes: 20000, receiving: false });
    Object.assign(h.provider, { fetchMedia: async () => PIC });
    return h;
  };

  it('a screenshot posted in the group right after PAID is attached to that payment', async () => {
    const h = await withPictures();
    await h.say(MEMBER_A, 'PAID', { group: GROUP });
    await photo(h, MEMBER_A, '', GROUP);
    expect(h.backend.proofs).toHaveLength(1);
    expect(h.backend.proofs[0]).toMatchObject({ phone: '2348022222222', mimetype: 'image/jpeg', bytes: 7 });
    expect(h.backend.proofs[0]!.in).toBeTruthy();
    expect(h.provider.sent.at(-1)!.chatId).toBe(GROUP);
    // The next picture from them is just a picture again.
    await photo(h, MEMBER_A, '', GROUP);
    expect(h.backend.proofs).toHaveLength(1);
  });

  it('other people’s pictures in the group are left alone', async () => {
    const h = await withPictures();
    await photo(h, MEMBER_B, 'see my new shop', GROUP);
    await photo(h, MEMBER_A, '', GROUP); // no PAID first
    expect(h.backend.proofs).toHaveLength(0);
    expect(h.provider.sent).toHaveLength(0);
  });

  it('PAID as the caption of the screenshot does both at once', async () => {
    const h = await withPictures();
    await photo(h, MEMBER_A, 'Paid', GROUP);
    expect(h.backend.paid).toEqual(['2348022222222']);
    expect(h.backend.proofs).toHaveLength(1);
  });

  it('in the private chat, a screenshot after PAID is attached, and one with nothing to attach to says what to do', async () => {
    const h = await withPictures();
    await photo(h, MEMBER_A, '');
    expect(h.backend.proofs).toHaveLength(0);
    expect(texts(h).at(-1)).toContain('Send PAID first');
    await h.say(MEMBER_A, 'paid');
    await photo(h, MEMBER_A, '');
    expect(h.backend.proofs).toHaveLength(1);
    expect(h.backend.proofs[0]!.in).toBeUndefined();
    expect(texts(h).at(-1)).toContain('attached to your payment');
  });

  it('a picture that cannot be opened gets an answer, not silence', async () => {
    const h = await withPictures();
    Object.assign(h.provider, { fetchMedia: async () => undefined });
    await h.say(MEMBER_A, 'paid');
    await photo(h, MEMBER_A, '');
    expect(h.backend.proofs).toHaveLength(0);
    expect(texts(h).at(-1)).toContain('could not open that picture');
  });
});
