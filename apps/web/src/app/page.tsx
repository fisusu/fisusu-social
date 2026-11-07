import Image from 'next/image';
import { CircleProvider } from '@/components/circle-context';
import { Logo } from '@/components/logo';
import { OnboardingWizard } from '@/components/onboarding-wizard';
import { ThemeButton } from '@/components/theme';

const wrap = 'mx-auto w-full max-w-5xl px-5 sm:px-8';
const h2 = 'text-balance font-display text-3xl font-semibold leading-[1.1] tracking-tight sm:text-4xl';

const steps = [
  ['Add Fisusu to your group', 'Add our number to your WhatsApp group. Each member says yes.'],
  ['Set your rules once', 'Amount, how often, who goes first. We build the schedule.'],
  ['We keep the book', 'Reminders, records and answers, so you do not have to chase.'],
];

const promises = [
  ['We never hold your money', 'Members pay the person whose turn it is, straight to their account.'],
  ['The receiver confirms', 'A payment counts when the person paid says so.'],
  ['Everyone opts in', 'Nobody is added or messaged until they agree.'],
];

const faqs = [
  ['Do I need to change how my group works?', 'No. Fisusu follows your rules. We only keep the record and send the reminders.'],
  ['Does Fisusu hold the money?', 'No. Members pay by bank transfer, as they do now. Fisusu is a record, not a bank.'],
  ['What does it cost?', 'Free during the pilot. After that, one simple monthly price per group, never a cut of your contributions.'],
  ['Can members abroad join?', 'Yes. Contributions can be recorded in naira, dollars or USDT, with the rate noted on each payment.'],
];

export default function Home() {
  return (
    <CircleProvider>
      <header className="sticky top-0 z-30 bg-paper/90 backdrop-blur">
        <div className={`${wrap} flex h-16 items-center justify-between`}>
          <Logo />
          <nav className="hidden items-center gap-8 text-sm font-medium text-ink-soft sm:flex" aria-label="Main">
            <a href="#how" className="hover:text-ink">How it works</a>
            <a href="#faq" className="hover:text-ink">FAQ</a>
          </nav>
          <div className="flex items-center gap-3">
            <ThemeButton />
            <a href="#start" className="rounded-full bg-ink px-5 py-2.5 text-sm font-semibold text-paper transition hover:bg-brand hover:text-white">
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
            Pilot opening soon in Nigeria
          </p>
          <h1 className="rise mx-auto mt-7 max-w-3xl text-balance font-display text-5xl font-semibold leading-[1.02] tracking-tight sm:text-7xl" style={{ '--d': '80ms' } as React.CSSProperties}>
            Run your Ajo on WhatsApp.
          </h1>
          <p className="rise mx-auto mt-6 max-w-xl text-balance text-lg leading-relaxed text-ink-soft sm:text-xl" style={{ '--d': '160ms' } as React.CSSProperties}>
            Fisusu keeps the book for your savings group, so everyone knows where they stand.
          </p>
          <div className="rise mt-9" style={{ '--d': '240ms' } as React.CSSProperties}>
            <a href="#start" className="inline-flex items-center justify-center rounded-full bg-brand px-8 py-4 text-base font-semibold text-white transition hover:bg-brand-deep focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal">
              Start your circle
            </a>
            <p className="mt-4 text-sm text-ink-soft">Free during the pilot.</p>
          </div>
          <div className="rise relative mx-auto mt-16 aspect-[16/9] max-w-4xl overflow-hidden rounded-[2rem]" style={{ '--d': '320ms' } as React.CSSProperties}>
            <Image
              src="/images/market-circle.jpg"
              alt="Four women at a market stall smiling as they look at a phone together"
              fill
              priority
              sizes="(min-width: 1024px) 896px, 100vw"
              className="object-cover"
            />
          </div>
        </section>

        {/* How it works */}
        <section id="how" className={`${wrap} scroll-mt-16 py-20 sm:py-28`}>
          <h2 className={`${h2} text-center`}>How it works</h2>
          <ol className="mt-14 grid gap-5 md:grid-cols-3">
            {steps.map(([t, b], i) => (
              <li key={t} className="rounded-3xl bg-card p-8">
                <span className="font-display text-sm font-semibold text-teal">0{i + 1}</span>
                <h3 className="mt-4 font-display text-xl font-semibold tracking-tight">{t}</h3>
                <p className="mt-3 leading-relaxed text-ink-soft">{b}</p>
              </li>
            ))}
          </ol>
        </section>

        {/* Trust */}
        <section className="bg-sand">
          <div className={`${wrap} py-20 sm:py-28`}>
            <h2 className={`${h2} text-center`}>Other people’s money deserves care.</h2>
            <div className="mt-14 grid gap-5 md:grid-cols-3">
              {promises.map(([t, b]) => (
                <div key={t} className="rounded-3xl bg-card p-8">
                  <h3 className="font-display text-xl font-semibold tracking-tight">{t}</h3>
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
                <details key={q} className="group py-5">
                  <summary className="flex cursor-pointer items-center justify-between gap-4 text-lg font-medium">
                    {q}
                    <span className="text-2xl leading-none text-teal transition group-open:rotate-45" aria-hidden="true">+</span>
                  </summary>
                  <p className="mt-3 leading-relaxed text-ink-soft">{a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        {/* Start */}
        <section id="start" className="scroll-mt-16 bg-sand">
          <div className={`${wrap} py-20 sm:py-28`}>
            <div className="mx-auto max-w-xl">
              <h2 className={`${h2} text-center`}>Start your circle</h2>
              <p className="mt-4 text-center text-lg text-ink-soft">Two minutes. We will message you on WhatsApp when the pilot opens.</p>
              <div className="mt-10">
                <OnboardingWizard />
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className={`${wrap} flex flex-col items-center gap-3 py-12 text-center text-sm text-ink-soft`}>
        <Logo />
        <p>Savings circles, kept honest. Fisusu is not a bank. © {new Date().getFullYear()} Fisusu</p>
      </footer>
    </CircleProvider>
  );
}
