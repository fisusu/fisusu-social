'use client';

import { Users } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useAuth } from '@/components/admin/auth';
import { useAdmin } from '@/components/admin/store';
import { Button, Callout, Card, CopyField, Field, Input, PageHeader, Select, SideNote } from '@/components/ui';
import { op } from '@/lib/api/client';
import { editRights, memberLimit, type CirclePatch } from '@/lib/admin/model';
import { formatMoney, FREQUENCIES, type Frequency } from '@/lib/circle';
import type { ReceiveMode } from '@/lib/onboarding';
import { Ticket } from 'lucide-react';

const modes: { value: ReceiveMode; title: string; body: string }[] = [
  { value: 'direct', title: 'Straight to the person whose turn it is', body: 'Recommended. Members pay the receiver’s own account. You never receive the money.' },
  { value: 'collector', title: 'Through one named collector', body: 'One person collects and passes the pot on. Every member is told before the next round.' },
];

interface Change { phone: string; code: string; expires_at: string; bot_phone: string | null }

/** Connected mode: the number the account (and the WhatsApp bot) knows you by, changed by proving the new number. */
function YourNumber() {
  const [current, setCurrent] = useState<string | null | undefined>(undefined);
  const [phone, setPhone] = useState('');
  const [change, setChange] = useState<Change | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const valid = /^\+?[1-9][0-9]{7,14}$/.test(phone.replace(/[\s\-()]/g, ''));

  const load = async () => {
    try {
      const r = await op<{ Me: { phone_number?: string | null } }>('Me');
      setCurrent(r.Me.phone_number ?? null);
      return r.Me.phone_number ?? null;
    } catch {
      return undefined;
    }
  };
  useEffect(() => { void load(); }, []);

  // While a code is waiting, look for the change every few seconds until it happens or the code runs out.
  useEffect(() => {
    if (!change) return;
    const until = new Date(change.expires_at).getTime();
    const t = setInterval(async () => {
      if (Date.now() > until) { clearInterval(t); setChange(null); setError('The code ran out. Start again.'); return; }
      const now = await load();
      if (now === change.phone) { clearInterval(t); setChange(null); setPhone(''); setDone(true); }
    }, 3000);
    return () => clearInterval(t);
  }, [change]); // eslint-disable-line react-hooks/exhaustive-deps

  const start = async () => {
    setBusy(true); setError(''); setDone(false);
    try {
      const r = await op<{ RequestPhoneChange: Change }>('RequestPhoneChange', { phone: phone.replace(/[\s\-()]/g, '').replace(/^(?!\+)/, '+') });
      setChange(r.RequestPhoneChange);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not start the change. Try again.');
    } finally {
      setBusy(false);
    }
  };
  const mask = (p: string) => (p.length <= 7 ? p : `${p.slice(0, 6)}••• ••${p.slice(-3)}`);

  return (
    <Card>
      <h3 className="type-h3">Your WhatsApp number</h3>
      <p className="type-desc mt-1">
        {current === undefined ? 'Loading…' : current ? <>Fisusu knows you as <span className="tabular-nums font-medium text-ink-strong">{mask(current)}</span>. The WhatsApp bot uses this to know who is writing.</> : 'No number on this account yet.'}
      </p>
      {done ? <p className="type-cell mt-3 font-medium text-brand-ink" role="status">Done. Your number is now {current ? mask(current) : 'updated'}.</p> : null}
      {change ? (
        <div className="mt-4 rounded-lg border border-line bg-canvas p-4" role="status">
          <p className="type-cell font-medium text-ink-strong">Now prove it is yours</p>
          <p className="type-desc mt-1">From the phone with <span className="tabular-nums">{mask(change.phone)}</span>, send this message to the Fisusu WhatsApp number{change.bot_phone ? <> (<a className="underline underline-offset-2" href={`https://wa.me/${change.bot_phone}?text=VERIFY%20${change.code}`}>open WhatsApp</a>)</> : ''}:</p>
          <p className="type-code mt-3 inline-block rounded-md border border-line bg-surface px-3 py-2 text-lg tracking-widest">VERIFY {change.code}</p>
          <p className="type-small mt-3">It works once and runs out in 15 minutes. This page updates by itself when the bot has seen it.</p>
          <div className="mt-3"><Button onClick={() => { setChange(null); }}>Cancel</Button></div>
        </div>
      ) : (
        <form className="mt-4 grid gap-4 md:grid-cols-[1fr_auto] md:items-end" onSubmit={(e) => { e.preventDefault(); if (valid && !busy) void start(); }}>
          <Field label="New number" htmlFor="ph-new" hint={error || (phone && !valid ? 'Enter it with the country code, for example +234 801 234 5678.' : 'You will send a code to the Fisusu WhatsApp number from this phone.')}>
            <Input id="ph-new" type="tel" inputMode="tel" autoComplete="off" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+234 801 234 5678" />
          </Field>
          <Button type="submit" variant="primary" disabled={!valid || busy}>Change number</Button>
        </form>
      )}
    </Card>
  );
}

/** Connected mode: change your own password. Changing it signs every device out, including this one. */
interface Bank { bank_name?: string | null; account_number?: string | null; account_name?: string | null }

/** Connected mode: where this person wants to be paid. One account, used in every circle they are in. */
function YourBank() {
  const { api } = useAdmin();
  const [saved, setSaved] = useState<Bank | null | undefined>(undefined);
  const [bank, setBank] = useState('');
  const [number, setNumber] = useState('');
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    op<{ MyProfile: Bank | null }>('MyBank')
      .then((r) => {
        const b = r.MyProfile?.account_number ? r.MyProfile : null;
        setSaved(b);
        if (b) { setBank(b.bank_name ?? ''); setNumber(b.account_number ?? ''); setName(b.account_name ?? ''); }
      })
      .catch(() => setSaved(null));
  }, []);

  const digits = number.replace(/\D/g, '');
  const ready = bank.trim().length >= 2 && digits.length === 10 && name.trim().length >= 2;
  const changed = !saved || bank.trim() !== (saved.bank_name ?? '') || digits !== (saved.account_number ?? '') || name.trim() !== (saved.account_name ?? '');
  return (
    <div id="bank" className="scroll-mt-24"><Card>
      <h3 className="type-h3">Your bank account</h3>
      <p className="type-desc mt-1">
        {saved === undefined ? 'Loading…' : saved ? `Saved: ${saved.bank_name ?? 'Bank'}, account ending ${(saved.account_number ?? '').slice(-4)}.` : 'Not added yet. Without it, people cannot see where to pay you when it is your turn.'}
        {' '}It is shown only to the people who have to pay you, when they send PAY to the Fisusu bot. The same account is used in every circle you are in.
      </p>
      <form
        className="mt-4 grid gap-4 md:grid-cols-3"
        onSubmit={async (e) => {
          e.preventDefault();
          if (!ready || busy) return;
          setBusy(true); setNote(null);
          try {
            const r = await op<{ SaveMyBank: Bank }>('SaveMyBank', { bank: bank.trim(), number: digits, name: name.trim() });
            setSaved(r.SaveMyBank);
            setNote({ ok: true, text: 'Saved.' });
            void api?.refresh();
          } catch (err) {
            setNote({ ok: false, text: err instanceof Error && err.message ? err.message : 'Could not save it. Try again.' });
          }
          setBusy(false);
        }}
      >
        <Field label="Bank" htmlFor="bank-name"><Input id="bank-name" placeholder="GTBank" autoComplete="off" value={bank} onChange={(e) => setBank(e.target.value)} /></Field>
        <Field label="Account number" htmlFor="bank-number" hint={number && digits.length !== 10 ? 'A Nigerian account number has 10 digits.' : undefined}><Input id="bank-number" inputMode="numeric" placeholder="0123456789" autoComplete="off" value={number} onChange={(e) => setNumber(e.target.value)} /></Field>
        <Field label="Name on the account" htmlFor="bank-holder"><Input id="bank-holder" placeholder="Folake Okoro" autoComplete="off" value={name} onChange={(e) => setName(e.target.value)} /></Field>
        <div className="md:col-span-3"><Button type="submit" variant="primary" disabled={!ready || !changed || busy}>{saved ? 'Save changes' : 'Save bank account'}</Button></div>
      </form>
      {note ? <p role="status" className={note.ok ? 'type-desc mt-3 !text-brand-ink' : 'type-desc mt-3 !text-test-fg'}>{note.text}</p> : null}
    </Card></div>
  );
}

function YourPassword() {
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null);
  const ready = current.length > 0 && next.length >= 8 && next !== current;
  return (
    <Card>
      <h3 className="type-h3">Your password</h3>
      <p className="type-desc mt-1">Changing it signs you out everywhere, so you will sign in again with the new one. Forgot it? Send RESET PASSWORD to the Fisusu number from your phone.</p>
      <form
        className="mt-4 grid gap-4 md:grid-cols-[1fr_1fr_auto] md:items-end"
        onSubmit={async (e) => {
          e.preventDefault();
          if (!ready || busy) return;
          setBusy(true); setNote(null);
          try {
            await op('ChangePassword', { input: { current_password: current, new_password: next } });
            setNote({ ok: true, text: 'Password changed. Taking you to sign in…' });
            setTimeout(() => window.location.assign('/admin/sign-in'), 1500);
          } catch (err) {
            const m = err instanceof Error ? err.message : '';
            setNote({ ok: false, text: /incorrect/i.test(m) ? 'Your current password is not right.' : m || 'Could not change it. Try again.' });
            setBusy(false);
          }
        }}
      >
        <Field label="Current password" htmlFor="pw-current"><Input id="pw-current" type="password" autoComplete="current-password" value={current} onChange={(e) => setCurrent(e.target.value)} /></Field>
        <Field label="New password" htmlFor="pw-new" hint={next && next.length < 8 ? 'At least 8 characters.' : undefined}><Input id="pw-new" type="password" autoComplete="new-password" value={next} onChange={(e) => setNext(e.target.value)} /></Field>
        <Button type="submit" variant="primary" disabled={!ready || busy}>Change password</Button>
      </form>
      {note ? <p role="status" className={note.ok ? 'type-desc mt-3 !text-brand-ink' : 'type-desc mt-3 !text-test-fg'}>{note.text}</p> : null}
    </Card>
  );
}

const EDIT_FREQUENCIES: Frequency[] = ['weekly', 'biweekly', 'monthly'];

function CircleDetails() {
  const { state, dispatch, api } = useAdmin();
  const auth = useAuth();
  const g = state.group;
  const rights = editRights(g);
  const limit = memberLimit(g);
  const [name, setName] = useState(g.name);
  const [size, setSize] = useState(String(limit));
  const [grace, setGrace] = useState(String(g.graceDays));
  const [amount, setAmount] = useState(String(g.amount));
  const [freq, setFreq] = useState<Frequency>(g.frequency);
  const [start, setStart] = useState(g.startISO);
  // Show what the backend now says after a save or a reload.
  useEffect(() => {
    setName(g.name); setSize(String(memberLimit(g))); setGrace(String(g.graceDays)); setAmount(String(g.amount)); setFreq(g.frequency); setStart(g.startISO);
  }, [g.name, g.maxMembers, g.graceDays, g.amount, g.frequency, g.startISO]); // eslint-disable-line react-hooks/exhaustive-deps

  const n = Number(size);
  const sizeOk = Number.isInteger(n) && n >= Math.max(3, state.members.length) && n <= 100;
  const graceOk = /^\d+$/.test(grace) && Number(grace) <= 30;
  const amountOk = /^[1-9]\d*$/.test(amount);
  const nameOk = name.trim().length >= 2;
  const valid = nameOk && sizeOk && graceOk && (!rights.money || amountOk) && (!rights.schedule || /^\d{4}-\d{2}-\d{2}$/.test(start));
  const anyEditable = rights.name || rights.size;
  const patch = (): CirclePatch => ({
    name, maxMembers: n, graceDays: Number(grace),
    ...(rights.money ? { amount: BigInt(amount) } : {}),
    ...(rights.schedule ? { frequency: freq, startISO: start } : {}),
  });

  return (
    <Card>
      <h3 className="type-h3">Circle details</h3>
      <p className="type-desc mt-1">{state.members.length} of {limit} places filled{rights.size ? '. Raise the number to make room for more people.' : '.'}</p>
      <form
        className="mt-4 grid gap-4 md:grid-cols-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (!valid) return;
          void auth.guard('settings.manage', 'Change the circle', () => dispatch({ type: 'updateCircle', patch: patch() }));
        }}
      >
        <Field label="Circle name" htmlFor="c-name"><Input id="c-name" value={name} onChange={(e) => setName(e.target.value)} disabled={!rights.name} maxLength={60} /></Field>
        <Field label="Number of people" htmlFor="c-size" hint={!sizeOk && size ? `Between ${Math.max(3, state.members.length)} and 100.` : rights.size ? `Currently ${state.members.length} in the circle.` : undefined}>
          <Input id="c-size" inputMode="numeric" value={size} onChange={(e) => setSize(e.target.value.replace(/\D/g, ''))} disabled={!rights.size} />
        </Field>
        <Field label={`Contribution (${g.currency})`} htmlFor="c-amount"><Input id="c-amount" inputMode="numeric" value={amount} onChange={(e) => setAmount(e.target.value.replace(/\D/g, ''))} disabled={!rights.money} /></Field>
        <Field label="How often" htmlFor="c-freq">
          <Select id="c-freq" className="!w-full" value={freq} onChange={(e) => setFreq(e.target.value as Frequency)} disabled={!rights.schedule}>
            {(EDIT_FREQUENCIES.includes(g.frequency) ? EDIT_FREQUENCIES : [g.frequency, ...EDIT_FREQUENCIES]).map((f) => <option key={f} value={f}>{FREQUENCIES[f].label}</option>)}
          </Select>
        </Field>
        <Field label="First round date" htmlFor="c-start"><Input id="c-start" type="date" value={start} onChange={(e) => setStart(e.target.value)} disabled={!rights.schedule} /></Field>
        <Field label="Grace period (days)" htmlFor="c-grace" hint={!graceOk && grace ? 'Between 0 and 30 days.' : undefined}>
          <Input id="c-grace" inputMode="numeric" value={grace} onChange={(e) => setGrace(e.target.value.replace(/\D/g, ''))} disabled={!rights.grace} />
        </Field>
        <div className="md:col-span-2">
          <Button type="submit" variant="primary" disabled={!anyEditable || !valid || !!api?.busy || !auth.can('settings.manage')}>Save changes</Button>
        </div>
      </form>
      <p className="type-small mt-4">
        {!rights.money
          ? 'The contribution and the schedule are fixed while a circle is running, because every member agreed to them. Changing them needs every member to consent.'
          : 'You can change anything until the circle starts. Once it is running, the contribution and schedule are fixed.'}
      </p>
    </Card>
  );
}

export default function Settings() {
  const { state, dispatch, api } = useAdmin();
  const auth = useAuth();
  const g = state.group;
  const rules: [string, string][] = [
    ['Contribution', `${formatMoney(g.amount, g.currency)} from each member`],
    ['How often', FREQUENCIES[g.frequency].label],
    ['Members', `${state.members.length} of ${memberLimit(g)}`],
    ['Group currency', g.currency === 'NGN' ? 'Naira (₦)' : 'US dollars ($)'],
    ['Grace period', `${g.graceDays} days before a payment counts as late`],
    ['Reminders', 'Up to 3 per round, in the member’s language'],
  ];

  return (
    <>
      <PageHeader title="Settings" subtitle={g.name} />
      <div className="flex flex-col gap-6 lg:flex-row lg:items-start">
        <div className="min-w-0 flex-1 space-y-6">
          <h2 className="type-h2">Payouts</h2>
          <Card>
            <h3 className="type-h3">Who receives each round’s money?</h3>
            <div className="mt-4 space-y-3" role="radiogroup" aria-label="Payout mode">
              {modes.map((m) => (
                <label key={m.value} className="block cursor-pointer">
                  <input type="radio" name="mode" className="peer sr-only" checked={g.receiveMode === m.value} disabled={!auth.can('settings.manage')} onChange={() => void auth.guard('settings.manage', 'Change who receives the money', () => dispatch({ type: 'setReceiveMode', mode: m.value }))} />
                  <span className="block rounded-lg border border-line p-4 transition peer-checked:border-brand-400 peer-checked:bg-brand-25 peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-brand-400 peer-disabled:opacity-60">
                    <span className="type-h3 block">{m.title}</span>
                    <span className="type-desc mt-0.5 block">{m.body}</span>
                  </span>
                </label>
              ))}
            </div>
            <p className="type-small mt-4">Changing this asks for a fresh code and tells every member before the next round.</p>
          </Card>

          <h2 className="type-h2 !mt-12">Circle</h2>
          <CircleDetails />
          <Card>
            <h3 className="type-h3">Group rules</h3>
            <dl className="mt-3 divide-y divide-line">
              {rules.map(([k, v]) => (
                <div key={k} className="flex flex-wrap justify-between gap-x-6 gap-y-1 py-3">
                  <dt className="type-desc">{k}</dt>
                  <dd className="type-cell font-medium text-ink-strong">{v}</dd>
                </div>
              ))}
            </dl>
          </Card>

          {api ? (
            <>
              <h2 className="type-h2 !mt-12">Your account</h2>
              <YourBank />
              <YourNumber />
              <YourPassword />
            </>
          ) : null}

          {g.inviteCode ? <CopyField icon={<Ticket className="size-4" strokeWidth={1.5} />} label="Invite code" value={g.inviteCode} /> : null}

          <Callout title="Good to know">
            <ul className="list-disc space-y-1 pl-5">
              <li>Fisusu keeps the record. It never holds your group’s money.</li>
              <li>Platform staff can switch the collector option off.</li>
            </ul>
          </Callout>
        </div>
        <SideNote icon={<Users className="size-4" strokeWidth={1.5} />} label="Why pay the receiver directly?">
          With nobody in the middle, nobody can hold the pot, and the person paid is the one who confirms. That is what makes the record trustworthy.
        </SideNote>
      </div>
    </>
  );
}
