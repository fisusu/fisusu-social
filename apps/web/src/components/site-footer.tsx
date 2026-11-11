import Link from 'next/link';
import { Logo } from '@/components/logo';

const wrap = 'mx-auto w-full max-w-5xl px-5 sm:px-8';

const linkClass = 'text-snow/70 transition hover:text-white focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white';

/** The footer on every public page. A dark band (it stays dark in both themes), so it clearly ends the page. */
export function SiteFooter() {
  return (
    <footer className="bg-night text-snow">
      <div className={`${wrap} grid gap-12 py-16 sm:grid-cols-[1.4fr_1fr_1fr_1fr] sm:py-20`}>
        <div>
          <Logo light />
          <p className="mt-5 max-w-xs text-balance font-display text-2xl font-semibold leading-snug tracking-tight text-white">
            Savings circles, kept honest.
          </p>
          <p className="mt-4 max-w-xs text-sm leading-relaxed text-snow/70">
            Fisusu keeps the book for your Esusu, Ajo or Adashe. We are not a bank and we never hold your money.
          </p>
        </div>

        <nav aria-label="Product">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-snow/50">Product</h2>
          <ul className="mt-4 space-y-3 text-sm">
            <li><Link href="/how-it-works" className={linkClass}>How it works</Link></li>
            <li><Link href="/#faq" className={linkClass}>Questions</Link></li>
            <li><a href="/admin/sign-up" className={linkClass}>Start your circle</a></li>
            <li><a href="/admin/sign-in" className={linkClass}>Sign in</a></li>
          </ul>
        </nav>

        <nav aria-label="Legal">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-snow/50">Legal</h2>
          <ul className="mt-4 space-y-3 text-sm">
            <li><Link href="/terms" className={linkClass}>Terms and Conditions</Link></li>
            <li><Link href="/privacy" className={linkClass}>Privacy Policy</Link></li>
          </ul>
        </nav>

        <div>
          <h2 className="text-xs font-semibold uppercase tracking-wider text-snow/50">Contact</h2>
          <ul className="mt-4 space-y-3 text-sm">
            <li><a href="mailto:hello@fisusu.com" className={linkClass}>hello@fisusu.com</a></li>
          </ul>
        </div>
      </div>

      <div className="border-t border-white/10">
        <div className={`${wrap} flex flex-col gap-2 py-6 text-xs text-snow/60 sm:flex-row sm:items-center sm:justify-between`}>
          <p>© {new Date().getFullYear()} Fisusu. All rights reserved.</p>
          <p>Free during the pilot. Fisusu is not a bank.</p>
        </div>
      </div>
    </footer>
  );
}
