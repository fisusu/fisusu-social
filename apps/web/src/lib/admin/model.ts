/**
 * Group-admin data model and actions. Pure and testable.
 * Demo data today; the same shapes map onto the Laravel GraphQL API (fisusu/backend) later.
 * Money is BigInt whole units, never floats.
 */
import { FREQUENCIES, type Currency, type Frequency } from '../circle';
import type { ReceiveMode } from '../onboarding';

export type MemberStatus = 'active' | 'invited';
export interface Member {
  id: string;
  name: string;
  /** Full number, shown masked in the UI. */
  phone: string;
  city: string;
  status: MemberStatus;
  /** Payout position: 1 receives in round 1. */
  order: number;
  bankVerified: boolean;
  /** Connected mode only: the backend's status (pending_approval, pending_rules, active) and the user id. */
  apiStatus?: string;
  userId?: string;
  /** Connected mode only: an invitation nobody has accepted yet. */
  invitation?: boolean;
}

export type PayStatus = 'due' | 'reported' | 'confirmed' | 'rejected';
export type Method = 'bank' | 'dollar' | 'usdt' | 'cash';
export const METHOD_LABEL: Record<Method, string> = {
  bank: 'Bank transfer',
  dollar: 'Dollar transfer',
  usdt: 'USDT',
  cash: 'Cash',
};

export interface Payment {
  memberId: string;
  status: PayStatus;
  method?: Method;
  /** e.g. "13 USDT at ₦1,540". */
  detail?: string;
  late?: boolean;
  confirmedBy?: 'receiver' | 'admin';
  reason?: string;
  /** Connected mode only: id of the original contribution row, which the backend's mutations take. */
  ref?: string;
  /** Connected mode only: id of the row that carries a proof-of-payment picture, when one was sent. */
  proofRef?: string;
}

export interface Group {
  name: string;
  currency: Currency;
  amount: bigint;
  frequency: Frequency;
  /** Date of round 1 (UTC, YYYY-MM-DD). */
  startISO: string;
  round: number;
  receiveMode: ReceiveMode;
  graceDays: number;
  /** Connected mode only. */
  id?: string;
  status?: string;
  totalCycles?: number;
  inviteCode?: string;
  minMembers?: number;
  /** Largest the circle may grow to. */
  maxMembers?: number;
  /** Connected mode: the Fisusu WhatsApp bot is connected to this circle's WhatsApp group. */
  whatsappConnected?: boolean;
  /** Connected mode: the Fisusu bot is connected to this circle's Telegram group. A circle can have both. */
  telegramConnected?: boolean;
}

export interface Activity {
  id: number;
  text: string;
}

export interface AdminState {
  group: Group;
  members: Member[];
  /** Payments for the current round. */
  payments: Payment[];
  activity: Activity[];
  nextId: number;
  toast: string | null;
}

export interface CirclePatch {
  name?: string;
  amount?: bigint;
  frequency?: Frequency;
  startISO?: string;
  graceDays?: number;
  maxMembers?: number;
}

export type Action =
  | { type: 'report'; memberId: string; method: Method; detail?: string }
  | { type: 'confirm'; memberId: string; by: 'receiver' | 'admin' }
  | { type: 'reject'; memberId: string; reason: string }
  | { type: 'remind'; memberIds: string[] }
  | { type: 'addMember'; name: string; phone: string; city?: string }
  | { type: 'resendInvite'; memberId: string }
  | { type: 'approveMember'; memberId: string }
  | { type: 'setReceiveMode'; mode: ReceiveMode }
  | { type: 'updateCircle'; patch: CirclePatch }
  | { type: 'removeMember'; memberId: string; reason: string }
  | { type: 'toast'; text: string }
  | { type: 'dismissToast' };

const member = (id: string, order: number, name: string, phone: string, city: string, status: MemberStatus = 'active'): Member => ({
  id, order, name, phone, city, status, bankVerified: status === 'active',
});

export function seed(): AdminState {
  const members: Member[] = [
    member('m1', 1, 'Chidi E.', '+2348031112201', 'Lagos'),
    member('m2', 2, 'Bisi A.', '+2348055503302', 'Lagos'),
    member('m3', 3, 'Kemi L.', '+2347066604403', 'Ibadan'),
    member('m4', 4, 'Folake S.', '+2348027705504', 'Lagos'),
    member('m5', 5, 'Ibrahim M.', '+2348098806605', 'Abuja'),
    member('m6', 6, 'Ngozi A.', '+2347039907706', 'Lagos'),
    member('m7', 7, 'Tunde B.', '+447700900808', 'London'),
    member('m8', 8, 'Amaka O.', '+971501234909', 'Dubai'),
    member('m9', 9, 'Emeka N.', '+2348112345010', 'Enugu'),
    member('m10', 10, 'Sade W.', '+2348123456011', 'Lagos', 'invited'),
  ];
  const payments: Payment[] = [
    { memberId: 'm1', status: 'confirmed', method: 'bank', confirmedBy: 'receiver' },
    { memberId: 'm2', status: 'confirmed', method: 'bank', confirmedBy: 'receiver' },
    { memberId: 'm3', status: 'confirmed', method: 'cash', confirmedBy: 'receiver' },
    { memberId: 'm4', status: 'confirmed', method: 'bank', confirmedBy: 'receiver' },
    { memberId: 'm5', status: 'confirmed', method: 'bank', confirmedBy: 'receiver' },
    { memberId: 'm6', status: 'reported', method: 'bank' },
    { memberId: 'm7', status: 'reported', method: 'usdt', detail: '13 USDT at ₦1,540' },
    { memberId: 'm8', status: 'due', late: true },
    { memberId: 'm9', status: 'due' },
    { memberId: 'm10', status: 'due' },
  ];
  return {
    group: {
      name: 'Ajo Lagos Traders',
      currency: 'NGN',
      amount: 20000n,
      frequency: 'weekly',
      startISO: '2026-10-23',
      round: 4,
      receiveMode: 'direct',
      graceDays: 3,
      maxMembers: 12,
    },
    members,
    payments,
    activity: [
      { id: 3, text: 'Ibrahim M. paid by bank transfer. Folake S. confirmed.' },
      { id: 2, text: 'Reminder sent to 4 members.' },
      { id: 1, text: 'Round 3 closed. Kemi L. received ₦200,000.' },
    ],
    nextId: 4,
    toast: null,
  };
}

const log = (s: AdminState, text: string): Pick<AdminState, 'activity' | 'nextId'> => ({
  activity: [{ id: s.nextId, text }, ...s.activity].slice(0, 30),
  nextId: s.nextId + 1,
});

export const memberOf = (s: AdminState, id: string) => s.members.find((m) => m.id === id);
export const receiverOf = (s: AdminState): Member | undefined => s.members.find((m) => m.order === s.group.round);
export const paymentOf = (s: AdminState, id: string) => s.payments.find((p) => p.memberId === id);
/**
 * What the admin may change. A circle that is running keeps its money terms and schedule fixed (the backend
 * refuses edits to an active circle; changing them needs every member's consent). The demo circle is running.
 */
export interface EditRights { name: boolean; size: boolean; grace: boolean; money: boolean; schedule: boolean }
export function editRights(g: Pick<Group, 'status'>): EditRights {
  if (g.status === undefined) return { name: true, size: true, grace: true, money: false, schedule: false };
  const running = ['active', 'paused', 'completed', 'cancelled'].includes(g.status);
  return { name: !running, size: !running, grace: !running, money: !running, schedule: !running };
}
export const memberLimit = (g: Pick<Group, 'maxMembers'>): number => g.maxMembers ?? 30;
export const isRoundOpenFor = (s: AdminState, m: Member): boolean => m.order > s.group.round;

export const totalRounds = (s: AdminState) => s.group.totalCycles || s.members.length;

export function reducer(s: AdminState, a: Action): AdminState {
  switch (a.type) {
    case 'report': {
      const m = memberOf(s, a.memberId);
      const p = paymentOf(s, a.memberId);
      if (!m || !p || p.status === 'confirmed') return s;
      return {
        ...s,
        payments: s.payments.map((x) =>
          x.memberId === a.memberId ? { ...x, status: 'reported', method: a.method, detail: a.detail, late: false, reason: undefined } : x,
        ),
        ...log(s, `${m.name} reported a ${METHOD_LABEL[a.method].toLowerCase()}. Waiting for ${receiverOf(s)?.name ?? 'the receiver'} to confirm.`),
        toast: `Recorded. Waiting for ${receiverOf(s)?.name ?? 'the receiver'} to confirm.`,
      };
    }
    case 'confirm': {
      const m = memberOf(s, a.memberId);
      const p = paymentOf(s, a.memberId);
      const rcv = receiverOf(s);
      if (!m || !p || p.status !== 'reported') return s;
      const payments = s.payments.map((x) => (x.memberId === a.memberId ? { ...x, status: 'confirmed' as const, confirmedBy: a.by } : x));
      const text =
        a.by === 'receiver'
          ? `${rcv?.name ?? 'The receiver'} confirmed ${m.name}’s payment.`
          : `You confirmed ${m.name}’s payment on ${rcv?.name ?? 'the receiver'}’s behalf. ${rcv?.name ?? 'The receiver'} was told.`;
      const done = payments.every((x) => x.status === 'confirmed');
      return {
        ...s,
        payments,
        ...log(s, done ? `${text} Every payment is in. Round ${s.group.round} is complete.` : text),
        toast: a.by === 'receiver' ? 'Confirmed by the receiver.' : 'Confirmed as admin. The receiver was told.',
      };
    }
    case 'reject': {
      const m = memberOf(s, a.memberId);
      const p = paymentOf(s, a.memberId);
      if (!m || !p || p.status !== 'reported') return s;
      return {
        ...s,
        payments: s.payments.map((x) => (x.memberId === a.memberId ? { ...x, status: 'rejected', reason: a.reason } : x)),
        ...log(s, `${m.name}’s payment was not accepted: ${a.reason}`),
        toast: `${m.name} was asked to pay again.`,
      };
    }
    case 'remind': {
      const ids = a.memberIds.filter((id) => memberOf(s, id)?.status === 'active');
      if (ids.length === 0) return { ...s, toast: 'Nobody to remind. Invited members have not joined yet.' };
      return { ...s, ...log(s, `Reminder sent to ${ids.length} ${ids.length === 1 ? 'member' : 'members'}.`), toast: `Reminder sent to ${ids.length}.` };
    }
    case 'addMember': {
      const name = a.name.trim();
      if (name.length < 2) return { ...s, toast: 'Enter the member’s name.' };
      if (s.members.length >= memberLimit(s.group)) return { ...s, toast: `The circle is full (${memberLimit(s.group)} people). Raise the size in Settings first.` };
      const id = `m${Math.max(0, ...s.members.map((m) => Number(m.id.slice(1)) || 0)) + 1}`;
      const order = Math.max(0, ...s.members.map((m) => m.order)) + 1;
      return {
        ...s,
        members: [...s.members, { id, order, name, phone: a.phone.replace(/\s/g, ''), city: a.city?.trim() || '—', status: 'invited', bankVerified: false }],
        payments: [...s.payments, { memberId: id, status: 'due' }],
        ...log(s, `${name} was invited. They join when they reply YES on WhatsApp.`),
        toast: `Invite sent to ${name}.`,
      };
    }
    case 'resendInvite': {
      const m = memberOf(s, a.memberId);
      if (!m || m.status !== 'invited') return s;
      return { ...s, ...log(s, `Invite sent again to ${m.name}.`), toast: `Invite sent again to ${m.name}.` };
    }
    case 'approveMember': {
      const m = memberOf(s, a.memberId);
      if (!m) return s;
      return { ...s, members: s.members.map((x) => (x.id === m.id ? { ...x, status: 'active' as const, bankVerified: true } : x)), ...log(s, `${m.name} was approved.`), toast: `${m.name} was approved.` };
    }
    case 'setReceiveMode': {
      if (a.mode === s.group.receiveMode) return s;
      const text =
        a.mode === 'collector'
          ? 'Payout mode changed to one named collector. Every member is told before the next round.'
          : 'Payout mode changed to straight to the receiver. Every member is told before the next round.';
      return { ...s, group: { ...s.group, receiveMode: a.mode }, ...log(s, text), toast: 'Saved. Members will be told.' };
    }
    case 'updateCircle': {
      const rights = editRights(s.group);
      const p = a.patch;
      const g = { ...s.group };
      const changes: string[] = [];
      if (p.name !== undefined && rights.name && p.name.trim().length >= 2 && p.name.trim() !== g.name) { g.name = p.name.trim(); changes.push('name'); }
      if (p.maxMembers !== undefined && rights.size && p.maxMembers !== g.maxMembers) {
        const floor = Math.max(3, s.members.length);
        if (p.maxMembers < floor) return { ...s, toast: `The circle already has ${s.members.length} people. Remove someone first, or pick ${floor} or more.` };
        if (p.maxMembers > 100) return { ...s, toast: 'A circle can have up to 100 people.' };
        g.maxMembers = p.maxMembers; changes.push(`size (${p.maxMembers} people)`);
      }
      if (p.graceDays !== undefined && rights.grace && p.graceDays !== g.graceDays && p.graceDays >= 0 && p.graceDays <= 30) { g.graceDays = p.graceDays; changes.push('grace period'); }
      if (p.amount !== undefined && rights.money && p.amount > 0n && p.amount !== g.amount) { g.amount = p.amount; changes.push('contribution'); }
      if (p.frequency !== undefined && rights.schedule && p.frequency !== g.frequency) { g.frequency = p.frequency; changes.push('schedule'); }
      if (p.startISO !== undefined && rights.schedule && /^\d{4}-\d{2}-\d{2}$/.test(p.startISO) && p.startISO !== g.startISO) { g.startISO = p.startISO; changes.push('start date'); }
      if (changes.length === 0) return { ...s, toast: 'Nothing to save.' };
      return { ...s, group: g, ...log(s, `Circle updated: ${changes.join(', ')}.`), toast: 'Saved.' };
    }
    case 'removeMember': {
      const m = memberOf(s, a.memberId);
      if (!m) return s;
      if (m.order <= s.group.round && m.status === 'active') return { ...s, toast: `${m.name} has already had their turn or receives this round, so they cannot be removed now.` };
      const rest = s.members.filter((x) => x.id !== m.id).map((x) => (x.order > m.order ? { ...x, order: x.order - 1 } : x));
      return { ...s, members: rest, payments: s.payments.filter((x) => x.memberId !== m.id), ...log(s, `${m.name} was removed from the circle.`), toast: `${m.name} was removed.` };
    }
    case 'toast':
      return { ...s, toast: a.text };
    case 'dismissToast':
      return { ...s, toast: null };
  }
}

export interface Progress {
  total: number;
  confirmed: number;
  reported: number;
  due: number;
  late: number;
  expected: bigint;
  received: bigint;
}

export function progress(s: AdminState): Progress {
  const count = (st: PayStatus) => s.payments.filter((p) => p.status === st).length;
  const confirmed = count('confirmed');
  const total = s.payments.length;
  return {
    total,
    confirmed,
    reported: count('reported'),
    due: count('due') + count('rejected'),
    late: s.payments.filter((p) => p.late && p.status === 'due').length,
    expected: s.group.amount * BigInt(total),
    received: s.group.amount * BigInt(confirmed),
  };
}

const DATE = new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });
export function roundDate(g: Pick<Group, 'startISO' | 'frequency'>, round: number): string {
  const d = new Date(`${g.startISO}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + (round - 1) * FREQUENCIES[g.frequency].days);
  return DATE.format(d);
}

export function maskPhone(phone: string): string {
  const p = phone.replace(/\s/g, '');
  return p.length <= 7 ? p : `${p.slice(0, 6)}••• ••${p.slice(-3)}`;
}

export type MessageLanguage = 'English' | 'Pidgin';
export function reminderText(opts: { member: string; amount: string; round: number; group: string; due: string; receiver: string; mode: ReceiveMode; language: MessageLanguage }): string {
  const first = opts.member.split(' ')[0];
  const payTo = opts.mode === 'direct' ? opts.receiver : 'the collector';
  if (opts.language === 'Pidgin') {
    return `Hello ${first}, small reminder o: ${opts.amount} for Round ${opts.round} of ${opts.group} dey due ${opts.due}. Pay ${payTo} direct, then reply PAID. Thank you!`;
  }
  return `Hello ${first}, a friendly reminder: ${opts.amount} for Round ${opts.round} of ${opts.group} is due ${opts.due}. Please pay ${payTo} directly, then reply PAID. Thank you!`;
}
