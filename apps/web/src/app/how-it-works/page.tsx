import type { Metadata } from 'next';
import { GuidePage, MoreLink, Steps } from '@/components/guide';
import { ADMIN_BASICS, MEMBER_BASICS } from '@/lib/guide';

export const metadata: Metadata = { title: 'How it works · Fisusu', description: 'How a group admin and a member use Fisusu, step by step, with pictures.' };

const h2 = 'font-display text-3xl font-semibold tracking-tight sm:text-4xl';

export default function HowItWorks() {
  return (
    <GuidePage kicker="How it works" title="The admin uses a dashboard. Members just chat." intro="Fisusu keeps the book for your Esusu, Ajo or Adashe. The person who runs the circle gets one clear place to manage it. Everyone else stays in WhatsApp or Telegram and never fills in a form.">
      <section className="mt-20" aria-labelledby="hiw-admin">
        <h2 id="hiw-admin" className={h2}>If you run the circle</h2>
        <Steps kind="screen" shots={ADMIN_BASICS} />
        <MoreLink href="/how-it-works/admin">See every admin screen, start to finish</MoreLink>
      </section>
      <section className="mt-24" aria-labelledby="hiw-member">
        <h2 id="hiw-member" className={h2}>If you are a member</h2>
        <p className="mt-4 max-w-2xl leading-relaxed text-ink-soft">No account, no password, no app to install. You send short words to the Fisusu bot in a private chat, and it answers.</p>
        <Steps kind="chat" shots={MEMBER_BASICS} />
        <MoreLink href="/how-it-works/member">See every member chat</MoreLink>
      </section>
    </GuidePage>
  );
}
