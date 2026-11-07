'use client';

import { useState } from 'react';
import { useAuth } from '@/components/admin/auth';
import { useAdmin } from '@/components/admin/store';
import { Avatar, btnDark, btnLine, Card, Chip, field, PageTitle } from '@/components/admin/ui';
import { PERMISSIONS, PERMISSION_LABEL, ROLES, ROLE_BLURB, ROLE_LABEL, can, maskNumber, type AdminRole } from '@/lib/auth/security';

export default function Team() {
  const a = useAuth();
  const { api } = useAdmin();
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [role, setRole] = useState<AdminRole>('treasurer');
  const phoneOk = /^\+?[0-9]{8,15}$/.test(phone.replace(/[\s\-()]/g, ''));
  const manage = a.can('team.manage');

  return (
    <>
      <PageTitle eyebrow="Co-admins" title="Team" />
      {api ? (
        <p role="status" className="mb-6 rounded-2xl bg-amber-tint px-4 py-3 text-sm text-amber-ink">
          Not connected to the server yet. Nothing you change here is saved or enforced. Sign-in protection and roles are still being built.
        </p>
      ) : null}
      <p className="mb-6 max-w-2xl text-ink-soft">Share the work without sharing everything. A treasurer can confirm payments but not change the rules. Nobody on the team receives the pot unless it is their turn.</p>
      <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <Card>
          <ul className="divide-y divide-line">
            {a.sec.team.map((m) => (
              <li key={m.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 sm:px-6">
                <div className="flex min-w-0 items-center gap-3">
                  <Avatar name={m.name} />
                  <div className="min-w-0">
                    <p className="font-medium">{m.name}</p>
                    <p className="text-sm tabular-nums text-ink-soft">{maskNumber(m.phone)}</p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  {m.you ? (
                    <Chip tone="teal">Owner</Chip>
                  ) : (
                    <>
                      <label className="sr-only" htmlFor={`role-${m.id}`}>Role for {m.name}</label>
                      <select id={`role-${m.id}`} className={`${field} !w-auto !py-2 text-sm`} value={m.role} disabled={!manage} onChange={(e) => a.guard('team.manage', `Change ${m.name}’s role`, () => a.setTeamRole(m.id, e.target.value as AdminRole))}>
                        {ROLES.filter((r) => r !== 'owner').map((r) => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}
                      </select>
                      <button type="button" className={btnLine} disabled={!manage} onClick={() => a.guard('team.manage', `Remove ${m.name}`, () => a.removeTeam(m.id))}>Remove</button>
                    </>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </Card>

        <Card className="p-6">
          <h2 className="font-display text-xl font-semibold tracking-tight">Invite a co-admin</h2>
          <form
            className="mt-4 space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              if (name.trim().length < 2 || !phoneOk) return;
              a.guard('team.manage', `Invite ${name.trim()}`, () => { a.addTeam(name, phone, role); setName(''); setPhone(''); });
            }}
          >
            <div>
              <label htmlFor="tm-name" className="text-sm font-medium">Name</label>
              <input id="tm-name" value={name} onChange={(e) => setName(e.target.value)} className={`${field} mt-1.5`} autoComplete="off" />
            </div>
            <div>
              <label htmlFor="tm-phone" className="text-sm font-medium">WhatsApp number</label>
              <input id="tm-phone" type="tel" inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+234 801 234 5678" className={`${field} mt-1.5`} autoComplete="off" />
            </div>
            <div>
              <label htmlFor="tm-role" className="text-sm font-medium">Role</label>
              <select id="tm-role" value={role} onChange={(e) => setRole(e.target.value as AdminRole)} className={`${field} mt-1.5`}>
                {ROLES.filter((r) => r !== 'owner').map((r) => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}
              </select>
              <p className="mt-1.5 text-xs text-ink-soft">{ROLE_BLURB[role]}</p>
            </div>
            <button type="submit" className={btnDark} disabled={!manage || name.trim().length < 2 || !phoneOk}>Send invite</button>
            {!manage ? <p className="text-xs text-ink-soft">Only the owner can change the team.</p> : null}
          </form>
        </Card>
      </div>

      <Card className="mt-6 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[34rem] text-left text-sm">
            <caption className="px-5 pt-5 text-left font-display text-xl font-semibold tracking-tight sm:px-6">What each role can do</caption>
            <thead>
              <tr className="text-ink-soft">
                <th scope="col" className="px-5 py-3 font-medium sm:px-6">Action</th>
                {ROLES.map((r) => <th key={r} scope="col" className="px-3 py-3 text-center font-medium">{ROLE_LABEL[r]}</th>)}
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {PERMISSIONS.map((p) => (
                <tr key={p}>
                  <th scope="row" className="px-5 py-3 font-normal sm:px-6">{PERMISSION_LABEL[p]}</th>
                  {ROLES.map((r) => (
                    <td key={r} className="px-3 py-3 text-center">
                      {can(r, p) ? <span className="text-teal" aria-label="Allowed">●</span> : <span className="text-line" aria-label="Not allowed">○</span>}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="border-t border-line px-5 py-3 text-xs text-ink-soft sm:px-6">Sensitive actions (overriding a payment, changing the payout mode, the team or security) ask for a fresh code, even when you are signed in.</p>
      </Card>
    </>
  );
}
