/**
 * What the bot needs from the Fisusu backend. The real implementation needs a service identity on the backend
 * (a token for the bot, and endpoints that act for a person identified by phone number). Until that exists the
 * bot runs with UnavailableBackend and says so honestly instead of pretending.
 */
export type Result<T = object> = ({ ok: true } & T) | { ok: false; reason: string };
export type Said = Result<{ text: string }>;

export interface BackendPort {
  /** Connect a WhatsApp group to a circle using the invite code shown in the dashboard. */
  connectGroup(i: { code: string; waGroupId: string; adminWaId: string; adminPhone?: string }): Promise<Result<{ groupId: string; name: string }>>;
  /** A member said YES in the connected group. */
  join(i: { groupId: string; waId: string; phone?: string; name?: string }): Promise<Result>;
  reportPaid(i: { waId: string; phone?: string }): Promise<Said>;
  confirmReceived(i: { waId: string; phone?: string }): Promise<Said>;
  summary(i: { waId: string; phone?: string; what: 'balance' | 'turn' | 'status' }): Promise<Said>;
}

/** Used when no backend is connected. Everything fails clearly. */
export class UnavailableBackend implements BackendPort {
  private no = async (): Promise<{ ok: false; reason: string }> => ({ ok: false, reason: 'unavailable' });
  connectGroup = this.no;
  join = this.no;
  reportPaid = this.no;
  confirmReceived = this.no;
  summary = this.no;
}

/** Development and tests only: a tiny in-memory circle so the WhatsApp side can be tried end to end. */
export class MemoryBackend implements BackendPort {
  readonly codes = new Map<string, { groupId: string; name: string; adminPhone: string }>();
  readonly members = new Map<string, { name: string; owes: number; receiving: boolean }>();
  readonly joined: string[] = [];
  readonly paid: string[] = [];
  readonly confirmed: string[] = [];

  async connectGroup(i: { code: string; adminPhone?: string }) {
    const g = this.codes.get(i.code);
    if (!g) return { ok: false as const, reason: 'unknown_code' };
    if (g.adminPhone && i.adminPhone && g.adminPhone !== i.adminPhone) return { ok: false as const, reason: 'not_admin' };
    return { ok: true as const, groupId: g.groupId, name: g.name };
  }
  async join(i: { waId: string }) {
    this.joined.push(i.waId);
    return { ok: true as const };
  }
  async reportPaid(i: { phone?: string }) {
    const m = i.phone ? this.members.get(i.phone) : undefined;
    if (!m) return { ok: false as const, reason: 'unknown_person' };
    if (m.owes === 0) return { ok: false as const, reason: 'nothing_due' };
    this.paid.push(i.phone!);
    return { ok: true as const, text: 'Thanks. I have told the person receiving this round. They will confirm when it arrives.' };
  }
  async confirmReceived(i: { phone?: string }) {
    const m = i.phone ? this.members.get(i.phone) : undefined;
    if (!m) return { ok: false as const, reason: 'unknown_person' };
    if (!m.receiving) return { ok: false as const, reason: 'not_receiver' };
    this.confirmed.push(i.phone!);
    return { ok: true as const, text: 'Recorded. Thank you for confirming.' };
  }
  async summary(i: { phone?: string; what: 'balance' | 'turn' | 'status' }) {
    const m = i.phone ? this.members.get(i.phone) : undefined;
    if (!m) return { ok: false as const, reason: 'unknown_person' };
    return { ok: true as const, text: i.what === 'balance' ? `You owe ₦${m.owes.toLocaleString('en-NG')} this round.` : i.what === 'turn' ? 'Your turn is in round 3.' : '7 of 10 have paid.' };
  }
}
