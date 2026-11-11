'use client';

import { useState } from 'react';
import { Badge, Button, Callout, Card, CopyField, Field, Input, NameCell, PageHeader, Select, TableCard, TBody, Td, Th, THead, Tr, initials } from '@/components/ui';
import { formatMoney, parseAmount } from '@/lib/circle';
import { Ticket } from 'lucide-react';
import { useAdmin } from './store';
import { Survey } from './survey';

const CATEGORIES: [string, string][] = [
  ['friends_family', 'Friends and family'], ['market_traders', 'Market traders'], ['workplace', 'Workplace'], ['cooperative', 'Cooperative'],
  ['association', 'Association'], ['religious', 'Religious group'], ['diaspora', 'Diaspora'], ['student', 'Students'], ['business', 'Business'],
];

/** Connected mode: create the first circle, or get a forming one ready to start. */
export function SetupPanel() {
  const { state, dispatch, api } = useAdmin();
  if (!api) return null;
  if (api.status === 'empty') return <CreateCircle />;

  const g = state.group;
  const active = state.members.filter((m) => m.status === 'active').length;
  const min = g.minMembers ?? 3;
  const ready = g.status === 'ready';
  const isAdmin = !!api.me?.isAdmin;
  const pct = Math.min(100, Math.round((active / min) * 100));
  const waiting = state.members.filter((m) => m.apiStatus === 'pending_approval').length;
  const reading = state.members.filter((m) => m.apiStatus === 'pending_rules').length;
  const reached = state.members.length > 1 || !!g.whatsappConnected || !!g.telegramConnected;
  const mine = state.members.find((m) => m.id === api.me?.memberId);
  const noBank = state.members.filter((m) => m.status === 'active' && !m.bankVerified && m.id !== mine?.id).length;
  const steps: { title: string; body: string; done: boolean; href?: string; cta?: string }[] = [
    { title: 'Create your circle', body: '', done: true },
    { title: 'Add your bank account', body: 'So members can see where to pay you when it is your turn. It takes a minute.', done: !!mine?.bankVerified, href: '/admin/settings#bank', cta: 'Add my bank account' },
    { title: 'Bring your people in', body: 'Connect the WhatsApp or Telegram group your circle already uses, or send people an invite link one by one.', done: reached, href: '/admin/members', cta: 'Connect a group or invite people' },
    { title: 'Approve the people who ask to join', body: waiting ? `${waiting} ${waiting === 1 ? 'person is' : 'people are'} waiting for you.` : 'People appear here once they tap the invite or say YES. Approve the ones you know.', done: reached && waiting === 0 && state.members.length >= min, href: '/admin/members', cta: waiting ? `Approve ${waiting} ${waiting === 1 ? 'person' : 'people'}` : 'See who has asked' },
    { title: 'Everyone agrees to the rules', body: `${active} of at least ${min} have agreed.${reading ? ` ${reading} still ${reading === 1 ? 'has' : 'have'} to send RULES and then AGREE to the Fisusu bot. Remind them in your group.` : ''}${noBank ? ` ${noBank} ${noBank === 1 ? 'member has' : 'members have'} not added a bank account yet. They send BANK to the Fisusu bot, or you can see who on the Members page.` : ''}`, done: ready },
    { title: 'Start the circle', body: ready ? 'Everyone needed has agreed. Press “Start the circle” at the top of this page. Members are told, and the first payment becomes due.' : 'The button at the top of this page unlocks when enough people have agreed.', done: false },
  ];
  const stepNow = steps.findIndex((x) => !x.done) + 1;

  return (
    <>
      <PageHeader title={g.name} subtitle={ready ? 'Ready to start. Everyone needed has joined.' : 'Getting set up. Invite people and approve them to start.'}>
        {isAdmin ? <Button variant="primary" disabled={!ready || api.busy} onClick={() => void api.activate()}>{api.busy ? 'Starting…' : 'Start the circle'}</Button> : null}
      </PageHeader>

      <div className="grid gap-6 lg:grid-cols-[1fr_320px] lg:items-start">
        <div className="min-w-0 space-y-6">
          <Card>
            <h2 className="type-h3">Members</h2>
            <p className="type-desc mt-1"><span className="tabular-nums">{active}</span> of at least <span className="tabular-nums">{min}</span> have joined. {ready ? 'You can start now.' : `${Math.max(0, min - active)} more needed to start.`}</p>
            <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-line" role="img" aria-label={`${active} of ${min} members`}>
              <div className="h-full rounded-full bg-brand-700 transition-all" style={{ width: `${pct}%` }} />
            </div>
          </Card>
          <TableCard caption="People in this circle" minWidth={420}>
            <THead><Tr><Th>Member</Th><Th>Status</Th><Th className="text-right">Actions</Th></Tr></THead>
            <TBody>
              {state.members.map((m) => (
                <Tr key={m.id}>
                  <Td rowHeader><NameCell tile={initials(m.name)} name={m.name} /></Td>
                  <Td>{m.status === 'active' ? <Badge variant="on">Joined</Badge> : m.apiStatus === 'pending_approval' ? <Badge variant="action">Needs your approval</Badge> : m.apiStatus === 'pending_rules' ? <Badge variant="action">Reading the rules</Badge> : <Badge variant="off">Invited</Badge>}</Td>
                  <Td className="text-right">{m.apiStatus === 'pending_approval' && isAdmin ? <Button disabled={api.busy} onClick={() => dispatch({ type: 'approveMember', memberId: m.id })}>Approve</Button> : null}</Td>
                </Tr>
              ))}
            </TBody>
          </TableCard>
          <Card>
            <h2 className="type-h3">Getting started</h2>
            <p className="type-desc mt-1">Six steps to a running circle. You are on step {stepNow}. <a className="text-brand-ink underline underline-offset-2" href="https://fisusu.social/how-it-works/admin" target="_blank" rel="noopener noreferrer">See every step with pictures</a>.</p>
            <ol className="mt-4 space-y-3">
              {steps.map((st, i) => (
                <li key={st.title} className="flex gap-3">
                  <span aria-hidden="true" className={st.done ? 'grid size-6 shrink-0 place-items-center rounded-full bg-brand-700 text-xs font-medium text-white' : i + 1 === stepNow ? 'grid size-6 shrink-0 place-items-center rounded-full border border-brand-400 text-xs font-medium text-brand-ink' : 'grid size-6 shrink-0 place-items-center rounded-full border border-line-strong text-xs text-ink-subtle'}>{st.done ? '✓' : i + 1}</span>
                  <div className="min-w-0">
                    <p className={st.done ? 'type-cell text-ink-subtle line-through' : 'type-cell font-medium text-ink-strong'}>{st.title}<span className="sr-only">{st.done ? ' (done)' : ''}</span></p>
                    {!st.done ? <p className="type-desc mt-0.5">{st.body}</p> : null}
                    {!st.done && st.href && i + 1 === stepNow ? <div className="mt-2"><Button href={st.href}>{st.cta}</Button></div> : null}
                  </div>
                </li>
              ))}
            </ol>
          </Card>
        </div>
        <div className="space-y-6">
          {g.inviteCode ? <CopyField icon={<Ticket className="size-4" strokeWidth={1.5} />} label="Invite code" value={g.inviteCode} /> : null}
          <Card>
            <h2 className="type-h3">The numbers</h2>
            <dl className="mt-3 divide-y divide-line">
              <div className="flex justify-between py-2.5"><dt className="type-desc">Each member pays</dt><dd className="type-cell font-medium text-ink-strong tabular-nums">{formatMoney(g.amount, g.currency)}</dd></div>
              <div className="flex justify-between py-2.5"><dt className="type-desc">The receiver collects</dt><dd className="type-cell font-medium text-ink-strong tabular-nums">{formatMoney(g.amount * BigInt(Math.max(active - 1, 1)), g.currency)}</dd></div>
            </dl>
          </Card>
        </div>
      </div>
    </>
  );
}

export interface CircleDefaults { name?: string; category?: string; currency?: 'NGN' | 'USD'; amount?: string; frequency?: 'weekly' | 'biweekly' | 'monthly'; mode?: 'direct' | 'collector' }

/** The form that makes a circle. Used for the first one and for every further one. */
export function CreateCircle({ title = 'Create your circle', subtitle = 'Four short questions. You can invite people as soon as it exists.', defaults = {}, onCreated }: { title?: string; subtitle?: string; defaults?: CircleDefaults; onCreated?: () => void }) {
  const { api } = useAdmin();
  const [name, setName] = useState(defaults.name ?? '');
  const [category, setCategory] = useState(defaults.category ?? 'friends_family');
  const [currency, setCurrency] = useState<'NGN' | 'USD'>(defaults.currency ?? 'NGN');
  const [amountText, setAmountText] = useState(defaults.amount ?? '20000');
  const [frequency, setFrequency] = useState<'weekly' | 'biweekly' | 'monthly'>(defaults.frequency ?? 'weekly');
  const [start, setStart] = useState(() => new Date(Date.now() + 7 * 86_400_000).toISOString().slice(0, 10));
  const [mode, setMode] = useState<'direct' | 'collector'>(defaults.mode ?? 'direct');
  const [err, setErr] = useState('');
  const amount = parseAmount(amountText);
  if (!api) return null;

  const [step, setStep] = useState(0);
  const ok = [name.trim().length >= 2, !!amount, /^\d{4}-\d{2}-\d{2}$/.test(start), true];
  const create = async () => {
    setErr('');
    const done = await api.createGroup({ name: name.trim(), category, currency, contribution_amount: Number(amount), contribution_frequency: frequency, start_date: start, receive_mode: mode });
    if (done) onCreated?.();
  };

  return (
    <>
      <PageHeader title={title} subtitle={subtitle} />
      <Card className="max-w-xl !p-8">
        <Survey
          step={step} total={4} canNext={ok[step]!} busy={api.busy} error={err}
          onBack={step ? () => setStep(step - 1) : undefined}
          onNext={() => (step < 3 ? setStep(step + 1) : void create())}
          nextLabel={step < 3 ? 'Continue' : api.busy ? 'Creating…' : 'Create circle'}
          title={['What is your circle called?', 'How much does each member pay, and how often?', 'When is the first payment due?', 'Who receives each round’s money?'][step]!}
          hint={[
            'Use the name your group already knows it by.',
            'Everyone pays the same amount each round.',
            'Pick a date that gives people time to join. You can change it until the circle starts.',
            `${name.trim()}: ${amount ? formatMoney(amount, currency) : ''} ${frequency === 'weekly' ? 'every week' : frequency === 'biweekly' ? 'every 2 weeks' : 'every month'}. Fisusu never holds the money.`,
          ][step]}
        >
          {step === 0 ? (
            <>
              <Field label="Circle name" htmlFor="cg-name"><Input id="cg-name" autoFocus value={name} onChange={(e) => setName(e.target.value)} placeholder="Ajo Lagos Traders" maxLength={80} /></Field>
              <Field label="What kind of group" htmlFor="cg-cat"><Select id="cg-cat" className="!w-full" value={category} onChange={(e) => setCategory(e.target.value)}>{CATEGORIES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</Select></Field>
            </>
          ) : step === 1 ? (
            <>
              <div className="grid gap-4 sm:grid-cols-[1fr_auto]">
                <Field label="Each member pays" htmlFor="cg-amount"><Input id="cg-amount" autoFocus inputMode="numeric" value={amountText} onChange={(e) => setAmountText(e.target.value)} className="tabular-nums" /></Field>
                <Field label="Currency" htmlFor="cg-cur"><Select id="cg-cur" value={currency} onChange={(e) => setCurrency(e.target.value as 'NGN' | 'USD')}><option>NGN</option><option>USD</option></Select></Field>
              </div>
              <Field label="How often" htmlFor="cg-freq"><Select id="cg-freq" className="!w-full" value={frequency} onChange={(e) => setFrequency(e.target.value as 'weekly' | 'biweekly' | 'monthly')}><option value="weekly">Weekly</option><option value="biweekly">Every 2 weeks</option><option value="monthly">Monthly</option></Select></Field>
            </>
          ) : step === 2 ? (
            <Field label="First payment due" htmlFor="cg-start"><Input id="cg-start" autoFocus type="date" value={start} onChange={(e) => setStart(e.target.value)} /></Field>
          ) : (
            <fieldset>
              <legend className="sr-only">Who receives each round’s money?</legend>
              <div className="space-y-3">
                {([['direct', 'Straight to the person whose turn it is', 'Recommended. You never receive the money.'], ['collector', 'Through one named collector', 'You collect and pass the pot on. Every member is told first.']] as const).map(([v, t, b]) => (
                  <label key={v} className="block cursor-pointer">
                    <input type="radio" name="cg-mode" className="peer sr-only" checked={mode === v} onChange={() => setMode(v)} />
                    <span className="block rounded-lg border border-line p-4 transition peer-checked:border-brand-400 peer-checked:bg-brand-25 peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-brand-400">
                      <span className="type-h3 block">{t}</span>
                      <span className="type-desc mt-0.5 block">{b}</span>
                    </span>
                  </label>
                ))}
              </div>
            </fieldset>
          )}
        </Survey>
      </Card>
    </>
  );
}
