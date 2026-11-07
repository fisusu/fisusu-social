'use client';

import { useAuth } from '@/components/admin/auth';
import { useAdmin } from '@/components/admin/store';
import { Card, PageTitle } from '@/components/admin/ui';
import { formatMoney, FREQUENCIES } from '@/lib/circle';
import type { ReceiveMode } from '@/lib/onboarding';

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
      <PageTitle eyebrow={g.name} title="Settings" />
      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="p-6 sm:p-8">
          <h2 className="font-display text-xl font-semibold tracking-tight">Who receives each round’s money?</h2>
          <div className="mt-5 space-y-3" role="radiogroup" aria-label="Payout mode">
            {modes.map((m) => (
              <label key={m.value} className="block cursor-pointer">
                <input type="radio" name="mode" className="peer sr-only" checked={g.receiveMode === m.value} disabled={!auth.can('settings.manage')} onChange={() => void auth.guard('settings.manage', 'Change who receives the money', () => dispatch({ type: 'setReceiveMode', mode: m.value }))} />
                <span className="block rounded-2xl border border-line bg-paper p-4 transition peer-checked:border-teal peer-checked:bg-teal-tint peer-focus-visible:ring-2 peer-focus-visible:ring-teal/40">
                  <span className="block font-semibold">{m.title}</span>
                  <span className="mt-0.5 block text-sm text-ink-soft">{m.body}</span>
                </span>
              </label>
            ))}
          </div>
          <p className="mt-4 text-sm text-ink-soft">Changing this asks for a fresh code and tells every member before the next round. Platform staff can switch the collector option off.</p>
        </Card>

        <Card className="p-6 sm:p-8">
          <h2 className="font-display text-xl font-semibold tracking-tight">Group rules</h2>
          <dl className="mt-3 divide-y divide-line">
            {rules.map(([k, v]) => (
              <div key={k} className="flex flex-wrap justify-between gap-x-6 gap-y-1 py-3.5">
                <dt className="text-ink-soft">{k}</dt>
                <dd className="font-medium">{v}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-4 text-sm text-ink-soft">Rules are agreed by the group. Changing the amount or schedule will need every member to consent.</p>
        </Card>
      </div>
    </>
  );
}
