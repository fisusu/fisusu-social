import Link from 'next/link';
import { Logo } from '@/components/logo';
import { SiteFooter } from '@/components/site-footer';
import { ThemeButton } from '@/components/theme';

const wrap = 'mx-auto w-full max-w-5xl px-5 sm:px-8';

export function LegalPage({ title, updated, intro, children }: { title: string; updated: string; intro: string; children: React.ReactNode }) {
  return (
    <>
      <header className="sticky top-0 z-30 bg-paper/90 backdrop-blur">
        <div className={`${wrap} flex h-16 items-center justify-between`}>
          <Logo />
          <div className="flex items-center gap-3">
            <ThemeButton />
            <Link href="/" className="text-sm font-medium text-ink-soft hover:text-ink">Back to home</Link>
          </div>
        </div>
      </header>
      <main>
        <article className={`${wrap} py-14 sm:py-20`}>
          <div className="mx-auto max-w-2xl">
            <p className="text-sm font-medium text-teal">Last updated {updated}</p>
            <h1 className="mt-3 text-balance font-display text-4xl font-semibold leading-[1.1] tracking-tight sm:text-5xl">{title}</h1>
            <p className="mt-6 text-lg leading-relaxed text-ink-soft">{intro}</p>
            <div className="mt-12 space-y-10">{children}</div>
          </div>
        </article>
      </main>
      <SiteFooter />
    </>
  );
}

/** One numbered section. */
export function Section({ n, title, children }: { n: number; title: string; children: React.ReactNode }) {
  return (
    <section aria-labelledby={`s${n}`}>
      <h2 id={`s${n}`} className="font-display text-2xl font-semibold tracking-tight">
        <span className="mr-2 text-teal">{n}.</span>{title}
      </h2>
      <div className="mt-4 space-y-4 leading-relaxed text-ink-soft">{children}</div>
    </section>
  );
}

export const Ul = ({ children }: { children: React.ReactNode }) => <ul className="list-disc space-y-2 pl-5 marker:text-teal">{children}</ul>;
