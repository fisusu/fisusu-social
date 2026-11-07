import Image from 'next/image';
import { Calculator } from '@/components/calculator';
import { ChatDemo } from '@/components/chat-demo';
import { CircleProvider } from '@/components/circle-context';
import { CircleRing } from '@/components/circle-ring';
import { DashboardPreview } from '@/components/dashboard-preview';
import { Logo } from '@/components/logo';
import { OnboardingWizard } from '@/components/onboarding-wizard';
import { ThemeButton } from '@/components/theme';

const wrap = 'mx-auto w-full max-w-6xl px-5 sm:px-8';
const eyebrow = 'text-sm font-semibold uppercase tracking-[0.14em] text-teal';
const h2 = 'font-display text-3xl font-semibold leading-[1.1] tracking-tight sm:text-5xl';
const btnPrimary =
  'inline-flex items-center justify-center rounded-full bg-brand px-7 py-4 text-base font-semibold text-white transition hover:bg-brand-deep focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal';
const btnGhost =
  'inline-flex items-center justify-center rounded-full border border-line bg-card px-7 py-4 text-base font-semibold text-ink transition hover:border-ink/40';

const comesIn = [
  ['Bank transfer in naira', 'The way most circles already pay.'],
  ['Bank transfer in dollars', 'For members and groups paid in USD.'],
  ['USDT or USDC', 'Members abroad pay in stablecoins. Fisusu records the amount and the rate.'],
  ['Cash', 'Handed over in person and recorded, so it is never just a promise.'],
];
const goesOut = [
  ['The member whose turn it is', 'Straight to their own verified bank account. The admin never holds the pot.'],
  ['Or one named collector', 'If your group prefers it. Every member is told before they join.'],
  ['Confirmed by the person paid', 'The receiver says “received”. That closes the round.'],
];

const steps = [
  ['Add Fisusu to your group', 'Add our number to the WhatsApp group you already have and send /connect. Each member confirms with one tap.'],
  ['Set your rules once', 'Amount, how often, who receives first. Fisusu builds the schedule and posts it for everyone to see.'],
  ['Fisusu keeps the book', 'It reminds members politely, records what the receiver confirms, and answers “what is my balance?” on its own.'],
];

const safety = [
  ['Members opt in', 'Nobody is added or messaged until they say yes. They can leave or mute reminders at any time.'],
  ['The pot goes straight to the receiver', 'Fisusu does not hold your group’s money, and by default the admin does not either.'],
  ['The receiver confirms', 'A payment counts when the person paid says so. An admin override is logged and the receiver is told.'],
  ['AI suggests, you decide', 'It reads messages and receipts, then shows you what it would record. Nothing changes until you confirm.'],
];

const faqs = [
  ['Do I need to change how my group works?', 'No. Fisusu follows your rules: the amount, the schedule and the order of payout are yours. We keep the record and do the chasing.'],
  ['Does Fisusu collect or hold the money?', 'No. Members pay the person whose turn it is by bank transfer, as they do now. We will only add collection through a licensed payment partner once it has been proven safe.'],
  ['Can I use my existing WhatsApp group?', 'Yes. Add the Fisusu number to the group and members confirm that they want to join. Private details such as balances are sent one to one.'],
  ['What does it cost?', 'Free during the pilot. After that, one simple monthly subscription per group, with no percentage taken from your contributions.'],
  ['Can members abroad take part?', 'Yes. A group can record contributions in naira, dollars or stablecoins such as USDT, with the rate noted on each payment.'],
  ['What happens to our data?', 'We keep only what the group needs: names, phone numbers, the schedule and the record of payments. Members can ask to leave and have their details removed, except for the financial record the group needs.'],
];

export default function Home() {
  return (
    <CircleProvider>
      <header className="sticky top-0 z-30 border-b border-line/70 bg-paper/90 backdrop-blur">
        <div className={`${wrap} flex h-16 items-center justify-between`}>
          <Logo />
          <nav className="hidden items-center gap-8 text-sm font-medium text-ink-soft md:flex" aria-label="Main">
            <a href="#how" className="hover:text-ink">How it works</a>
            <a href="#money" className="hover:text-ink">The money</a>
            <a href="#calculator" className="hover:text-ink">Calculator</a>
            <a href="#currencies" className="hover:text-ink">Currencies</a>
            <a href="#safety" className="hover:text-ink">Safety</a>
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
        <section className={`${wrap} grid items-center gap-14 pb-16 pt-12 lg:grid-cols-[1.05fr_1fr] lg:gap-16 lg:pb-24 lg:pt-20`}>
          <div>
            <p className="rise inline-flex items-center gap-2 rounded-full bg-amber-tint px-3.5 py-1.5 text-sm font-medium text-amber-ink">
              <span className="size-2 rounded-full bg-amber" aria-hidden="true" />
              Pilot opening soon in Nigeria
            </p>
            <h1 className="rise mt-6 text-balance font-display text-[2.75rem] font-semibold leading-[1.02] tracking-tight sm:text-6xl lg:text-[4.25rem]" style={{ '--d': '80ms' } as React.CSSProperties}>
              Run your Ajo on WhatsApp.
            </h1>
            <p className="rise mt-6 max-w-xl text-lg leading-relaxed text-ink-soft sm:text-xl" style={{ '--d': '160ms' } as React.CSSProperties}>
              Fisusu keeps the book for your Esusu, Ajo or Adashe group: who has paid, whose turn it is, what is next. The
              money goes straight to the member whose turn it is. We do the counting and the chasing.
            </p>
            <div className="rise mt-9 flex flex-col gap-3 sm:flex-row" style={{ '--d': '240ms' } as React.CSSProperties}>
              <a href="#start" className={btnPrimary}>Start your circle</a>
              <a href="#calculator" className={btnGhost}>Try the calculator</a>
            </div>
            <p className="rise mt-5 text-sm text-ink-soft" style={{ '--d': '300ms' } as React.CSSProperties}>
              Free during the pilot. No percentage taken from your contributions.
            </p>
          </div>

          <div className="rise relative" style={{ '--d': '200ms' } as React.CSSProperties}>
            <div className="relative aspect-[4/3] overflow-hidden rounded-[2rem] sm:aspect-[5/4]">
              <Image
                src="/images/market-circle.jpg"
                alt="Four women at a market stall smiling as they look at a phone together"
                fill
                priority
                sizes="(min-width: 1024px) 560px, 100vw"
                className="object-cover"
              />
            </div>
            {/* Example "received" card, in the manner of a payment receipt */}
            <div className="mt-4 rounded-3xl border border-line bg-card p-5 shadow-[0_24px_60px_-28px_rgba(20,35,31,0.4)] sm:absolute sm:-bottom-10 sm:-left-8 sm:mt-0 sm:w-[19rem]">
              <p className="text-xs font-semibold uppercase tracking-[0.12em] text-ink-soft">Example · Round 4 of 10</p>
              <div className="mt-3 flex items-center gap-4">
                <div className="w-24 shrink-0">
                  <CircleRing total={10} paid={9} size={96} label="Ten members, nine have paid, Folake receives this round">
                    <span className="sr-only">10 of 10</span>
                  </CircleRing>
                </div>
                <div className="min-w-0">
                  <p className="text-sm text-ink-soft">Folake S. received</p>
                  <p className="font-display text-2xl font-semibold tabular-nums">₦200,000</p>
                </div>
              </div>
              <p className="mt-3 text-sm leading-snug text-ink-soft">Paid straight to her account by 9 members. Fisusu fee: free in the pilot.</p>
            </div>
          </div>
        </section>

        {/* Works with */}
        <section aria-label="Works with" className="border-y border-line bg-sand/60">
          <div className={`${wrap} flex flex-wrap items-center justify-center gap-x-10 gap-y-3 py-5 text-sm font-medium text-ink-soft`}>
            <span className="text-xs uppercase tracking-[0.14em]">Works with</span>
            {['The WhatsApp group you already have', 'Bank transfer', 'Naira and dollars', 'USDT and USDC'].map((t) => (
              <span key={t} className="text-ink">{t}</span>
            ))}
          </div>
        </section>

        {/* The money */}
        <section id="money" className={`${wrap} scroll-mt-20 py-20 sm:py-28`}>
          <p className={eyebrow}>The money</p>
          <h2 className={`${h2} mt-4 max-w-3xl`}>Members pay in. The pot goes to the person whose turn it is.</h2>
          <p className="mt-5 max-w-2xl text-lg leading-relaxed text-ink-soft">
            Fisusu is the record, not the bank. You choose how each round is paid out when you set the group up.
          </p>
          <div className="mt-12 grid gap-6 lg:grid-cols-2">
            {[
              { title: 'Members can pay by', items: comesIn },
              { title: 'The round is paid to', items: goesOut },
            ].map((col) => (
              <div key={col.title} className="rounded-3xl border border-line bg-card p-7 sm:p-9">
                <h3 className="font-display text-xl font-semibold tracking-tight">{col.title}</h3>
                <ul className="mt-5 divide-y divide-line">
                  {col.items.map(([t, b]) => (
                    <li key={t} className="flex gap-4 py-4">
                      <span className="mt-2 size-2.5 shrink-0 rounded-full bg-brand" aria-hidden="true" />
                      <span className="min-w-0">
                        <span className="block font-semibold">{t}</span>
                        <span className="mt-0.5 block text-ink-soft">{b}</span>
                      </span>
                    </li>
                  ))}
                </ul>
                {col.title === 'The round is paid to' ? (
                  <div className="mt-6 flex items-center gap-4 rounded-2xl bg-teal-tint p-4" role="img" aria-label="Nine members each pay the member whose turn it is">
                    <div className="grid grid-cols-3 gap-1.5" aria-hidden="true">
                      {Array.from({ length: 9 }, (_, i) => (
                        <span key={i} className="size-3.5 rounded-full bg-brand" />
                      ))}
                    </div>
                    <svg viewBox="0 0 48 12" className="w-12 shrink-0 text-teal" aria-hidden="true">
                      <path d="M1 6h40m0 0-5-5m5 5-5 5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                    <span className="size-8 shrink-0 rounded-full bg-amber" aria-hidden="true" />
                    <p className="text-sm leading-snug text-teal-deep">Everyone pays the receiver directly. No middle account.</p>
                  </div>
                ) : null}
              </div>
            ))}
          </div>
        </section>

        {/* Calculator */}
        <section id="calculator" className="scroll-mt-16 bg-sand">
          <div className={`${wrap} py-20 sm:py-28`}>
            <p className={eyebrow}>See your circle first</p>
            <h2 className={`${h2} mt-4 max-w-3xl`}>Put in your numbers. See how it plays out.</h2>
            <p className="mt-5 max-w-2xl text-lg leading-relaxed text-ink-soft">
              Pick the amount, how many people and how often. You will see what each round pays and when everyone has
              had their turn.
            </p>
            <div className="mt-10">
              <Calculator />
            </div>
          </div>
        </section>

        {/* Currencies */}
        <section id="currencies" className={`${wrap} scroll-mt-20 py-20 sm:py-28`}>
          <div className="grid items-center gap-12 lg:grid-cols-[1fr_1.05fr] lg:gap-16">
            <div>
              <p className={eyebrow}>More than one currency</p>
              <h2 className={`${h2} mt-4`}>One circle at home and abroad.</h2>
              <p className="mt-5 max-w-lg text-lg leading-relaxed text-ink-soft">
                Plenty of circles have a cousin in London or a colleague in Dubai. Fisusu lets them pay in what they have,
                and keeps the record in the currency of the group.
              </p>
              <ul className="mt-8 space-y-4">
                {[
                  ['Choose the group’s currency', 'Naira or dollars. Everyone sees the same amount due.'],
                  ['Members abroad pay their way', 'Dollars by bank transfer, or USDT and USDC.'],
                  ['The rate is written down', 'Each payment shows what was paid, the rate used and the amount it covers.'],
                  ['The receiver confirms', 'They say what arrived, so there is never a dispute about the rate later.'],
                ].map(([t, b]) => (
                  <li key={t} className="flex gap-4">
                    <span className="mt-2 size-2.5 shrink-0 rounded-full bg-brand" aria-hidden="true" />
                    <span className="min-w-0">
                      <span className="block font-semibold">{t}</span>
                      <span className="mt-0.5 block text-ink-soft">{b}</span>
                    </span>
                  </li>
                ))}
              </ul>
              <p className="mt-6 text-sm text-ink-soft">Fisusu records payments. It does not exchange or hold money.</p>
            </div>

            <figure className="overflow-hidden rounded-3xl border border-line bg-card shadow-[0_24px_60px_-28px_rgba(20,35,31,0.35)]" aria-label="Example payment record with two currencies">
              <div className="flex items-center justify-between border-b border-line px-5 py-4">
                <div>
                  <p className="text-sm font-semibold">Ajo Lagos Traders</p>
                  <p className="text-xs text-ink-soft">Group currency · Naira (₦) · ₦75,000 each round</p>
                </div>
                <span className="rounded-full bg-teal-tint px-3 py-1 text-xs font-medium text-teal-deep">Round 4</span>
              </div>
              <ul className="divide-y divide-line">
                {[
                  { who: 'Ngozi A.', where: 'Lagos', how: 'Bank transfer', paid: '₦75,000', covers: '₦75,000', state: 'Confirmed', tone: 'teal' },
                  { who: 'Tunde B.', where: 'London', how: 'USDT', paid: '$50.00', covers: '₦75,000 at ₦1,500 per $1', state: 'Waiting for receiver', tone: 'amber' },
                  { who: 'Amaka O.', where: 'Dubai', how: 'Dollar transfer', paid: '$50.00', covers: '₦75,000 at ₦1,500 per $1', state: 'Confirmed', tone: 'teal' },
                ].map((r) => (
                  <li key={r.who} className="grid gap-1 px-5 py-4 text-sm">
                    <div className="flex items-start justify-between gap-3">
                      <span className="font-medium">
                        {r.who} <span className="font-normal text-ink-soft">· {r.where}</span>
                      </span>
                      <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-medium ${r.tone === 'teal' ? 'bg-teal-tint text-teal-deep' : 'bg-amber-tint text-amber-ink'}`}>
                        {r.state}
                      </span>
                    </div>
                    <p className="text-ink-soft">
                      {r.how} · paid <span className="tabular-nums text-ink">{r.paid}</span>
                    </p>
                    <p className="text-xs text-ink-soft">Counts as {r.covers}</p>
                  </li>
                ))}
              </ul>
              <figcaption className="border-t border-line px-5 py-2 text-xs text-ink-soft">Example data. The rate shown is illustrative.</figcaption>
            </figure>
          </div>
        </section>

        {/* How it works */}
        <section id="how" className={`${wrap} scroll-mt-20 py-20 sm:py-28`}>
          <p className={eyebrow}>How it works</p>
          <h2 className={`${h2} mt-4 max-w-3xl`}>Three steps. No new app for your members.</h2>
          <ol className="mt-12 grid gap-6 md:grid-cols-3">
            {steps.map(([t, b], i) => (
              <li key={t} className="rounded-3xl border border-line bg-card p-7">
                <span className="grid size-10 place-items-center rounded-full bg-brand font-display text-base font-semibold text-white">{i + 1}</span>
                <h3 className="mt-5 font-display text-xl font-semibold tracking-tight">{t}</h3>
                <p className="mt-3 leading-relaxed text-ink-soft">{b}</p>
              </li>
            ))}
          </ol>
        </section>

        {/* In WhatsApp + dashboard */}
        <section className="bg-teal-tint">
          <div className={`${wrap} grid items-start gap-12 py-20 sm:py-28 lg:grid-cols-2 lg:gap-16`}>
            <div>
              <p className={eyebrow}>Fisusu works in WhatsApp</p>
              <h2 className={`${h2} mt-4`}>Ask it anything about the circle.</h2>
              <p className="mt-5 text-lg leading-relaxed text-ink-soft">
                Who has paid, whose turn it is, what is left. Members ask in their own chat and get the same answer the
                admin sees.
              </p>
              <div className="mt-8 max-w-md">
                <ChatDemo />
              </div>
            </div>
            <div>
              <p className={eyebrow}>For the admin</p>
              <h2 className={`${h2} mt-4`}>The whole circle on one screen.</h2>
              <p className="mt-5 text-lg leading-relaxed text-ink-soft">
                Add members from your WhatsApp group, see who is late, post announcements. Phone or laptop.
              </p>
              <div className="mt-8 max-w-md">
                <DashboardPreview />
              </div>
            </div>
          </div>
        </section>

        {/* Who it is for */}
        <section className={`${wrap} py-20 sm:py-28`}>
          <p className={eyebrow}>Who it is for</p>
          <h2 className={`${h2} mt-4 max-w-3xl`}>Any group that saves together.</h2>
          <div className="mt-12 grid gap-6 md:grid-cols-3">
            {[
              { src: '/images/market-phone.jpg', alt: 'Market traders gathered around a phone', title: 'Market and trade associations', body: 'Daily or weekly contributions and one clear book.' },
              { src: '/images/treasurer.jpg', alt: 'A business owner checking his phone beside a laptop and ledger', title: 'Workplace and business circles', body: 'A treasurer role and a record you can show anyone.' },
              { src: '/images/friends.jpg', alt: 'Friends sharing a phone and notebook outdoors', title: 'Friends and family', body: 'Save for rent, school fees or December together, at home or abroad.' },
            ].map((c) => (
              <figure key={c.title} className="overflow-hidden rounded-3xl border border-line bg-card">
                <div className="relative aspect-[16/10]">
                  <Image src={c.src} alt={c.alt} fill sizes="(min-width: 768px) 360px, 100vw" className="object-cover" />
                </div>
                <figcaption className="p-6">
                  <p className="font-display text-lg font-semibold tracking-tight">{c.title}</p>
                  <p className="mt-1.5 text-ink-soft">{c.body}</p>
                </figcaption>
              </figure>
            ))}
          </div>
        </section>

        {/* Safety */}
        <section id="safety" className="dot-field scroll-mt-16 bg-night text-snow">
          <div className={`${wrap} py-20 sm:py-28`}>
            <p className="text-sm font-semibold uppercase tracking-[0.14em] text-amber">How we keep your circle safe</p>
            <h2 className={`${h2} mt-4 max-w-3xl`}>Other people’s money deserves a careful product.</h2>
            <div className="mt-12 grid gap-5 sm:grid-cols-2">
              {safety.map(([t, b]) => (
                <div key={t} className="rounded-3xl border border-white/15 bg-black/25 p-7 backdrop-blur-sm">
                  <h3 className="font-display text-xl font-semibold tracking-tight">{t}</h3>
                  <p className="mt-3 leading-relaxed text-snow/75">{b}</p>
                </div>
              ))}
            </div>
            <p className="mt-8 text-sm text-snow/60">Fisusu is a record-keeping service, not a bank. It does not hold or move your group’s money.</p>
          </div>
        </section>

        {/* FAQ */}
        <section id="faq" className={`${wrap} scroll-mt-20 py-20 sm:py-28`}>
          <div className="mx-auto max-w-3xl">
            <p className={eyebrow}>Questions</p>
            <h2 className={`${h2} mt-4`}>Good to know</h2>
            <div className="mt-10 divide-y divide-line border-y border-line">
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

        {/* Onboarding */}
        <section id="start" className="scroll-mt-16 bg-brand">
          <div className={`${wrap} grid items-start gap-12 py-20 sm:py-28 lg:grid-cols-[0.9fr_1.1fr] lg:gap-16`}>
            <div className="text-white lg:sticky lg:top-28">
              <h2 className="text-balance font-display text-4xl font-semibold leading-[1.05] tracking-tight sm:text-5xl">
                Open your circle on Fisusu.
              </h2>
              <p className="mt-5 max-w-md text-lg leading-relaxed text-white/85">
                It takes about two minutes. Have your group name and your WhatsApp number ready. We are opening the pilot to
                a small number of groups, and we will message you when it is your turn.
              </p>
              <ul className="mt-8 space-y-3 text-white/90">
                {['Your members are never contacted until you connect the group', 'Free during the pilot', 'Leave at any time'].map((t) => (
                  <li key={t} className="flex gap-3">
                    <span className="mt-2 size-2 shrink-0 rounded-full bg-amber" aria-hidden="true" />
                    {t}
                  </li>
                ))}
              </ul>
            </div>
            <OnboardingWizard />
          </div>
        </section>
      </main>

      <footer className="bg-night text-snow/70">
        <div className={`${wrap} flex flex-col gap-6 py-10 sm:flex-row sm:items-center sm:justify-between`}>
          <Logo light />
          <p className="text-sm">Savings circles, kept honest. Fisusu is not a bank. © {new Date().getFullYear()} Fisusu</p>
        </div>
      </footer>
    </CircleProvider>
  );
}
