'use client';

import { Fragment, useState } from 'react';
import { useAuth } from '@/components/admin/auth';
import { ReminderPanel } from '@/components/admin/reminder-panel';
import { useAdmin } from '@/components/admin/store';
import { Badge, Button, Callout, EmptyState, NameCell, PageHeader, SearchInput, SegmentedControl, Select, TableCard, TBody, Td, Th, THead, Tr, initials } from '@/components/ui';
import { op } from '@/lib/api/client';
import { formatMoney } from '@/lib/circle';
import { ROLE_LABEL } from '@/lib/auth/security';
import { METHOD_LABEL, memberOf, receiverOf, roundDate, type Method, type PayStatus } from '@/lib/admin/model';

const METHODS = Object.keys(METHOD_LABEL) as Method[];
const REASONS = ['Amount was short', 'Cannot find the transfer', 'Wrong account'];
type Filter = 'all' | 'to-pay' | 'awaiting' | 'confirmed';

function StatusBadge({ status, late }: { status: PayStatus; late?: boolean }) {
  if (status === 'confirmed') return <Badge variant="on">Confirmed</Badge>;
  if (status === 'reported') return <Badge variant="action">Awaiting receiver</Badge>;
  if (status === 'rejected') return <Badge variant="warn">Pay again</Badge>;
  return late ? <Badge variant="warn">Late</Badge> : <Badge variant="off">To pay</Badge>;
}

export default function Payments() {
  const { state, dispatch, api } = useAdmin();
  const auth = useAuth();
  const g = state.group;
  const receiver = receiverOf(state);
  const canConfirm = auth.can('payments.confirm');
  const canRemind = auth.can('reminders.send');
  const [filter, setFilter] = useState<Filter>('all');
  const [query, setQuery] = useState('');
  const [method, setMethod] = useState<Record<string, Method>>({});
  const [open, setOpen] = useState<{ id: string; kind: 'override' | 'reject' } | null>(null);
  // The proof-of-payment picture being looked at. Fetched when asked for, never kept by the page.
  const [proof, setProof] = useState<{ name: string; src?: string; error?: string } | null>(null);
  const seeProof = async (name: string, ref: string) => {
    setProof({ name });
    try {
      const r = await op<{ ContributionProof: { mimetype: string; data: string } | null }>('ContributionProof', { id: ref });
      setProof(r.ContributionProof ? { name, src: `data:${r.ContributionProof.mimetype};base64,${r.ContributionProof.data}` } : { name, error: 'The picture is no longer kept. Proof is deleted when the next round starts.' });
    } catch {
      setProof({ name, error: 'Could not load the picture. Try again in a moment.' });
    }
  };
  const [reason, setReason] = useState(REASONS[0]!);
  const [reminding, setReminding] = useState<string[] | null>(null);
  const toPay = state.payments.filter((x) => x.status === 'due' || x.status === 'rejected').map((x) => x.memberId);
  const recv = receiver?.name ?? 'the receiver';

  const rows = [...state.members]
    .sort((a, b) => a.order - b.order)
    .map((m) => ({ m, x: state.payments.find((p) => p.memberId === m.id) }))
    .filter((r): r is { m: typeof r.m; x: NonNullable<typeof r.x> } => !!r.x)
    .filter(({ m, x }) => {
      if (query && !m.name.toLowerCase().includes(query.toLowerCase())) return false;
      if (filter === 'to-pay') return x.status === 'due' || x.status === 'rejected';
      if (filter === 'awaiting') return x.status === 'reported';
      if (filter === 'confirmed') return x.status === 'confirmed';
      return true;
    });

  return (
    <>
      <PageHeader
        title="Payments"
        subtitle={
          g.receiveMode === 'direct'
            ? `Round ${g.round} · due ${roundDate(g, g.round)}. Members pay ${recv} directly, and a payment counts when ${recv} confirms it.`
            : `Round ${g.round} · due ${roundDate(g, g.round)}. Members pay the named collector, who confirms each payment.`
        }
      >
        <Button disabled={toPay.length === 0 || !canRemind} onClick={() => setReminding(toPay)}>Remind everyone who has not paid</Button>
      </PageHeader>

      {!canConfirm ? <Callout className="mb-6">Your role ({ROLE_LABEL[auth.role]}) cannot record or confirm payments. You can still look.</Callout> : null}
      {reminding ? <div className="mb-6"><ReminderPanel memberIds={reminding} onClose={() => setReminding(null)} /></div> : null}

      <TableCard
        minWidth={980}
        caption="Payments this round"
        toolbar={
          <>
            <SegmentedControl<Filter>
              label="Show payments"
              value={filter}
              onChange={setFilter}
              options={[{ value: 'all', label: 'All' }, { value: 'to-pay', label: 'To pay' }, { value: 'awaiting', label: 'Awaiting' }, { value: 'confirmed', label: 'Confirmed' }]}
            />
            <SearchInput label="Search members" placeholder="Search members" value={query} onChange={setQuery} />
          </>
        }
      >
        <THead>
          <Tr>
            <Th>Member</Th>
            <Th>Payment</Th>
            <Th>Status</Th>
            <Th className="text-right">Actions</Th>
          </Tr>
        </THead>
        <TBody>
          {rows.map(({ m, x }) => {
            const isReceiver = m.id === receiver?.id;
            const detail = x.method
              ? `${METHOD_LABEL[x.method]}${x.detail ? ` · ${x.detail}` : ''}`
              : m.status === 'invited'
                ? 'Has not joined yet'
                : x.status === 'confirmed'
                  ? 'Paid'
                  : x.status === 'reported'
                    ? 'Marked as paid'
                    : `${formatMoney(g.amount, g.currency)} due`;
            const note =
              x.status === 'confirmed' && x.confirmedBy
                ? ` · confirmed by ${x.confirmedBy === 'receiver' ? recv : 'you (override)'}`
                : x.status === 'rejected' && x.reason
                  ? ` · ${x.reason}`
                  : '';
            const first = m.name.split(' ')[0];
            const expanded = open?.id === m.id ? open.kind : null;
            return (
              <Fragment key={m.id}>
                <Tr>
                  <Td rowHeader>
                    <NameCell tile={initials(m.name)} name={m.name} tag={isReceiver ? 'Receives this round' : m.city !== '—' ? m.city : undefined} />
                  </Td>
                  <Td>{detail}{note}</Td>
                  <Td><StatusBadge status={x.status} late={x.late} /></Td>
                  <Td className="text-right">
                    <div className="flex flex-wrap justify-end gap-2">
                      {x.proofRef ? <Button onClick={() => void seeProof(m.name, x.proofRef!)}>See proof</Button> : null}
                      {(x.status === 'due' || x.status === 'rejected') && api ? (
                        <Button disabled={m.status !== 'active' || !canRemind} onClick={() => setReminding([m.id])}>Remind</Button>
                      ) : null}
                      {(x.status === 'due' || x.status === 'rejected') && !api ? (
                        <>
                          <Select aria-label={`How ${m.name} paid`} className="!w-36" value={method[m.id] ?? 'bank'} onChange={(e) => setMethod({ ...method, [m.id]: e.target.value as Method })}>
                            {METHODS.map((k) => <option key={k} value={k}>{METHOD_LABEL[k]}</option>)}
                          </Select>
                          <Button disabled={m.status !== 'active' || !canConfirm} onClick={() => dispatch({ type: 'report', memberId: m.id, method: method[m.id] ?? 'bank' })}>{first} says they paid</Button>
                          <Button disabled={m.status !== 'active' || !canRemind} onClick={() => setReminding([m.id])}>Remind</Button>
                        </>
                      ) : null}
                      {x.status === 'reported' ? (
                        <>
                          {api?.me?.isReceiver ? <Button disabled={!canConfirm || api.busy} onClick={() => dispatch({ type: 'confirm', memberId: m.id, by: 'receiver' })}>I received this</Button> : null}
                          {!api ? <Button disabled={!canConfirm} onClick={() => dispatch({ type: 'confirm', memberId: m.id, by: 'receiver' })}>{receiver?.name.split(' ')[0]} replied RECEIVED</Button> : null}
                          <Button disabled={!auth.can('payments.override') || api?.me?.isReceiver} onClick={() => setOpen({ id: m.id, kind: 'override' })}>Confirm as admin…</Button>
                          <Button disabled={!canConfirm} onClick={() => setOpen({ id: m.id, kind: 'reject' })}>Not received…</Button>
                        </>
                      ) : null}
                    </div>
                  </Td>
                </Tr>
                {expanded ? (
                  <Tr>
                    <td colSpan={4} className="border-b border-line bg-canvas px-5 py-4">
                      {expanded === 'override' ? (
                        <Callout title="Confirm on the receiver’s behalf">
                          <p>You are confirming for {recv}. This is recorded in the activity log and {recv} is told.</p>
                          <div className="mt-3 flex gap-2">
                            <Button variant="primary" onClick={() => { const id = m.id; setOpen(null); void auth.guard('payments.override', 'Confirm a payment on the receiver’s behalf', () => dispatch({ type: 'confirm', memberId: id, by: 'admin' })); }}>Confirm anyway</Button>
                            <Button onClick={() => setOpen(null)}>Cancel</Button>
                          </div>
                        </Callout>
                      ) : (
                        <Callout title="Why was it not accepted?">
                          <div className="mt-1">
                            <Select aria-label="Reason" className="!w-64" value={reason} onChange={(e) => setReason(e.target.value)}>
                              {REASONS.map((r) => <option key={r}>{r}</option>)}
                            </Select>
                          </div>
                          <div className="mt-3 flex gap-2">
                            <Button variant="primary" onClick={() => { dispatch({ type: 'reject', memberId: m.id, reason }); setOpen(null); }}>Ask {memberOf(state, m.id)?.name.split(' ')[0]} to pay again</Button>
                            <Button onClick={() => setOpen(null)}>Cancel</Button>
                          </div>
                        </Callout>
                      )}
                    </td>
                  </Tr>
                ) : null}
              </Fragment>
            );
          })}
        </TBody>
      </TableCard>
      {proof ? (
        <div role="dialog" aria-modal="true" aria-label={`Proof of payment from ${proof.name}`} className="fixed inset-0 z-50 grid place-items-center bg-black/60 p-4" onClick={() => setProof(null)}>
          <div className="max-h-full w-full max-w-lg overflow-auto rounded-lg border border-line bg-surface p-5 shadow-sm" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between gap-3">
              <h2 className="type-h3">Proof of payment from {proof.name}</h2>
              <Button autoFocus onClick={() => setProof(null)}>Close</Button>
            </div>
            <p className="type-small mt-1">Sent by the member as a screenshot. It is kept until the next round starts, then deleted. Check the money has arrived before confirming.</p>
            {proof.error ? <p role="alert" className="type-desc mt-4 !text-test-fg">{proof.error}</p> : proof.src ? (
              // eslint-disable-next-line @next/next/no-img-element -- a private picture loaded on demand, as a data URL
              <img src={proof.src} alt={`Screenshot sent by ${proof.name} as proof of payment`} className="mt-4 w-full rounded-md border border-line" />
            ) : <p className="type-desc mt-4" role="status">Loading…</p>}
          </div>
        </div>
      ) : null}
      {rows.length === 0 ? (
        <div className="mt-4">
          <EmptyState small title={state.payments.length === 0 ? 'No payments yet. They appear once the circle has started.' : 'No payments match.'} />
        </div>
      ) : null}
    </>
  );
}
