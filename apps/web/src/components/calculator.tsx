'use client';

import { useCircle } from './circle-context';
import { CircleRing } from './circle-ring';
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

const seg = (on: boolean) =>
  `rounded-full px-4 py-2 text-sm font-medium transition ${on ? 'bg-ink text-paper' : 'bg-sand text-ink-soft hover:text-ink'}`;

export function Calculator() {
  const { amountText, setAmountText, members, setMembers, frequency, setFrequency, currency, setCurrency } = useCircle();
  const amount = parseAmount(amountText);
  const s = amount ? circleSummary(amount, members, frequency) : null;

  return (
    <div className="grid gap-8 rounded-[2rem] border border-line bg-white p-6 sm:p-9 lg:grid-cols-[1fr_1fr] lg:gap-12">
      <div className="space-y-7">
        <fieldset>
          <legend className="text-sm font-semibold">Each member pays</legend>
          <div className="mt-2.5 flex flex-wrap items-center gap-3">
            <div className="flex min-w-0 flex-1 items-center rounded-xl border border-line bg-paper px-4 focus-within:border-teal focus-within:ring-2 focus-within:ring-teal/25">
              <span className="pr-2 text-lg text-ink-soft" aria-hidden="true">
                {currency === 'NGN' ? '₦' : '$'}
              </span>
              <input
                id="calc-amount"
                aria-label="Contribution amount"
                inputMode="numeric"
                value={amountText}
                onChange={(e) => setAmountText(e.target.value)}
                className="w-full min-w-0 bg-transparent py-3 text-lg tabular-nums outline-none"
              />
            </div>
            <div className="flex gap-1.5" role="radiogroup" aria-label="Currency">
              {CURRENCIES.map((c) => (
                <button key={c} type="button" role="radio" aria-checked={currency === c} onClick={() => setCurrency(c)} className={seg(currency === c)}>
                  {c}
                </button>
              ))}
            </div>
          </div>
          {!amount ? <p className="mt-2 text-sm text-red-700">Enter a whole number above zero.</p> : null}
        </fieldset>

        <fieldset>
          <legend className="text-sm font-semibold">
            Members <span className="ml-1 tabular-nums text-ink-soft">{members}</span>
          </legend>
          <input
            id="calc-members"
            type="range"
            min={MIN_MEMBERS}
            max={MAX_MEMBERS}
            value={members}
            onChange={(e) => setMembers(clampMembers(Number(e.target.value)))}
            aria-label="Number of members"
            className="mt-3 w-full accent-teal"
          />
          <div className="flex justify-between text-xs text-ink-soft">
            <span>{MIN_MEMBERS}</span>
            <span>{MAX_MEMBERS}</span>
          </div>
        </fieldset>

        <fieldset>
          <legend className="text-sm font-semibold">How often</legend>
          <div className="mt-2.5 flex flex-wrap gap-2" role="radiogroup" aria-label="Frequency">
            {FREQUENCY_KEYS.map((k) => (
              <button key={k} type="button" role="radio" aria-checked={frequency === k} onClick={() => setFrequency(k)} className={seg(frequency === k)}>
                {FREQUENCIES[k].label}
              </button>
            ))}
          </div>
        </fieldset>
        <p className="rounded-2xl bg-sand p-4 text-sm leading-relaxed text-ink-soft">
          How the pot is worked out: every member pays the same amount each round, including the person receiving, so one round
          pays amount × members. Rounds continue until everyone has had a turn.
        </p>
      </div>

      <div className="flex flex-col items-center justify-between gap-6 rounded-3xl bg-teal-tint p-6 text-center">
        <CircleRing total={members} paid={Math.max(0, Math.round(members * 0.7) - 1)} size={270} label={`A circle of ${members} members; one receives each round`}>
          <p className="text-xs font-medium uppercase tracking-[0.12em] text-teal-deep">Each round</p>
          <p className="mt-1 font-display text-xl font-semibold leading-tight tabular-nums sm:text-2xl" aria-live="polite">
            {s ? formatMoney(s.pot, currency) : '—'}
          </p>
          <p className="mt-1 text-xs text-ink-soft">to one member</p>
        </CircleRing>
        <p className="text-balance text-base leading-relaxed text-ink" aria-live="polite">
          {s
            ? `${s.rounds} rounds. Everyone has received once in about ${durationLabel(s.totalDays)}. Paid straight to whoever’s turn it is.`
            : 'Enter an amount to see your circle.'}
        </p>
        <a href="#start" className="inline-flex w-full items-center justify-center rounded-full bg-teal px-6 py-3.5 font-semibold text-white transition hover:bg-teal-deep sm:w-auto">
          Start this circle
        </a>
        <p className="text-xs text-ink-soft">Example only. Fisusu is free during the pilot.</p>
      </div>
    </div>
  );
}
