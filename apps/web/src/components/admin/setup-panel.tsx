'use client';

import { useState } from 'react';
import { formatMoney, parseAmount } from '@/lib/circle';
import { useAdmin } from './store';
import { Avatar, btnDark, btnTeal, Card, Chip, field, PageTitle } from './ui';

const CATEGORIES: [string, string][] = [
  ['friends_family', 'Friends and family'],
  ['market_traders', 'Market traders'],
  ['workplace', 'Workplace'],
  ['cooperative', 'Cooperative'],
  ['association', 'Association'],
  ['religious', 'Religious group'],
  ['diaspora', 'Diaspora'],
  ['student', 'Students'],
  ['business', 'Business'],
];

/** Connected mode: create the first circle, or get a forming one ready to activate. */
export function SetupPanel() {
  const { state, dispatch, api } = useAdmin();
  if (!api) return null;
  if (api.status === 'empty') return <CreateCircle />;

  const g = state.group;
  const pending = state.members.filter((m) => m.apiStatus === 'pending_approval');
  const waiting = state.members.filter((m) => m.apiStatus === 'pending_rules');
  const active = state.members.filter((m) => m.status === 'active').length;
  const min = g.minMembers ?? 3;
  const ready = g.status === 'ready';
  const isAdmin = !!api.me?.isAdmin;

  return (
    <>
      <PageTitle eyebrow={g.status === 'ready' ? 'Ready to start' : 'Getting set up'} title={g.name}>
        {isAdmin ? (
          <button type="button" className={btnTeal} disabled={!ready || api.busy} onClick={() => void api.activate()}>
            {api.busy ? 'Starting…' : 'Start the circle'}
          </button>
        ) : null}
      </PageTitle>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="p-6 sm:p-8">
          <h2 className="font-display text-xl font-semibold tracking-tight">Members</h2>
          <p className="mt-1.5 text-ink-soft">
            <span className="tabular-nums">{active}</span> of at least <span className="tabular-nums">{min}</span> members have joined.
            {ready ? ' You can start now.' : ` ${Math.max(0, min - active)} more needed to start.`}
          </p>
          <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-sand" role="img" aria-label={`${active} of ${min} members`}>
            <div className="h-full rounded-full bg-teal transition-all" style={{ width: `${Math.min(100, (active / min) * 100)}%` }} />
          </div>
          <ul className="mt-5 divide-y divide-line">
            {state.members.map((m) => (
              <li key={m.id} className="flex items-center justify-between gap-3 py-3">
                <div className="flex min-w-0 items-center gap-3">
                  <Avatar name={m.name} />
                  <p className="truncate font-medium">{m.name}</p>
                </div>
                {m.apiStatus === 'pending_approval' && isAdmin ? (
                  <button type="button" className={btnDark} disabled={api.busy} onClick={() => dispatch({ type: 'approveMember', memberId: m.id })}>
                    Approve
                  </button>
                ) : m.apiStatus === 'pending_rules' ? (
                  <Chip tone="amber">Reading the rules</Chip>
                ) : m.status === 'active' ? (
                  <Chip tone="teal">Joined</Chip>
                ) : (
                  <Chip tone="sand">Invited</Chip>
                )}
              </li>
            ))}
          </ul>
          {pending.length + waiting.length > 0 ? (
            <p className="mt-4 text-sm text-ink-soft">Members join in three steps: they accept the invite, you approve them, then they accept the group rules.</p>
          ) : null}
        </Card>

        <Card className="p-6 sm:p-8">
          <h2 className="font-display text-xl font-semibold tracking-tight">Invite people</h2>
          {g.inviteCode ? (
            <>
              <p className="mt-1.5 text-ink-soft">Share this code. Anyone who enters it can ask to join, and you approve them.</p>
              <p className="mt-4 select-all rounded-2xl bg-teal-tint px-5 py-4 text-center font-mono text-2xl tracking-[0.3em] text-teal-deep" aria-label={`Invite code ${g.inviteCode}`}>{g.inviteCode}</p>
            </>
          ) : null}
          <p className="mt-5 text-sm text-ink-soft">You can also invite by phone number from the Members page.</p>
          <dl className="mt-5 grid grid-cols-2 gap-3 text-sm">
            <div className="rounded-2xl bg-paper p-4"><dt className="text-ink-soft">Each member pays</dt><dd className="mt-1 font-display text-xl font-semibold tabular-nums">{formatMoney(g.amount, g.currency)}</dd></div>
            <div className="rounded-2xl bg-paper p-4"><dt className="text-ink-soft">Round pays</dt><dd className="mt-1 font-display text-xl font-semibold tabular-nums">{formatMoney(g.amount * BigInt(Math.max(active, 1)), g.currency)}</dd></div>
          </dl>
        </Card>
      </div>
    </>
  );

}

function CreateCircle() {
  const { api } = useAdmin();
  const [name, setName] = useState('');
  const [category, setCategory] = useState('friends_family');
  const [currency, setCurrency] = useState<'NGN' | 'USD'>('NGN');
  const [amountText, setAmountText] = useState('20000');
  const [frequency, setFrequency] = useState<'weekly' | 'biweekly' | 'monthly'>('weekly');
  const [start, setStart] = useState(() => new Date(Date.now() + 7 * 86_400_000).toISOString().slice(0, 10));
  const [mode, setMode] = useState<'direct' | 'collector'>('direct');
  const [err, setErr] = useState('');
  const amount = parseAmount(amountText);
  if (!api) return null;

  return (
    <>
      <PageTitle eyebrow="Welcome" title="Create your circle" />
      <Card className="max-w-2xl p-6 sm:p-8">
        <form
          className="space-y-5"
          noValidate
          onSubmit={async (e) => {
            e.preventDefault();
            setErr('');
            if (name.trim().length < 2) return setErr('Give your circle a name.');
            if (!amount) return setErr('Enter the contribution amount.');
            await api.createGroup({ name: name.trim(), category, currency, contribution_amount: Number(amount), contribution_frequency: frequency, start_date: start, receive_mode: mode });
          }}
        >
          <div>
            <label htmlFor="cg-name" className="text-sm font-medium">Circle name</label>
            <input id="cg-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Ajo Lagos Traders" className={`${field} mt-1.5`} maxLength={80} />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="cg-cat" className="text-sm font-medium">What kind of group</label>
              <select id="cg-cat" value={category} onChange={(e) => setCategory(e.target.value)} className={`${field} mt-1.5`}>
                {CATEGORIES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
              </select>
            </div>
            <div>
              <label htmlFor="cg-start" className="text-sm font-medium">First payment due</label>
              <input id="cg-start" type="date" value={start} onChange={(e) => setStart(e.target.value)} className={`${field} mt-1.5`} />
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-[1fr_auto_1fr]">
            <div>
              <label htmlFor="cg-amount" className="text-sm font-medium">Each member pays</label>
              <input id="cg-amount" inputMode="numeric" value={amountText} onChange={(e) => setAmountText(e.target.value)} className={`${field} mt-1.5 tabular-nums`} />
            </div>
            <div>
              <label htmlFor="cg-cur" className="text-sm font-medium">Currency</label>
              <select id="cg-cur" value={currency} onChange={(e) => setCurrency(e.target.value as 'NGN' | 'USD')} className={`${field} mt-1.5`}>
                <option>NGN</option>
                <option>USD</option>
              </select>
            </div>
            <div>
              <label htmlFor="cg-freq" className="text-sm font-medium">How often</label>
              <select id="cg-freq" value={frequency} onChange={(e) => setFrequency(e.target.value as 'weekly' | 'biweekly' | 'monthly')} className={`${field} mt-1.5`}>
                <option value="weekly">Weekly</option>
                <option value="biweekly">Every 2 weeks</option>
                <option value="monthly">Monthly</option>
              </select>
            </div>
          </div>
          <fieldset>
            <legend className="text-sm font-medium">Who receives each round’s money?</legend>
            <div className="mt-2.5 space-y-3">
              {([['direct', 'Straight to the person whose turn it is', 'Recommended. You never receive the money.'], ['collector', 'Through one named collector', 'You collect and pass the pot on. Every member is told first.']] as const).map(([v, t, b]) => (
                <label key={v} className="block cursor-pointer">
                  <input type="radio" name="cg-mode" className="peer sr-only" checked={mode === v} onChange={() => setMode(v)} />
                  <span className="block rounded-2xl border border-line bg-paper p-4 transition peer-checked:border-teal peer-checked:bg-teal-tint peer-focus-visible:ring-2 peer-focus-visible:ring-teal/40">
                    <span className="block font-semibold">{t}</span>
                    <span className="mt-0.5 block text-sm text-ink-soft">{b}</span>
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
          {err ? <p role="alert" className="text-sm font-medium text-danger">{err}</p> : null}
          <button type="submit" className={btnTeal} disabled={api.busy}>{api.busy ? 'Creating…' : 'Create circle'}</button>
        </form>
      </Card>
    </>
  );
}
