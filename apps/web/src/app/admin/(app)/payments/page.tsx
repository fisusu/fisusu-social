'use client';

import { useState } from 'react';
import { ReminderPanel } from '@/components/admin/reminder-panel';
import { useAuth } from '@/components/admin/auth';
import { useAdmin } from '@/components/admin/store';
import { Avatar, btnDark, btnLine, btnTeal, Card, field, PageTitle, PayChip } from '@/components/admin/ui';
import { formatMoney } from '@/lib/circle';
import { ROLE_LABEL } from '@/lib/auth/security';
import { METHOD_LABEL, memberOf, receiverOf, roundDate, type Method } from '@/lib/admin/model';

const METHODS = Object.keys(METHOD_LABEL) as Method[];
const REASONS = ['Amount was short', 'Cannot find the transfer', 'Wrong account'];

export default function Payments() {
  const { state, dispatch, api } = useAdmin();
  const auth = useAuth();
  const canConfirm = auth.can('payments.confirm');
  const canRemind = auth.can('reminders.send');
  const g = state.group;
  const receiver = receiverOf(state);
  const [method, setMethod] = useState<Record<string, Method>>({});
  const [open, setOpen] = useState<{ id: string; kind: 'override' | 'reject' } | null>(null);
  const [reason, setReason] = useState(REASONS[0]!);
  const [reminding, setReminding] = useState<string[] | null>(null);
  const toPay = state.payments.filter((x) => x.status === 'due' || x.status === 'rejected').map((x) => x.memberId);

  return (
    <>
      <PageTitle eyebrow={`Round ${g.round} · due ${roundDate(g, g.round)}`} title="Payments">
        <button type="button" className={btnDark} disabled={toPay.length === 0 || !canRemind} onClick={() => setReminding(toPay)}>
          Remind everyone who has not paid
        </button>
      </PageTitle>

      <p className="mb-6 max-w-2xl text-ink-soft">
        {g.receiveMode === 'direct'
          ? `Members pay ${receiver?.name ?? 'the receiver'} directly. A payment counts when ${receiver?.name ?? 'the receiver'} confirms it on WhatsApp. You can step in if needed, but it is logged and ${receiver?.name ?? 'the receiver'} is told.`
          : 'Members pay the named collector, who confirms each payment and passes the pot on.'}
      </p>

      {!canConfirm ? (
        <p role="status" className="mb-6 rounded-2xl bg-sand px-4 py-3 text-sm text-ink-soft">Your role ({ROLE_LABEL[auth.role]}) cannot record or confirm payments. You can still look.</p>
      ) : null}

      {reminding ? (
        <div className="mb-6">
          <ReminderPanel memberIds={reminding} onClose={() => setReminding(null)} />
        </div>
      ) : null}

      <Card>
        <ul className="divide-y divide-line">
          {[...state.members].sort((a, b) => a.order - b.order).map((m) => {
            const x = state.payments.find((p) => p.memberId === m.id);
            if (!x) return null;
            const isReceiver = m.id === receiver?.id;
            return (
              <li key={m.id} className="px-5 py-4 sm:px-6">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-3">
                  <Avatar name={m.name} />
                  <div className="min-w-0">
                    <p className="font-medium">
                      {m.name} <span className="font-normal text-ink-soft">· {m.city}</span>
                      {isReceiver ? <span className="ml-2 rounded-full bg-amber px-2 py-0.5 text-xs font-semibold text-ink">Receives</span> : null}
                    </p>
                    <p className="mt-0.5 text-sm text-ink-soft">
                      {x.method ? `${METHOD_LABEL[x.method]}${x.detail ? ` · ${x.detail}` : ''}` : m.status === 'invited' ? 'Has not joined yet' : x.status === 'confirmed' ? 'Paid' : x.status === 'reported' ? 'Marked as paid' : formatMoney(g.amount, g.currency) + ' due'}
                      {x.status === 'confirmed' && x.confirmedBy ? ` · confirmed by ${x.confirmedBy === 'receiver' ? receiver?.name : 'you (override)'}` : ''}
                      {x.status === 'rejected' && x.reason ? ` · ${x.reason}` : ''}
                    </p>
                  </div>
                  </div>
                  <PayChip status={x.status} late={x.late} />
                </div>

                {(x.status === 'due' || x.status === 'rejected') && api ? (
                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <button type="button" className={btnLine} disabled={m.status !== 'active' || !canRemind} onClick={() => setReminding([m.id])}>Remind</button>
                    <span className="text-xs text-ink-soft">{m.name.split(' ')[0]} marks their own payment as paid.</span>
                  </div>
                ) : null}

                {(x.status === 'due' || x.status === 'rejected') && !api ? (
                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <label className="sr-only" htmlFor={`method-${m.id}`}>How {m.name} paid</label>
                    <select id={`method-${m.id}`} className={`${field} !w-auto !py-2 text-sm`} value={method[m.id] ?? 'bank'} onChange={(e) => setMethod({ ...method, [m.id]: e.target.value as Method })}>
                      {METHODS.map((k) => (
                        <option key={k} value={k}>{METHOD_LABEL[k]}</option>
                      ))}
                    </select>
                    <button type="button" className={btnLine} disabled={m.status !== 'active' || !canConfirm} onClick={() => dispatch({ type: 'report', memberId: m.id, method: method[m.id] ?? 'bank' })}>
                      {m.name.split(' ')[0]} says they paid
                    </button>
                    <button type="button" className={btnLine} disabled={m.status !== 'active' || !canRemind} onClick={() => setReminding([m.id])}>Remind</button>
                  </div>
                ) : null}

                {x.status === 'reported' ? (
                  <div className="mt-3">
                    <div className="flex flex-wrap items-center gap-2">
                      {api?.me?.isReceiver ? (
                        <button type="button" className={btnTeal} disabled={!canConfirm || api.busy} onClick={() => dispatch({ type: 'confirm', memberId: m.id, by: 'receiver' })}>
                          I received this
                        </button>
                      ) : !api ? (
                        <button type="button" className={btnTeal} disabled={!canConfirm} onClick={() => dispatch({ type: 'confirm', memberId: m.id, by: 'receiver' })}>
                          {receiver?.name.split(' ')[0]} replied RECEIVED
                        </button>
                      ) : null}
                      <button type="button" className={btnLine} disabled={!auth.can('payments.override') || api?.me?.isReceiver} onClick={() => setOpen({ id: m.id, kind: 'override' })}>Confirm as admin…</button>
                      <button type="button" className={btnLine} disabled={!canConfirm} onClick={() => setOpen({ id: m.id, kind: 'reject' })}>Not received…</button>
                    </div>
                    {!api ? <p className="mt-2 text-xs text-ink-soft">Demo: in the live product the first button is the receiver replying on WhatsApp.</p> : api.me?.isReceiver ? null : <p className="mt-2 text-xs text-ink-soft">{receiver?.name.split(' ')[0]} confirms this on their own device. You can step in if needed.</p>}
                    {open?.id === m.id && open.kind === 'override' ? (
                      <div className="mt-3 rounded-2xl bg-amber-tint p-4 text-sm">
                        <p>You are confirming on {receiver?.name}’s behalf. This is recorded in the activity log and {receiver?.name} is told.</p>
                        <div className="mt-3 flex gap-2">
                          <button type="button" className={btnDark} onClick={() => { const id = m.id; setOpen(null); void auth.guard('payments.override', 'Confirm a payment on the receiver’s behalf', () => dispatch({ type: 'confirm', memberId: id, by: 'admin' })); }}>Confirm anyway</button>
                          <button type="button" className={btnLine} onClick={() => setOpen(null)}>Cancel</button>
                        </div>
                      </div>
                    ) : null}
                    {open?.id === m.id && open.kind === 'reject' ? (
                      <div className="mt-3 rounded-2xl bg-sand p-4 text-sm">
                        <label htmlFor={`reason-${m.id}`} className="font-medium">Why was it not accepted?</label>
                        <select id={`reason-${m.id}`} className={`${field} mt-2 !w-auto`} value={reason} onChange={(e) => setReason(e.target.value)}>
                          {REASONS.map((r) => <option key={r}>{r}</option>)}
                        </select>
                        <div className="mt-3 flex gap-2">
                          <button type="button" className={btnDark} onClick={() => { dispatch({ type: 'reject', memberId: m.id, reason }); setOpen(null); }}>Ask {memberOf(state, m.id)?.name.split(' ')[0]} to pay again</button>
                          <button type="button" className={btnLine} onClick={() => setOpen(null)}>Cancel</button>
                        </div>
                      </div>
                    ) : null}
                  </div>
                ) : null}
              </li>
            );
          })}
        </ul>
      </Card>
    </>
  );
}
