'use client';

import Link from 'next/link';
import { useState } from 'react';
import { CircleRing } from '@/components/circle-ring';
import { ReminderPanel } from '@/components/admin/reminder-panel';
import { useAuth } from '@/components/admin/auth';
import { useAdmin } from '@/components/admin/store';
import { btnDark, btnLine, Card, Chip, PageTitle, PayChip } from '@/components/admin/ui';
import { formatMoney } from '@/lib/circle';
import { memberOf, paymentOf, progress, receiverOf, roundDate, totalRounds } from '@/lib/admin/model';

export default function Overview() {
  const { state } = useAdmin();
  const auth = useAuth();
  const [reminding, setReminding] = useState<string[] | null>(null);
  const g = state.group;
  const p = progress(state);
  const receiver = receiverOf(state);
  const money = (v: bigint) => formatMoney(v, g.currency);

  // Ring: receiver first, then the rest in payout order starting after the receiver.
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

  return (
    <>
      <PageTitle eyebrow={`Round ${g.round} of ${totalRounds(state)} · due ${roundDate(g, g.round)}`} title={`${receiver?.name ?? 'Nobody'} receives ${money(p.expected)}`}>
        <button type="button" className={btnDark} disabled={unpaid.length === 0 || !auth.can('reminders.send')} onClick={() => setReminding(unpaid.map((x) => x.memberId))}>
          Remind {unpaid.length} to pay
        </button>
      </PageTitle>

      {reminding ? (
        <div className="mb-6">
          <ReminderPanel memberIds={reminding} onClose={() => setReminding(null)} />
        </div>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-[1.1fr_1fr]">
        <Card className="p-6 sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-xl font-semibold tracking-tight">This round</h2>
            <Chip tone={g.receiveMode === 'direct' ? 'teal' : 'amber'}>
              {g.receiveMode === 'direct' ? 'Paid straight to the receiver' : 'Paid through a collector'}
            </Chip>
          </div>
          <div className="my-6">
            <CircleRing total={rotated.length} paid={0} states={states} size={250} label={`${p.confirmed} of ${p.total} payments confirmed this round`}>
              <p className="font-display text-4xl font-semibold tabular-nums">{p.confirmed}<span className="text-xl text-ink-soft">/{p.total}</span></p>
              <p className="mt-0.5 text-xs text-ink-soft">confirmed</p>
            </CircleRing>
          </div>
          <dl className="grid grid-cols-3 gap-3 text-center">
            {[
              ['Confirmed', p.confirmed, 'bg-teal'],
              ['Awaiting receiver', p.reported, 'bg-amber'],
              ['Still to pay', p.due, 'border-2 border-teal bg-paper'],
            ].map(([label, n, dot]) => (
              <div key={label as string} className="rounded-2xl bg-paper px-2 py-3">
                <dt className="flex items-center justify-center gap-1.5 text-xs text-ink-soft">
                  <span className={`size-2.5 rounded-full ${dot}`} aria-hidden="true" />
                  {label}
                </dt>
                <dd className="mt-1 font-display text-2xl font-semibold tabular-nums">{n}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-5 text-sm text-ink-soft">
            {money(p.received)} of {money(p.expected)} confirmed. {receiver?.name} confirms each payment on WhatsApp, not you.
          </p>
        </Card>

        <div className="flex flex-col gap-6">
          <Card className="p-6">
            <h2 className="font-display text-xl font-semibold tracking-tight">Needs your attention</h2>
            {attention.length === 0 ? (
              <p className="mt-4 text-ink-soft">Everything is paid and confirmed. Nothing to do.</p>
            ) : (
              <ul className="mt-3 divide-y divide-line">
                {attention.map(({ x, kind }) => {
                  const m = memberOf(state, x.memberId);
                  if (!m) return null;
                  return (
                    <li key={x.memberId} className="flex items-center justify-between gap-3 py-3">
                      <div className="min-w-0">
                        <p className="truncate font-medium">{m.name} <span className="font-normal text-ink-soft">· {m.city}</span></p>
                        <div className="mt-1"><PayChip status={x.status} late={x.late} /></div>
                      </div>
                      {kind === 'unpaid' ? (
                        <button type="button" className={btnLine} disabled={m.status !== 'active' || !auth.can('reminders.send')} onClick={() => setReminding([m.id])}>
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

          <Card className="p-6">
            <h2 className="font-display text-xl font-semibold tracking-tight">Activity</h2>
            <ul className="mt-3 space-y-3 text-sm">
              {state.activity.slice(0, 6).map((a) => (
                <li key={a.id} className="flex gap-3">
                  <span className="mt-1.5 size-2 shrink-0 rounded-full bg-teal" aria-hidden="true" />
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
