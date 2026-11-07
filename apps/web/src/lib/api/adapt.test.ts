import { describe, expect, it } from 'vitest';
import { currentRows, toAdminState, toPayStatus, type RawContribution, type RawDashboard } from './adapt';

const row = (id: string, member: string, status: string, extra: Partial<RawContribution> = {}): RawContribution => ({
  id, cycle: 1, status, amount: 20000, due_date: '2026-11-13 00:00:00', is_adjustment: id !== 'c-a', member: { id: member }, ...extra,
});

const member = (id: string, userId: string, first: string, role = 'member', status = 'active', pos?: number) => ({
  id, user_id: userId, role, status, payout_position: pos, user_profile: { first_name: first, last_name: 'Test', phone: '+23480000000', city: 'Lagos', account_number: '0123456789' },
});

function dash(over: Partial<RawDashboard> = {}): RawDashboard {
  return {
    Group: {
      id: 'g1', name: 'Ajo Lagos Traders', status: 'active', currency: 'NGN', contribution_amount: 20000, contribution_frequency: 'weekly',
      receive_mode: 'direct', current_cycle: 1, total_cycles: 3, start_date: '2026-11-13 00:00:00', grace_period_days: 3, min_members: 3, invite_code: 'ABC123',
      members: [member('m-ada', 'u-ada', 'Ada', 'admin', 'active', 2), member('m-fol', 'u-fol', 'Folake', 'member', 'active', 1), member('m-tun', 'u-tun', 'Tunde', 'member', 'active', 3)],
      invitations: [],
    },
    Contributions: [row('c-a', 'm-tun', 'due', { is_adjustment: false })],
    PayoutSchedule: [
      { id: 's1', cycle: 1, position: 1, status: 'due', beneficiary: { id: 'm-fol', user_id: 'u-fol' } },
      { id: 's2', cycle: 2, position: 2, status: 'upcoming', beneficiary: { id: 'm-ada', user_id: 'u-ada' } },
      { id: 's3', cycle: 3, position: 3, status: 'upcoming', beneficiary: { id: 'm-tun', user_id: 'u-tun' } },
    ],
    GroupMessages: [],
    ...over,
  };
}

describe('currentRows', () => {
  it('uses the newest row per member, even when rows share a timestamp', () => {
    const rows = [row('01A', 'm1', 'due', { is_adjustment: false }), row('01C', 'm1', 'confirmed'), row('01B', 'm1', 'pending_confirmation')];
    expect(currentRows(rows, 1).get('m1')?.status).toBe('confirmed');
  });
  it('ignores other cycles', () => {
    expect(currentRows([row('01A', 'm1', 'due', { cycle: 2 })], 1).size).toBe(0);
  });
});

describe('toAdminState', () => {
  it('maps backend statuses to the dashboard ones', () => {
    expect(toPayStatus('pending_confirmation')).toBe('reported');
    expect(toPayStatus('confirmed')).toBe('confirmed');
    expect(toPayStatus('rejected')).toBe('rejected');
    expect(toPayStatus('not_due')).toBe('due');
    expect(toPayStatus('due')).toBe('due');
  });

  it('puts the payout order, receiver and amounts in place', () => {
    const { state, me } = toAdminState(dash(), 'u-ada', new Date('2026-11-10T00:00:00Z'));
    expect(state.members.map((m) => m.name)).toEqual(['Folake T.', 'Ada T.', 'Tunde T.']);
    expect(state.members.map((m) => m.order)).toEqual([1, 2, 3]);
    expect(state.group.amount).toBe(20000n);
    expect(state.group.round).toBe(1);
    expect(state.group.totalCycles).toBe(3);
    expect(me).toMatchObject({ isAdmin: true, isReceiver: false, memberId: 'm-ada' });
  });

  it('knows when the signed-in person is the receiver', () => {
    expect(toAdminState(dash(), 'u-fol').me).toMatchObject({ isAdmin: false, isReceiver: true });
  });

  it('reads the newest row for a payment and keeps the original id for mutations', () => {
    const raw = dash({
      Contributions: [
        row('c-a', 'm-tun', 'due', { is_adjustment: false }),
        row('c-b', 'm-tun', 'pending_confirmation', { adjusts_id: 'c-a' }),
        row('c-c', 'm-tun', 'confirmed', { adjusts_id: 'c-a', admin_override: true }),
      ],
    });
    const p = toAdminState(raw, 'u-ada').state.payments.find((x) => x.memberId === 'm-tun')!;
    expect(p).toMatchObject({ status: 'confirmed', confirmedBy: 'admin', ref: 'c-a' });
  });

  it('shows a rejected payment with its reason, and a re-reported one as awaiting the receiver', () => {
    const rejected = dash({ Contributions: [row('c-a', 'm-tun', 'due', { is_adjustment: false }), row('c-b', 'm-tun', 'rejected', { rejection_reason: 'Cannot find it' })] });
    expect(toAdminState(rejected, 'u-ada').state.payments.find((x) => x.memberId === 'm-tun')).toMatchObject({ status: 'rejected', reason: 'Cannot find it' });
    const again = dash({ Contributions: [row('c-a', 'm-tun', 'due', { is_adjustment: false }), row('c-b', 'm-tun', 'rejected'), row('c-c', 'm-tun', 'pending_confirmation')] });
    expect(toAdminState(again, 'u-ada').state.payments.find((x) => x.memberId === 'm-tun')?.status).toBe('reported');
  });

  it('flags a payment as late only after the grace period', () => {
    const within = toAdminState(dash(), 'u-ada', new Date('2026-11-15T12:00:00Z')).state.payments.find((x) => x.memberId === 'm-tun');
    const after = toAdminState(dash(), 'u-ada', new Date('2026-11-18T00:00:00Z')).state.payments.find((x) => x.memberId === 'm-tun');
    expect(within?.late).toBe(false);
    expect(after?.late).toBe(true);
  });

  it('shows no payments before the circle is active, and lists open invitations as invited', () => {
    const raw = dash();
    raw.Group.status = 'forming';
    raw.Group.invitations = [{ id: 'i1', invitee_phone: '+2348099999999', status: 'pending' }, { id: 'i2', invitee_phone: '+2348088888888', status: 'accepted' }];
    const { state } = toAdminState(raw, 'u-ada');
    expect(state.payments).toEqual([]);
    const invited = state.members.filter((m) => m.invitation);
    expect(invited).toHaveLength(1);
    expect(invited[0]).toMatchObject({ status: 'invited', name: '+2348099999999' });
  });

  it('treats pending approval or rules as invited, and drops people who left', () => {
    const raw = dash();
    raw.Group.members = [...(raw.Group.members ?? []), member('m-new', 'u-new', 'Zainab', 'member', 'pending_approval'), member('m-gone', 'u-gone', 'Gone', 'member', 'left')];
    const { state } = toAdminState(raw, 'u-ada');
    expect(state.members.find((m) => m.name.startsWith('Zainab'))).toMatchObject({ status: 'invited', apiStatus: 'pending_approval' });
    expect(state.members.some((m) => m.name.startsWith('Gone'))).toBe(false);
  });

  it('falls back safely for unknown currency and custom frequency', () => {
    const raw = dash();
    raw.Group.currency = 'GHS';
    raw.Group.contribution_frequency = 'custom';
    raw.Group.custom_interval_days = 14;
    const { state } = toAdminState(raw, 'u-ada');
    expect(state.group.currency).toBe('NGN');
    expect(state.group.frequency).toBe('biweekly');
  });

  it('turns activity messages into the activity list and ignores chat', () => {
    const raw = dash({ GroupMessages: [{ id: 'a', type: 'activity', body: 'Payment confirmed' }, { id: 'b', type: 'text', body: 'hello' }] });
    expect(toAdminState(raw, 'u-ada').state.activity.map((a) => a.text)).toEqual(['Payment confirmed']);
  });
});
