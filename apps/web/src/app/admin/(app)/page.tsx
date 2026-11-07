'use client';

import Link from 'next/link';
import { useState } from 'react';
import { useAuth } from '@/components/admin/auth';
import { IconAlert, IconCheck, IconClock, IconMoney } from '@/components/admin/icons';
import { ReminderPanel } from '@/components/admin/reminder-panel';
import { SetupPanel } from '@/components/admin/setup-panel';
import { useAdmin } from '@/components/admin/store';
import { Avatar, btnDark, btnLine, Card, Chip, Kpi, PageTitle, PayChip } from '@/components/admin/ui';
import { CircleRing } from '@/components/circle-ring';
import { formatMoney } from '@/lib/circle';
import { memberOf, paymentOf, progress, receiverOf, roundDate, totalRounds } from '@/lib/admin/model';

export default function Overview() {
  const { state, api } = useAdmin();
  const auth = useAuth();
  const [reminding, setReminding] = useState<string[] | null>(null);
  const g = state.group;
  const p = progress(state);
  const receiver = receiverOf(state);
  const money = (v: bigint) => formatMoney(v, g.currency);
  const pct = p.total ? Math.round((p.confirmed / p.total) * 100) : 0;

  // Ring: the receiver first, then everyone else in payout order.
  const ordered = [...state.members].sort((a, b) => a.order - b.order);
  const at = ordered.findIndex((m) => m.id === receiver?.id);
  const rotated = [...ordered.slice(at), ...ordered.slice(0, at)];
  const states = rotated.slice(1).map((m) => {
    const st = paymentOf(state, m.id)?.status;
    return st === 'confirmed' ? ('paid' as const) : st === 'reported' ? ('reported' as const) : ('due' as const);
  });

  const unpaid = state.payments.filter((x) => x.status === 'due' || x.status === 'rejected');
  const awaiting = state.payments.filter((x) => x.status === 'reported');
  const attention = [
    ...unpaid.map((x) => ({ x, kind: 'unpaid' as const })),
    ...awaiting.map((x) => ({ x, kind: 'awaiting' as const })),
  ].sort((a, b) => Number(!!b.x.late) - Number(!!a.x.late));
  const canRemind = auth.can('reminders.send');

  if (api && state.group.status && state.group.status !== 'active') return <SetupPanel />;

  return (
    <>
      <PageTitle eyebrow={`Round ${g.round} of ${totalRounds(state)} · due ${roundDate(g, g.round)}`} title={`${receiver?.name ?? 'Nobody'} receives ${money(p.expected)}`}>
        <button type="button" className={btnDark} disabled={unpaid.length === 0 || !canRemind} onClick={() => setReminding(unpaid.map((x) => x.memberId))}>
          Remind {unpaid.length} to pay
        </button>
      </PageTitle>

      {reminding ? (
        <div className="mb-6">
          <ReminderPanel memberIds={reminding} onClose={() => setReminding(null)} />
        </div>
      ) : null}

      <div className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Kpi label="Received" value={money(p.received)} hint={`${pct}% of ${money(p.expected)}`} bar={pct} icon={<IconMoney />} delay={0} />
        <Kpi label="Confirmed" value={`${p.confirmed}/${p.total}`} hint="payments closed" bar={pct} icon={<IconCheck />} delay={60} />
        <Kpi label="Awaiting receiver" value={p.reported} hint={receiver ? `${receiver.name.split(' ')[0]} confirms on WhatsApp` : ''} tone="amber" icon={<IconClock />} delay={120} />
        <Kpi label="Late" value={p.late} hint={p.late ? 'Needs a nudge' : 'Nobody is late'} tone={p.late ? 'red' : 'sand'} icon={<IconAlert />} delay={180} />
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_1.05fr]">
        <Card className="p-6 sm:p-8" delay={240}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-xl font-semibold tracking-tight">This round</h2>
            <Chip tone={g.receiveMode === 'direct' ? 'teal' : 'amber'}>
              {g.receiveMode === 'direct' ? 'Paid straight to the receiver' : 'Paid through a collector'}
            </Chip>
          </div>
          <div className="my-7">
            <CircleRing total={rotated.length} paid={0} states={states} size={260} label={`${p.confirmed} of ${p.total} payments confirmed this round`}>
              <p className="font-display text-4xl font-semibold tabular-nums">{p.confirmed}<span className="text-xl text-ink-soft">/{p.total}</span></p>
              <p className="mt-0.5 text-xs text-ink-soft">confirmed</p>
            </CircleRing>
          </div>
          <ul className="flex flex-wrap justify-center gap-x-5 gap-y-2 text-xs text-ink-soft" aria-label="Key">
            <li className="flex items-center gap-1.5"><span className="size-2.5 rounded-full bg-amber" />Receives</li>
            <li className="flex items-center gap-1.5"><span className="size-2.5 rounded-full bg-teal" />Confirmed</li>
            <li className="flex items-center gap-1.5"><span className="size-2.5 rounded-full border border-amber bg-amber-tint" />Awaiting receiver</li>
            <li className="flex items-center gap-1.5"><span className="size-2.5 rounded-full border border-teal" />To pay</li>
          </ul>
          <p className="mt-5 text-center text-sm text-ink-soft">{receiver?.name} confirms each payment on WhatsApp, not you.</p>
        </Card>

        <div className="flex flex-col gap-6">
          <Card className="p-6" delay={300}>
            <div className="flex items-center justify-between">
              <h2 className="font-display text-xl font-semibold tracking-tight">Needs your attention</h2>
              {attention.length ? <Chip tone="amber">{attention.length}</Chip> : null}
            </div>
            {attention.length === 0 ? (
              <p className="mt-4 text-ink-soft">Everything is paid and confirmed. Nothing to do.</p>
            ) : (
              <ul className="mt-3 divide-y divide-line">
                {attention.map(({ x, kind }) => {
                  const m = memberOf(state, x.memberId);
                  if (!m) return null;
                  return (
                    <li key={x.memberId} className="flex items-center justify-between gap-3 py-3">
                      <div className="flex min-w-0 items-center gap-3">
                        <Avatar name={m.name} />
                        <div className="min-w-0">
                          <p className="truncate font-medium">{m.name} <span className="font-normal text-ink-soft">· {m.city}</span></p>
                          <div className="mt-1"><PayChip status={x.status} late={x.late} /></div>
                        </div>
                      </div>
                      {kind === 'unpaid' ? (
                        <button type="button" className={btnLine} disabled={m.status !== 'active' || !canRemind} onClick={() => setReminding([m.id])}>
                          {m.status === 'active' ? 'Remind' : 'Not joined'}
                        </button>
                      ) : (
                        <Link href="/admin/payments" className={btnLine}>Review</Link>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </Card>

          <Card className="p-6" delay={360}>
            <h2 className="font-display text-xl font-semibold tracking-tight">Activity</h2>
            <ul className="relative mt-4 space-y-4 text-sm">
              <span className="absolute bottom-1 left-[5px] top-1 w-px bg-line" aria-hidden="true" />
              {state.activity.slice(0, 6).map((a) => (
                <li key={a.id} className="relative flex gap-4">
                  <span className="relative z-10 mt-1.5 size-[11px] shrink-0 rounded-full border-2 border-teal bg-card" aria-hidden="true" />
                  <span className="min-w-0 text-ink-soft">{a.text}</span>
                </li>
              ))}
            </ul>
          </Card>
        </div>
      </div>
    </>
  );
}
