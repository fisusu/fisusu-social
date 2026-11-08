import { Check, ChevronRight, Copy } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { cn } from '@/lib/cn';
import { Button } from './controls';

/** Main content container. */
export function Card({ children, className, as: Tag = 'section' }: { children: React.ReactNode; className?: string; as?: 'section' | 'div' | 'article' }) {
  return <Tag className={cn('rounded-lg border border-line bg-surface p-5 shadow-sm', className)}>{children}</Tag>;
}

/** 36px tile for an icon or initials. `outline` is the 42px bordered variant used on link cards. */
export function IconTile({ children, variant = 'fill', size = 'md', className }: { children: React.ReactNode; variant?: 'fill' | 'outline'; size?: 'sm' | 'md'; className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        'grid shrink-0 place-items-center rounded-md',
        variant === 'fill' ? 'bg-brand-100 text-brand-ink' : 'border border-line bg-surface text-ink',
        variant === 'outline' ? 'size-[42px]' : size === 'sm' ? 'size-7 text-xs font-medium' : 'size-9 text-sm font-medium',
        className,
      )}
    >
      {children}
    </span>
  );
}

/** Checklist or onboarding block with a brand border. */
export function HighlightCard({ title, subtitle, action, children, className }: { title: string; subtitle?: string; action?: React.ReactNode; children?: React.ReactNode; className?: string }) {
  return (
    <section className={cn('rounded-lg border border-brand-400 p-6', className)}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="type-h2">{title}</h2>
          {subtitle ? <p className="type-desc mt-1">{subtitle}</p> : null}
        </div>
        {action}
      </div>
      {children ? <div className="mt-5 space-y-3">{children}</div> : null}
    </section>
  );
}

/** One step in a checklist. A link or a button; the chevron is the affordance. */
export function StepRow({ title, description, href, onClick, leading }: { title: string; description?: string; href?: string; onClick?: () => void; leading?: React.ReactNode }) {
  const body = (
    <>
      {leading ?? <span aria-hidden="true" className="mt-0.5 size-[22px] shrink-0 rounded-sm border border-dashed border-line-strong" />}
      <span className="min-w-0 flex-1">
        <span className="type-h3 block">{title}</span>
        {description ? <span className="type-desc mt-0.5 block max-w-[520px]">{description}</span> : null}
      </span>
      <ChevronRight aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-ink-subtle" strokeWidth={1.5} />
    </>
  );
  const cls = 'flex w-full items-start gap-3 rounded-sm border border-line bg-surface p-3 text-left transition hover:border-line-strong focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-400';
  return href ? (
    <Link href={href} className={cls}>{body}</Link>
  ) : (
    <button type="button" onClick={onClick} className={cls}>{body}</button>
  );
}

/** A whole-card link with an icon tile, a title and one line. */
export function LinkCard({ href, icon, title, description }: { href: string; icon: React.ReactNode; title: string; description: string }) {
  return (
    <Link href={href} className="flex flex-col gap-3 rounded-sm border border-line bg-surface p-3 transition hover:border-line-strong focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-400">
      <IconTile variant="outline">{icon}</IconTile>
      <span>
        <span className="type-h3 block">{title}</span>
        <span className="type-small mt-0.5 block">{description}</span>
      </span>
    </Link>
  );
}

/** Info panel for plan details and tips. */
export function Callout({ title, children, className }: { title?: string; children: React.ReactNode; className?: string }) {
  return (
    <div role="note" className={cn('rounded-lg border border-brand-line bg-brand-25 p-4', className)}>
      {title ? <p className="type-cell font-medium text-ink">{title}</p> : null}
      <div className={cn('type-desc', title && 'mt-2')}>{children}</div>
    </div>
  );
}

/** Right-rail note: icon, label, one muted paragraph. */
export function SideNote({ icon, label, children }: { icon: React.ReactNode; label: string; children: React.ReactNode }) {
  return (
    <Card as="div" className="w-full lg:w-72">
      <IconTile>{icon}</IconTile>
      <p className="type-label mt-3">{label}</p>
      <p className="type-desc mt-1">{children}</p>
    </Card>
  );
}

export function EmptyState({ title, description, action, small }: { title: string; description?: string; action?: React.ReactNode; small?: boolean }) {
  return (
    <div className="flex flex-col items-center px-6 py-12 text-center">
      <p className={small ? 'type-desc' : 'type-h2'}>{title}</p>
      {description ? <p className="type-desc mt-1 max-w-md">{description}</p> : null}
      {action ? <div className="mt-5">{action}</div> : null}
    </div>
  );
}

/** A read-only value with a copy button. Falls back to selecting the text when the clipboard is blocked. */
export function CopyField({ icon, label, value, secondary, mono = true }: { icon: React.ReactNode; label: string; value: string; secondary?: React.ReactNode; mono?: boolean }) {
  const [copied, setCopied] = useState(false);
  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  }
  return (
    <Card>
      <div className="flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <IconTile>{icon}</IconTile>
          <p className="type-label">{label}</p>
        </div>
        {secondary}
      </div>
      <div className="relative mt-4">
        <input
          readOnly
          value={value}
          aria-label={label}
          onFocus={(e) => e.currentTarget.select()}
          className={cn('h-[42px] w-full rounded-xl border border-line-strong bg-surface pl-4 pr-14 text-ink-faint shadow-input type-cell', mono && 'font-mono')}
        />
        <Button variant="icon" aria-label={copied ? 'Copied' : `Copy ${label}`} onClick={copy} className="absolute right-2 top-1/2 -translate-y-1/2">
          {copied ? <Check className="size-4" strokeWidth={1.5} /> : <Copy className="size-4" strokeWidth={1.5} />}
        </Button>
      </div>
    </Card>
  );
}

export function GradientText({ children }: { children: React.ReactNode }) {
  return <span className="text-gradient-accent">{children}</span>;
}

/** Page title, subtitle and page-level controls on the same row. About 48px before the content. */
export function PageHeader({ title, subtitle, children }: { title: React.ReactNode; subtitle?: string; children?: React.ReactNode }) {
  return (
    <div className="mb-12 flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        <h1 className="type-h1">{title}</h1>
        {subtitle ? <p className="type-subtitle mt-1">{subtitle}</p> : null}
      </div>
      {children ? <div className="flex flex-wrap items-center gap-3">{children}</div> : null}
    </div>
  );
}
