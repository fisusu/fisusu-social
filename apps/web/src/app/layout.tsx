import type { Metadata, Viewport } from 'next';
import { Bricolage_Grotesque, Hanken_Grotesk } from 'next/font/google';
import './globals.css';

const display = Bricolage_Grotesque({ subsets: ['latin'], variable: '--font-display-face', display: 'swap' });
const body = Hanken_Grotesk({ subsets: ['latin'], variable: '--font-body-face', display: 'swap' });

const description =
  'Fisusu keeps the book for your Esusu, Ajo or Adashe group inside WhatsApp: who has paid, whose turn it is, and gentle reminders. You stay in charge.';

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? 'https://fisusu.social'),
  title: { default: 'Fisusu: run your Esusu or Ajo on WhatsApp', template: '%s | Fisusu' },
  description,
  openGraph: {
    title: 'Fisusu: run your Esusu or Ajo on WhatsApp',
    description,
    type: 'website',
    siteName: 'Fisusu',
    images: [{ url: '/images/market-circle.jpg', width: 1600, height: 900 }],
  },
  twitter: { card: 'summary_large_image' },
};

export const viewport: Viewport = { themeColor: '#0f766e' };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${display.variable} ${body.variable}`}>
      <body>{children}</body>
    </html>
  );
}
