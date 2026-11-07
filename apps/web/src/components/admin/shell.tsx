'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Logo } from '@/components/logo';
import { progress, roundDate, totalRounds } from '@/lib/admin/model';
import { AccountMenu } from './account-menu';
import { IconMembers, IconOverview, IconPayments, IconSchedule } from './icons';
import { useAdmin } from './store';

const nav = [
  { href: '/admin', label: 'Overview', icon: IconOverview },
  { href: '/admin/payments', label: 'Payments', icon: IconPayments },
  { href: '/admin/members', label: 'Members', icon: IconMembers },
  { href: '/admin/schedule', label: 'Schedule', icon: IconSchedule },
];

export function Shell({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const { state, dispatch, api } = useAdmin();
  const g = state.group;
  const p = progress(state);
  const active = (href: string) => (href === '/admin' ? path === '/admin' : path.startsWith(href));
  const pct = p.total ? Math.round((p.confirmed / p.total) * 100) : 0;

  return (
    <div className="glow min-h-screen lg:grid lg:grid-cols-[16rem_1fr]">
      <aside className="border-b border-line bg-card/80 backdrop-blur lg:sticky lg:top-0 lg:flex lg:h-screen lg:flex-col lg:border-b-0 lg:border-r">
        <div className="flex items-center justify-between gap-3 px-5 py-4 lg:flex-col lg:items-start lg:gap-3 lg:px-6 lg:pb-2 lg:pt-6">
          <Logo />
          {api ? (
            <span className="whitespace-nowrap rounded-full bg-teal-tint px-2.5 py-0.5 text-xs font-medium text-teal-deep">Connected</span>
          ) : (
            <span className="whitespace-nowrap rounded-full bg-amber-tint px-2.5 py-0.5 text-xs font-medium text-amber-ink">Demo data</span>
          )}
        </div>

        <nav aria-label="Admin" className="flex gap-1 overflow-x-auto px-3 pb-3 lg:flex-col lg:px-4 lg:pb-0 lg:pt-4">
          {nav.map(({ href, label, icon: Icon }) => (
            <Link
              key={href}
              href={href}
              aria-current={active(href) ? 'page' : undefined}
              className={`group relative flex items-center gap-3 whitespace-nowrap rounded-xl px-3.5 py-2.5 text-sm font-medium transition ${
                active(href) ? 'bg-teal-tint text-teal-deep' : 'text-ink-soft hover:bg-sand hover:text-ink'
              }`}
            >
              {active(href) ? <span className="absolute -left-4 hidden h-5 w-1 rounded-r-full bg-teal lg:block" aria-hidden="true" /> : null}
              <Icon />
              {label}
            </Link>
          ))}
        </nav>

        <div className="mt-auto hidden p-4 lg:block">
          <div className="rounded-2xl border border-line bg-paper p-4">
            <div className="flex items-center gap-3">
              <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-brand font-display text-base font-semibold text-white" aria-hidden="true">
                {g.name.charAt(0)}
              </span>
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold">{g.name}</p>
                <p className="text-xs text-ink-soft">{g.status && g.status !== 'active' ? `Not started yet` : `Round ${g.round} of ${totalRounds(state)} · due ${roundDate(g, g.round)}`}</p>
              </div>
            </div>
            <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-sand" role="img" aria-label={`${pct}% of payments confirmed this round`}>
              <div className="h-full rounded-full bg-teal transition-all duration-500" style={{ width: `${pct}%` }} />
            </div>
            <p className="mt-2 text-xs text-ink-soft"><span className="tabular-nums">{p.confirmed}/{p.total}</span> payments confirmed</p>
          </div>
        </div>
      </aside>

      <div className="min-w-0">
        <main className="mx-auto w-full max-w-5xl px-4 pb-28 pt-7 sm:px-8 sm:pt-10">{children}</main>
      </div>

      <AccountMenu />

      <div aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-24 z-40 flex justify-center px-4 sm:bottom-6">
        {state.toast ? (
          <button type="button" onClick={() => dispatch({ type: 'dismissToast' })} className="rise pointer-events-auto max-w-sm rounded-full bg-ink px-5 py-3 text-sm font-medium text-paper shadow-lg">
            {state.toast}
          </button>
        ) : null}
      </div>
    </div>
  );
}
