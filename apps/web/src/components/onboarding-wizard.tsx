'use client';

import { useState } from 'react';
import { useCircle } from './circle-context';
import {
  CURRENCIES,
  FREQUENCIES,
  FREQUENCY_KEYS,
  MAX_MEMBERS,
  MIN_MEMBERS,
  circleSummary,
  clampMembers,
  durationLabel,
  formatMoney,
  parseAmount,
} from '@/lib/circle';
import { LANGUAGES, onboardingSchema, type ReceiveMode, type Role } from '@/lib/onboarding';

type Step = 'role' | 'group' | 'you';
type Status = { kind: 'idle' } | { kind: 'sending' } | { kind: 'done' } | { kind: 'error'; message: string };

const input =
  'mt-1.5 w-full rounded-xl border border-line bg-paper px-4 py-3 text-base text-ink outline-none transition focus:border-teal focus:ring-2 focus:ring-teal/25';
const btn =
  'inline-flex items-center justify-center rounded-full px-6 py-3.5 text-base font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal';

const roles: { value: Role; title: string; body: string }[] = [
  { value: 'admin', title: 'I run a group', body: 'I collect, remind and keep the book today.' },
  { value: 'treasurer', title: 'I help run a group', body: 'I am the treasurer or secretary.' },
  { value: 'member', title: 'I am a member', body: 'I would like my group to use Fisusu.' },
];

const modes: { value: ReceiveMode; title: string; body: string }[] = [
  { value: 'direct', title: 'Straight to the person whose turn it is', body: 'Recommended. The admin never receives the money.' },
  { value: 'collector', title: 'Through one collector I name', body: 'The collector passes the pot on. Every member is told first.' },
];

function Choice({ name, value, checked, onChange, title, body }: { name: string; value: string; checked: boolean; onChange: () => void; title: string; body: string }) {
  return (
    <label className="block cursor-pointer">
      <input type="radio" name={name} value={value} checked={checked} onChange={onChange} className="peer sr-only" />
      <span className="block rounded-2xl border border-line bg-paper p-4 transition peer-checked:border-teal peer-checked:bg-teal-tint peer-focus-visible:ring-2 peer-focus-visible:ring-teal/40">
        <span className="block font-semibold">{title}</span>
        <span className="mt-0.5 block text-sm text-ink-soft">{body}</span>
      </span>
    </label>
  );
}

export function OnboardingWizard() {
  const c = useCircle();
  const [role, setRole] = useState<Role | null>(null);
  const [stepIndex, setStepIndex] = useState(0);
  const [groupName, setGroupName] = useState('');
  const [receiveMode, setReceiveMode] = useState<ReceiveMode>('direct');
  const [name, setName] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [language, setLanguage] = useState<(typeof LANGUAGES)[number]>('English');
  const [consent, setConsent] = useState(false);
  const [website, setWebsite] = useState('');
  const [error, setError] = useState('');
  const [status, setStatus] = useState<Status>({ kind: 'idle' });

  const steps: Step[] = role === 'member' ? ['role', 'you'] : ['role', 'group', 'you'];
  const step = steps[stepIndex] ?? 'role';
  const amount = parseAmount(c.amountText);
  const summary = amount ? circleSummary(amount, c.members, c.frequency) : null;

  function next() {
    setError('');
    if (step === 'role' && !role) return setError('Choose the option that fits you.');
    if (step === 'group') {
      if (groupName.trim().length < 2) return setError('Give your group a name.');
      if (!amount) return setError('Enter the contribution amount.');
    }
    setStepIndex((i) => Math.min(i + 1, steps.length - 1));
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    const payload = {
      role,
      group:
        role === 'member'
          ? undefined
          : { name: groupName, members: c.members, amount: amount?.toString() ?? '', currency: c.currency, frequency: c.frequency, receiveMode },
      name,
      whatsapp,
      language,
      consent,
      website,
    };
    const parsed = onboardingSchema.safeParse(payload);
    if (!parsed.success) return setError(parsed.error.issues[0]?.message ?? 'Please check your details.');

    setStatus({ kind: 'sending' });
    try {
      const res = await fetch('/api/onboarding', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const json = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) return setStatus({ kind: 'error', message: json.error ?? 'Something went wrong. Please try again.' });
      setStatus({ kind: 'done' });
    } catch {
      setStatus({ kind: 'error', message: 'Could not reach us. Check your connection and try again.' });
    }
  }

  if (status.kind === 'done') {
    const first = name.trim().split(/\s+/)[0] ?? '';
    return (
      <div role="status" className="rounded-3xl bg-card p-8 text-ink sm:p-10">
        <span className="grid size-12 place-items-center rounded-full bg-brand text-xl text-white" aria-hidden="true">✓</span>
        <h3 className="mt-5 font-display text-2xl font-semibold tracking-tight">You are in, {first}.</h3>
        <p className="mt-3 leading-relaxed text-ink-soft">
          We will message you on WhatsApp when the pilot opens
          {role !== 'member' && groupName ? ` and set up ${groupName} with you` : ''}. Say STOP in that chat at any time.
        </p>
        {role !== 'member' && summary ? (
          <p className="mt-5 rounded-2xl bg-teal-tint p-4 text-sm leading-relaxed text-teal-deep">
            Your circle: {c.members} members paying {formatMoney(amount!, c.currency)} {FREQUENCIES[c.frequency].label.toLowerCase()}. Each round pays{' '}
            {formatMoney(summary.pot, c.currency)}, finishing in about {durationLabel(summary.totalDays)}.
          </p>
        ) : null}
      </div>
    );
  }

  return (
    <form onSubmit={submit} noValidate className="rounded-3xl bg-card p-6 text-ink sm:p-9">
      <div className="mb-6 flex items-center gap-3" aria-label={`Step ${stepIndex + 1} of ${steps.length}`}>
        {steps.map((s, i) => (
          <span key={s} className={`h-1.5 flex-1 rounded-full ${i <= stepIndex ? 'bg-brand' : 'bg-sand'}`} />
        ))}
        <span className="text-xs tabular-nums text-ink-soft">
          {stepIndex + 1}/{steps.length}
        </span>
      </div>

      {step === 'role' ? (
        <fieldset>
          <legend className="font-display text-2xl font-semibold tracking-tight">Which one is you?</legend>
          <div className="mt-5 space-y-3">
            {roles.map((r) => (
              <Choice key={r.value} name="role" value={r.value} checked={role === r.value} onChange={() => setRole(r.value)} title={r.title} body={r.body} />
            ))}
          </div>
        </fieldset>
      ) : null}

      {step === 'group' ? (
        <div className="space-y-5">
          <h3 className="font-display text-2xl font-semibold tracking-tight">Tell us about the group</h3>
          <div>
            <label htmlFor="ob-group" className="text-sm font-medium">Group name</label>
            <input id="ob-group" value={groupName} onChange={(e) => setGroupName(e.target.value)} maxLength={80} placeholder="Ajo Lagos Traders" className={input} />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="ob-amount" className="text-sm font-medium">Each member pays</label>
              <div className="mt-1.5 flex gap-2">
                <input id="ob-amount" inputMode="numeric" value={c.amountText} onChange={(e) => c.setAmountText(e.target.value)} className={`${input} !mt-0 min-w-0 tabular-nums`} />
                <select aria-label="Currency" value={c.currency} onChange={(e) => c.setCurrency(e.target.value as (typeof CURRENCIES)[number])} className={`${input} !mt-0 w-24`}>
                  {CURRENCIES.map((x) => (
                    <option key={x}>{x}</option>
                  ))}
                </select>
              </div>
            </div>
            <div>
              <label htmlFor="ob-members" className="text-sm font-medium">Members ({MIN_MEMBERS} to {MAX_MEMBERS})</label>
              <input id="ob-members" type="number" min={MIN_MEMBERS} max={MAX_MEMBERS} value={c.members} onChange={(e) => c.setMembers(clampMembers(Number(e.target.value)))} className={`${input} tabular-nums`} />
            </div>
          </div>
          <div>
            <label htmlFor="ob-freq" className="text-sm font-medium">How often</label>
            <select id="ob-freq" value={c.frequency} onChange={(e) => c.setFrequency(e.target.value as (typeof FREQUENCY_KEYS)[number])} className={input}>
              {FREQUENCY_KEYS.map((k) => (
                <option key={k} value={k}>{FREQUENCIES[k].label}</option>
              ))}
            </select>
          </div>
          {summary ? (
            <p className="rounded-2xl bg-teal-tint p-4 text-sm text-teal-deep" aria-live="polite">
              Each round pays <strong>{formatMoney(summary.pot, c.currency)}</strong> to one member. {summary.rounds} rounds, about {durationLabel(summary.totalDays)}.
            </p>
          ) : null}
          <fieldset>
            <legend className="text-sm font-medium">Who receives each round’s money?</legend>
            <div className="mt-2.5 space-y-3">
              {modes.map((m) => (
                <Choice key={m.value} name="mode" value={m.value} checked={receiveMode === m.value} onChange={() => setReceiveMode(m.value)} title={m.title} body={m.body} />
              ))}
            </div>
          </fieldset>
        </div>
      ) : null}

      {step === 'you' ? (
        <div className="space-y-5">
          <h3 className="font-display text-2xl font-semibold tracking-tight">Where do we reach you?</h3>
          <div>
            <label htmlFor="ob-name" className="text-sm font-medium">Your name</label>
            <input id="ob-name" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" className={input} />
          </div>
          <div>
            <label htmlFor="ob-wa" className="text-sm font-medium">WhatsApp number</label>
            <input id="ob-wa" type="tel" inputMode="tel" value={whatsapp} onChange={(e) => setWhatsapp(e.target.value)} autoComplete="tel" placeholder="+234 801 234 5678" className={input} />
          </div>
          <div>
            <label htmlFor="ob-lang" className="text-sm font-medium">Language you prefer</label>
            <select id="ob-lang" value={language} onChange={(e) => setLanguage(e.target.value as (typeof LANGUAGES)[number])} className={input}>
              {LANGUAGES.map((l) => (
                <option key={l}>{l}</option>
              ))}
            </select>
          </div>
          <div className="hidden" aria-hidden="true">
            <label htmlFor="ob-site">Website</label>
            <input id="ob-site" tabIndex={-1} autoComplete="off" value={website} onChange={(e) => setWebsite(e.target.value)} />
          </div>
          <label className="flex cursor-pointer gap-3 text-sm leading-relaxed text-ink-soft">
            <input id="ob-consent" type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-1 size-4 shrink-0 accent-teal" />
            <span>
              Yes, message me on WhatsApp about the Fisusu pilot. I can say STOP at any time. Nobody in my group is contacted until I connect it. I have read the <a href="/terms" target="_blank" rel="noopener" className="underline underline-offset-2">Terms</a> and <a href="/privacy" target="_blank" rel="noopener" className="underline underline-offset-2">Privacy Policy</a>.
            </span>
          </label>
        </div>
      ) : null}

      {error || status.kind === 'error' ? (
        <p role="alert" className="mt-5 text-sm font-medium text-danger">
          {error || (status.kind === 'error' ? status.message : '')}
        </p>
      ) : null}

      <div className="mt-7 flex items-center justify-between gap-3">
        {stepIndex > 0 ? (
          <button type="button" onClick={() => { setError(''); setStepIndex((i) => i - 1); }} className={`${btn} border border-line bg-card hover:border-ink/40`}>
            Back
          </button>
        ) : (
          <span />
        )}
        {step === 'you' ? (
          <button type="submit" disabled={status.kind === 'sending'} className={`${btn} bg-brand text-white hover:bg-brand-deep disabled:opacity-60`}>
            {status.kind === 'sending' ? 'Sending…' : 'Join the pilot'}
          </button>
        ) : (
          <button type="button" onClick={next} className={`${btn} bg-brand text-white hover:bg-brand-deep`}>
            Continue
          </button>
        )}
      </div>
    </form>
  );
}
