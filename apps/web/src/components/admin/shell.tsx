'use client';

import { CalendarDays, ChevronDown, ChevronsUpDown, LayoutGrid, Lock as LockIcon, LogOut, Menu, Monitor, Moon, PanelLeftClose, PanelLeftOpen, ServerCog, ShieldCheck, SlidersHorizontal, Sun, Users, UsersRound, Wallet } from 'lucide-react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { Logo } from '@/components/logo';
import { useTheme, type Theme } from '@/components/theme';
import { cn } from '@/lib/cn';
import { ROLES, ROLE_LABEL, type AdminRole } from '@/lib/auth/security';
import { useAuth } from './auth';
import { op } from '@/lib/api/client';
import { useAdmin } from './store';

const focus = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-400';

type NavLink = { href: string; label: string; icon: typeof LayoutGrid };
const home: NavLink = { href: '/admin', label: 'Overview', icon: LayoutGrid };
const circle: NavLink[] = [
  { href: '/admin/payments', label: 'Payments', icon: Wallet },
  { href: '/admin/members', label: 'Members', icon: Users },
  { href: '/admin/schedule', label: 'Schedule', icon: CalendarDays },
];
const footer: NavLink[] = [
  { href: '/admin/team', label: 'Team', icon: UsersRound },
  { href: '/admin/settings', label: 'Settings', icon: SlidersHorizontal },
  { href: '/admin/security', label: 'Security', icon: ShieldCheck },
];

const activeFor = (path: string, href: string) => (href === '/admin' ? path === '/admin' : path.startsWith(href));

function NavItem({ link, path, child }: { link: NavLink; path: string; child?: boolean }) {
  const active = activeFor(path, link.href);
  const Icon = link.icon;
  return (
    <Link
      href={link.href}
      aria-current={active ? 'page' : undefined}
      className={cn(
        'type-nav relative flex items-center gap-3 px-3 transition',
        child ? 'rounded-[9px] py-2.5 text-nav-sub' : 'rounded-lg py-2.5 text-white',
        active ? 'bg-nav-active font-medium' : 'hover:bg-white/5',
        active && child && 'text-white',
        focus,
      )}
    >
      {active && !child ? <span aria-hidden="true" className="absolute -left-3 top-2 h-6 w-[3px] rounded-r bg-brand-400" /> : null}
      {!child ? <Icon aria-hidden="true" className="size-5 shrink-0 text-brand-400" strokeWidth={1.5} /> : null}
      {link.label}
    </Link>
  );
}

function WorkspaceSwitcher() {
  const { state, api } = useAdmin();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const name = state.group.name || 'Your circle';
  const several = !!api; // connected mode: always a menu, because it also holds "New circle"
  const card = 'flex items-center gap-3 rounded-lg border border-nav-line bg-nav-card p-2.5 text-left';
  const inner = (
    <>
      <span aria-hidden="true" className="grid size-9 shrink-0 place-items-center rounded-md bg-brand-100 text-sm font-medium text-brand-ink">{name.charAt(0)}</span>
      <span className="min-w-0 flex-1">
        <span className="block text-[11px] uppercase leading-4 tracking-wider text-white/50">Circle</span>
        <span className="block truncate text-sm font-medium text-white">{name}</span>
      </span>
      <ChevronsUpDown aria-hidden="true" className="size-4 shrink-0 text-white/50" strokeWidth={1.5} />
    </>
  );
  if (!several) return <div className={cn(card, 'mx-3 mt-6')}>{inner}</div>;
  return (
    <div className="relative mx-3 mt-6">
      <button type="button" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen((o) => !o)} className={cn(card, 'w-full', focus)}>{inner}</button>
      {open ? (
        <div role="menu" className="absolute left-0 right-0 top-full z-10 mt-1 rounded-lg border border-nav-line bg-black p-1">
          {api!.groups.map((g) => (
            <button key={g.id} type="button" role="menuitem" onClick={() => { setOpen(false); api!.selectGroup(g.id); router.push('/admin'); }} className={cn('block w-full truncate rounded-md px-3 py-2 text-left text-sm text-nav-sub hover:bg-nav-active hover:text-white', focus)}>
              {g.name}
            </button>
          ))}
          <div className="my-1 border-t border-nav-line" />
          <Link role="menuitem" href="/admin/circles/new" onClick={() => setOpen(false)} className={cn('block rounded-md px-3 py-2 text-sm text-white hover:bg-nav-active', focus)}>New circle</Link>
          {api!.groups.length ? <Link role="menuitem" href="/admin/circles/new?like=1" onClick={() => setOpen(false)} className={cn('block rounded-md px-3 py-2 text-sm text-nav-sub hover:bg-nav-active hover:text-white', focus)}>Start another cycle like this</Link> : null}
        </div>
      ) : null}
    </div>
  );
}

const themes: { value: Theme; label: string; icon: typeof Sun }[] = [
  { value: 'system', label: 'System', icon: Monitor },
  { value: 'light', label: 'Light', icon: Sun },
  { value: 'dark', label: 'Dark', icon: Moon },
];

/** The user row at the bottom of the sidebar. Its menu holds appearance, the demo role switch and sign out. */
function UserRow({ onCollapse }: { onCollapse: () => void }) {
  const auth = useAuth();
  const { api } = useAdmin();
  const { theme, setTheme } = useTheme();
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const name = api?.user?.name ?? 'Ada Obi';
  const sub = api ? (api.me?.isAdmin ? 'Admin' : api.me?.isReceiver ? 'Receiver' : 'Member') : ROLE_LABEL[auth.role];

  useEffect(() => setOpen(false), [path]);
  useEffect(() => {
    if (!open) return;
    const down = (e: MouseEvent) => { if (!root.current?.contains(e.target as Node)) setOpen(false); };
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', down);
    document.addEventListener('keydown', key);
    return () => { document.removeEventListener('mousedown', down); document.removeEventListener('keydown', key); };
  }, [open]);

  return (
    <div ref={root} className="relative mx-3 flex items-center gap-1 pb-4 pt-3">
      {open ? (
        <div role="menu" aria-label="Account" className="absolute bottom-full left-0 right-0 z-10 mb-2 rounded-lg border border-line bg-surface p-3 text-ink shadow-sm">
          <p className="type-th px-1 pb-2 uppercase tracking-wider">Appearance</p>
          <div role="radiogroup" aria-label="Appearance" className="grid grid-cols-3 gap-0.5 rounded-lg border border-line-strong p-0.5">
            {themes.map(({ value, label, icon: Icon }) => (
              <button key={value} type="button" role="radio" aria-checked={theme === value} onClick={() => setTheme(value)} className={cn('type-btn flex items-center justify-center gap-1.5 rounded-sm px-2 py-1.5 font-medium', focus, theme === value ? 'bg-brand-100 text-brand-ink' : 'text-ink-body hover:bg-canvas')}>
                <Icon className="size-3.5" strokeWidth={1.5} />{label}
              </button>
            ))}
          </div>
          {!api ? (
            <div className="mt-3">
              <label htmlFor="view-as" className="type-th block px-1 pb-1 uppercase tracking-wider">View as (demo)</label>
              <select id="view-as" value={auth.role} onChange={(e) => auth.setRole(e.target.value as AdminRole)} className={cn('type-btn h-[41px] w-full rounded-xl border border-line bg-surface px-3 text-ink', focus)}>
                {ROLES.map((r) => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}
              </select>
            </div>
          ) : null}
          <button type="button" role="menuitem" onClick={() => auth.signOut()} className={cn('type-btn mt-3 flex w-full items-center gap-2 rounded-md px-1 py-2 text-ink hover:bg-canvas', focus)}>
            <LogOut className="size-4 text-ink-subtle" strokeWidth={1.5} />Sign out
          </button>
        </div>
      ) : null}
      <button type="button" aria-label="Account menu" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen((o) => !o)} className={cn('flex min-w-0 flex-1 items-center gap-3 rounded-lg p-1.5 text-left hover:bg-white/5', focus)}>
        <span aria-hidden="true" className="grid size-9 shrink-0 place-items-center rounded-full bg-brand-100 text-sm font-medium text-brand-ink">{name.charAt(0)}</span>
        <span className="min-w-0 flex-1">
          <span className="type-body block truncate !leading-5 text-white">{name}</span>
          <span className="block truncate text-xs text-white/50">{sub}</span>
        </span>
        <ChevronDown aria-hidden="true" className={cn('size-4 shrink-0 text-white/50 transition', open && 'rotate-180')} strokeWidth={1.5} />
      </button>
      <button type="button" aria-label="Collapse sidebar" onClick={onCollapse} className={cn('hidden size-9 shrink-0 place-items-center rounded-lg text-white/50 hover:bg-white/5 hover:text-white md:grid', focus)}>
        <PanelLeftClose className="size-5" strokeWidth={1.5} />
      </button>
    </div>
  );
}

const platformLink: NavLink = { href: '/admin/platform', label: 'Platform', icon: ServerCog };

function Sidebar({ path, onCollapse, className }: { path: string; onCollapse: () => void; className?: string }) {
  const { api } = useAdmin();
  const inCircle = circle.some((l) => activeFor(path, l.href));
  const [circleOpen, setCircleOpen] = useState(true);
  // The platform owner gets one extra link. Everyone else never sees it (and the API refuses them anyway).
  const [platform, setPlatform] = useState(false);
  const signedIn = api?.session === 'signedIn';
  useEffect(() => {
    if (!signedIn) return;
    op<{ PlatformAccess: boolean }>('PlatformAccess').then((r) => setPlatform(r.PlatformAccess === true)).catch(() => setPlatform(false));
  }, [signedIn]);
  return (
    <aside className={cn('admin-sidebar flex w-80 flex-col rounded-r-2xl bg-black pt-7 text-white', className)}>
      <div className="pl-4"><Logo light /></div>
      <WorkspaceSwitcher />
      <nav aria-label="Admin" className="mt-6 flex-1 space-y-1 overflow-y-auto px-3">
        <NavItem link={home} path={path} />
        <div>
          <button type="button" aria-expanded={circleOpen} onClick={() => setCircleOpen((o) => !o)} className={cn('type-nav flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-white hover:bg-white/5', focus)}>
            <UsersRound aria-hidden="true" className="size-5 shrink-0 text-brand-400" strokeWidth={1.5} />
            <span className="flex-1">Circle</span>
            <ChevronDown aria-hidden="true" className={cn('size-4 text-white/50 transition', !circleOpen && !inCircle && '-rotate-90')} strokeWidth={1.5} />
          </button>
          {circleOpen || inCircle ? (
            <div className="ml-6 mt-1 space-y-1 border-l border-white/15 pl-2">
              {circle.map((l) => <NavItem key={l.href} link={l} path={path} child />)}
            </div>
          ) : null}
        </div>
      </nav>
      <div className="mx-3 mt-2 border-t border-nav-line pt-2">
        <div className="space-y-1">{/* Team and Security are demo-only for now: in the real dashboard they would be dead ends, so they are not shown. */}
          {(api ? [...footer.filter((l) => l.href === '/admin/settings'), ...(platform ? [platformLink] : [])] : footer).map((l) => <NavItem key={l.href} link={l} path={path} />)}</div>
      </div>
      <UserRow onCollapse={onCollapse} />
    </aside>
  );
}

const SIDEBAR_KEY = 'fs_sidebar_collapsed';

export function Shell({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const { state, dispatch, api } = useAdmin();
  const [drawer, setDrawer] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const demo = !api;

  useEffect(() => { try { setCollapsed(localStorage.getItem(SIDEBAR_KEY) === '1'); } catch { /* ignore */ } }, []);
  useEffect(() => setDrawer(false), [path]);
  const setCollapse = (v: boolean) => { setCollapsed(v); try { localStorage.setItem(SIDEBAR_KEY, v ? '1' : '0'); } catch { /* ignore */ } };

  return (
    <div className="flex min-h-screen flex-col bg-canvas text-ink">
      {demo ? (
        <div role="status" className="type-desc bg-brand-700 px-4 pb-1.5 pt-2 text-center !text-white">
          You&rsquo;re viewing demo data. Nothing here is real. Connect the backend to see your own circle.
        </div>
      ) : null}
      <div className="flex min-h-0 flex-1">
        <Sidebar path={path} onCollapse={() => setCollapse(true)} className={cn('sticky top-0 hidden h-screen shrink-0 md:flex', collapsed && 'md:hidden')} />
        {drawer ? (
          <div className="fixed inset-0 z-40 md:hidden">
            <button type="button" aria-label="Close menu" onClick={() => setDrawer(false)} className="absolute inset-0 bg-black/50" />
            <Sidebar path={path} onCollapse={() => setDrawer(false)} className="absolute inset-y-0 left-0 max-w-[88vw]" />
          </div>
        ) : null}

        <div className="flex min-w-0 flex-1 flex-col">
          <div className="flex items-center justify-between gap-3 px-4 pt-4 md:px-10 md:pt-6">
            <div className="flex items-center gap-3">
              <button type="button" aria-label="Open menu" onClick={() => setDrawer(true)} className={cn('grid size-9 place-items-center rounded-lg border border-line-strong bg-surface text-ink md:hidden', focus)}>
                <Menu className="size-5" strokeWidth={1.5} />
              </button>
              {collapsed ? (
                <button type="button" aria-label="Expand sidebar" onClick={() => setCollapse(false)} className={cn('hidden size-9 place-items-center rounded-lg border border-line-strong bg-surface text-ink md:grid', focus)}>
                  <PanelLeftOpen className="size-5" strokeWidth={1.5} />
                </button>
              ) : null}
            </div>
            {demo ? (
              <div role="group" aria-label="Data" className="inline-flex h-[38px] items-center rounded-lg border border-line-strong bg-surface p-0.5">
                <span className="type-btn rounded-md bg-test-bg px-3 pb-[4.4px] pt-[7.6px] font-medium text-test-fg">Demo</span>
                <span title="Connect the backend to see live data" className="type-btn flex items-center gap-1.5 px-3 text-ink-subtle">
                  <LockIcon className="size-3.5" strokeWidth={1.5} />Live
                </span>
              </div>
            ) : null}
          </div>
          <main className="flex-1 px-4 pb-10 pt-6 md:px-10">
            <div className="mx-auto w-full max-w-[1112px]">{children}</div>
          </main>
        </div>
      </div>

      <div aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-6 z-50 flex justify-center px-4">
        {state.toast ? (
          <button type="button" onClick={() => dispatch({ type: 'dismissToast' })} className="type-btn pointer-events-auto max-w-sm rounded-xl bg-ink px-4 py-2.5 text-surface shadow-sm">
            {state.toast}
          </button>
        ) : null}
      </div>
    </div>
  );
}
