import { BadgeCheck, ChevronDown, HandCoins, UserCheck } from 'lucide-react';
import { Logo } from '@/components/logo';
import { SiteFooter } from '@/components/site-footer';
import { ThemeButton } from '@/components/theme';

const wrap = 'mx-auto w-full max-w-5xl px-5 sm:px-8';
const h2 = 'text-balance font-display text-3xl font-semibold leading-[1.1] tracking-tight sm:text-4xl';

const steps = [
  ['Connect the group you already have', 'Add the Fisusu number to your WhatsApp group, then a group admin sends /connect with the code from the dashboard. Nothing changes for your members.'],
  ['Members say yes, you approve', 'Each member replies YES in the group and you approve them in the dashboard. Nobody is added or messaged before that.'],
  ['Run it from one dashboard', 'See who has paid, confirm payments, message a member, and keep every round’s record. Members ask Fisusu privately for their balance and turn.'],
];

const promises = [
  [HandCoins, 'We never hold your money', 'Members pay the person whose turn it is, straight to their account.'],
  [BadgeCheck, 'The receiver confirms', 'A payment counts when the person paid says so.'],
  [UserCheck, 'Everyone opts in', 'Nobody is added or messaged until they agree.'],
] as const;

const faqs = [
  ['Do I need to change how my group works?', 'No. Fisusu follows your rules. We only keep the record and send the reminders.'],
  ['Does Fisusu hold the money?', 'No. Members pay by bank transfer, as they do now. Fisusu is a record, not a bank.'],
  ['What does it cost?', 'Free during the pilot. After that, one simple monthly price per group, never a cut of your contributions.'],
  ['Can members abroad join?', 'Yes. Contributions can be recorded in naira, dollars or USDT, with the rate noted on each payment.'],
];

export default function Home() {
  return (
    <>
      <header className="sticky top-0 z-30 bg-paper/90 backdrop-blur">
        <div className={`${wrap} flex h-16 items-center justify-between`}>
          <Logo />
          <nav className="hidden items-center gap-8 text-sm font-medium text-ink-soft sm:flex" aria-label="Main">
            <a href="#how" className="hover:text-ink">How it works</a>
            <a href="#faq" className="hover:text-ink">FAQ</a>
          </nav>
          <div className="flex items-center gap-3">
            <ThemeButton />
            <a href="/admin/sign-up" className="rounded-full bg-ink px-5 py-2.5 text-sm font-semibold text-paper transition hover:bg-brand hover:text-white">
              Start your circle
            </a>
          </div>
        </div>
      </header>

      <main>
        {/* Hero */}
        <section className={`${wrap} pb-20 pt-16 text-center sm:pb-28 sm:pt-24`}>
          <p className="rise inline-flex items-center gap-2 rounded-full bg-amber-tint px-3.5 py-1.5 text-sm font-medium text-amber-ink">
            <span className="size-2 rounded-full bg-amber" aria-hidden="true" />
            Open now for pilot groups in Nigeria
          </p>
          <h1 className="rise mx-auto mt-7 max-w-3xl text-balance font-display text-5xl font-semibold leading-[1.02] tracking-tight sm:text-7xl" style={{ '--d': '80ms' } as React.CSSProperties}>
            Run your Ajo on WhatsApp.
          </h1>
          <p className="rise mx-auto mt-6 max-w-xl text-balance text-lg leading-relaxed text-ink-soft sm:text-xl" style={{ '--d': '160ms' } as React.CSSProperties}>
            Fisusu keeps the book for your savings group, so everyone knows where they stand.
          </p>
          <div className="rise mt-9" style={{ '--d': '240ms' } as React.CSSProperties}>
            <a href="/admin/sign-up" className="inline-flex items-center justify-center rounded-full bg-brand px-8 py-4 text-base font-semibold text-white transition hover:bg-brand-deep focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal">
              Start your circle
            </a>
            <p className="mt-4 text-sm text-ink-soft">Free during the pilot. Create your account in a minute. Already have one? <a className="underline underline-offset-2" href="/admin/sign-in">Sign in</a></p>
          </div>
          {/* The photo is made in four sizes ahead of time (no server work), cached for a year, and not animated in: it is the first thing people see. */}
          <div className="relative mx-auto mt-16 aspect-[16/9] max-w-4xl overflow-hidden rounded-[2rem] bg-sand bg-cover" style={{ backgroundImage: 'url(data:image/webp;base64,UklGRr4AAABXRUJQVlA4ILIAAADwBACdASoYAA4APu1iqU2ppaOiMAgBMB2JbACdMoBnArYvc+gW+VW/Oam40afSFoAA/p+96hSxIvc0wpysPrVcZcizpactVV7/nqhOMNvxRbcAMFQ1WXshecRPIrE3gMz5Csg15OlCDWFiKPVvkEzvpjTMKoHZrROZFzdZGebrrwuyshdm2A945/NIrqpQuy9UoH3W0QuUArCVI8siaKCzEjm+urr1w7D6bnAcJxSCAAAA)' }}>
            <picture>
              <source
                type="image/avif"
                srcSet="/images/market-circle-640.v1.avif 640w, /images/market-circle-960.v1.avif 960w, /images/market-circle-1280.v1.avif 1280w, /images/market-circle-1600.v1.avif 1600w"
                sizes="(min-width: 1024px) 896px, 100vw"
              />
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
              src="/images/market-circle-960.v1.webp"
              srcSet="/images/market-circle-640.v1.webp 640w, /images/market-circle-960.v1.webp 960w, /images/market-circle-1280.v1.webp 1280w, /images/market-circle-1600.v1.webp 1600w"
              sizes="(min-width: 1024px) 896px, 100vw"
              width={1600}
              height={900}
              alt="Four women at a market stall smiling as they look at a phone together"
              fetchPriority="high"
              decoding="async"
              className="absolute inset-0 size-full object-cover"
              />
            </picture>
          </div>
        </section>

        {/* How it works */}
        <section id="how" className={`${wrap} scroll-mt-16 py-20 sm:py-28`}>
          <h2 className={`${h2} text-center`}>Keep your WhatsApp group. Give the admin a proper book.</h2>
          <p className="mx-auto mt-5 max-w-2xl text-balance text-center text-lg leading-relaxed text-ink-soft">
            Your members stay where they already are. The admin gets one clear place to manage the circle, instead of scrolling back through chat to see who paid.
          </p>
          <p className="mx-auto mt-6 w-fit rounded-2xl bg-sand px-4 py-3 text-sm text-ink-soft">
            <span className="mr-2 text-xs font-semibold uppercase tracking-wider text-teal">Example</span>
            <code className="font-mono text-ink">/connect K7M2Q9</code>
          </p>
          <ol className="mt-12 grid gap-5 md:grid-cols-3">
            {steps.map(([t, b], i) => (
              <li key={t} className="rounded-3xl bg-card p-8">
                <span className="font-display text-sm font-semibold text-teal">0{i + 1}</span>
                <h3 className="mt-4 font-display text-xl font-semibold tracking-tight">{t}</h3>
                <p className="mt-3 leading-relaxed text-ink-soft">{b}</p>
              </li>
            ))}
          </ol>
          <p className="mt-10 text-center">
            <a href="/how-it-works" className="font-semibold text-teal underline-offset-4 hover:underline">See it step by step, with pictures <span aria-hidden="true">→</span></a>
          </p>
        </section>

        {/* Trust */}
        <section className="bg-sand">
          <div className={`${wrap} py-20 sm:py-28`}>
            <h2 className={`${h2} text-center`}>Other people’s money deserves care.</h2>
            <div className="mt-14 grid gap-5 md:grid-cols-3">
              {promises.map(([Icon, t, b]) => (
                <div key={t} className="rounded-3xl bg-card p-8">
                  <span className="grid size-12 place-items-center rounded-2xl bg-teal-tint text-teal"><Icon aria-hidden="true" className="size-6" strokeWidth={1.75} /></span>
                  <h3 className="mt-6 font-display text-xl font-semibold tracking-tight">{t}</h3>
                  <p className="mt-3 leading-relaxed text-ink-soft">{b}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* FAQ */}
        <section id="faq" className={`${wrap} scroll-mt-16 py-20 sm:py-28`}>
          <div className="mx-auto max-w-2xl">
            <h2 className={`${h2} text-center`}>Questions</h2>
            <div className="mt-12 divide-y divide-line border-y border-line">
              {faqs.map(([q, a]) => (
                <details key={q} name="faq" className="group py-5">
                  <summary className="flex cursor-pointer items-center justify-between gap-4 text-lg font-medium">
                    {q}
                    <ChevronDown aria-hidden="true" className="size-5 shrink-0 text-teal transition-transform duration-200 group-open:rotate-180" strokeWidth={2} />
                  </summary>
                  <p className="mt-3 leading-relaxed text-ink-soft">{a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>
      </main>

      <SiteFooter />
    </>
  );
}
