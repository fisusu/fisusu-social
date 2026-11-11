/**
 * Turns the backend's rows into the dashboard's model. Pure, so it is tested without a server.
 *
 * The backend ledger is append-only: every change adds a row that points at the original. The current
 * state of a member's payment for a cycle is the newest row (ids are time-ordered ULIDs), never the
 * row a mutation was called with.
 */
import { CURRENCIES, FREQUENCY_KEYS, type Currency, type Frequency } from '../circle';
import type { ReceiveMode } from '../onboarding';
import type { AdminState, Group, Member, Method, PayStatus, Payment } from '../admin/model';

export interface RawProfile {
  first_name: string;
  last_name?: string | null;
  phone?: string | null;
  city?: string | null;
  location?: string | null;
  has_bank_account?: boolean | null;
}
export interface RawMember {
  id: string;
  user_id: string;
  role: string;
  status: string;
  payout_position?: number | null;
  user_profile?: RawProfile | null;
}
export interface RawGroup {
  id: string;
  name: string;
  status: string;
  currency: string;
  contribution_amount: number;
  contribution_frequency: string;
  custom_interval_days?: number | null;
  receive_mode?: string | null;
  current_cycle: number;
  total_cycles: number;
  start_date?: string | null;
  grace_period_days: number;
  min_members: number;
  max_members?: number;
  whatsapp_connected?: boolean;
  telegram_connected?: boolean;
  invite_code?: string | null;
  members?: RawMember[];
  invitations?: { id: string; invitee_email?: string | null; invitee_phone?: string | null; status: string }[];
}
export interface RawContribution {
  id: string;
  cycle: number;
  status: string;
  amount: number;
  due_date: string;
  payment_method?: string | null;
  admin_override?: boolean | null;
  rejection_reason?: string | null;
  is_adjustment: boolean;
  adjusts_id?: string | null;
  /** A screenshot was sent as proof of this row's payment. */
  has_proof?: boolean | null;
  member: { id: string };
}
export interface RawSlot {
  id: string;
  cycle: number;
  position: number;
  status: string;
  beneficiary: { id: string; user_id: string };
}
export interface RawMessage {
  id: string;
  type: string;
  body?: string | null;
}
export interface RawDashboard {
  Group: RawGroup;
  Contributions: RawContribution[];
  PayoutSchedule: RawSlot[];
  GroupMessages: RawMessage[];
}

/** Newest row per member for one cycle. Ids sort by time, so the biggest id wins even within one second. */
export function currentRows(rows: RawContribution[], cycle: number): Map<string, RawContribution> {
  const out = new Map<string, RawContribution>();
  for (const r of rows) {
    if (r.cycle !== cycle) continue;
    const cur = out.get(r.member.id);
    if (!cur || r.id > cur.id) out.set(r.member.id, r);
  }
  return out;
}

/** The row the backend's mutations expect: the original, not an adjustment. */
function originalRow(rows: RawContribution[], cycle: number, memberId: string): RawContribution | undefined {
  return rows.find((r) => r.cycle === cycle && r.member.id === memberId && !r.is_adjustment);
}

const PAY: Record<string, PayStatus> = { confirmed: 'confirmed', pending_confirmation: 'reported', rejected: 'rejected' };
export const toPayStatus = (s: string): PayStatus => PAY[s] ?? 'due';

function toFrequency(g: Pick<RawGroup, 'contribution_frequency' | 'custom_interval_days'>): Frequency {
  const f = g.contribution_frequency;
  if ((FREQUENCY_KEYS as readonly string[]).includes(f)) return f as Frequency;
  const d = g.custom_interval_days ?? 7;
  return d <= 1 ? 'daily' : d <= 7 ? 'weekly' : d <= 14 ? 'biweekly' : 'monthly';
}

const METHOD: Record<string, Method> = { cash: 'cash', usdt: 'usdt', dollar: 'dollar', bank: 'bank' };

const wholeUnits = (n: number): bigint => BigInt(Math.round(Number(n) || 0));
const dayOf = (s?: string | null): string => (s ?? '').slice(0, 10);

function personName(p?: RawProfile | null): string {
  if (!p?.first_name) return 'Member';
  const last = p.last_name?.trim();
  return last ? `${p.first_name} ${last.charAt(0).toUpperCase()}.` : p.first_name;
}

export interface Me {
  memberId?: string;
  userId: string;
  isAdmin: boolean;
  isReceiver: boolean;
}

export function toAdminState(raw: RawDashboard, meUserId: string, now: Date = new Date()): { state: AdminState; me: Me } {
  const g = raw.Group;
  const cycle = Math.max(1, g.current_cycle || 1);
  const rows = currentRows(raw.Contributions, cycle);
  const slotOf = new Map(raw.PayoutSchedule.map((s) => [s.beneficiary.id, s]));

  const people = (g.members ?? []).filter((m) => !['left', 'removed', 'declined', 'departed'].includes(m.status));
  const ranked = people
    .map((m, i) => ({ m, order: slotOf.get(m.id)?.position ?? m.payout_position ?? 1000 + i }))
    .sort((a, b) => a.order - b.order);

  const members: Member[] = ranked.map(({ m, order }, i) => ({
    id: m.id,
    userId: m.user_id,
    name: personName(m.user_profile),
    phone: m.user_profile?.phone ?? '',
    city: m.user_profile?.city || m.user_profile?.location || '—',
    status: m.status === 'active' ? 'active' : 'invited',
    apiStatus: m.status,
    order: order >= 1000 ? i + 1 : order,
    bankVerified: m.user_profile?.has_bank_account === true,
  }));

  // People who were invited but have not accepted yet appear as invited members.
  const open = (g.invitations ?? []).filter((v) => v.status === 'pending');
  open.forEach((v, i) =>
    members.push({
      id: `invite-${v.id}`,
      name: v.invitee_phone || v.invitee_email || 'Invited',
      phone: v.invitee_phone ?? '',
      city: '—',
      status: 'invited',
      apiStatus: 'invited',
      invitation: true,
      order: members.length + i + 1,
      bankVerified: false,
    }),
  );

  const grace = g.grace_period_days ?? 0;
  const payments: Payment[] = members
    .filter((m) => !m.invitation && g.status !== 'forming' && g.status !== 'ready')
    // The person receiving this round has nothing to pay in it (the backend marks their row 'own_turn').
    .filter((m) => rows.get(m.id)?.status !== 'own_turn')
    .map((m) => {
      const row = rows.get(m.id);
      const status = row ? toPayStatus(row.status) : 'due';
      const due = row?.due_date ? new Date(`${dayOf(row.due_date)}T23:59:59Z`) : null;
      const pastGrace = due ? now.getTime() > due.getTime() + grace * 86_400_000 : false;
      return {
        memberId: m.id,
        status,
        method: row?.payment_method ? METHOD[row.payment_method] : undefined,
        late: status === 'due' && (row?.status === 'late' || pastGrace),
        confirmedBy: status === 'confirmed' ? (row?.admin_override ? 'admin' : 'receiver') : undefined,
        reason: status === 'rejected' ? (row?.rejection_reason ?? undefined) : undefined,
        ref: originalRow(raw.Contributions, cycle, m.id)?.id ?? row?.id,
        // The picture hangs on the "says they paid" row, which a later confirmation does not replace.
        proofRef: raw.Contributions.find((c) => c.cycle === cycle && c.member.id === m.id && c.has_proof)?.id,
      } satisfies Payment;
    });

  const currency: Currency = (CURRENCIES as readonly string[]).includes(g.currency) ? (g.currency as Currency) : 'NGN';
  const receiveMode: ReceiveMode = g.receive_mode === 'collector' ? 'collector' : 'direct';
  const group: Group = {
    id: g.id,
    name: g.name,
    status: g.status,
    currency,
    amount: wholeUnits(g.contribution_amount),
    frequency: toFrequency(g),
    startISO: dayOf(g.start_date) || now.toISOString().slice(0, 10),
    round: cycle,
    receiveMode,
    graceDays: grace,
    totalCycles: g.total_cycles || undefined,
    inviteCode: g.invite_code ?? undefined,
    minMembers: g.min_members,
    maxMembers: g.max_members,
    whatsappConnected: g.whatsapp_connected === true,
    telegramConnected: g.telegram_connected === true,
  };

  const receiverSlot = raw.PayoutSchedule.find((s) => s.cycle === cycle);
  const meMember = (g.members ?? []).find((m) => m.user_id === meUserId);
  const activity = raw.GroupMessages.filter((x) => x.type === 'activity' && x.body).map((x, i) => ({ id: raw.GroupMessages.length - i, text: x.body as string }));

  return {
    state: { group, members, payments, activity, nextId: raw.GroupMessages.length + 1, toast: null },
    me: {
      memberId: meMember?.id,
      userId: meUserId,
      isAdmin: meMember?.role === 'admin',
      isReceiver: !!receiverSlot && receiverSlot.beneficiary.user_id === meUserId,
    },
  };
}
