'use client';

import { useState } from 'react';
import { useAuth } from '@/components/admin/auth';
import { useAdmin } from '@/components/admin/store';
import { Avatar, btnDark, btnLine, Card, Chip, field, PageTitle } from '@/components/admin/ui';
import { maskPhone } from '@/lib/admin/model';

export default function Members() {
  const { state, dispatch, api } = useAdmin();
  const auth = useAuth();
  const manage = auth.can('members.manage');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const active = state.members.filter((m) => m.status === 'active').length;
  const phoneOk = /^\+?[0-9]{8,15}$/.test(phone.replace(/[\s\-()]/g, ''));

  return (
    <>
      <PageTitle eyebrow={`${active} active · ${state.members.length - active} invited`} title="Members" />

      <div className="grid gap-6 lg:grid-cols-[1.6fr_1fr]">
        <Card>
          <ul className="divide-y divide-line">
            {[...state.members].sort((a, b) => a.order - b.order).map((m) => (
              <li key={m.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 sm:px-6">
                <div className="flex min-w-0 items-center gap-4">
                  <span className="relative">
                    <Avatar name={m.name} />
                    <span className="absolute -bottom-1 -right-1 grid size-5 place-items-center rounded-full border-2 border-card bg-ink font-display text-[10px] font-semibold tabular-nums text-paper" title={`Payout position ${m.order}`}>{m.order}</span>
                  </span>
                  <div className="min-w-0">
                    <p className="truncate font-medium">{m.name} <span className="font-normal text-ink-soft">· {m.city}</span></p>
                    <p className="text-sm tabular-nums text-ink-soft">{maskPhone(m.phone)}</p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {m.status === 'active' ? <Chip tone="teal">{api ? 'Joined' : 'On WhatsApp'}</Chip> : api && m.apiStatus === 'pending_approval' ? <Chip tone="amber">Needs your approval</Chip> : api && m.apiStatus === 'pending_rules' ? <Chip tone="amber">Reading the rules</Chip> : <Chip tone="amber">{api ? 'Invited' : 'Waiting for YES'}</Chip>}
                  {!m.invitation ? (m.bankVerified ? <Chip tone="sand">Bank added</Chip> : <Chip tone="sand">Bank not added</Chip>) : null}
                  {api && m.apiStatus === 'pending_approval' && auth.can('members.manage') ? (
                    <button type="button" className={btnDark} disabled={api.busy} onClick={() => dispatch({ type: 'approveMember', memberId: m.id })}>Approve</button>
                  ) : null}
                  {!api && m.status === 'invited' ? (
                    <button type="button" className={btnLine} disabled={!manage} onClick={() => dispatch({ type: 'resendInvite', memberId: m.id })}>Resend invite</button>
                  ) : null}
                </div>
              </li>
            ))}
          </ul>
        </Card>

        <div className="flex flex-col gap-6">
          <Card className="p-6">
            <h2 className="font-display text-xl font-semibold tracking-tight">Add a member</h2>
            <form
              className="mt-4 space-y-4"
              onSubmit={(e) => {
                e.preventDefault();
                if (name.trim().length < 2 || !phoneOk) return;
                dispatch({ type: 'addMember', name, phone });
                setName('');
                setPhone('');
              }}
            >
              <div>
                <label htmlFor="m-name" className="text-sm font-medium">Name</label>
                <input id="m-name" value={name} onChange={(e) => setName(e.target.value)} className={`${field} mt-1.5`} autoComplete="off" />
              </div>
              <div>
                <label htmlFor="m-phone" className="text-sm font-medium">WhatsApp number</label>
                <input id="m-phone" type="tel" inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+234 801 234 5678" className={`${field} mt-1.5`} autoComplete="off" />
                {phone && !phoneOk ? <p className="mt-1.5 text-sm text-danger">Enter the number with its country code.</p> : null}
              </div>
              <button type="submit" className={btnDark} disabled={!manage || name.trim().length < 2 || !phoneOk}>Send invite</button>
              {!manage ? <p className="text-xs text-ink-soft">Your role cannot invite members.</p> : null}
              <p className="text-xs leading-relaxed text-ink-soft">They are only added once they reply YES on WhatsApp. Nobody is messaged about the money before that.</p>
            </form>
          </Card>

          <Card className="bg-teal-tint p-6">
            <h2 className="font-display text-xl font-semibold tracking-tight">Already have a WhatsApp group?</h2>
            <p className="mt-2 text-sm leading-relaxed text-ink-soft">
              Add the Fisusu number to the group and send <span className="rounded bg-card px-1.5 py-0.5 font-mono text-[13px] text-ink">/connect</span>. We list who is in it, you pick who to invite, and each person confirms with one tap.
            </p>
            <p className="mt-3 text-xs text-ink-soft">Coming with the WhatsApp connection.</p>
          </Card>
        </div>
      </div>
    </>
  );
}
