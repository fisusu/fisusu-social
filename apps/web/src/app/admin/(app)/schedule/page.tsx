'use client';

import { useAdmin } from '@/components/admin/store';
import { Card, Chip, PageTitle } from '@/components/admin/ui';
import { formatMoney, FREQUENCIES } from '@/lib/circle';
import { roundDate } from '@/lib/admin/model';

export default function Schedule() {
  const { state } = useAdmin();
  const g = state.group;
  const ordered = [...state.members].sort((a, b) => a.order - b.order);
  const pot = formatMoney(g.amount * BigInt(ordered.length), g.currency);

  return (
    <>
      <PageTitle eyebrow={`${FREQUENCIES[g.frequency].label} · ${formatMoney(g.amount, g.currency)} each`} title="Schedule" />
      <p className="mb-6 max-w-2xl text-ink-soft">
        One member receives {pot} each round, in this order. Members can see this list on WhatsApp by asking “whose turn is it?”.
      </p>
      <Card className="px-5 py-6 sm:px-8">
        <ol className="relative">
          {ordered.map((m, i) => {
            const status = m.order < g.round ? 'done' : m.order === g.round ? 'now' : 'next';
            return (
              <li key={m.id} className="relative flex gap-5 pb-7 last:pb-0">
                {i < ordered.length - 1 ? <span className="absolute left-[11px] top-6 h-full w-px bg-line" aria-hidden="true" /> : null}
                <span
                  className={`relative z-10 mt-1 size-6 shrink-0 rounded-full border-2 ${
                    status === 'done' ? 'border-teal bg-brand' : status === 'now' ? 'border-amber bg-amber ring-4 ring-amber/25' : 'border-teal bg-paper'
                  }`}
                  aria-hidden="true"
                />
                <div className="flex min-w-0 flex-1 flex-wrap items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-medium">
                      Round {m.order} · {m.name}
                    </p>
                    <p className="text-sm text-ink-soft">{roundDate(g, m.order)}</p>
                  </div>
                  {status === 'done' ? <Chip tone="teal">Paid out</Chip> : status === 'now' ? <Chip tone="amber">This round</Chip> : <Chip tone="sand">Upcoming</Chip>}
                </div>
              </li>
            );
          })}
        </ol>
      </Card>
      <p className="mt-4 text-sm text-ink-soft">Swapping turns is coming: members will ask on WhatsApp and both sides confirm.</p>
    </>
  );
}
