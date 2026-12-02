import type { Metadata, Viewport } from 'next';
import { Inter, Manrope } from 'next/font/google';
import './globals.css';

/*
  Neue Montreal is the brief's first choice but it is a licensed retail
  typeface; shipping it without a webfont licence would be the same mistake as
  publishing an unlicensed photograph. Inter is the brief's own named
  alternative, is metrically close, and is free to serve. Swap it for the
  licensed family by replacing this import once a licence exists —
  see docs/ASSET-REGISTER.md, entry BRAND-FONT-01.
*/
const inter = Inter({
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-inter',
  weight: ['400', '500', '600', '700'],
});

/*
  Manrope carries the headings: a contemporary geometric sans that holds a
  tight, large headline without the mannerisms of a display face. Two
  families and no more — Manrope above, Inter for everything a visitor
  actually reads.
*/
const manrope = Manrope({
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-manrope',
  weight: ['600', '700', '800'],
});

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3060';

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: 'Afro Beach MTL Africa — 25 December 2026, Alora Beach Resort, Accra',
    template: '%s · Afro Beach MTL Africa',
  },
  description:
    'From Montreal to the Motherland. An international beach experience at Alora Beach Resort, Accra, on 25 December 2026. VIP booths, bottle service and tickets.',
  applicationName: 'Afro Beach MTL Africa',
  openGraph: {
    type: 'website',
    siteName: 'Afro Beach MTL Africa',
    title: 'Afro Beach MTL Africa — From Montreal to the Motherland',
    description:
      'An international beach experience at Alora Beach Resort, Accra. 25 December 2026.',
    url: siteUrl,
  },
  twitter: { card: 'summary_large_image' },
  robots: {
    // Nothing is indexed until the organisers publish. Flipped by env var.
    index: process.env.NEXT_PUBLIC_ALLOW_INDEXING === 'true',
    follow: process.env.NEXT_PUBLIC_ALLOW_INDEXING === 'true',
  },
};

export const viewport: Viewport = {
  themeColor: '#111111',
  width: 'device-width',
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${inter.variable} ${manrope.variable}`}>
      <body>
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:bg-petrol focus:px-4 focus:py-3 focus:text-sm focus:font-semibold focus:text-white"
        >
          Skip to content
        </a>
        {children}
      </body>
    </html>
  );
}
