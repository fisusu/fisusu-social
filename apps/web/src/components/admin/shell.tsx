'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Logo } from '@/components/logo';
import { useAdmin } from './store';

const nav = [
  { href: '/admin', label: 'Overview' },
  { href: '/admin/payments', label: 'Payments' },
  { href: '/admin/members', label: 'Members' },
  { href: '/admin/schedule', label: 'Schedule' },
  { href: '/admin/settings', label: 'Settings' },
];

export function Shell({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const { state, dispatch } = useAdmin();
  const active = (href: string) => (href === '/admin' ? path === '/admin' : path.startsWith(href));

  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[15rem_1fr]">
      <aside className="border-b border-line bg-white lg:sticky lg:top-0 lg:h-screen lg:border-b-0 lg:border-r">
        <div className="flex items-center justify-between gap-3 px-5 py-4 lg:flex-col lg:items-start lg:gap-4 lg:px-6 lg:py-6">
          <Logo />
          <span className="whitespace-nowrap rounded-full bg-amber-tint px-2.5 py-0.5 text-xs font-medium text-[#8a5a1c]">Demo data</span>
        </div>
        <nav aria-label="Admin" className="flex gap-1 overflow-x-auto px-3 pb-3 lg:flex-col lg:px-4 lg:pb-0">
          {nav.map((n) => (
            <Link
              key={n.href}
              href={n.href}
              aria-current={active(n.href) ? 'page' : undefined}
              className={`whitespace-nowrap rounded-xl px-3.5 py-2.5 text-sm font-medium transition ${
                active(n.href) ? 'bg-teal-tint text-teal-deep' : 'text-ink-soft hover:bg-sand hover:text-ink'
              }`}
            >
              {n.label}
            </Link>
          ))}
        </nav>
        <div className="hidden px-6 pt-8 text-xs leading-relaxed text-ink-soft lg:block">
          <p className="font-semibold text-ink">{state.group.name}</p>
          <p className="mt-1">Signed in as the group admin</p>
        </div>
      </aside>

      <div className="min-w-0">
        <main className="mx-auto w-full max-w-5xl px-4 py-7 sm:px-8 sm:py-10">{children}</main>
      </div>

      <div aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-5 z-40 flex justify-center px-4">
        {state.toast ? (
          <button
            type="button"
            onClick={() => dispatch({ type: 'dismissToast' })}
            className="pointer-events-auto rounded-full bg-ink px-5 py-3 text-sm font-medium text-paper shadow-lg"
          >
            {state.toast}
          </button>
        ) : null}
      </div>
    </div>
  );
}
