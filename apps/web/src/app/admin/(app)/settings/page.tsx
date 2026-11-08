'use client';

import { Users } from 'lucide-react';
import { useAuth } from '@/components/admin/auth';
import { useAdmin } from '@/components/admin/store';
import { Callout, Card, CopyField, PageHeader, SideNote } from '@/components/ui';
import { formatMoney, FREQUENCIES } from '@/lib/circle';
import type { ReceiveMode } from '@/lib/onboarding';
import { Ticket } from 'lucide-react';

const modes: { value: ReceiveMode; title: string; body: string }[] = [
  { value: 'direct', title: 'Straight to the person whose turn it is', body: 'Recommended. Members pay the receiver’s own account. You never receive the money.' },
  { value: 'collector', title: 'Through one named collector', body: 'One person collects and passes the pot on. Every member is told before the next round.' },
];

export default function Settings() {
  const { state, dispatch } = useAdmin();
  const auth = useAuth();
  const g = state.group;
  const rules: [string, string][] = [
    ['Contribution', `${formatMoney(g.amount, g.currency)} from each member`],
    ['How often', FREQUENCIES[g.frequency].label],
    ['Members', `${state.members.length}`],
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
            <p className="type-small mt-3">Rules are agreed by the group. Changing the amount or schedule needs every member to consent.</p>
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
