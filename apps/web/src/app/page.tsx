import Image from 'next/image';
import { ChatDemo } from '@/components/chat-demo';
import { DashboardPreview } from '@/components/dashboard-preview';
import { Logo } from '@/components/logo';
import { WaitlistForm } from '@/components/waitlist-form';

const btnPrimary =
  'inline-flex items-center justify-center rounded-full bg-teal px-6 py-3.5 text-base font-semibold text-white transition hover:bg-teal-deep focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal';
const btnGhost =
  'inline-flex items-center justify-center rounded-full border border-line bg-white px-6 py-3.5 text-base font-semibold text-ink transition hover:border-ink/40';
const wrap = 'mx-auto w-full max-w-6xl px-5 sm:px-8';
const eyebrow = 'text-sm font-semibold uppercase tracking-[0.14em] text-teal';

const steps = [
  {
    title: 'Add Fisusu to your group',
    body: 'Add our number to the WhatsApp group you already have and send /connect. Members confirm with one tap, so nobody is added without agreeing.',
  },
  {
    title: 'Set your rules once',
    body: 'Amount, how often, who receives first, grace days. Fisusu builds the full schedule and posts it for everyone to see.',
  },
  {
    title: 'Fisusu keeps the book',
    body: 'It reminds members politely, records every payment you confirm, and answers “what is my balance?” and “whose turn is it?” without you lifting a finger.',
  },
];

const features = [
  {
    title: 'Reminders that sound human',
    body: 'Friendly, capped, and in English or Pidgin. Members can mute them. Nobody gets shouted at in the group.',
  },
  {
    title: 'One honest record',
    body: 'Every payment, payout and change is written to a ledger that cannot be quietly edited. Any member can ask for their own balance.',
  },
  {
    title: 'You approve everything',
    body: 'Send a transfer screenshot or write “Tunde paid 20k”. Fisusu understands, shows you what it will record, and waits for your yes.',
  },
  {
    title: 'A treasurer, if you want one',
    body: 'Give a second person the power to confirm payments, so the book never depends on a single pair of hands.',
  },
  {
    title: 'Members abroad can join in',
    body: 'Naira from home, dollars or USDT from abroad. Fisusu records the amount and the rate used, so everyone can see the same numbers.',
  },
  {
    title: 'A dashboard for the admin',
    body: 'See the whole circle at a glance on any phone or laptop: who has paid, who is late, who receives next.',
  },
];

const trust = [
  {
    title: 'We do not hold your money',
    body: 'Contributions still go where they go today: bank transfer between your members and you. Fisusu records and reminds. It never touches the pot.',
  },
  {
    title: 'AI suggests. You decide.',
    body: 'The assistant reads messages and receipts, but it never records a payment or sends a reminder on its own. Every change waits for an admin to confirm it.',
  },
  {
    title: 'Members opt in',
    body: 'People are asked before they are added, can leave at any time, and can mute reminders. Balances go to the member in private, never into the group chat.',
  },
];

const faqs = [
  {
    q: 'Do I need to change how my group works?',
    a: 'No. Fisusu follows your rules: the amount, the schedule and the order of payout are yours. We just keep the record and do the chasing.',
  },
  {
    q: 'Does Fisusu collect or hold the money?',
    a: 'Not at launch. Members pay by bank transfer as they do now, and the admin confirms receipt. We will only add collection through a licensed payment partner once it is proven safe.',
  },
  {
    q: 'Can I use my existing WhatsApp group?',
    a: 'Yes. You add the Fisusu number to the group and members confirm that they want to join. Private details such as balances are sent one to one.',
  },
  {
    q: 'What does it cost?',
    a: 'It is free during the pilot. After that it will be one simple monthly subscription per group, with no percentage taken from your contributions.',
  },
  {
    q: 'Can members abroad contribute?',
    a: 'Yes. A group can record contributions in naira, dollars or stablecoins such as USDT, with the rate noted on each payment.',
  },
  {
    q: 'What about our data?',
    a: 'We store only what the group needs to run: names, phone numbers, the schedule and the ledger. Members can ask to leave and have their details removed, subject to keeping the group’s financial record.',
  },
];

export default function Home() {
  return (
    <>
      <header className="sticky top-0 z-30 border-b border-line/70 bg-paper/90 backdrop-blur">
        <div className={`${wrap} flex h-16 items-center justify-between`}>
          <Logo />
          <nav className="hidden items-center gap-8 text-sm font-medium text-ink-soft md:flex" aria-label="Main">
            <a href="#how" className="hover:text-ink">How it works</a>
            <a href="#features" className="hover:text-ink">Features</a>
            <a href="#trust" className="hover:text-ink">Trust</a>
            <a href="#faq" className="hover:text-ink">FAQ</a>
          </nav>
          <a href="#join" className="rounded-full bg-ink px-5 py-2.5 text-sm font-semibold text-paper transition hover:bg-teal">
            Join the waitlist
          </a>
        </div>
      </header>

      <main>
        {/* Hero */}
        <section className={`${wrap} grid items-center gap-12 pb-20 pt-14 lg:grid-cols-[1.05fr_1fr] lg:gap-16 lg:pb-28 lg:pt-20`}>
          <div>
            <p className="inline-flex items-center gap-2 rounded-full bg-amber-tint px-3.5 py-1.5 text-sm font-medium text-[#8a5a1c]">
              <span className="size-2 rounded-full bg-amber" aria-hidden="true" />
              Pilot opening soon in Nigeria
            </p>
            <h1 className="mt-6 text-[2.6rem] font-semibold leading-[1.05] tracking-tight sm:text-5xl lg:text-[3.4rem]">
              Your Ajo, on WhatsApp. Everyone knows where they stand.
            </h1>
            <p className="mt-6 max-w-xl text-lg leading-relaxed text-ink-soft">
              Fisusu keeps the book for your Esusu, Ajo or Adashe group: who has paid, whose turn it is, what comes
              next. It lives in the WhatsApp chat your members already use. You stay in charge. We do the counting
              and the chasing.
            </p>
            <div className="mt-9 flex flex-col gap-3 sm:flex-row">
              <a href="#join" className={btnPrimary}>Join the pilot waitlist</a>
              <a href="#how" className={btnGhost}>See how it works</a>
            </div>
            <p className="mt-5 text-sm text-ink-soft">Free during the pilot. No percentage taken from your contributions.</p>
          </div>

          <div className="relative">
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
            <div className="mt-4 ml-4 w-[88%] sm:absolute sm:-bottom-10 sm:-left-8 sm:ml-0 sm:mt-0 sm:w-[17rem]">
              <ChatDemo compact />
            </div>
          </div>
        </section>

        {/* Problem */}
        <section className="bg-sand">
          <div className={`${wrap} py-20 sm:py-24`}>
            <div className="mx-auto max-w-3xl text-center">
              <p className={eyebrow}>Why Fisusu</p>
              <h2 className="mt-4 text-3xl font-semibold leading-tight tracking-tight sm:text-4xl">
                Ajo runs on trust. The notebook and the group chat are where it quietly breaks.
              </h2>
              <p className="mt-6 text-lg leading-relaxed text-ink-soft">
                Scrolling back to find who paid. Chasing the same three people every month. Arguments about whose turn
                it is. Fisusu gives the admin one clear record, and gives every member the same answer.
              </p>
            </div>
          </div>
        </section>

        {/* How it works */}
        <section id="how" className={`${wrap} scroll-mt-20 py-20 sm:py-28`}>
          <p className={eyebrow}>How it works</p>
          <h2 className="mt-4 max-w-2xl text-3xl font-semibold leading-tight tracking-tight sm:text-4xl">
            Three steps, no new app for your members.
          </h2>
          <ol className="mt-12 grid gap-6 md:grid-cols-3">
            {steps.map((s, i) => (
              <li key={s.title} className="rounded-3xl border border-line bg-white p-7">
                <span className="grid size-10 place-items-center rounded-full bg-teal text-base font-semibold text-white">
                  {i + 1}
                </span>
                <h3 className="mt-5 text-xl font-semibold tracking-tight">{s.title}</h3>
                <p className="mt-3 leading-relaxed text-ink-soft">{s.body}</p>
              </li>
            ))}
          </ol>
        </section>

        {/* Admin dashboard */}
        <section className="bg-teal-tint">
          <div className={`${wrap} grid items-center gap-12 py-20 sm:py-28 lg:grid-cols-2 lg:gap-16`}>
            <div className="order-2 lg:order-1">
              <DashboardPreview />
            </div>
            <div className="order-1 lg:order-2">
              <p className={eyebrow}>For the admin</p>
              <h2 className="mt-4 text-3xl font-semibold leading-tight tracking-tight sm:text-4xl">
                The whole circle on one screen.
              </h2>
              <p className="mt-5 text-lg leading-relaxed text-ink-soft">
                Add and remove members, confirm payments, see who is late, approve payouts and post announcements,
                from the dashboard or by simply messaging Fisusu on WhatsApp.
              </p>
              <ul className="mt-8 space-y-3 text-ink">
                {['Import members straight from your WhatsApp group', 'Confirm a payment in one tap', 'Share the schedule with everyone, always up to date'].map((t) => (
                  <li key={t} className="flex gap-3">
                    <span className="mt-1.5 size-2 shrink-0 rounded-full bg-teal" aria-hidden="true" />
                    {t}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>

        {/* Features */}
        <section id="features" className={`${wrap} scroll-mt-20 py-20 sm:py-28`}>
          <p className={eyebrow}>What you get</p>
          <h2 className="mt-4 max-w-2xl text-3xl font-semibold leading-tight tracking-tight sm:text-4xl">
            Everything a good group admin does by hand, done for you.
          </h2>
          <div className="mt-12 grid gap-x-10 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">
            {features.map((f) => (
              <div key={f.title} className="border-t border-line pt-6">
                <h3 className="text-lg font-semibold tracking-tight">{f.title}</h3>
                <p className="mt-3 leading-relaxed text-ink-soft">{f.body}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Audiences */}
        <section className={`${wrap} pb-20 sm:pb-28`}>
          <div className="grid gap-6 md:grid-cols-3">
            {[
              { src: '/images/market-phone.jpg', alt: 'Market traders gathered around a phone', title: 'Market and trade associations', body: 'Daily or weekly contributions, one clear book.' },
              { src: '/images/treasurer.jpg', alt: 'A business owner checking his phone beside a laptop and ledger', title: 'Workplace and business circles', body: 'A treasurer role and a record you can show anyone.' },
              { src: '/images/friends.jpg', alt: 'Friends sharing a phone and notebook outdoors', title: 'Friends and family', body: 'Save for rent, school fees or Detty December together.' },
            ].map((c) => (
              <figure key={c.title} className="overflow-hidden rounded-3xl border border-line bg-white">
                <div className="relative aspect-[16/10]">
                  <Image src={c.src} alt={c.alt} fill sizes="(min-width: 768px) 360px, 100vw" className="object-cover" />
                </div>
                <figcaption className="p-6">
                  <p className="font-semibold">{c.title}</p>
                  <p className="mt-1.5 text-ink-soft">{c.body}</p>
                </figcaption>
              </figure>
            ))}
          </div>
        </section>

        {/* Trust */}
        <section id="trust" className="scroll-mt-20 bg-ink text-paper">
          <div className={`${wrap} py-20 sm:py-28`}>
            <p className="text-sm font-semibold uppercase tracking-[0.14em] text-amber">Built on trust</p>
            <h2 className="mt-4 max-w-2xl text-3xl font-semibold leading-tight tracking-tight sm:text-4xl">
              Other people’s money deserves a careful product.
            </h2>
            <div className="mt-12 grid gap-6 md:grid-cols-3">
              {trust.map((t) => (
                <div key={t.title} className="rounded-3xl border border-white/15 p-7">
                  <h3 className="text-xl font-semibold tracking-tight">{t.title}</h3>
                  <p className="mt-3 leading-relaxed text-paper/75">{t.body}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Pricing */}
        <section className={`${wrap} py-20 sm:py-28`}>
          <div className="mx-auto max-w-3xl rounded-[2rem] border border-line bg-white p-8 text-center sm:p-12">
            <p className={eyebrow}>Pricing</p>
            <h2 className="mt-4 text-3xl font-semibold tracking-tight sm:text-4xl">Free while we pilot.</h2>
            <p className="mt-5 text-lg leading-relaxed text-ink-soft">
              After the pilot, Fisusu will be one simple monthly subscription per group. We will never take a cut of
              your contributions. Pilot groups hear about pricing before anyone else.
            </p>
          </div>
        </section>

        {/* FAQ */}
        <section id="faq" className={`${wrap} scroll-mt-20 pb-20 sm:pb-28`}>
          <div className="mx-auto max-w-3xl">
            <p className={eyebrow}>Questions</p>
            <h2 className="mt-4 text-3xl font-semibold tracking-tight sm:text-4xl">Good to know</h2>
            <div className="mt-10 divide-y divide-line border-y border-line">
              {faqs.map((f) => (
                <details key={f.q} className="group py-5">
                  <summary className="flex cursor-pointer items-center justify-between gap-4 text-lg font-medium">
                    {f.q}
                    <span className="text-2xl leading-none text-teal transition group-open:rotate-45" aria-hidden="true">+</span>
                  </summary>
                  <p className="mt-3 leading-relaxed text-ink-soft">{f.a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        {/* Join */}
        <section id="join" className="scroll-mt-16 bg-teal">
          <div className={`${wrap} grid items-center gap-12 py-20 sm:py-28 lg:grid-cols-2 lg:gap-16`}>
            <div className="text-white">
              <h2 className="text-3xl font-semibold leading-tight tracking-tight sm:text-5xl">
                Be one of the first groups on Fisusu.
              </h2>
              <p className="mt-5 max-w-lg text-lg leading-relaxed text-white/85">
                We are opening the pilot to a small number of Ajo and Esusu groups. Leave your WhatsApp number and we
                will message you when it is your turn.
              </p>
            </div>
            <WaitlistForm />
          </div>
        </section>
      </main>

      <footer className="bg-ink text-paper/70">
        <div className={`${wrap} flex flex-col gap-6 py-10 sm:flex-row sm:items-center sm:justify-between`}>
          <Logo light />
          <p className="text-sm">Savings circles, kept honest. © {new Date().getFullYear()} Fisusu</p>
        </div>
      </footer>
    </>
  );
}
