import { describe, expect, it } from 'vitest';
import { maskPhone, paymentOf, progress, receiverOf, reducer, reminderText, roundDate, seed } from './model';

describe('admin model', () => {
  it('starts with round 4 and Folake receiving', () => {
    const s = seed();
    expect(receiverOf(s)?.name).toBe('Folake S.');
    const p = progress(s);
    expect([p.confirmed, p.reported, p.due, p.late]).toEqual([5, 2, 3, 1]);
    expect(p.expected).toBe(200000n);
    expect(p.received).toBe(100000n);
  });

  it('a receiver confirmation closes a reported payment', () => {
    const s = reducer(seed(), { type: 'confirm', memberId: 'm6', by: 'receiver' });
    expect(paymentOf(s, 'm6')?.status).toBe('confirmed');
    expect(paymentOf(s, 'm6')?.confirmedBy).toBe('receiver');
    expect(progress(s).received).toBe(120000n);
  });

  it('an admin override is logged and tells the receiver', () => {
    const s = reducer(seed(), { type: 'confirm', memberId: 'm7', by: 'admin' });
    expect(paymentOf(s, 'm7')?.confirmedBy).toBe('admin');
    expect(s.activity[0]?.text).toContain('on Folake S.’s behalf');
    expect(s.activity[0]?.text).toContain('was told');
  });

  it('cannot confirm a payment nobody reported', () => {
    const s = seed();
    expect(reducer(s, { type: 'confirm', memberId: 'm9', by: 'admin' })).toBe(s);
  });

  it('completes the round when every payment is confirmed', () => {
    let s = seed();
    s = reducer(s, { type: 'report', memberId: 'm8', method: 'dollar' });
    s = reducer(s, { type: 'report', memberId: 'm9', method: 'bank' });
    s = reducer(s, { type: 'report', memberId: 'm10', method: 'bank' });
    for (const id of ['m6', 'm7', 'm8', 'm9', 'm10']) s = reducer(s, { type: 'confirm', memberId: id, by: 'receiver' });
    expect(progress(s).confirmed).toBe(10);
    expect(s.activity[0]?.text).toContain('Round 4 is complete');
  });

  it('rejecting asks the member to pay again', () => {
    const s = reducer(seed(), { type: 'reject', memberId: 'm6', reason: 'Amount was short' });
    expect(paymentOf(s, 'm6')).toMatchObject({ status: 'rejected', reason: 'Amount was short' });
    expect(progress(s).due).toBe(4);
  });

  it('reminders skip members who have not joined', () => {
    const s = reducer(seed(), { type: 'remind', memberIds: ['m8', 'm10'] });
    expect(s.activity[0]?.text).toBe('Reminder sent to 1 member.');
    expect(reducer(seed(), { type: 'remind', memberIds: ['m10'] }).toast).toContain('Nobody to remind');
  });

  it('adds an invited member with a due payment, last in the order', () => {
    const s = reducer(seed(), { type: 'addMember', name: 'Zainab K.', phone: '+234 801 111 2222' });
    const m = s.members.at(-1)!;
    expect(m).toMatchObject({ id: 'm11', name: 'Zainab K.', status: 'invited', order: 11 });
    expect(new Set(s.members.map((x) => x.id)).size).toBe(11);
    expect(paymentOf(s, m.id)?.status).toBe('due');
    expect(reducer(seed(), { type: 'addMember', name: ' ', phone: '1' }).members).toHaveLength(10);
  });

  it('formats dates, phones and reminders', () => {
    const s = seed();
    expect(roundDate(s.group, 4)).toBe('Fri 13 Nov');
    expect(maskPhone('+2348031112201')).toBe('+23480••• ••201');
    const text = reminderText({ member: 'Amaka O.', amount: '₦20,000', round: 4, group: 'Ajo Lagos Traders', due: 'Fri, 13 Nov', receiver: 'Folake S.', mode: 'direct', language: 'Pidgin' });
    expect(text).toContain('Hello Amaka');
    expect(text).toContain('dey due');
    expect(text).toContain('Folake S.');
  });
});
