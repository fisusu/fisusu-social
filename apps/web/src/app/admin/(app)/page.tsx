'use client';

import { CalendarDays, Users, Wallet } from 'lucide-react';
import { useState } from 'react';
import { useAuth } from '@/components/admin/auth';
import { ReminderPanel } from '@/components/admin/reminder-panel';
import { SetupPanel } from '@/components/admin/setup-panel';
import { useAdmin } from '@/components/admin/store';
import { CircleRing } from '@/components/circle-ring';
import { Button, Callout, Card, GradientText, HighlightCard, LinkCard, PageHeader, StatGrid, StepRow } from '@/components/ui';
import { formatMoney } from '@/lib/circle';
import { memberOf, paymentOf, progress, receiverOf, roundDate, totalRounds } from '@/lib/admin/model';

export default function Overview() {
  const { state, api } = useAdmin();
  const auth = useAuth();
  const [reminding, setReminding] = useState<string[] | null>(null);
  const g = state.group;
  const p = progress(state);
  const receiver = receiverOf(state);
  // Whoever members pay this round: the receiver, or in collector mode the admin looking at this page.
  const payee = !api ? undefined : g.receiveMode === 'direct' ? receiver : api.me?.isAdmin ? state.members.find((m) => m.id === api.me?.memberId) : undefined;
  const money = (v: bigint) => formatMoney(v, g.currency);
  const pct = p.total ? Math.round((p.confirmed / p.total) * 100) : 0;
  const canRemind = auth.can('reminders.send');
  const first = (api?.user?.name ?? 'Ada Obi').split(' ')[0];

  if (api && g.status && g.status !== 'active') return <SetupPanel />;

  // Ring: the receiver first, then everyone else in payout order.
  const ordered = [...state.members].sort((a, b) => a.order - b.order);
  const at = Math.max(0, ordered.findIndex((m) => m.id === receiver?.id));
  const rotated = [...ordered.slice(at), ...ordered.slice(0, at)];
  const states = rotated.slice(1).map((m) => {
    const st = paymentOf(state, m.id)?.status;
    return st === 'confirmed' ? ('paid' as const) : st === 'reported' ? ('reported' as const) : ('due' as const);
  });

  const unpaid = state.payments.filter((x) => x.status === 'due' || x.status === 'rejected');
  const awaiting = state.payments.filter((x) => x.status === 'reported');
  const attention = [...unpaid.map((x) => ({ x, kind: 'unpaid' as const })), ...awaiting.map((x) => ({ x, kind: 'awaiting' as const }))].sort((a, b) => Number(!!b.x.late) - Number(!!a.x.late));

  return (
    <>
      <PageHeader
        title={<>Welcome back, <GradientText>{first}</GradientText></>}
        subtitle={`${g.name} · Round ${g.round} of ${totalRounds(state)} · due ${roundDate(g, g.round)}`}
      />

      {payee && !payee.bankVerified ? (
        <Callout className="mb-6" title={`${payee.id === api?.me?.memberId ? 'You have' : `${payee.name} has`} not added a bank account`}>
          Members who send PAY cannot see where to pay this round until it is added.{' '}
          {payee.id === api?.me?.memberId
            ? <a className="font-medium text-brand-ink underline underline-offset-2" href="/admin/settings#bank">Add your bank account</a>
            : <>Ask {payee.name} to send <span className="type-code rounded-xs bg-surface px-1.5 py-0.5">BANK</span> to the Fisusu bot in a private chat. It replies with what to type.</>}
        </Callout>
      ) : null}

      <StatGrid
        hero={{ label: 'Received this round', value: money(p.received), hint: `${pct}% of ${money(p.expected)}${receiver ? ` · ${receiver.name} receives` : ''}` }}
        cells={[
          { label: 'Confirmed', value: `${p.confirmed}/${p.total}`, info: 'Payments the receiver has confirmed' },
          { label: 'Awaiting receiver', value: p.reported, info: 'Marked as paid, not yet confirmed' },
          { label: 'To pay', value: p.due },
          { label: 'Late', value: p.late, info: 'Past the grace period' },
        ]}
      />

      <HighlightCard
        className="mt-6"
        title="Needs your attention"
        subtitle={attention.length ? 'Payments that need a person to act.' : undefined}
        action={unpaid.length > 0 && canRemind ? <Button onClick={() => setReminding(unpaid.map((x) => x.memberId))}>Remind {unpaid.length} to pay</Button> : undefined}
      >
        {reminding ? <ReminderPanel memberIds={reminding} onClose={() => setReminding(null)} /> : null}
        {attention.length === 0 ? <p className="type-desc">Everyone has paid and been confirmed. Nothing to do.</p> : null}
        {attention.map(({ x, kind }) => {
          const m = memberOf(state, x.memberId);
          if (!m) return null;
          const why =
            kind === 'awaiting'
              ? `Marked as paid. Waiting for ${receiver?.name ?? 'the receiver'} to confirm.`
              : x.late
                ? `Late. ${money(g.amount)} due.`
                : m.status !== 'active'
                  ? 'Has not joined yet.'
                  : `${money(g.amount)} due.`;
          return <StepRow key={x.memberId} title={`${m.name}${m.city && m.city !== '—' ? ` · ${m.city}` : ''}`} description={why} href="/admin/payments" />;
        })}
      </HighlightCard>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Card>
          <h2 className="type-h3">This round</h2>
          <p className="type-desc mt-1">{g.receiveMode === 'direct' ? 'Everyone pays the receiver directly.' : 'Everyone pays the named collector.'}</p>
          <div className="my-6">
            <CircleRing total={rotated.length} paid={0} states={states} size={240} label={`${p.confirmed} of ${p.total} payments confirmed this round`}>
              <p className="type-stat">{p.confirmed}<span className="type-body text-ink-subtle">/{p.total}</span></p>
              <p className="type-small">confirmed</p>
            </CircleRing>
          </div>
          <ul className="type-small flex flex-wrap justify-center gap-x-5 gap-y-2" aria-label="Key">
            <li className="flex items-center gap-1.5"><span className="size-2.5 rounded-full bg-ink" />Receives</li>
            <li className="flex items-center gap-1.5"><span className="size-2.5 rounded-full bg-brand-ink" />Confirmed</li>
            <li className="flex items-center gap-1.5"><span className="size-2.5 rounded-full border border-brand-400 bg-brand-100" />Awaiting</li>
            <li className="flex items-center gap-1.5"><span className="size-2.5 rounded-full border border-line-strong" />To pay</li>
          </ul>
        </Card>
        <Card>
          <h2 className="type-h3">Activity</h2>
          <ul className="mt-4 divide-y divide-line">
            {state.activity.slice(0, 7).map((a) => (
              <li key={a.id} className="type-desc py-2.5 first:pt-0 last:pb-0">{a.text}</li>
            ))}
            {state.activity.length === 0 ? <li className="type-desc">Nothing yet.</li> : null}
          </ul>
        </Card>
      </div>

      <h2 className="type-h2 mb-4 mt-12">Go to</h2>
      <div className="grid gap-4 md:grid-cols-3">
        <LinkCard href="/admin/payments" icon={<Wallet className="size-5" strokeWidth={1.5} />} title="Payments" description="Confirm what has arrived and remind who has not paid." />
        <LinkCard href="/admin/members" icon={<Users className="size-5" strokeWidth={1.5} />} title="Members" description="Invite people, approve joiners and see who is on WhatsApp." />
        <LinkCard href="/admin/schedule" icon={<CalendarDays className="size-5" strokeWidth={1.5} />} title="Schedule" description="Whose turn it is, round by round." />
      </div>
    </>
  );
}
