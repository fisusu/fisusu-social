import type { PayStatus } from '@/lib/admin/model';

export function Card({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  return <section className={`rounded-3xl border border-line bg-white ${className}`}>{children}</section>;
}

const tones = {
  teal: 'bg-teal-tint text-teal-deep',
  amber: 'bg-amber-tint text-[#8a5a1c]',
  red: 'bg-red-50 text-red-800',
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
        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-teal">{eyebrow}</p>
        <h1 className="mt-1.5 text-balance font-display text-3xl font-semibold leading-tight tracking-tight sm:text-4xl">{title}</h1>
      </div>
      {children}
    </div>
  );
}

export const btnDark =
  'inline-flex items-center justify-center rounded-full bg-ink px-5 py-2.5 text-sm font-semibold text-paper transition hover:bg-teal disabled:opacity-50 disabled:hover:bg-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal';
export const btnTeal =
  'inline-flex items-center justify-center rounded-full bg-teal px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-teal-deep disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal';
export const btnLine =
  'inline-flex items-center justify-center rounded-full border border-line bg-white px-4 py-2 text-sm font-semibold text-ink transition hover:border-ink/40 disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal';
export const field =
  'w-full rounded-xl border border-line bg-paper px-3.5 py-2.5 text-base text-ink outline-none transition focus:border-teal focus:ring-2 focus:ring-teal/25';
