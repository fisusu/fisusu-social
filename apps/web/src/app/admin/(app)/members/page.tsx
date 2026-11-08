'use client';

import { Check, Minus } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { useAuth } from '@/components/admin/auth';
import { useAdmin } from '@/components/admin/store';
import { Badge, Button, Callout, EmptyState, Field, Input, NameCell, PageHeader, SearchInput, SegmentedControl, TableCard, TBody, Td, Th, THead, Tr, Card, initials } from '@/components/ui';
import { maskPhone } from '@/lib/admin/model';

type Filter = 'all' | 'active' | 'invited';

export default function Members() {
  const { state, dispatch, api } = useAdmin();
  const auth = useAuth();
  const manage = auth.can('members.manage');
  const [filter, setFilter] = useState<Filter>('all');
  const [query, setQuery] = useState('');
  const [inviting, setInviting] = useState(false);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const phoneOk = /^\+?[0-9]{8,15}$/.test(phone.replace(/[\s\-()]/g, ''));
  const active = state.members.filter((m) => m.status === 'active').length;
  const rows = [...state.members]
    .sort((a, b) => a.order - b.order)
    .filter((m) => (filter === 'all' ? true : filter === 'active' ? m.status === 'active' : m.status === 'invited'))
    .filter((m) => !query || m.name.toLowerCase().includes(query.toLowerCase()));

  return (
    <>
      <PageHeader title="Members" subtitle={`${active} active · ${state.members.length - active} invited`}>
        <Button variant="primary" disabled={!manage} onClick={() => setInviting((v) => !v)}>Invite a member</Button>
      </PageHeader>

      {inviting ? (
        <Card className="mb-6">
          <h2 className="type-h3">Invite a member</h2>
          <form
            className="mt-4 grid gap-4 md:grid-cols-[1fr_1fr_auto] md:items-end"
            onSubmit={(e) => {
              e.preventDefault();
              if (name.trim().length < 2 || !phoneOk) return;
              dispatch({ type: 'addMember', name, phone });
              setName('');
              setPhone('');
              setInviting(false);
            }}
          >
            <Field label="Name" htmlFor="m-name"><Input id="m-name" value={name} onChange={(e) => setName(e.target.value)} autoComplete="off" /></Field>
            <Field label="WhatsApp number" htmlFor="m-phone" hint={phone && !phoneOk ? 'Enter the number with its country code.' : undefined}>
              <Input id="m-phone" type="tel" inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+234 801 234 5678" autoComplete="off" />
            </Field>
            <Button type="submit" variant="primary" disabled={!manage || name.trim().length < 2 || !phoneOk}>Send invite</Button>
          </form>
          <p className="type-small mt-3">They are only added once they say yes. Nobody is messaged about money before that.</p>
        </Card>
      ) : null}

      <TableCard
        minWidth={820}
        caption="Members of this circle"
        toolbar={
          <>
            <SegmentedControl<Filter> label="Show members" value={filter} onChange={setFilter} options={[{ value: 'all', label: 'All' }, { value: 'active', label: 'Active' }, { value: 'invited', label: 'Invited' }]} />
            <SearchInput label="Search members" placeholder="Search members" value={query} onChange={setQuery} />
          </>
        }
      >
        <THead>
          <Tr>
            <Th>Member</Th>
            <Th>WhatsApp</Th>
            <Th>Status</Th>
            <Th>Bank</Th>
            <Th>Turn</Th>
            <Th className="text-right">Actions</Th>
          </Tr>
        </THead>
        <TBody>
          {rows.map((m) => (
            <Tr key={m.id}>
              <Td rowHeader><Link href={`/admin/member?id=${encodeURIComponent(m.id)}`} className="block rounded-md hover:opacity-80 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-400"><NameCell tile={initials(m.name)} name={m.name} tag={m.city !== '—' ? m.city : undefined} /></Link></Td>
              <Td className="tabular-nums">{m.phone ? maskPhone(m.phone) : '—'}</Td>
              <Td>
                {m.status === 'active' ? <Badge variant="on">{api ? 'Joined' : 'On WhatsApp'}</Badge> : api && m.apiStatus === 'pending_approval' ? <Badge variant="action">Needs your approval</Badge> : api && m.apiStatus === 'pending_rules' ? <Badge variant="action">Reading the rules</Badge> : <Badge variant="off">{api ? 'Invited' : 'Waiting for YES'}</Badge>}
              </Td>
              <Td>{m.invitation ? <span className="text-ink-subtle">–</span> : m.bankVerified ? <Check aria-label="Bank added" className="size-4 text-brand-ink" strokeWidth={1.5} /> : <Minus aria-label="Bank not added" className="size-4 text-ink-subtle" strokeWidth={1.5} />}</Td>
              <Td className="tabular-nums">{m.invitation ? '–' : m.order}</Td>
              <Td className="text-right">
                <Button href={`/admin/member?id=${encodeURIComponent(m.id)}`} className="mr-2">View</Button>
                {api && m.apiStatus === 'pending_approval' && manage ? <Button disabled={api.busy} onClick={() => dispatch({ type: 'approveMember', memberId: m.id })}>Approve</Button> : null}
                {!api && m.status === 'invited' ? <Button disabled={!manage} onClick={() => dispatch({ type: 'resendInvite', memberId: m.id })}>Resend invite</Button> : null}
              </Td>
            </Tr>
          ))}
        </TBody>
      </TableCard>
      {rows.length === 0 ? <div className="mt-4"><EmptyState small title="No members match." /></div> : null}

      {state.group.whatsappConnected ? (
        <Callout className="mt-6" title="Connected to WhatsApp">
          The Fisusu bot is connected to this circle’s WhatsApp group. People who reply <span className="type-code rounded-xs bg-surface px-1.5 py-0.5">YES</span> in the group appear here for your approval. After you approve them, they read and accept the rules by messaging the bot privately.
        </Callout>
      ) : (
        <Callout className="mt-6" title="Already have a WhatsApp group?">
          Add the Fisusu number to the group. A WhatsApp group admin then sends <span className="type-code rounded-xs bg-surface px-1.5 py-0.5">/connect</span> and your circle code{state.group.inviteCode ? <> (<span className="type-code rounded-xs bg-surface px-1.5 py-0.5">{state.group.inviteCode}</span>)</> : ''}, from the phone number on their Fisusu account. Members then reply YES in the group, and you approve them here.
        </Callout>
      )}
    </>
  );
}
