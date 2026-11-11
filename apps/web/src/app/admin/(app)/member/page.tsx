'use client';

import { ArrowLeft } from 'lucide-react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useMemo, useState } from 'react';
import { useAuth } from '@/components/admin/auth';
import { useAdmin } from '@/components/admin/store';
import { Badge, Button, Callout, Card, EmptyState, Field, Input, PageHeader, StatGrid, TableCard, TBody, Td, Th, THead, Tr } from '@/components/ui';
import { currentRows, toPayStatus, type RawContribution } from '@/lib/api/adapt';
import { op } from '@/lib/api/client';
import { maskPhone, METHOD_LABEL, memberOf, paymentOf, roundDate, type Method, type PayStatus } from '@/lib/admin/model';
import { formatMoney } from '@/lib/circle';

interface Row { round: number; due: string; status: PayStatus; late?: boolean; method?: Method; by?: 'receiver' | 'admin'; reason?: string }

function PayBadge({ status, late }: { status: PayStatus; late?: boolean }) {
  if (status === 'confirmed') return <Badge variant="on">Confirmed</Badge>;
  if (status === 'reported') return <Badge variant="action">Awaiting receiver</Badge>;
  if (status === 'rejected') return <Badge variant="warn">Pay again</Badge>;
  return late ? <Badge variant="warn">Late</Badge> : <Badge variant="off">To pay</Badge>;
}

const METHODS: Record<string, Method> = { bank: 'bank', dollar: 'dollar', usdt: 'usdt', cash: 'cash' };

const WHY: Record<string, string> = {
  not_reachable: 'They have not written to the Fisusu number recently, and WhatsApp punishes messaging strangers. Ask them to send HELLO to the Fisusu number, then try again.',
  stopped: 'They told the bot to stop, so I will not message them.',
  unavailable: 'The bot is not answering right now. Try again in a moment.',
  bad_number: 'There is no usable phone number for this member.',
  too_long: 'That message is too long. Keep it under 1,000 characters.',
  empty: 'Write a message first.',
};

/** An admin writes to one member through the Fisusu number. Only people who wrote to it lately, and have not said STOP. */
function MessageBox({ groupId, memberId, name }: { groupId: string; memberId: string; name: string }) {
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null);
  const first = name.split(' ')[0];
  return (
    <Card className="mt-6">
      <h2 className="type-h3">Message {first}</h2>
      <p className="type-desc mt-1">Sent from the Fisusu WhatsApp number, privately. It only works for people who have written to that number in the last 30 days and have not sent STOP.</p>
      <form
        className="mt-4 space-y-3"
        onSubmit={async (e) => {
          e.preventDefault();
          if (!text.trim() || busy) return;
          setBusy(true); setNote(null);
          try {
            const r = await op<{ MessageMember: { ok: boolean; reason: string | null } }>('MessageMember', { group: groupId, member: memberId, text: text.trim() });
            if (r.MessageMember.ok) { setNote({ ok: true, text: `On its way to ${first}.` }); setText(''); }
            else setNote({ ok: false, text: WHY[r.MessageMember.reason ?? ''] ?? 'That could not be sent.' });
          } catch (err) {
            setNote({ ok: false, text: err instanceof Error ? err.message : 'That could not be sent.' });
          } finally {
            setBusy(false);
          }
        }}
      >
        <Field label="Message" htmlFor="msg-text" hint={`${text.length}/1000`}>
          <textarea id="msg-text" value={text} onChange={(e) => setText(e.target.value.slice(0, 1000))} rows={3} className="type-body w-full rounded-xl border border-line-strong bg-surface px-4 py-3 text-ink shadow-input placeholder:text-ink-faint focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-400" placeholder="Hello, a quick reminder about this round…" />
        </Field>
        <Button type="submit" variant="primary" disabled={busy || !text.trim()}>{busy ? 'Sending…' : 'Send'}</Button>
        {note ? <p role="status" className={note.ok ? 'type-desc !text-brand-ink' : 'type-desc !text-test-fg'}>{note.text}</p> : null}
      </form>
    </Card>
  );
}

function MemberDetails() {
  const id = useSearchParams().get('id') ?? '';
  const { state, dispatch, api } = useAdmin();
  const auth = useAuth();
  const manage = auth.can('members.manage');
  const g = state.group;
  const m = memberOf(state, id);
  const live = state.payments.find((p) => p.memberId === id);
  const [history, setHistory] = useState<RawContribution[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [removing, setRemoving] = useState(false);
  const [reason, setReason] = useState('');

  const groupId = g.id;
  useEffect(() => {
    if (!api || !groupId || !m || m.invitation) return;
    let off = false;
    op<{ Contributions: RawContribution[] }>('MemberHistory', { id: groupId })
      .then((r) => { if (!off) setHistory(r.Contributions.filter((c) => c.member.id === id)); })
      .catch(() => { if (!off) setFailed(true); });
    return () => { off = true; };
  }, [api, groupId, id, m]);

  const rows: Row[] = useMemo(() => {
    if (!m || m.invitation) return [];
    if (api) {
      if (!history) return [];
      const out: Row[] = [];
      for (let r = 1; r <= Math.max(1, g.round); r++) {
        const row = currentRows(history, r).get(id);
        if (!row && r < g.round) continue;
        if (row?.status === 'own_turn') continue; // their turn to receive: nothing to pay that round
        const status = row ? toPayStatus(row.status) : 'due';
        out.push({
          round: r, due: roundDate(g, r), status,
          late: status === 'due' && row?.status === 'late',
          method: row?.payment_method ? METHODS[row.payment_method] : undefined,
          by: status === 'confirmed' ? (row?.admin_override ? 'admin' : 'receiver') : undefined,
          reason: status === 'rejected' ? (row?.rejection_reason ?? undefined) : undefined,
        });
      }
      return out.reverse();
    }
    // Demo: earlier rounds are example data (everyone paid); this round is the live state.
    const out: Row[] = [];
    for (let r = 1; r < g.round; r++) out.push({ round: r, due: roundDate(g, r), status: 'confirmed', method: 'bank', by: 'receiver' });
    if (m.status === 'active' && live) out.push({ round: g.round, due: roundDate(g, g.round), status: live.status, late: live.late, method: live.method, by: live.confirmedBy, reason: live.reason });
    return out.reverse();
  }, [api, history, g, id, m, live]);

  if (!m) {
    return (
      <>
        <PageHeader title="Member not found" />
        <EmptyState title="This member is not in the circle." action={<Button href="/admin/members">Back to members</Button>} />
      </>
    );
  }

  const money = (n: bigint) => formatMoney(n, g.currency);
  const paid = rows.filter((r) => r.status === 'confirmed').length;
  const lates = rows.filter((r) => r.late).length;
  const received = m.order < g.round;
  const turn = m.invitation ? 'Not set yet' : `Round ${m.order} · ${roundDate(g, m.order)}`;
  const canRemove = manage && !m.invitation && api?.me?.memberId !== m.id && !(m.order <= g.round && m.status === 'active' && (api ? g.status === 'active' : true));
  const current = paymentOf(state, id);

  return (
    <>
      <div className="mb-4">
        <Link href="/admin/members" className="type-small inline-flex items-center gap-1 text-brand-ink underline underline-offset-2"><ArrowLeft className="size-3.5" strokeWidth={1.5} />Members</Link>
      </div>
      <PageHeader title={m.name} subtitle={m.invitation ? 'Invited, has not joined yet' : `${received ? 'Received in' : 'Receives in'} ${turn}`}>
        {m.status === 'active' && current && current.status === 'due' ? (
          <Button disabled={!auth.can('reminders.send') || !!api?.busy} onClick={() => dispatch({ type: 'remind', memberIds: [m.id] })}>Remind</Button>
        ) : null}
        {api && m.apiStatus === 'pending_approval' && manage ? <Button variant="primary" disabled={api.busy} onClick={() => dispatch({ type: 'approveMember', memberId: m.id })}>Approve</Button> : null}
        {canRemove ? <Button disabled={!!api?.busy} onClick={() => setRemoving((v) => !v)}>Remove from circle</Button> : null}
      </PageHeader>

      {removing ? (
        <Card className="mb-6">
          <h2 className="type-h3">Remove {m.name}?</h2>
          <p className="type-desc mt-1">They are told, and the payout order closes up behind them. Past payments stay in the record.</p>
          <form
            className="mt-4 grid gap-4 md:grid-cols-[1fr_auto] md:items-end"
            onSubmit={(e) => {
              e.preventDefault();
              if (reason.trim().length < 3) return;
              void auth.guard('members.manage', `Remove ${m.name}`, () => dispatch({ type: 'removeMember', memberId: m.id, reason: reason.trim() }));
              setRemoving(false); setReason('');
            }}
          >
            <Field label="Reason" htmlFor="rm-reason"><Input id="rm-reason" value={reason} onChange={(e) => setReason(e.target.value)} autoComplete="off" /></Field>
            <Button type="submit" variant="primary" disabled={reason.trim().length < 3}>Remove</Button>
          </form>
        </Card>
      ) : null}

      <StatGrid
        hero={{ label: 'Paid so far', value: m.invitation ? '–' : money(BigInt(paid) * g.amount), hint: m.invitation ? undefined : `${paid} ${paid === 1 ? 'round' : 'rounds'} confirmed` }}
        cells={[
          { label: 'Turn to receive', value: m.invitation ? '–' : `Round ${m.order}`, info: 'The round in which this member receives the pot' },
          { label: 'Status', value: m.status === 'active' ? 'Joined' : 'Invited' },
          { label: 'Late payments', value: m.invitation ? '–' : String(lates) },
        ]}
      />

      <div className="mt-6 grid gap-6 lg:grid-cols-[280px_1fr] lg:items-start">
        <Card>
          <h2 className="type-h3">Details</h2>
          <dl className="mt-3 divide-y divide-line">
            {([
              ['WhatsApp', m.phone ? maskPhone(m.phone) : '—'],
              ['City', m.city],
              ['Bank account', m.invitation ? '—' : m.bankVerified ? 'Added' : 'Not added'],
              ['Payout turn', turn],
            ] as [string, string][]).map(([k, v]) => (
              <div key={k} className="flex justify-between gap-4 py-3">
                <dt className="type-desc">{k}</dt>
                <dd className="type-cell text-right font-medium text-ink-strong">{v}</dd>
              </div>
            ))}
          </dl>
          <p className="type-small mt-3">The full number and bank details are never shown here.</p>
        </Card>

        <div className="min-w-0">
          {m.invitation ? (
            <EmptyState small title="No payments yet." />
          ) : api && !history && !failed ? (
            <Card><p className="type-desc" role="status">Loading payment history…</p></Card>
          ) : failed ? (
            <Callout title="Could not load the payment history">Try again in a moment.</Callout>
          ) : (
            <TableCard minWidth={560} caption={`Payments by ${m.name}`}>
              <THead>
                <Tr><Th>Round</Th><Th>Due</Th><Th>Status</Th><Th>Method</Th><Th>Confirmed by</Th></Tr>
              </THead>
              <TBody>
                {rows.map((r) => (
                  <Tr key={r.round}>
                    <Td className="tabular-nums">{r.round}</Td>
                    <Td className="tabular-nums">{r.due}</Td>
                    <Td><PayBadge status={r.status} late={r.late} /></Td>
                    <Td>{r.method ? METHOD_LABEL[r.method] : '—'}</Td>
                    <Td>{r.by ? (r.by === 'admin' ? 'You (override)' : 'Receiver') : r.reason ? r.reason : '—'}</Td>
                  </Tr>
                ))}
              </TBody>
            </TableCard>
          )}
          {!api && !m.invitation ? <p className="type-small mt-3">Example data: earlier rounds in the demo circle are shown as paid.</p> : null}
          {rows.length === 0 && !m.invitation && (!api || history) ? <div className="mt-4"><EmptyState small title="No payments yet." /></div> : null}
        </div>
      </div>

      {api && g.id && m.status === 'active' && !m.invitation && manage && api.me?.memberId !== m.id ? <MessageBox groupId={g.id} memberId={m.id} name={m.name} /> : null}
    </>
  );
}

export default function MemberPage() {
  return (
    <Suspense fallback={<p className="type-desc" role="status">Loading…</p>}>
      <MemberDetails />
    </Suspense>
  );
}
