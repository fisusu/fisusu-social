import { Info } from 'lucide-react';
import { cn } from '@/lib/cn';
import { Card } from './surfaces';

type BadgeVariant = 'on' | 'off' | 'action' | 'warn';
const badge: Record<BadgeVariant, string> = {
  on: 'bg-brand-50 text-brand-ink',
  off: 'border border-line text-ink-subtle',
  action: 'border border-line-strong text-ink-body',
  warn: 'bg-test-bg text-test-fg',
};

/** Status pill. on: teal with a dot. off: grey outline. action: needs the person to do something. warn: needs attention. */
export function Badge({ variant, children, icon }: { variant: BadgeVariant; children: React.ReactNode; icon?: React.ReactNode }) {
  return (
    <span className={cn('type-badge inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5', badge[variant])}>
      {variant === 'on' ? <span aria-hidden="true" className="size-1.5 rounded-full bg-current" /> : null}
      {icon}
      {children}
    </span>
  );
}

/** Sub-label under a name. */
export function Tag({ children }: { children: React.ReactNode }) {
  return <span className="type-tag inline-block whitespace-nowrap rounded-full border border-line bg-canvas px-1.5">{children}</span>;
}

interface Cell {
  label: string;
  value: React.ReactNode;
  hint?: string;
  info?: string;
}

/** A hero cell on top, then up to four cells split by hairlines. */
export function StatGrid({ hero, cells }: { hero: Cell; cells: Cell[] }) {
  const label = (c: Cell) => (
    <p className="type-stat-label flex items-center gap-1">
      {c.label}
      {c.info ? <Info aria-label={c.info} className="size-3" strokeWidth={1.5} /> : null}
    </p>
  );
  return (
    <Card as="div" className="overflow-hidden p-0">
      <div className="p-5">
        {label(hero)}
        <p className="type-stat-hero mt-1">{hero.value}</p>
        {hero.hint ? <p className="type-small mt-1">{hero.hint}</p> : null}
      </div>
      <dl
        className="grid grid-cols-2 gap-px border-t border-line bg-line lg:[grid-template-columns:repeat(var(--n),minmax(0,1fr))]"
        style={{ '--n': cells.length } as React.CSSProperties}
      >
        {cells.map((c) => (
          <div key={c.label} className="bg-surface p-5">
            <dt className="type-stat-label flex items-center gap-1">
              {c.label}
              {c.info ? <Info aria-label={c.info} className="size-3" strokeWidth={1.5} /> : null}
            </dt>
            <dd className="type-stat mt-1">{c.value}</dd>
            {c.hint ? <p className="type-small -mt-1">{c.hint}</p> : null}
          </div>
        ))}
      </dl>
    </Card>
  );
}

/** Table wrapper: a card with no padding, an optional toolbar, and horizontal scroll on small screens. */
export function TableCard({ toolbar, children, caption, minWidth = 640 }: { toolbar?: React.ReactNode; children: React.ReactNode; caption: string; minWidth?: number }) {
  return (
    <Card as="div" className="overflow-hidden p-0">
      {toolbar ? <div className="flex flex-wrap items-center justify-between gap-3 p-5">{toolbar}</div> : null}
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left" style={{ minWidth }}>
          <caption className="sr-only">{caption}</caption>
          {children}
        </table>
      </div>
    </Card>
  );
}

export const THead = ({ children }: { children: React.ReactNode }) => <thead>{children}</thead>;
export const TBody = ({ children }: { children: React.ReactNode }) => <tbody className="[&>tr:last-child>*]:border-b-0">{children}</tbody>;
export const Tr = ({ children, className }: { children: React.ReactNode; className?: string }) => <tr className={className}>{children}</tr>;

export function Th({ children, className, colSpan, grouped }: { children?: React.ReactNode; className?: string; colSpan?: number; grouped?: boolean }) {
  return (
    <th scope="col" colSpan={colSpan} className={cn('type-th border-b border-line bg-surface px-5 py-2.5 text-left font-normal', grouped && 'border-l text-center', className)}>
      {children}
    </th>
  );
}

export function Td({ children, className, rowHeader }: { children?: React.ReactNode; className?: string; rowHeader?: boolean }) {
  const Cell = rowHeader ? 'th' : 'td';
  return (
    <Cell scope={rowHeader ? 'row' : undefined} className={cn('type-cell h-16 border-b border-line px-5 py-2.5 align-middle text-ink-body', rowHeader && 'font-normal', className)}>
      {children}
    </Cell>
  );
}

/** Person or item cell: a 28px tile, a name and an optional tag. */
export function NameCell({ tile, name, tag }: { tile: React.ReactNode; name: string; tag?: string }) {
  return (
    <div className="flex items-center gap-3">
      <span aria-hidden="true" className="grid size-7 shrink-0 place-items-center rounded-md bg-brand-100 text-xs font-medium text-brand-ink">{tile}</span>
      <div className="min-w-0">
        <p className="truncate font-medium text-ink-strong">{name}</p>
        {tag ? <Tag>{tag}</Tag> : null}
      </div>
    </div>
  );
}

export const initials = (name: string): string =>
  name.split(/\s+/).slice(0, 2).map((w) => w.charAt(0)).join('').toUpperCase();
