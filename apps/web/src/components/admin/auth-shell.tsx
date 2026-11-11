'use client';

import { useEffect, useState } from 'react';
import { Logo } from '@/components/logo';
import { ThemeButton } from '@/components/theme';

/** The public site. The dashboard lives on its own address, so its logo links out to the landing page. */
export const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? 'https://fisusu.social';

const N = 10;
/** Three rounds of one example circle. Each slide the turn moves on one seat and more people have paid. */
const SLIDES = [
  { receiver: 0, paid: 3, title: 'See who has paid, at a glance.', body: 'One ring for every round: who has paid, who has not, and whose turn it is to collect.' },
  { receiver: 1, paid: 6, title: 'The money never passes through us.', body: 'Members pay the person whose turn it is, straight to their bank account. Fisusu only keeps the book.' },
  { receiver: 2, paid: 9, title: 'Your members stay in their chat.', body: 'They send PAID or BALANCE to the Fisusu bot on WhatsApp or Telegram. No app to install, no password.' },
] as const;

const seat = (i: number, r: number) => {
  const a = (i / N) * Math.PI * 2 - Math.PI / 2;
  return [160 + r * Math.cos(a), 160 + r * Math.sin(a)] as const;
};

/** The circle: the logo's ring of dots, drawn as one round of a savings circle. */
function Ring({ receiver, paid }: { receiver: number; paid: number }) {
  const [rx, ry] = seat(receiver, 112);
  return (
    <svg viewBox="0 0 320 320" className="w-full max-w-[340px]" role="img" aria-label={`Example circle: ${paid} of ${N - 1} members have paid this round`}>
      <circle cx="160" cy="160" r="112" fill="none" className="stroke-ink/15" strokeWidth="1" strokeDasharray="2 7" />
      {Array.from({ length: N }, (_, i) => {
        // Seats after the receiver pay in order, so the ring fills clockwise.
        const order = (i - receiver + N) % N;
        const isPaid = order >= 1 && order <= paid;
        const [x, y] = seat(i, 112);
        return (
          <g key={i}>
            <line x1={x} y1={y} x2={rx} y2={ry} strokeWidth="1" className="stroke-teal transition-opacity duration-700" style={{ opacity: isPaid ? 0.3 : 0, transitionDelay: `${order * 60}ms` }} />
            {order === 0 ? null : (
              <circle cx={x} cy={y} r="11" strokeWidth="1.5" className="transition-all duration-500" style={{ transitionDelay: `${order * 60}ms`, fill: isPaid ? 'var(--color-teal)' : 'transparent', stroke: isPaid ? 'var(--color-teal)' : 'color-mix(in srgb, var(--color-ink) 35%, transparent)' }} />
            )}
          </g>
        );
      })}
      {/* The person collecting this round. */}
      <g className="transition-transform duration-700 ease-out" style={{ transform: `translate(${rx}px, ${ry}px)` }}>
        <circle r="22" className="breathe fill-amber/25" />
        <circle r="14" className="fill-amber" />
      </g>
      <text x="160" y="150" textAnchor="middle" className="fill-ink-soft font-sans text-[11px] uppercase tracking-[0.18em]">Round {receiver + 1}</text>
      <text x="160" y="186" textAnchor="middle" className="fill-ink font-display text-[34px] font-semibold tabular-nums">{paid} of {N - 1}</text>
      <text x="160" y="206" textAnchor="middle" className="fill-ink-soft font-sans text-[12px]">have paid</text>
    </svg>
  );
}

function Slider() {
  const [i, setI] = useState(0);
  const [hold, setHold] = useState(false);
  useEffect(() => {
    if (hold || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const t = setInterval(() => setI((v) => (v + 1) % SLIDES.length), 6000);
    return () => clearInterval(t);
  }, [hold]);
  const s = SLIDES[i]!;
  return (
    <div className="flex flex-1 flex-col justify-center" onMouseEnter={() => setHold(true)} onMouseLeave={() => setHold(false)} onFocus={() => setHold(true)} onBlur={() => setHold(false)}>
      <div className="flex justify-center"><Ring receiver={s.receiver} paid={s.paid} /></div>
      <div className="mt-10 min-h-[9.5rem]" aria-live="polite">
        <div key={i} className="rise">
          <h2 className="max-w-md text-balance font-display text-3xl font-semibold leading-tight tracking-tight text-ink">{s.title}</h2>
          <p className="mt-3 max-w-md leading-relaxed text-ink-soft">{s.body}</p>
        </div>
      </div>
      <div className="mt-6 flex items-center gap-2" role="tablist" aria-label="What Fisusu does">
        {SLIDES.map((x, k) => (
          <button key={x.title} type="button" role="tab" aria-selected={k === i} aria-label={`${k + 1} of ${SLIDES.length}: ${x.title}`} onClick={() => setI(k)} className="group grid h-6 place-items-center focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal">
            <span className={k === i ? 'block h-1.5 w-8 rounded-full bg-amber transition-all' : 'block h-1.5 w-1.5 rounded-full bg-ink/25 transition-all group-hover:bg-ink/50'} />
          </button>
        ))}
      </div>
    </div>
  );
}

/**
 * Every signed-out page (sign in, sign up, new password): the circle slides on the left, the form on the right.
 * Both halves follow the theme (warm sand in light, deep green in dark); the button top right switches it.
 * On a phone the left panel is dropped and the logo moves above the form.
 */
export function AuthShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-dvh bg-surface lg:grid lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1fr)]">
      <aside className="relative hidden overflow-hidden bg-sand text-ink lg:sticky lg:top-0 lg:flex lg:h-dvh lg:flex-col lg:p-12">
        {/* Rings spreading from the corner: the circle, again. */}
        <div aria-hidden="true" className="pointer-events-none absolute -bottom-72 -left-72 size-[52rem] rounded-full border border-ink/5 bg-ink/[0.025] [box-shadow:0_0_0_6rem_color-mix(in_srgb,var(--color-ink)_2.5%,transparent),0_0_0_12rem_color-mix(in_srgb,var(--color-ink)_2%,transparent)]" />
        <div className="relative"><Logo href={SITE_URL} /></div>
        <div className="relative flex flex-1 flex-col"><Slider /></div>
        <p className="relative text-xs text-ink-soft">An example circle. Fisusu is not a bank and never holds your money.</p>
      </aside>
      <div className="relative flex min-h-dvh flex-col">
        <ThemeButton className="absolute right-5 top-4 z-10 sm:right-8" />
        {children}
      </div>
    </div>
  );
}

/** A plain form in the right column: logo on phones, the form in the middle, a line underneath. */
export function AuthPanel({ children, footer }: { children: React.ReactNode; footer?: React.ReactNode }) {
  return (
    <>
      <div className="px-5 pt-5 sm:px-8 lg:hidden"><Logo href={SITE_URL} /></div>
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-5 py-10 sm:px-8">
        <div className="rise">{children}</div>
      </main>
      {footer ? <div className="type-desc px-5 pb-6 sm:px-8">{footer}</div> : null}
    </>
  );
}
