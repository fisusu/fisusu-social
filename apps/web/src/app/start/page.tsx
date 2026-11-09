import type { Metadata } from 'next';
import Link from 'next/link';
import { CircleProvider } from '@/components/circle-context';
import { Logo } from '@/components/logo';
import { OnboardingWizard } from '@/components/onboarding-wizard';
import { ThemeButton } from '@/components/theme';

const wrap = 'mx-auto w-full max-w-5xl px-5 sm:px-8';

export const metadata: Metadata = {
  title: 'Start your circle · Fisusu',
  description: 'Two minutes. We will message you on WhatsApp when the pilot opens.',
};

/** The sign-up form, on its own page so the landing page stays short. */
export default function Start() {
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
            <p className="mt-4 text-center text-lg text-ink-soft">Two minutes. We will message you on WhatsApp when the pilot opens.</p>
            <div className="mt-10">
              <OnboardingWizard />
            </div>
          </div>
        </div>
      </main>
      <footer className={`${wrap} py-10 text-center text-sm text-ink-soft`}>
        <p>Fisusu is not a bank. Nobody in your group is contacted until you connect it.</p>
      </footer>
    </CircleProvider>
  );
}
