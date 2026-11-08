'use client';

import { Check, Minus } from 'lucide-react';
import { useState } from 'react';
import { useAuth } from '@/components/admin/auth';
import { useAdmin } from '@/components/admin/store';
import { Button, Callout, Card, Field, Input, NameCell, PageHeader, Select, TableCard, TBody, Td, Th, THead, Tr, initials } from '@/components/ui';
import { PERMISSIONS, PERMISSION_LABEL, ROLES, ROLE_BLURB, ROLE_LABEL, can, maskNumber, type AdminRole } from '@/lib/auth/security';

export default function Team() {
  const a = useAuth();
  const { api } = useAdmin();
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [role, setRole] = useState<AdminRole>('treasurer');
  const phoneOk = /^\+?[0-9]{8,15}$/.test(phone.replace(/[\s\-()]/g, ''));
  const manage = a.can('team.manage');
  const assignable = ROLES.filter((r) => r !== 'owner');

  return (
    <>
      <PageHeader title="Team" subtitle="Share the work without sharing everything. A treasurer can confirm payments but not change the rules." />
      {api ? <Callout className="mb-6">Not connected to the server yet. Nothing you change here is saved or enforced. Sign-in protection and roles are still being built.</Callout> : null}

      <TableCard caption="People who help run this circle">
        <THead>
          <Tr><Th>Person</Th><Th>WhatsApp</Th><Th>Role</Th><Th className="text-right">Actions</Th></Tr>
        </THead>
        <TBody>
          {a.sec.team.map((m) => (
            <Tr key={m.id}>
              <Td rowHeader><NameCell tile={initials(m.name)} name={m.name} /></Td>
              <Td className="tabular-nums">{maskNumber(m.phone)}</Td>
              <Td>
                {m.you ? 'Owner' : (
                  <Select aria-label={`Role for ${m.name}`} className="!w-40" value={m.role} disabled={!manage} onChange={(e) => a.guard('team.manage', `Change ${m.name}’s role`, () => a.setTeamRole(m.id, e.target.value as AdminRole))}>
                    {assignable.map((r) => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}
                  </Select>
                )}
              </Td>
              <Td className="text-right">{m.you ? null : <Button disabled={!manage} onClick={() => a.guard('team.manage', `Remove ${m.name}`, () => a.removeTeam(m.id))}>Remove</Button>}</Td>
            </Tr>
          ))}
        </TBody>
      </TableCard>

      <h2 className="type-h2 mb-4 mt-12">Invite a co-admin</h2>
      <Card>
        <form
          className="grid gap-4 md:grid-cols-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (name.trim().length < 2 || !phoneOk) return;
            a.guard('team.manage', `Invite ${name.trim()}`, () => { a.addTeam(name, phone, role); setName(''); setPhone(''); });
          }}
        >
          <Field label="Name" htmlFor="tm-name"><Input id="tm-name" value={name} onChange={(e) => setName(e.target.value)} autoComplete="off" /></Field>
          <Field label="WhatsApp number" htmlFor="tm-phone"><Input id="tm-phone" type="tel" inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+234 801 234 5678" autoComplete="off" /></Field>
          <Field label="Role" htmlFor="tm-role" hint={ROLE_BLURB[role]}>
            <Select id="tm-role" className="!w-full" value={role} onChange={(e) => setRole(e.target.value as AdminRole)}>
              {assignable.map((r) => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}
            </Select>
          </Field>
          <div className="flex items-end">
            <Button type="submit" variant="primary" disabled={!manage || name.trim().length < 2 || !phoneOk}>Send invite</Button>
          </div>
          {!manage ? <p className="type-small md:col-span-2">Only the owner can change the team.</p> : null}
        </form>
      </Card>

      <h2 className="type-h2 mb-4 mt-12">What each role can do</h2>
      <TableCard caption="What each role can do">
        <THead>
          <Tr><Th /><Th colSpan={ROLES.length} grouped>Roles</Th></Tr>
          <Tr><Th>Action</Th>{ROLES.map((r, i) => <Th key={r} grouped={i === 0} className="text-center">{ROLE_LABEL[r]}</Th>)}</Tr>
        </THead>
        <TBody>
          {PERMISSIONS.map((p) => (
            <Tr key={p}>
              <Td rowHeader>{PERMISSION_LABEL[p]}</Td>
              {ROLES.map((r, i) => (
                <Td key={r} className={`text-center ${i === 0 ? 'border-l border-line' : ''}`}>
                  {can(r, p) ? <Check aria-label="Allowed" className="mx-auto size-4 text-brand-ink" strokeWidth={1.5} /> : <Minus aria-label="Not allowed" className="mx-auto size-4 text-ink-subtle" strokeWidth={1.5} />}
                </Td>
              ))}
            </Tr>
          ))}
        </TBody>
      </TableCard>
      <Callout className="mt-6" title="Fresh code for sensitive actions">
        Overriding a payment, changing the payout mode, the team or security settings asks for a fresh code, even when you are signed in.
      </Callout>
    </>
  );
}
