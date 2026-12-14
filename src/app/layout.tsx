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

/**
 * The picture every share of this site carries.
 *
 * There was none until now, so a link to afrobeachgh.com pasted into WhatsApp
 * rendered as a bare line of text. For an event sold largely by people
 * forwarding the link to each other, that is the cheapest thing on the site to
 * fix and the most expensive to leave — and it works whether or not the site
 * is open to search engines, which it currently is not.
 *
 * WHY THIS IMAGE. It is the only piece of artwork that carries the headliner,
 * the full DJ lineup, the date, the venue and the USSD code at once, and it
 * names no price. The booth packages flyer is the organisers' own, but it
 * prints the superseded GHC 60,000 for BHIM Royalty, and a withdrawn price is
 * not what should be cached by every chat app that previews this link.
 *
 * It is a REBUILT flyer, not a supplied one — see the slide's own note in
 * page.tsx. Swap this for the designer's artwork when it arrives; the alt text
 * below describes the picture, so it has to change with it.
 */
const SHARE_IMAGE = {
  url: '/media/festival-poster-teal-1440x900-2026-12-07.jpg',
  width: 1440,
  height: 900,
  alt:
    'Afro Beach MTL Africa, Friday 25 December 2026 at Alora Beach, Accra, Ghana. ' +
    'Headliner Stonebwoy, hosted by Ogee The MC, with DJ Dimple Nipple, DJ Vyrusky, ' +
    'DJ Mohtorious, DJ Viper and DJ Bella Worldwide. Dial *714*11*90# for tickets.',
};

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
    images: [SHARE_IMAGE],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Afro Beach MTL Africa — From Montreal to the Motherland',
    description:
      'An international beach experience at Alora Beach Resort, Accra. 25 December 2026.',
    images: [SHARE_IMAGE.url],
  },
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
        {/*
          Vercel Web Analytics, loaded as the script rather than through
          @vercel/analytics.

          The package would be the usual way, but it declares an OPTIONAL peer
          on @sveltejs/kit, which npm resolves anyway and which drags in a
          vite 8 requirement that collides with the vite 7 vitest already uses.
          Installing it needs --legacy-peer-deps, i.e. writing a resolution npm
          itself calls potentially broken into the lockfile, to obtain a
          wrapper around one script tag. This is that script tag.

          No cookie, no identifier, no personal data, so it raises no consent
          obligation in Ghana, Canada or the EU — which a GA4 tag would.

          It reports page views only. The fourteen funnel events the SEO brief
          asks for (select_ticket, begin_checkout, ussd_dial_click and the
          rest) need GA4 and a measurement ID the owner holds; none of them can
          be built until that exists.

          Collection also has to be switched on for the project in the Vercel
          dashboard. Until it is, this script 404s harmlessly and no figures
          are recorded.
        */}
        <script defer src="/_vercel/insights/script.js" />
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
