'use client';

import { useAdmin } from '@/components/admin/store';
import { Badge, NameCell, PageHeader, TableCard, TBody, Td, Th, THead, Tr, initials } from '@/components/ui';
import { formatMoney, FREQUENCIES } from '@/lib/circle';
import { roundDate } from '@/lib/admin/model';

export default function Schedule() {
  const { state } = useAdmin();
  const g = state.group;
  const ordered = [...state.members].sort((a, b) => a.order - b.order);
  const pot = formatMoney(g.amount * BigInt(Math.max(ordered.length - 1, 1)), g.currency);

  return (
    <>
      <PageHeader title="Schedule" subtitle={`${FREQUENCIES[g.frequency].label} · ${formatMoney(g.amount, g.currency)} each. One member receives ${pot} each round (everyone else’s payment), in this order.`} />
      <TableCard caption="Payout order, round by round">
        <THead>
          <Tr>
            <Th>Round</Th>
            <Th>Receiver</Th>
            <Th>Date</Th>
            <Th>Status</Th>
          </Tr>
        </THead>
        <TBody>
          {ordered.map((m) => {
            const status = m.order < g.round ? 'done' : m.order === g.round ? 'now' : 'next';
            return (
              <Tr key={m.id}>
                <Td className="tabular-nums">{m.order}</Td>
                <Td rowHeader><NameCell tile={initials(m.name)} name={m.name} tag={m.city !== '—' ? m.city : undefined} /></Td>
                <Td>{roundDate(g, m.order)}</Td>
                <Td>{status === 'done' ? <Badge variant="on">Paid out</Badge> : status === 'now' ? <Badge variant="action">This round</Badge> : <Badge variant="off">Upcoming</Badge>}</Td>
              </Tr>
            );
          })}
        </TBody>
      </TableCard>
      <p className="type-desc mt-4">Swapping turns is coming: members will ask on WhatsApp and both sides confirm.</p>
    </>
  );
}
