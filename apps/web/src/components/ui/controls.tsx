import { ChevronDown, Search } from 'lucide-react';
import Link from 'next/link';
import { useId } from 'react';
import { cn } from '@/lib/cn';

const focus = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-400';

type ButtonProps = React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'secondary' | 'icon'; icon?: React.ReactNode; href?: string };

/** primary: black, the one main action. secondary: white with a border and an optional leading icon. */
export function Button({ variant = 'secondary', icon, href, className, children, type = 'button', ...rest }: ButtonProps) {
  const cls = cn(
    'type-btn inline-flex items-center justify-center gap-2 whitespace-nowrap transition disabled:cursor-not-allowed disabled:opacity-50',
    focus,
    variant === 'primary' && 'h-[45px] rounded-xl bg-ink px-8 py-3 text-surface hover:opacity-90',
    variant === 'secondary' && 'rounded-lg border border-line-strong bg-surface px-3 py-1.5 text-ink hover:bg-canvas',
    variant === 'icon' && 'size-8 rounded-md text-ink-subtle hover:bg-canvas hover:text-ink',
    className,
  );
  if (href) return <Link href={href} className={cls}>{icon}{children}</Link>;
  return <button type={type} className={cls} {...rest}>{icon}{children}</button>;
}

/** Inline link. Call-to-action links drop the underline and take a trailing arrow. */
export function TextLink({ href, children, cta, onClick }: { href?: string; children: React.ReactNode; cta?: boolean; onClick?: () => void }) {
  const cls = cn('type-btn text-brand-ink', cta ? 'no-underline' : 'underline underline-offset-2', focus);
  if (href) return <Link href={href} className={cls}>{children}{cta ? ' →' : ''}</Link>;
  return <button type="button" onClick={onClick} className={cls}>{children}{cta ? ' →' : ''}</button>;
}

/** Label above a control, 4px gap. */
export function Field({ label, htmlFor, hint, children }: { label: string; htmlFor: string; hint?: string; children: React.ReactNode }) {
  return (
    <div>
      <label htmlFor={htmlFor} className="type-label block !font-normal !text-ink">{label}</label>
      <div className="mt-1">{children}</div>
      {hint ? <p className="type-small mt-1">{hint}</p> : null}
    </div>
  );
}

export const Input = ({ className, ...rest }: React.InputHTMLAttributes<HTMLInputElement>) => (
  <input
    className={cn('type-body h-[42px] w-full rounded-xl border border-line-strong bg-surface px-4 text-ink shadow-input placeholder:text-ink-faint disabled:opacity-50', focus, className)}
    {...rest}
  />
);

export function Select({ className, children, ...rest }: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <span className={cn('relative inline-block w-40 max-w-full', className)}>
      <select className={cn('type-btn h-[41px] w-full appearance-none rounded-xl border border-line bg-surface pl-3 pr-9 text-ink', focus)} {...rest}>
        {children}
      </select>
      <ChevronDown aria-hidden="true" className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-ink-subtle" strokeWidth={1.5} />
    </span>
  );
}

export function SearchInput({ value, onChange, placeholder = 'Search', label = 'Search' }: { value: string; onChange: (v: string) => void; placeholder?: string; label?: string }) {
  return (
    <span className="relative inline-block">
      <Search aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-subtle" strokeWidth={1.5} />
      <input
        type="search"
        aria-label={label}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className={cn('h-9 w-52 rounded-lg border border-line bg-surface pl-9 pr-3 text-[13px] text-ink placeholder:text-ink-faint', focus)}
      />
    </span>
  );
}

const frame = 'inline-flex rounded-lg border border-line-strong bg-surface p-0.5';

/** One choice from a few: All, On, Off. */
export function SegmentedControl<T extends string>({ value, onChange, options, label }: { value: T; onChange: (v: T) => void; options: { value: T; label: string }[]; label: string }) {
  return (
    <div role="radiogroup" aria-label={label} className={frame}>
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={value === o.value}
          onClick={() => onChange(o.value)}
          className={cn('type-btn rounded-sm px-3 py-1.5 font-medium transition', focus, value === o.value ? 'bg-brand-100 text-brand-ink' : 'text-ink-body hover:bg-canvas')}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

/** Same frame, but every chip toggles on its own. */
export function FilterChips({ chips, label }: { chips: { id: string; label: string; on: boolean; toggle: () => void }[]; label: string }) {
  return (
    <div role="group" aria-label={label} className={frame}>
      {chips.map((c) => (
        <button key={c.id} type="button" aria-pressed={c.on} onClick={c.toggle} className={cn('type-btn rounded-sm px-3 py-1.5 font-medium transition', focus, c.on ? 'bg-brand-100 text-brand-ink' : 'text-ink-body hover:bg-canvas')}>
          {c.label}
        </button>
      ))}
    </div>
  );
}

/** Row of tabs over a hairline. The caller renders the matching panel. */
export function Tabs<T extends string>({ value, onChange, tabs, label }: { value: T; onChange: (v: T) => void; tabs: { value: T; label: string }[]; label: string }) {
  const id = useId();
  return (
    <div role="tablist" aria-label={label} className="flex gap-1 border-b border-line">
      {tabs.map((t) => (
        <button
          key={t.value}
          id={`${id}-${t.value}`}
          type="button"
          role="tab"
          aria-selected={value === t.value}
          onClick={() => onChange(t.value)}
          className={cn('type-body -mb-px px-4 py-4 transition', focus, value === t.value ? 'border-b-2 border-brand-700 text-brand-ink' : 'text-ink-body hover:text-ink')}
        >
          {t.label}
        </button>
      ))}
    </div>
  );
}

/** 36x20 toggle. */
export function Switch({ checked, onChange, label, disabled }: { checked: boolean; onChange: (v: boolean) => void; label: string; disabled?: boolean }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={cn('relative h-5 w-9 shrink-0 rounded-full transition disabled:opacity-50', focus, checked ? 'bg-brand-700' : 'bg-line-strong')}
    >
      <span className={cn('absolute left-0.5 top-0.5 size-4 rounded-full bg-white shadow-sm transition-transform', checked && 'translate-x-4')} />
    </button>
  );
}
