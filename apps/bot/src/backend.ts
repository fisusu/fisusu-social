/**
 * What the bot needs from the Fisusu backend. The real implementation needs a service identity on the backend
 * (a token for the bot, and endpoints that act for a person identified by phone number). Until that exists the
 * bot runs with UnavailableBackend and says so honestly instead of pretending.
 */
export type Result<T = object> = ({ ok: true } & T) | { ok: false; reason: string; /** A circle's name, when the refusal is about one. */ name?: string };
export type Said = Result<{ text: string }>;

/** The questions the bot can answer about a circle. */
export type Question = 'balance' | 'turn' | 'status' | 'next' | 'history' | 'schedule' | 'circle' | 'paidme' | 'owing';

export interface BackendPort {
  /** Connect a WhatsApp group to a circle using the invite code shown in the dashboard. */
  connectGroup(i: { code: string; waGroupId: string; adminWaId: string; adminPhone?: string }): Promise<Result<{ groupId: string; name: string }>>;
  /** A member said YES in the connected group. */
  join(i: { groupId: string; waId: string; phone?: string; name?: string }): Promise<Result>;
  /** Someone sends JOIN <code> privately, from an invite link: they ask to join that circle. The admin still approves. */
  joinByCode(i: { code: string; waId: string; phone?: string; name?: string }): Promise<Result<{ name: string }>>;
  reportPaid(i: { waId: string; phone?: string; pick?: number; in?: string }): Promise<Said>;
  confirmReceived(i: { waId: string; phone?: string; from?: string; in?: string }): Promise<Said>;
  /** Which extra channels the platform owner has set up (today: the Telegram bot's token). */
  channelConfig(): Promise<Result<{ telegram: { token: string; username: string | null } | null }>>;
  /** A one-time link to choose a new dashboard password, for the phone on the account. */
  passwordLink(i: { waId: string; phone?: string }): Promise<Said>;
  /** Saves where this person wants to be paid. */
  saveBank(i: { waId: string; phone?: string; bank: string; number: string; name: string }): Promise<Said>;
  /** A screenshot sent as proof of the payment this person last said they made (`in`: the circle whose group it was posted in). */
  proof(i: { waId: string; phone?: string; in?: string; mimetype: string; data: string }): Promise<Said>;
  /** Whose account is this number? The bank and the name on it, when the lookup service is set up and finds it. */
  bankLookup(i: { waId: string; phone?: string; number: string }): Promise<Result<{ matches: { bank: string; name: string }[] }>>;
  /** Where to pay this round: the receiver's details, shown only to someone who owes a payment. */
  payInfo(i: { waId: string; phone?: string }): Promise<Said>;
  /** The circle's rules, for someone the admin has approved. */
  rules(i: { waId: string; phone?: string }): Promise<Said>;
  /** "VERIFY 123456": the sender proves they own the number an account asked to switch to. */
  verify(i: { waId: string; phone?: string; code: string }): Promise<Said>;
  /** They accept the rules (AGREE) and become a member of the circle. */
  agree(i: { waId: string; phone?: string; pick?: number }): Promise<Said>;
  summary(i: { waId: string; phone?: string; what: Question; in?: string }): Promise<Said>;
}

/** Used when no backend is connected. Everything fails clearly. */
export class UnavailableBackend implements BackendPort {
  private no = async (): Promise<{ ok: false; reason: string }> => ({ ok: false, reason: 'unavailable' });
  connectGroup = this.no;
  join = this.no;
  joinByCode = this.no;
  reportPaid = this.no;
  confirmReceived = this.no;
  rules = this.no;
  verify = this.no;
  channelConfig = this.no;
  saveBank = this.no;
  proof = this.no;
  bankLookup = async () => ({ ok: false as const, reason: 'lookup_off' });
  payInfo = this.no;
  passwordLink = this.no;
  agree = this.no;
  summary = this.no;
}

/** Development and tests only: a tiny in-memory circle so the WhatsApp side can be tried end to end. */
export class MemoryBackend implements BackendPort {
  readonly codes = new Map<string, { groupId: string; name: string; adminPhone: string }>();
  readonly members = new Map<string, { name: string; owes: number; receiving: boolean }>();
  readonly joined: string[] = [];
  readonly paid: string[] = [];
  readonly confirmed: string[] = [];

  async connectGroup(i: { code: string; adminPhone?: string }): Promise<Result<{ groupId: string; name: string }>> {
    const g = this.codes.get(i.code);
    if (!g) return { ok: false as const, reason: 'unknown_code' };
    if (g.adminPhone && i.adminPhone && g.adminPhone !== i.adminPhone) return { ok: false as const, reason: 'not_admin' };
    return { ok: true as const, groupId: g.groupId, name: g.name };
  }
  async join(i: { waId: string }) {
    this.joined.push(i.waId);
    return { ok: true as const };
  }
  async joinByCode(i: { code: string; phone?: string }) {
    const g = this.codes.get(i.code);
    if (!g) return { ok: false as const, reason: 'unknown_code' };
    if (!i.phone) return { ok: false as const, reason: 'phone_hidden' };
    this.joined.push(i.phone);
    return { ok: true as const, name: g.name };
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
  async rules(i: { phone?: string }) {
    return i.phone && this.members.has(i.phone) ? { ok: true as const, text: 'Rules.' } : { ok: false as const, reason: 'unknown_person' };
  }
  async agree(i: { phone?: string }) {
    return i.phone && this.members.has(i.phone) ? { ok: true as const, text: 'You have joined.' } : { ok: false as const, reason: 'unknown_person' };
  }
  async verify(i: { phone?: string; code: string }) {
    return i.code === '123456' && i.phone ? { ok: true as const, text: 'Done.' } : { ok: false as const, reason: 'wrong_code' };
  }
  telegram: { token: string; username: string | null } | null = null;
  async channelConfig(): Promise<Result<{ telegram: { token: string; username: string | null } | null }>> {
    return { ok: true, telegram: this.telegram };
  }
  async passwordLink(i: { phone?: string }): Promise<Said> {
    return i.phone && this.members.has(i.phone) ? { ok: true, text: 'Here is your link: https://app.example.test/admin/reset?code=abc' } : { ok: false, reason: 'no_account' };
  }
  readonly banks = new Map<string, { bank: string; number: string; name: string }>();
  readonly proofs: { phone: string; in?: string; mimetype: string; bytes: number }[] = [];
  async proof(i: { phone?: string; in?: string; mimetype: string; data: string }) {
    if (!i.phone || !this.paid.includes(i.phone)) return { ok: false as const, reason: 'nothing_to_prove' };
    this.proofs.push({ phone: i.phone, in: i.in, mimetype: i.mimetype, bytes: Buffer.from(i.data, 'base64').length });
    return { ok: true as const, text: 'Got it. Your screenshot is attached to your payment.' };
  }
  /** Accounts the pretend lookup service knows, by number. Empty means the lookup is off. */
  readonly lookups = new Map<string, { bank: string; name: string }[]>();
  async bankLookup(i: { phone?: string; number: string }) {
    if (!i.phone || !this.members.has(i.phone)) return { ok: false as const, reason: i.phone ? 'unknown_person' : 'phone_hidden' }; // like the real one: known people only
    const m = this.lookups.get(i.number);
    return m ? { ok: true as const, matches: m } : { ok: false as const, reason: this.lookups.size ? 'not_found' : 'lookup_off' };
  }
  async saveBank(i: { phone?: string; bank: string; number: string; name: string }) {
    if (!i.phone || !this.members.has(i.phone)) return { ok: false as const, reason: 'unknown_person' };
    this.banks.set(i.phone, { bank: i.bank, number: i.number, name: i.name });
    return { ok: true as const, text: `Saved. ${i.bank}, account ending ${i.number.slice(-4)}.` };
  }
  async payInfo(i: { phone?: string }) {
    const m = i.phone ? this.members.get(i.phone) : undefined;
    if (!m) return { ok: false as const, reason: 'unknown_person' };
    return m.owes === 0 ? { ok: false as const, reason: 'nothing_due' } : { ok: true as const, text: 'Pay ₦20,000 to Folake: GTBank 0123456789.' };
  }
  async summary(i: { phone?: string; what: Question }) {
    const m = i.phone ? this.members.get(i.phone) : undefined;
    if (!m) return { ok: false as const, reason: 'unknown_person' };
    return { ok: true as const, text: i.what === 'balance' ? `You owe ₦${m.owes.toLocaleString('en-NG')} this round.` : i.what === 'turn' ? 'Your turn is in round 3.' : '7 of 10 have paid.' };
  }
}

/**
 * The real backend: the Fisusu API's /bot/* endpoints, called with the bot's service token. The backend finds the
 * person by phone number and applies the same rules as the dashboard. Nothing is retried: a payment is never
 * recorded twice, and a failure is reported honestly so the person can try again.
 */
export class HttpBackend implements BackendPort {
  constructor(
    private readonly base: string,
    private readonly token: string,
    private readonly timeoutMs = 10_000,
    private readonly fetchFn: typeof fetch = fetch,
    private readonly log: (line: string) => void = (l) => console.error(l),
  ) {}

  private async call<T extends object>(path: string, body: Record<string, unknown>): Promise<Result<T>> {
    try {
      const res = await this.fetchFn(new URL(`/bot/${path}`, this.base), {
        method: 'POST',
        headers: { 'content-type': 'application/json', accept: 'application/json', authorization: `Bearer ${this.token}` },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(this.timeoutMs),
      });
      if (res.status === 401) {
        this.log('ALERT the backend rejected the bot service token (BOT_SERVICE_TOKEN); the bot cannot act until it matches');
        return { ok: false, reason: 'unavailable' };
      }
      const json = (await res.json()) as Result<T>;
      if (typeof json !== 'object' || json === null || typeof (json as { ok?: unknown }).ok !== 'boolean') return { ok: false, reason: 'unavailable' };
      return json;
    } catch (e) {
      this.log(`backend call ${path} failed: ${e instanceof Error ? e.message : 'error'}`);
      return { ok: false, reason: 'unavailable' };
    }
  }

  /** WhatsApp sometimes hides numbers; without one nobody can be identified, so do not ask the backend. */
  private needPhone<T>(phone: string | undefined, then: (p: string) => Promise<Result<T & object>>): Promise<Result<T & object>> {
    return phone ? then(phone) : Promise.resolve({ ok: false, reason: 'phone_hidden' });
  }

  connectGroup = (i: { code: string; waGroupId: string; adminWaId: string; adminPhone?: string }) =>
    this.call<{ groupId: string; name: string }>('connect', { code: i.code, wa_group_id: i.waGroupId, admin_phone: i.adminPhone ?? null });
  join = (i: { groupId: string; waId: string; phone?: string; name?: string }) =>
    this.call('join', { group_id: i.groupId, phone: i.phone ?? null, name: i.name ?? null });
  joinByCode = (i: { code: string; waId: string; phone?: string; name?: string }) =>
    this.needPhone(i.phone, (phone) => this.call<{ name: string }>('join', { code: i.code, phone, name: i.name ?? null }));
  reportPaid = (i: { waId: string; phone?: string; pick?: number; in?: string }) => this.needPhone(i.phone, (phone) => this.call<{ text: string }>('paid', { phone, pick: i.pick ?? null, in: i.in ?? null }));
  confirmReceived = (i: { waId: string; phone?: string; from?: string; in?: string }) =>
    this.needPhone(i.phone, (phone) => this.call<{ text: string }>('received', { phone, from: i.from ?? null, in: i.in ?? null }));
  rules = (i: { waId: string; phone?: string }) => this.needPhone(i.phone, (phone) => this.call<{ text: string }>('rules', { phone }));
  verify = (i: { waId: string; phone?: string; code: string }) =>
    this.needPhone(i.phone, (phone) => this.call<{ text: string }>('verify', { phone, code: i.code }));
  channelConfig = () => this.call<{ telegram: { token: string; username: string | null } | null }>('config', {});
  saveBank = (i: { waId: string; phone?: string; bank: string; number: string; name: string }) =>
    this.needPhone(i.phone, (phone) => this.call<{ text: string }>('bank', { phone, bank_name: i.bank, account_number: i.number, account_name: i.name }));
  passwordLink = (i: { waId: string; phone?: string }) => this.needPhone(i.phone, (phone) => this.call<{ text: string }>('password-link', { phone }));
  proof = (i: { waId: string; phone?: string; in?: string; mimetype: string; data: string }) =>
    this.needPhone(i.phone, (phone) => this.call<{ text: string }>('proof', { phone, in: i.in ?? null, mimetype: i.mimetype, data: i.data }));
  bankLookup = (i: { waId: string; phone?: string; number: string }) =>
    this.needPhone(i.phone, (phone) => this.call<{ matches: { bank: string; name: string }[] }>('bank-lookup', { phone, account_number: i.number }));
  payInfo = (i: { waId: string; phone?: string }) => this.needPhone(i.phone, (phone) => this.call<{ text: string }>('pay', { phone }));
  agree = (i: { waId: string; phone?: string; pick?: number }) => this.needPhone(i.phone, (phone) => this.call<{ text: string }>('agree', { phone, pick: i.pick ?? null }));
  summary = (i: { waId: string; phone?: string; what: Question; in?: string }) =>
    this.needPhone(i.phone, (phone) => this.call<{ text: string }>('summary', { phone, what: i.what, in: i.in ?? null }));
}
