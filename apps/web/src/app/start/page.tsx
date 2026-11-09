import type { Metadata } from 'next';
import Link from 'next/link';
import { CircleProvider } from '@/components/circle-context';
import { Logo } from '@/components/logo';
import { SiteFooter } from '@/components/site-footer';
import { OnboardingWizard } from '@/components/onboarding-wizard';
import { ThemeButton } from '@/components/theme';
import { getPublicSwitches } from '@/lib/public-switches';

const wrap = 'mx-auto w-full max-w-5xl px-5 sm:px-8';

export const metadata: Metadata = {
  title: 'Start your circle · Fisusu',
  description: 'Two minutes. We will message you on WhatsApp when the pilot opens.',
};

/** The sign-up form, on its own page so the landing page stays short. */
// Read on every visit, so a paused form is paused for everyone straight away.
export const dynamic = 'force-dynamic';

export default async function Start() {
  const open = (await getPublicSwitches()).onboarding_form;
  return (
    <CircleProvider>
      <header className="sticky top-0 z-30 bg-paper/90 backdrop-blur">
        <div className={`${wrap} flex h-16 items-center justify-between`}>
          <Logo />
          <div className="flex items-center gap-3">
            <ThemeButton />
            <Link href="/" className="text-sm font-medium text-ink-soft hover:text-ink">Back to home</Link>
          </div>
        </div>
      </header>
      <main className="bg-sand">
        <div className={`${wrap} py-14 sm:py-20`}>
          <div className="mx-auto max-w-xl">
            <h1 className="text-balance text-center font-display text-4xl font-semibold leading-[1.1] tracking-tight sm:text-5xl">Start your circle</h1>
            {open ? (
              <>
                <p className="mt-4 text-center text-lg text-ink-soft">Two minutes. We will message you on WhatsApp when the pilot opens.</p>
                <div className="mt-10">
                  <OnboardingWizard />
                </div>
              </>
            ) : (
              <div className="mt-10 rounded-3xl bg-card p-8 text-center" role="status">
                <h2 className="font-display text-2xl font-semibold tracking-tight">Sign-ups are paused for now</h2>
                <p className="mt-3 leading-relaxed text-ink-soft">The pilot is not taking new groups right now. Please check back soon, or write to <a className="text-teal underline underline-offset-2" href="mailto:hello@fisusu.com">hello@fisusu.com</a> and we will tell you when it opens.</p>
                <Link href="/" className="mt-6 inline-block text-sm font-medium text-teal underline underline-offset-2">Back to home</Link>
              </div>
            )}
          </div>
        </div>
      </main>
      <SiteFooter />
    </CircleProvider>
  );
}
