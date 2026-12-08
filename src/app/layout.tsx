import type { Metadata, Viewport } from 'next';
import { Anton, Bodoni_Moda, Inter, Manrope, Poppins } from 'next/font/google';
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

/*
  Two faces that exist only for the VIP package wordmarks, so each
  collection reads as its own thing rather than three headings in a row:
  a fashion serif for Dimples, a condensed grotesque for Akwaaba. Bombele
  uses Manrope at its heaviest, so it costs nothing extra. Neither is used
  anywhere else on the site.
*/
const bodoni = Bodoni_Moda({
  subsets: ['latin'],
  display: 'swap',
  style: ['normal', 'italic'],
  weight: ['500', '700'],
  variable: '--font-serif-display',
});

const anton = Anton({
  subsets: ['latin'],
  display: 'swap',
  weight: '400',
  variable: '--font-condensed',
});

/*
  Poppins exists for one thing: the countdown number the site draws onto the
  organisers' artwork. The flyer is set in a geometric sans with a circular
  zero, and the number has to sit in the same hole the old one came out of
  without looking like a different poster. Manrope is close but not that,
  and the join would show at the size this type is set.

  It is loaded at one weight and used in one component. Nothing else on the
  site may use it: a third text face in the running copy would be a
  regression, not a feature.
*/
const poppins = Poppins({
  subsets: ['latin'],
  display: 'swap',
  weight: ['700'],
  variable: '--font-poster',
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
  themeColor: '#002f34',
  width: 'device-width',
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      className={`${inter.variable} ${manrope.variable} ${bodoni.variable} ${anton.variable} ${poppins.variable}`}
    >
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
