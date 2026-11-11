import Link from 'next/link';
import { Logo } from '@/components/logo';
import { SiteFooter } from '@/components/site-footer';
import { ThemeButton } from '@/components/theme';
import type { Shot } from '@/lib/guide';

const wrap = 'mx-auto w-full max-w-5xl px-5 sm:px-8';

/** The frame around every How it works page: header, title, the steps, a way on, footer. */
export function GuidePage({ kicker, title, intro, children }: { kicker: string; title: string; intro: string; children: React.ReactNode }) {
  return (
    <>
      <header className="sticky top-0 z-30 bg-paper/90 backdrop-blur">
        <div className={`${wrap} flex h-16 items-center justify-between`}>
          <Logo />
          <div className="flex items-center gap-3">
            <ThemeButton />
            <a href="/admin/sign-up" className="rounded-full bg-ink px-5 py-2.5 text-sm font-semibold text-paper transition hover:bg-brand hover:text-white">Start your circle</a>
          </div>
        </div>
      </header>
      <main className={`${wrap} py-14 sm:py-20`}>
        <p className="text-sm font-medium text-teal">{kicker}</p>
        <h1 className="mt-3 max-w-3xl text-balance font-display text-4xl font-semibold leading-[1.08] tracking-tight sm:text-6xl">{title}</h1>
        <p className="mt-6 max-w-2xl text-lg leading-relaxed text-ink-soft">{intro}</p>
        <p className="mt-6 w-fit rounded-2xl bg-sand px-4 py-3 text-sm text-ink-soft">
          <span className="mr-2 text-xs font-semibold uppercase tracking-wider text-teal">Example</span>
          The people, amounts and bank details in these pictures are made up.
        </p>
        {children}
      </main>
      <SiteFooter />
    </>
  );
}

/** Numbered steps, each with its picture. Dashboard screens run wide; chats sit beside their text like a phone. */
export function Steps({ shots, kind }: { shots: Shot[]; kind: 'screen' | 'chat' }) {
  return (
    <ol className={kind === 'chat' ? 'mt-10 grid gap-x-8 gap-y-14 sm:grid-cols-2 lg:grid-cols-3' : 'mt-10 space-y-16'}>
      {shots.map((s, i) => (
        <li key={s.file} className={kind === 'chat' ? '' : 'grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,2.2fr)] lg:items-start'}>
          <div>
            <span className="font-display text-sm font-semibold text-teal">{String(i + 1).padStart(2, '0')}</span>
            <h3 className="mt-2 font-display text-xl font-semibold tracking-tight">{s.title}</h3>
            <p className="mt-2 leading-relaxed text-ink-soft">{s.body}</p>
          </div>
          {/* eslint-disable-next-line @next/next/no-img-element -- pre-sized WebP; no optimiser needed */}
          <img
            src={`/images/guide/${s.file}.v1.webp`} width={s.w} height={s.h} loading="lazy" decoding="async"
            alt={`Example ${kind === 'chat' ? 'chat with the Fisusu bot' : 'dashboard screen'}: ${s.title}`}
            className={kind === 'chat' ? 'mt-5 w-full max-w-[320px] rounded-3xl border border-line' : 'w-full rounded-2xl border border-line'}
          />
        </li>
      ))}
    </ol>
  );
}

export function MoreLink({ href, children }: { href: string; children: React.ReactNode }) {
  return <Link href={href} className="mt-10 inline-flex items-center gap-2 font-semibold text-teal underline-offset-4 hover:underline">{children} <span aria-hidden="true">→</span></Link>;
}
