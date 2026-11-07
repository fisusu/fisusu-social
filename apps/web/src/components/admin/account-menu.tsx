'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { ROLES, ROLE_LABEL, type AdminRole } from '@/lib/auth/security';
import { useTheme, type Theme } from '../theme';
import { useAuth } from './auth';
import { useAdmin } from './store';
import { IconChevron, IconMonitor, IconMoon, IconSecurity, IconSettings, IconSignOut, IconSun, IconTeam } from './icons';

const links = [
  { href: '/admin/team', label: 'Team and roles', icon: IconTeam },
  { href: '/admin/settings', label: 'Group settings', icon: IconSettings },
  { href: '/admin/security', label: 'Security', icon: IconSecurity },
];
const themes: { value: Theme; label: string; icon: typeof IconSun }[] = [
  { value: 'system', label: 'System', icon: IconMonitor },
  { value: 'light', label: 'Light', icon: IconSun },
  { value: 'dark', label: 'Dark', icon: IconMoon },
];

/** Bottom-right account menu: settings, team, security, appearance, sign out. */
export function AccountMenu() {
  const auth = useAuth();
  const { api } = useAdmin();
  const { theme, setTheme } = useTheme();
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);

  useEffect(() => setOpen(false), [path]);
  useEffect(() => {
    if (!open) return;
    const down = (e: MouseEvent) => { if (!root.current?.contains(e.target as Node)) setOpen(false); };
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { setOpen(false); button.current?.focus(); }
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        const items = Array.from(root.current?.querySelectorAll<HTMLElement>('[role=menuitem]') ?? []);
        if (!items.length) return;
        e.preventDefault();
        const i = items.indexOf(document.activeElement as HTMLElement);
        items[(i + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length]?.focus();
      }
    };
    document.addEventListener('mousedown', down);
    document.addEventListener('keydown', key);
    root.current?.querySelector<HTMLElement>('[role=menuitem]')?.focus();
    return () => { document.removeEventListener('mousedown', down); document.removeEventListener('keydown', key); };
  }, [open]);

  const item = 'flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-medium text-ink transition hover:bg-sand focus-visible:bg-sand focus-visible:outline-none';

  return (
    <div ref={root} className="fixed bottom-[max(1rem,env(safe-area-inset-bottom))] right-[max(1rem,env(safe-area-inset-right))] z-40">
      {open ? (
        <div role="menu" aria-label="Account" className="absolute bottom-full right-0 mb-3 w-[18.5rem] origin-bottom-right rounded-3xl border border-line bg-card p-2 shadow-[0_24px_60px_-20px_rgba(0,0,0,0.35)] pop">
          <div className="px-3 pb-2 pt-3">
            <p className="truncate font-medium">{api?.user?.name ?? 'Group admin'}</p>
            <p className="truncate text-xs text-ink-soft">{api ? (api.user?.email ?? '') : `Signed in as ${ROLE_LABEL[auth.role]}`}</p>
          </div>
          <div className="space-y-0.5">
            {links.map(({ href, label, icon: Icon }) => (
              <Link key={href} href={href} role="menuitem" className={`${item} ${path.startsWith(href) ? 'bg-teal-tint text-teal-deep' : ''}`}>
                <Icon className="size-[1.1rem] text-ink-soft" />
                {label}
              </Link>
            ))}
          </div>

          <div className="my-2 border-t border-line" />
          <p className="px-3 pb-1.5 pt-1 text-xs font-medium uppercase tracking-[0.12em] text-ink-soft">Appearance</p>
          <div className="mx-1 grid grid-cols-3 gap-1 rounded-2xl bg-sand p-1" role="radiogroup" aria-label="Appearance">
            {themes.map(({ value, label, icon: Icon }) => (
              <button key={value} type="button" role="menuitemradio" aria-checked={theme === value} onClick={() => setTheme(value)} className={`flex items-center justify-center gap-1.5 rounded-xl px-2 py-2 text-xs font-semibold transition ${theme === value ? 'bg-card text-ink shadow-sm' : 'text-ink-soft hover:text-ink'}`}>
                <Icon className="size-4" />
                {label}
              </button>
            ))}
          </div>

          {!api ? <div className="my-2 border-t border-line" /> : null}
          <div className={`px-3 pb-1 ${api ? 'hidden' : ''}`}>
            <label htmlFor="view-as" className="text-xs font-medium uppercase tracking-[0.12em] text-ink-soft">View as (demo)</label>
            <select id="view-as" value={auth.role} onChange={(e) => auth.setRole(e.target.value as AdminRole)} className="mt-1.5 w-full rounded-xl border border-line bg-paper px-3 py-2 text-sm text-ink">
              {ROLES.map((r) => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}
            </select>
          </div>

          <div className="my-2 border-t border-line" />
          <button type="button" role="menuitem" onClick={() => auth.signOut()} className={item}>
            <IconSignOut className="size-[1.1rem] text-ink-soft" />
            Sign out
          </button>
        </div>
      ) : null}

      <button
        ref={button}
        type="button"
        aria-label="Account menu"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className="flex items-center gap-2.5 rounded-full border border-line bg-card py-1.5 pl-1.5 pr-3.5 shadow-[0_10px_30px_-12px_rgba(0,0,0,0.35)] transition hover:border-ink/40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal"
      >
        <span className="grid size-9 place-items-center rounded-full bg-brand font-display text-sm font-semibold text-white" aria-hidden="true">A</span>
        <span className="hidden text-left leading-tight sm:block">
          <span className="block text-sm font-semibold">Account</span>
          <span className="block text-xs text-ink-soft">{api ? (api.me?.isAdmin ? 'Admin' : api.me?.isReceiver ? 'Receiver' : 'Member') : ROLE_LABEL[auth.role]}</span>
        </span>
        <IconChevron className={`size-4 text-ink-soft transition ${open ? 'rotate-180' : ''}`} />
      </button>
    </div>
  );
}
