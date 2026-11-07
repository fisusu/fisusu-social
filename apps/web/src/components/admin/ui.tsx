import type { PayStatus } from '@/lib/admin/model';

/** Soft raised surface. `delay` staggers the entrance (ms). */
export function Card({ children, className = '', delay = 0 }: { children: React.ReactNode; className?: string; delay?: number }) {
  return (
    <section
      className={`rise rounded-3xl border border-line bg-card shadow-[0_1px_2px_rgba(20,35,31,0.04),0_16px_36px_-24px_rgba(20,35,31,0.28)] ${className}`}
      style={{ '--d': `${delay}ms` } as React.CSSProperties}
    >
      {children}
    </section>
  );
}

const AVATAR = ['bg-teal-tint text-teal-deep', 'bg-amber-tint text-amber-ink', 'bg-sand text-ink', 'bg-danger-tint text-danger'];
/** Initials in a soft tile. The colour comes from the name so it is stable between screens. */
export function Avatar({ name, size = 'md' }: { name: string; size?: 'sm' | 'md' }) {
  const initials = name.split(/\s+/).slice(0, 2).map((w) => w.charAt(0)).join('').toUpperCase();
  let h = 0;
  for (const c of name) h = (h * 31 + c.charCodeAt(0)) % 997;
  return (
    <span className={`grid shrink-0 place-items-center rounded-full font-display font-semibold ${size === 'sm' ? 'size-8 text-xs' : 'size-10 text-sm'} ${AVATAR[h % AVATAR.length]}`} aria-hidden="true">
      {initials}
    </span>
  );
}

/** Summary tile: a label, one number, a line of context and an optional bar. */
export function Kpi({ label, value, hint, icon, tone = 'teal', bar, delay = 0 }: { label: string; value: React.ReactNode; hint?: string; icon: React.ReactNode; tone?: 'teal' | 'amber' | 'red' | 'sand'; bar?: number; delay?: number }) {
  const tones = { teal: 'bg-teal-tint text-teal-deep', amber: 'bg-amber-tint text-amber-ink', red: 'bg-danger-tint text-danger', sand: 'bg-sand text-ink-soft' } as const;
  const fill = { teal: 'bg-teal', amber: 'bg-amber', red: 'bg-danger', sand: 'bg-ink-soft' } as const;
  return (
    <Card className="p-5" delay={delay}>
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm text-ink-soft">{label}</p>
        <span className={`grid size-8 place-items-center rounded-xl ${tones[tone]}`}>{icon}</span>
      </div>
      <p className="mt-3 font-display text-3xl font-semibold tabular-nums tracking-tight">{value}</p>
      {bar !== undefined ? (
        <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-sand" role="presentation">
          <div className={`h-full rounded-full transition-all duration-500 ${fill[tone]}`} style={{ width: `${Math.min(100, Math.max(0, bar))}%` }} />
        </div>
      ) : null}
      {hint ? <p className="mt-2 text-xs text-ink-soft">{hint}</p> : null}
    </Card>
  );
}

const tones = {
  teal: 'bg-teal-tint text-teal-deep',
  amber: 'bg-amber-tint text-amber-ink',
  red: 'bg-danger-tint text-danger',
  sand: 'bg-sand text-ink-soft',
} as const;

export function Chip({ tone, children }: { tone: keyof typeof tones; children: React.ReactNode }) {
  return <span className={`inline-flex shrink-0 items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${tones[tone]}`}>{children}</span>;
}

export function PayChip({ status, late }: { status: PayStatus; late?: boolean }) {
  if (status === 'confirmed') return <Chip tone="teal">Confirmed</Chip>;
  if (status === 'reported') return <Chip tone="amber">Awaiting receiver</Chip>;
  if (status === 'rejected') return <Chip tone="red">Pay again</Chip>;
  return late ? <Chip tone="red">Late</Chip> : <Chip tone="sand">To pay</Chip>;
}

export function PageTitle({ eyebrow, title, children }: { eyebrow: string; title: string; children?: React.ReactNode }) {
  return (
    <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.14em] text-teal"><span className="size-1.5 rounded-full bg-amber" aria-hidden="true" />{eyebrow}</p>
        <h1 className="mt-1.5 text-balance font-display text-3xl font-semibold leading-tight tracking-tight sm:text-4xl">{title}</h1>
      </div>
      {children}
    </div>
  );
}

export const btnDark =
  'inline-flex items-center justify-center rounded-full bg-ink px-5 py-2.5 text-sm font-semibold text-paper transition hover:bg-brand disabled:opacity-50 disabled:hover:bg-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal';
export const btnTeal =
  'inline-flex items-center justify-center rounded-full bg-brand px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-brand-deep disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal';
export const btnLine =
  'inline-flex items-center justify-center rounded-full border border-line bg-card px-4 py-2 text-sm font-semibold text-ink transition hover:border-ink/40 disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal';
export const field =
  'w-full rounded-xl border border-line bg-paper px-3.5 py-2.5 text-base text-ink outline-none transition focus:border-teal focus:ring-2 focus:ring-teal/25';
