'use client';

import { Users } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useAuth } from '@/components/admin/auth';
import { useAdmin } from '@/components/admin/store';
import { Button, Callout, Card, CopyField, Field, Input, PageHeader, Select, SideNote } from '@/components/ui';
import { editRights, memberLimit, type CirclePatch } from '@/lib/admin/model';
import { formatMoney, FREQUENCIES, type Frequency } from '@/lib/circle';
import type { ReceiveMode } from '@/lib/onboarding';
import { Ticket } from 'lucide-react';

const modes: { value: ReceiveMode; title: string; body: string }[] = [
  { value: 'direct', title: 'Straight to the person whose turn it is', body: 'Recommended. Members pay the receiver’s own account. You never receive the money.' },
  { value: 'collector', title: 'Through one named collector', body: 'One person collects and passes the pot on. Every member is told before the next round.' },
];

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
  const { state, dispatch } = useAdmin();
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
