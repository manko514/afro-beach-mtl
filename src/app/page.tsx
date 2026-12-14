import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getPublicEvent, type PublicArtist } from '@/lib/content/public-event';
import { PurchaseProvider } from '@/components/checkout/PurchaseProvider';
import { SiteHeader } from '@/components/site/SiteHeader';
import { CampaignTheme } from '@/components/site/CampaignTheme';
import { ReserveButton, TicketsButton, ViewPackageButton } from '@/components/site/Buttons';
import { BrowsablePlan } from '@/components/site/BrowsablePlan';
import { Photo } from '@/components/media/Photo';
import { HeroCarousel, type HeroSlide } from '@/components/site/HeroCarousel';
import { CountdownSlide } from '@/components/site/CountdownArtwork';
import { countdownAlt, countdownCopy, daysUntilEvent } from '@/lib/countdown';
import { dialable, hasPlaceholderContact } from '@/lib/content/contact-numbers';
import { SideBannerCards, SideBannerRail } from '@/components/site/SideBanner';
import { HowToBuy } from '@/components/site/HowToBuy';
import { MusicToggle } from '@/components/site/MusicToggle';
import { Destination } from '@/components/site/Destination';
import { Arrow } from '@/components/site/Arrow';
import { Ripples } from '@/components/site/Ripples';
import {
  DEFAULT_THEME,
  PACKAGE_THEME,
  PackageName,
} from '@/components/site/PackageName';
import { SIDE_BANNER_ROTATION } from '@/lib/content/side-banners';
import { Logo } from '@/components/site/Logo';
import { Accordion } from '@/components/ui/Accordion';
import { formatMoney } from '@/lib/money';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const event = await getPublicEvent();
  if (!event) return {};
  // Aligned to the commercial cluster now that the site is open to search.
  // The old title led with the brand and buried the city, so it could only
  // ever be found by someone who already knew the name — which is the one
  // audience that does not need search.
  //
  // Built from the record rather than written out, so it follows the bill: if
  // the headliner changes, as it did on 7 December 2026, the title changes
  // with them instead of advertising someone who is no longer playing.
  //
  // The root layout's title template does NOT apply here. A template only
  // decorates titles from CHILD segments, and app/page.tsx is the same
  // segment as app/layout.tsx, so this string is the whole <title> — verified
  // on the live page, which carries no " · Afro Beach MTL Africa" suffix.
  const headliner = event.artists.find((artist) => artist.role === 'HEADLINE_PERFORMANCE');
  // "Alora Beach Resort" costs seven characters that push the title past the
  // ~60 Google shows. The short form is what the flyers print anyway.
  const shortVenue = event.venueName.replace(/\s+Resort$/i, '');
  const title = headliner
    ? `Afro Beach Ghana 2026 | ${headliner.name} Live at ${shortVenue}`
    : `Afro Beach Ghana 2026 | ${shortVenue}, ${event.venueCity}`;

  // The brief's own description ends "dial 71411*90#", which is missing its
  // leading *714* and would print a code that does not dial. The code comes
  // from the record instead, and is omitted entirely if the record has none.
  const dial = event.ussdCode ? ` Tickets online or dial ${event.ussdCode}.` : '';
  const description = headliner
    ? `Detty December on Christmas Day: ${headliner.name} live at ${event.venueName}, ${event.venueCity}, ${formatDate(event.startsAt)}.${dial}`
    : `Detty December on Christmas Day at ${event.venueName}, ${event.venueCity}, ${formatDate(event.startsAt)}.${dial}`;

  return {
    title,
    description,
    // Set here rather than in the root layout, because a canonical in the
    // layout is inherited by every page that does not set its own — the legal
    // pages would then each declare the homepage as their canonical, which is
    // a worse error than having none. Relative, so metadataBase resolves it
    // against NEXT_PUBLIC_SITE_URL and it follows the domain rather than
    // hardcoding it.
    //
    // The site answers on afrobeachgh.com, www.afrobeachgh.com and
    // afro-beach-mtl.vercel.app. This is what tells a search engine which of
    // the three is the real one.
    alternates: { canonical: '/' },
  };
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

export default async function HomePage() {
  const event = await getPublicEvent();
  if (!event) notFound();

  const headline = event.artists.find((artist) => artist.role === 'HEADLINE_PERFORMANCE');
  const host = event.artists.find((artist) => artist.role === 'HOST');
  const djs = event.artists.filter((artist) => artist.role === 'DJ');
  const eventDate = formatDate(event.startsAt);
  // 25.12.26, the way a poster writes it, from the same record as every
  // other date on the page.
  const shortDate = new Date(event.startsAt)
    .toLocaleDateString('en-GB', {
      day: '2-digit',
      month: '2-digit',
      year: '2-digit',
      timeZone: 'UTC',
    })
    .replace(/\//g, '.');

  // The venue panel leads with a photograph that can actually be published.
  // While most of the venue photography is still owed, the one approved
  // image would otherwise sit in a 150px thumbnail with a placeholder
  // filling the half-page panel beside it, which is the wrong way round.
  const eventYear = new Date(event.startsAt).getUTCFullYear();
  // "1:00 PM", in the event's own timezone, or nothing at all if the venue
  // has not named a time yet.
  const doorsOpen = event.doorsOpenAt
    ? new Date(event.doorsOpenAt).toLocaleTimeString('en-US', {
        hour: 'numeric',
        minute: '2-digit',
        timeZone: 'UTC',
      })
    : null;
  // The promotions either side of the page, and the same ones as cards where
  // a rail will not fit.
  const rightBanners = event.sideBanners.filter((banner) => banner.slot === 'RIGHT');
  // The left rail used to be hard-wired to the right one's banners, so one
  // artist stood on both sides. Each rail reads its own slot now, and
  // side-banners.ts decides what stands where.
  const leftBanners = event.sideBanners.filter((banner) => banner.slot === 'LEFT');
  // An artist now stands on both rails, so the same artist appears twice in
  // this list — once per slot. A rail wants that, because it is what the two
  // rails rotate through; the cards do not, because the phone has no slots
  // and would simply print each artist twice under one key. First placement
  // wins, which keeps the cards in the rails' own order.
  const cardBanners = event.sideBanners.filter(
    (banner, at, all) => all.findIndex((other) => other.assetKey === banner.assetKey) === at,
  );

  // Event posters stay whole so the lineup and ticket details remain readable.
  // Artist banners keep their side rails and cards further down the page.
  // The countdown leads. It is the one slide that is different every day, it
  // carries the dial code, and it is the only thing here that would look
  // neglected if it were wrong — which it was, reading "20 DAYS TO GO" from
  // the 4th until the 8th. It drops out of the deck by itself after the
  // event; see src/lib/countdown.ts.
  //
  // The order is deliberate, and the booth-packages flyer is last on purpose.
  // It is the newest artwork and the most useful, but until it is reissued it
  // prints GHC 60,000 for BHIM Royalty where the cards below sell at 70,000,
  // so a visitor who reads only the first slide should not be reading the
  // superseded price. Put it back at the top the day a corrected file lands.
  const countdownDays = daysUntilEvent();
  const heroSlides: HeroSlide[] = [
    ...(countdownCopy(countdownDays)
      ? [{
          key: 'countdown',
          alt: countdownAlt(countdownDays),
          label: 'Days to go',
          content: (
            <CountdownSlide
              plateUrl="/media/countdown-plate-1672x941.png"
              initialDays={countdownDays}
              priority
            />
          ),
        }]
      : []),
    ...(event.keyArtwork?.url
      ? [{
          key: event.keyArtwork.key,
          url: event.keyArtwork.url,
          alt: event.keyArtwork.altText ?? `${event.name}, official event artwork`,
          label: 'Official event artwork',
        }]
      : []),
    {
      // Supplied by the organisers on 13 December 2026, drawn 1672x941 — the
      // stage exactly — so it fills it with nothing cropped and no code
      // change needed. Published as supplied: their artwork, their billing,
      // their spelling. The alt text below describes this picture and nothing
      // else, so a screen-reader user is told what is actually on it.
      key: 'dj-mohtorious-banner-2026-12-13',
      url: '/media/dj-mohtorious-banner-1672x941-2026-12-13.webp',
      alt:
        'Afro Beach MTL × Steelbull Entertainment present Afro Beach MTL Africa. ' +
        'Live DJ set by DJ Mohtorious. Music, culture, beach life. ' +
        'Friday 25 December 2026 at Alora Beach, Accra, Ghana. ' +
        'Dial *714*11*90# to purchase tickets, or visit afrobeachgh.com. ' +
        'For table reservations: +233 24 852 7464.',
      label: 'DJ Mohtorious, live DJ set',
    },
    {
      key: 'festival-poster-teal-2026-12-07',
      // Rebuilt, not supplied. The organisers' own festival flyer headlines
      // Kweku Smoke in type a third of the poster high, and he came off the
      // bill on 7 December 2026, so the slide was withdrawn and then rebuilt
      // on their instruction — see scripts/dev/make-festival-poster.py. The
      // masthead and bottom bar are lifted from the booths flyer beside it in
      // this carousel and the STONEBWOY wordmark from the supplied rail
      // banner, so the only invented part is the middle band's typesetting.
      // Replace it outright when their designer sends a real one.
      url: '/media/festival-poster-teal-1440x900-2026-12-07.jpg',
      alt: 'Afro Beach MTL Africa festival, Friday 25 December 2026 at Alora Beach, Accra, Ghana. Headliner Stonebwoy, official host Ogee The MC, with live DJ sets from DJ Dimples Nipple, DJ Vyrusky, DJ MC Viper and DJ Bella Worldwide. Dial *714*11*90# to purchase tickets. Table reservations: +233248527464.',
      label: 'Festival lineup and tickets',
    },
    {
      // Supplied 8 December 2026, and the first flyer to carry the renamed
      // packages. It is 1672x941, so unlike the one it replaces it fills the
      // 16:9 stage exactly instead of sitting between navy bands.
      //
      // Its figures for BHIM Royalty are the SUPERSEDED ones: GHC 60,000 and
      // Don Julio 1942, where the booth booking system of 7 December says
      // GHC 70,000 and Casamigos Añejo. The Hype's USD 1,666 is the rounded
      // figure, where the document says 1,667. The package cards on this page
      // carry the document. Do not reconcile the two by editing the alt text
      // below: it describes the picture, and a screen-reader user would then
      // be told the flyer says something it does not. It is the flyer that has
      // to be reissued - see docs/PRODUCTION-READINESS.md, item 9 of the
      // sign-off sheet.
      key: 'booth-packages-2026-12-08',
      url: '/media/booth-packages-green-1672x941-2026-12-08.webp',
      alt:
        'Afro Beach MTL Africa and Steelbull Entertainment booth packages. The Hype, GHC 20,000 / USD 1,666, 6 VIP tickets, 4 bottles: 1 Hennessy VSOP, 1 Casamigos Blanco, 2 Belaire Rosé. Dimples After Dark, GHC 35,000 / USD 2,917, 8 VIP tickets, 6 bottles: 1 Hennessy VSOP, 1 Casamigos Reposado, 2 Moët Nectar Rosé, 2 Belaire Rosé. BHIM Royalty, GHC 60,000 / USD 5,000, 12 VIP tickets, 8 bottles: 1 Ace of Spades, 1 Clase Azul, 1 Don Julio 1942, 1 Hennessy XO, 4 Moët Nectar Rosé. Each includes mixers and a dedicated server. Friday 25 December 2026 at Alora Beach, Accra, Ghana. Table reservations: +233248527464.',
      label: 'Booth packages and table reservations',
    },
  ];

  // Event structured data. Offers are included only for packages the
  // organisers have approved — publishing a provisional price as a machine
  // readable offer is how a wrong figure ends up in a search result.
  // Absolute, because JSON-LD is not resolved against metadataBase the way
  // the metadata helpers are — a relative URL here is simply wrong.
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3065';
  const absolute = (path: string): string => new URL(path, siteUrl).toString();

  const structuredData = {
    '@context': 'https://schema.org',
    '@type': 'MusicEvent',
    // An @id gives the event a stable identity that a future /events/ page,
    // an artist page or a breadcrumb can point at instead of describing the
    // same event a second time and leaving Google to guess they are one thing.
    '@id': `${siteUrl}/#event`,
    // Without url, nothing in the graph says which page IS the event.
    url: siteUrl,
    // Google uses these for the artwork beside an event result. All three are
    // already published on this page, so nothing new is exposed.
    image: [
      absolute('/media/festival-poster-teal-1440x900-2026-12-07.jpg'),
      absolute('/media/ogee-banner-green-1672x941-2026-12-13.webp'),
      absolute('/media/booth-packages-green-1672x941-2026-12-08.webp'),
    ],
    // Both verifiable from the page itself: tickets are sold, and the Age
    // restrictions answer states "Entry is 18 and over." Neither is inferred.
    isAccessibleForFree: false,
    typicalAgeRange: '18+',
    name: event.name,
    description: `${event.tagline} An international beach experience at ${event.venueName}.`,
    startDate: event.startsAt,
    endDate: event.endsAt,
    eventStatus: 'https://schema.org/EventScheduled',
    eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode',
    location: {
      '@type': 'Place',
      name: event.venueName,
      address: {
        '@type': 'PostalAddress',
        streetAddress: event.venueAddress,
        addressLocality: event.venueCity,
        addressCountry: event.venueCountry,
      },
    },
    performer: event.artists.map((artist) => ({ '@type': 'PerformingGroup', name: artist.name })),
    organizer: [
      { '@type': 'Organization', name: 'Afro Beach MTL' },
      { '@type': 'Organization', name: 'Steelbull Synergy Inc.' },
    ],
    offers: event.packages
      .filter((pkg) => !pkg.provisional)
      .map((pkg) => ({
        '@type': 'Offer',
        name: pkg.name,
        price: (pkg.priceGhsMinor / 100).toFixed(2),
        priceCurrency: 'GHS',
        availability:
          pkg.availableBooths > 0 ? 'https://schema.org/InStock' : 'https://schema.org/SoldOut',
      })),
  };

  return (
    <PurchaseProvider event={event}>
      <CampaignTheme>
      <script
        type="application/ld+json"
        // Serialised from our own data, never from user input.
        dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }}
      />
      {/*
        One composition in three columns: an artist promotion either side and
        the page itself between them, flush, with no gutter and no border.
        The navigation lives inside the centre column rather than across all
        three, so the rails can start at the very top of the window without
        anything being printed over the artwork.

        The row is dark, not white, so a seam between two pieces of artwork
        is never a white line. The rails are sticky inside this row, so they
        travel with the content and stop where it ends — the footer is
        outside the row, and nothing follows a visitor into it.

        Below 1440px a rail narrow enough to leave the page readable would
        crop more than a quarter off the sides of the artwork, taking its
        wording with it — so below that the same banners appear as promotional
        cards in the lineup instead.
      */}
      <div className="flex w-full items-start bg-petrol">
        <SideBannerRail
          side="left"
          banners={leftBanners}
          rotateEveryMs={SIDE_BANNER_ROTATION.LEFT}
        />

        <div className="min-w-0 flex-1">
          <MusicToggle src="/media/activate-stonebwoy-davido.mp3" title="Stonebwoy &amp; Davido, Activate" />

          <SiteHeader logo={event.logoReversed ?? event.logo} />

          <main id="main">
            {/* ------------------------------------------------ hero */}
            {/*
              The organisers' artwork, edge to edge, directly under the
              navigation — no split panel, no strip of white beneath it, and
              nothing of ours printed across the middle of a flyer that
              already carries its own headline, date and dial code.
            */}
            <section id="home">
              <HeroCarousel
                slides={heroSlides}
                eyebrow={`Montréal × ${event.venueCity}`}
                title={
                  <>
                    {/*
                      The visible headline is brand copy and is NOT changed —
                      it reads "Christmas on the coast." exactly as before.
                      This span is the heading's accessible name, which already
                      carried the event name because the visible line alone
                      says nothing about what the page is; it now carries the
                      city and date too, so the <h1> finally states where and
                      when.

                      This is not hidden keyword text, and the distinction
                      matters because the brief forbids that outright: every
                      fact here is printed visibly immediately below, in the
                      meta line that reads "25 December 2026 · Alora Beach
                      Resort". Nothing is said to a crawler that is not said to
                      a reader. Keep it that way — if these ever diverge from
                      the visible copy, this becomes cloaking.
                    */}
                    <span className="sr-only">
                      {event.name}, {event.venueCity}, {eventDate}.{' '}
                    </span>
                    Christmas on the coast.
                  </>
                }
                meta={`${eventDate} · ${event.venueName}`}
                actions={
                  <>
                    <TicketsButton className="btn btn-primary abm-cta h-11 min-h-0 px-5 text-xs font-semibold">
                      Get tickets
                    </TicketsButton>
                    <ReserveButton className="btn btn-quiet h-11 min-h-0 px-5 text-xs font-semibold">
                      Reserve VIP
                    </ReserveButton>
                  </>
                }
              />
            </section>

            {/* ------------------------------------------------ experience */}
            {/* ------------------------------------------------ experience

                A festival panel rather than an information section: teal
                ground, petrol type, the headline set in the condensed face at
                poster size with the last word skewed. The graphics — a vinyl
                groove, a sound bar, a wave — sit at a tenth of full strength
                behind everything and are hidden from assistive technology;
                they are decoration and must never compete with the words.

                All four texts are still generated from the event record, so
                the booth count, the lineup and the venue cannot drift. */}
            <section
              id="experience"
              className="relative isolate overflow-hidden bg-teal py-11 text-petrol sm:py-12"
            >
              <svg
                aria-hidden
                className="pointer-events-none absolute -right-24 -top-28 h-[28rem] w-[28rem] text-petrol opacity-[0.07]"
                viewBox="0 0 200 200"
                fill="none"
                stroke="currentColor"
              >
                <circle cx="100" cy="100" r="96" strokeWidth="1" />
                <circle cx="100" cy="100" r="74" strokeWidth="1" />
                <circle cx="100" cy="100" r="52" strokeWidth="1" />
                <circle cx="100" cy="100" r="30" strokeWidth="1" />
                <circle cx="100" cy="100" r="8" strokeWidth="6" />
              </svg>

              <svg
                aria-hidden
                className="pointer-events-none absolute inset-x-0 bottom-0 h-16 w-full text-petrol opacity-[0.08]"
                viewBox="0 0 1200 60"
                preserveAspectRatio="none"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
              >
                <path d="M0 40 Q 75 10 150 40 T 300 40 T 450 40 T 600 40 T 750 40 T 900 40 T 1050 40 T 1200 40" />
                <path d="M0 54 Q 75 24 150 54 T 300 54 T 450 54 T 600 54 T 750 54 T 900 54 T 1050 54 T 1200 54" />
              </svg>

              <div className="shell relative">
                <div className="grid gap-10 lg:grid-cols-[33%_1fr_1fr_1fr] lg:gap-0">
                  <div className="lg:pr-8" style={{ containerType: 'inline-size' }}>
                    <p className="inline-block bg-petrol px-3 py-1.5 text-[10px] font-semibold uppercase tracking-[0.22em] text-teal">
                      The experience
                    </p>

                    <h2
                      className="mt-6 uppercase leading-[0.86] text-white animate-[abm-rise_600ms_ease-out] motion-reduce:animate-none"
                      style={{
                        fontFamily: 'var(--font-condensed)',
                        // Sized against its own column rather than the
                        // window. The artist rails take a third of the
                        // viewport above 1440px, so a viewport-based size
                        // wraps the headline there and nowhere else. 22cqi
                        // is the largest ratio at which the longest line
                        // still sits on one line, and 13vw holds it back on a
                        // phone, where that column is the whole screen.
                        fontSize: 'clamp(2.25rem, min(22cqi, 13vw), 4.5rem)',
                      }}
                    >
                      <span className="block">
                        One day on
                      </span>
                      <span className="block">
                        the shore,
                      </span>
                      <span className="block">
                        two cities
                      </span>
                      <span className="mt-1 flex items-end gap-4">
                        {/* Anton has no italic cut, so the slant is drawn
                            rather than faked by the browser, which would
                            smear the letterforms. */}
                        <span
                          className="inline-block"
                          style={{ transform: 'skewX(-9deg)' }}
                        >
                          Deep.
                        </span>
                        <svg
                          aria-hidden
                          viewBox="0 0 40 24"
                          className="mb-3 h-5 w-8 shrink-0 fill-white"
                        >
                          <path d="M22 0 L4 13 h12 L14 24 L36 10 H23z" />
                        </svg>
                      </span>
                    </h2>
                  </div>

                  {[
                    {
                      number: '01',
                      title: 'The music',
                      body: `A live performance from ${headline?.name ?? 'our headline act'}, hosted by ${host?.name ?? 'our MC'}, with ${djs.length} DJs across the day.`,
                    },
                    {
                      number: '02',
                      title: 'The hospitality',
                      body: `Private booths with dedicated bottle service, seating for your whole party and VIP amenities — ${event.booths.length} booths in total.`,
                    },
                    {
                      number: '03',
                      title: 'The setting',
                      body: `${event.venueName} on ${event.venueAddress}. Christmas Day, from the water's edge.`,
                    },
                  ].map((item) => (
                    <div key={item.title} className="lg:border-l lg:border-petrol/20 lg:px-5 min-[1600px]:px-7">
                      <p
                        aria-hidden
                        className="text-[3rem] leading-none text-petrol/15 sm:text-[3.25rem]"
                        style={{ fontFamily: 'var(--font-condensed)' }}
                      >
                        {item.number}
                      </p>
                      <h3
                        className="mt-2 text-[1.25rem] uppercase leading-tight text-white sm:text-[1.375rem]"
                        style={{ fontFamily: 'var(--font-condensed)' }}
                      >
                        {item.title}
                      </h3>
                      <span aria-hidden className="mt-3 block h-0.5 w-8 bg-white" />
                      <p className="mt-2.5 text-[0.9375rem] leading-[1.45] text-petrol/85">
                        {item.body}
                      </p>
                    </div>
                  ))}
                </div>

                <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-petrol/20 pt-4 text-[10px] font-semibold uppercase tracking-[0.22em]">
                  <span>Montréal &times; Accra</span>
                  <span>
                    {shortDate} &mdash; {event.venueName.split(' ')[0]}
                  </span>
                </div>
              </div>
            </section>

            {/* ------------------------------------------------ packages */}
            <section id="packages" className="on-dark bg-petrol py-14 sm:py-20 lg:py-28 text-white">
              <div className="shell">
                {/* The VIP campaign masthead. Set in the editorial serif
                    rather than the page's heading face, because this one
                    block is a campaign rather than a section label — and
                    champagne appears here and nowhere else on the site. */}
                <div className="mx-auto max-w-3xl text-center">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.3em] text-teal sm:text-xs">
                    Afro Beach MTL at Alora
                  </p>

                  <div aria-hidden className="mt-6 flex items-center justify-center gap-3">
                    <span className="h-px w-12 bg-champagne/50 sm:w-16" />
                    <span className="h-1.5 w-1.5 rotate-45 bg-champagne" />
                    <span className="h-px w-12 bg-champagne/50 sm:w-16" />
                  </div>

                  <p className="mt-6 text-[11px] font-semibold uppercase tracking-[0.3em] text-champagne sm:text-xs">
                    Christmas. Reimagined.
                  </p>

                  <h2
                    className="mt-5 text-[2.75rem] leading-[1.05] sm:text-[4rem] lg:text-[4.75rem]"
                    style={{ fontFamily: 'var(--font-serif-display)' }}
                  >
                    <span className="italic text-champagne">VIP</span>{' '}
                    <span className="text-white">Packages</span>
                  </h2>

                  <p
                    className="mx-auto mt-5 max-w-[34ch] text-lg italic leading-snug text-white sm:text-xl"
                    style={{ fontFamily: 'var(--font-serif-display)' }}
                  >
                    The best seats. The finest bottles. The night of the season.
                  </p>

                  <p className="mt-7 text-[11px] font-semibold uppercase tracking-[0.26em] text-teal">
                    {eventDate.toUpperCase()} &middot; {event.venueCity.toUpperCase()},{' '}
                    {event.venueCountry.toUpperCase()}
                  </p>
                </div>

                <div className="mt-14 grid gap-6 md:grid-cols-3">
                  {event.packages.map((pkg) => {
                    const theme = PACKAGE_THEME[pkg.slug] ?? DEFAULT_THEME;
                    return (
                    <article
                      key={pkg.id}
                      /* text-ink explicitly: the section around these cards is
                         petrol with white type, and a white card that inherits
                         it shows nothing at all. */
                      className={`flex flex-col ${theme.card}`}
                    >
                      <div className="flex flex-1 flex-col p-6">
                        <h3>
                          <PackageName slug={pkg.slug} name={pkg.name} />
                        </h3>
                        <p className={`mt-2 text-sm ${theme.muted}`}>{pkg.subtitle}</p>

                        {/* Plain type rather than boxed cells, and the bottles
                            as a count rather than a list: the full selection
                            is in the package drawer, which is where somebody
                            deciding between three packages actually reads it. */}
                        <p className="display mt-6 text-3xl">
                          {formatMoney(pkg.priceGhsMinor, 'GHS')}
                        </p>
                        <p className={`mt-1 text-sm ${theme.muted}`}>
                          {formatMoney(pkg.priceUsdMinor, 'USD')}
                        </p>

                        <p className={`mt-5 text-sm ${theme.muted}`}>
                          {pkg.minGuests}&ndash;{pkg.maxGuests} guests &middot; {pkg.bottleCount}{' '}
                          {pkg.bottleCount === 1 ? 'bottle' : 'bottles'}
                        </p>

                        {/* The actions are pinned to the foot of the card, so
                            three cards of different lengths still line their
                            buttons up.

                            How many booths are left is deliberately not printed
                            here: a count that is only right until the next
                            person reserves is worse than no count, and a sold
                            out package still says so — the button below becomes
                            "Fully reserved" and cannot be pressed. */}
                        <div className="mt-auto pt-6">
                          <div className="flex flex-col gap-2">
                            <ReserveButton
                              packageId={pkg.id}
                              className={theme.button}
                              disabled={pkg.availableBooths === 0}
                            >
                              {pkg.availableBooths === 0 ? 'Fully reserved' : 'Reserve booth'}
                            </ReserveButton>
                            <ViewPackageButton packageId={pkg.id} className={theme.secondary} />
                          </div>
                        </div>
                      </div>
                    </article>
                    );
                  })}
                </div>

                {event.packages.some((pkg) => pkg.provisional) ? (
                  <p className="mx-auto mt-10 max-w-3xl border border-line bg-canvas px-5 py-4 text-center text-xs leading-relaxed text-ink-muted">
                    Package names, prices, capacities and bottle selections shown here are provisional and are
                    confirmed against the organisers&rsquo; approved package schedule before sales open.
                  </p>
                ) : null}
              </div>
            </section>

            {/* ------------------------------------------------ seating plan */}
            <section id="booths" className="bg-surface py-14 sm:py-20 lg:py-28">
              <div className="shell">
                <div className="grid gap-10 lg:grid-cols-[1fr_1.6fr] lg:gap-16">
                  <div>
                    <p className="eyebrow">Seating</p>
                    <h2 className="display mt-4 text-3xl sm:text-4xl">Choose your booth</h2>
                    <div className="rule-accent mt-6" />
                    <p className="mt-6 max-w-prose text-sm leading-relaxed text-ink-muted">
                      {event.booths.length} positions on the venue&rsquo;s own plan. Tap any one to see what it
                      includes and reserve it. Your position is held for{' '}
                      {Math.round(event.holdMinutes / 60)} hours while you pay — a booth cannot be sold twice, because the
                      reservation is taken inside the same transaction that creates your order.
                    </p>
                    <div className="mt-8 flex flex-wrap gap-3">
                      <ReserveButton className="btn btn-primary">Reserve a booth</ReserveButton>
                    </div>
                  </div>
                  <BrowsablePlan event={event} />
                </div>
              </div>
            </section>

            {/* ------------------------------------------------ lineup */}
            <section id="lineup" className="bg-canvas py-14 sm:py-20 lg:py-28">
              <div className="shell">
                <p className="eyebrow">The lineup</p>
                <h2 className="display mt-4 max-w-[14ch] text-[2rem] sm:text-[3rem] lg:text-[3.5rem]">
                  International DJs. Ghana&rsquo;s finest. Live on the beach.
                </h2>
                <div className="rule-accent mt-6" />

                {/* The artist promotions. On a wide screen these stand in the
                    rails either side of the page; here they are the same banners
                    as cards, so a phone sees them too rather than losing them
                    with the layout. */}
                {cardBanners.length > 0 ? (
                  <div className="mt-12">
                    <SideBannerCards banners={cardBanners} />
                  </div>
                ) : null}

                {headline ? (
                  <div className="mt-14 grid gap-8 border border-line bg-canvas p-6 sm:p-8 lg:grid-cols-[22rem_1fr] lg:gap-14">
                    <div
                      className="relative aspect-[4/5] w-full overflow-hidden"
                      style={headline.photo?.category === 'ARTIST_POSTER'
                        ? { aspectRatio: `${headline.photo.width} / ${headline.photo.height}` }
                        : undefined}
                    >
                      <Photo className={headline.photo?.category === 'ARTIST_POSTER' ? 'object-contain' : undefined} asset={headline.photo} sizes="(max-width: 1024px) 100vw, 22rem" />
                    </div>
                    <div className="flex flex-col justify-center">
                      <p className="eyebrow">{headline.roleLabel}</p>
                      <h3 className="display mt-3 text-4xl sm:text-5xl">{headline.name}</h3>
                      {headline.biography ? (
                        <p className="mt-5 max-w-prose text-sm leading-relaxed text-ink-muted">
                          {headline.biography}
                        </p>
                      ) : (
                        <p className="mt-5 max-w-prose text-sm leading-relaxed text-ink-muted">
                          Biography and official photography to be supplied by the artist&rsquo;s management.
                        </p>
                      )}
                      <ArtistLinks artist={headline} />
                    </div>
                  </div>
                ) : null}

                <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                  {host ? <ArtistCard artist={host} /> : null}
                  {djs.map((artist) => (
                    <ArtistCard key={artist.id} artist={artist} />
                  ))}
                </div>
              </div>
            </section>

            {/* ------------------------------------------------ venue */}
            <Destination
              venueName={event.venueName}
              venueAddress={event.venueAddress}
              venueCity={event.venueCity}
              venueCountry={event.venueCountry}
              venueMapUrl={event.venueMapUrl}
              venueWebsite={event.venueWebsite}
              doorsOpen={doorsOpen}
              minimumAge={event.minimumAge}
              shortDate={shortDate}
              longDate={eventDate}
              year={eventYear}
            />

            {/* ------------------------------------------------ tickets */}
            <section id="tickets" className="bg-aqua py-14 sm:py-20 lg:py-28">
              <div className="shell">
                <div className="text-center">
                  <p className="eyebrow">Admission</p>
                  <h2 className="display mt-4 text-[2rem] sm:text-[3rem] lg:text-[3.5rem]">Tickets</h2>
                  <p className="mt-4 text-base text-ink-muted">
                    General entry to Afro Beach MTL Africa. A booth is reserved separately.
                  </p>
                </div>

                {/* Subgrid, so the three cards share rows rather than each
                    stacking its own: the name, the price, the benefits and the
                    button line up across all three however long a description
                    runs. Every row is always rendered, empty if there is
                    nothing in it, because a card that skips one would take its
                    neighbours' rows out of step. */}
                <div className="mx-auto mt-12 grid max-w-4xl gap-5 sm:grid-cols-3 sm:grid-rows-[auto_auto_auto_1fr_auto]">
                  {event.tickets.map((ticket) => (
                    <article
                      key={ticket.id}
                      className="flex flex-col gap-5 border border-line bg-canvas p-6 sm:row-span-5 sm:grid sm:grid-rows-subgrid"
                    >
                      <h3 className="text-lg font-semibold">{ticket.name}</h3>

                      <p className="text-sm leading-relaxed text-ink-muted">{ticket.description ?? ''}</p>

                      {/* Whichever price exists leads. A category priced in
                          dollars but not yet in cedis says so rather than
                          printing a cedi figure nobody has approved: most of
                          the audience pays in cedis, and a converted guess is
                          the one number on this page that must not be ours. */}
                      <div>
                        <p className="text-2xl font-bold">
                          {ticket.priceGhsMinor !== null ? (
                            formatMoney(ticket.priceGhsMinor, 'GHS')
                          ) : ticket.priceUsdMinor !== null ? (
                            formatMoney(ticket.priceUsdMinor, 'USD')
                          ) : (
                            <span className="text-base font-semibold text-ink-muted">
                              Pricing to be announced
                            </span>
                          )}
                        </p>
                        {ticket.priceGhsMinor !== null && ticket.priceUsdMinor !== null ? (
                          <p className="mt-1 text-sm text-ink-muted">
                            {formatMoney(ticket.priceUsdMinor, 'USD')}
                          </p>
                        ) : ticket.priceUsdMinor !== null ? (
                          <p className="mt-1 text-sm text-ink-muted">Cedi price to be confirmed</p>
                        ) : null}
                      </div>

                      <ul className="space-y-1.5 text-sm text-ink-muted">
                        {ticket.benefits.map((benefit) => (
                          <li key={benefit}>{benefit}</li>
                        ))}
                      </ul>

                      <div>
                        {/* When tickets are sold elsewhere the card sends the
                            visitor there and says so, whatever this site knows
                            about prices: the seller holds the stock. */}
                        {event.ticketsUrl ? (
                          <TicketsButton className="btn btn-primary w-full">
                            Buy on VeeTickets
                          </TicketsButton>
                        ) : ticket.onSale ? (
                          <TicketsButton className="btn btn-primary w-full">Buy</TicketsButton>
                        ) : (
                          <p className="border border-line px-3 py-3 text-center text-xs uppercase tracking-[0.14em] text-ink-muted">
                            {ticket.priceUsdMinor !== null && ticket.priceGhsMinor === null
                              ? 'Not yet on sale'
                              : ticket.unavailableReason}
                          </p>
                        )}
                      </div>
                    </article>
                  ))}
                </div>

                <HowToBuy ticketsUrl={event.ticketsUrl} ussdCode={event.ussdCode} />

                {event.ticketsUrl ? (
                  <p className="mx-auto mt-10 max-w-3xl text-center text-xs leading-relaxed text-ink-muted">
                    Tickets are sold by VeeTickets, who take the payment and issue the ticket. Ghanaian
                    buyers can also pay by mobile money using the dial code on the event artwork. VIP
                    booths are reserved on this site, not through VeeTickets.
                  </p>
                ) : !event.tickets.some((ticket) => ticket.onSale) ? (
                  <p className="mx-auto mt-10 max-w-3xl text-center text-xs leading-relaxed text-ink-muted">
                    Ticket prices are set by the organisers and published here when released. Where a price is
                    shown in one currency only, the other has not been set yet and is not converted or
                    guessed; a category goes on sale once both are confirmed.
                  </p>
                ) : null}
              </div>
            </section>

            {/* ------------------------------------------------ faq */}
            {/* -------------------------------------------------- good to know

                The festival guide beside the questions. The panel is as tall
                as its own content and no taller — it sits at the top of the
                row rather than stretching to the length of the list, which
                is what turned an information section into a banner. */}
            <section id="faq" className="bg-canvas py-6 sm:py-9 lg:py-11">
              <div className="shell grid items-start gap-6 lg:grid-cols-[31%_1fr] lg:gap-8">
                <div
                  className="relative isolate overflow-hidden bg-teal px-6 py-7 text-petrol"
                  style={{ containerType: 'inline-size' }}
                >
                  {/* The same grooves as the Destination panel, cropped by
                      the corner they sit in and drifting at the same slow
                      pace. Behind the type, and out of the accessibility
                      tree. */}
                  <Ripples className="-bottom-32 -left-20 h-[22rem] w-[22rem] text-seafoam/60" />

                  <p className="text-[10px] font-semibold uppercase tracking-[0.22em]">
                    The festival guide
                  </p>

                  <h2
                    className="display mt-3 uppercase leading-[0.88]"
                    style={{
                      fontFamily: 'var(--font-condensed)',
                      fontWeight: 400,
                      letterSpacing: '-0.01em',
                      // Against the panel rather than the window, as
                      // elsewhere: the artist rails take a third of the
                      // screen above 1440px. The viewport term holds it to
                      // the brief's 36–40px on a phone.
                      fontSize: 'clamp(2.25rem, min(24cqi, 10vw), 3.25rem)',
                    }}
                  >
                    <span className="block">Good to</span>
                    {/* Anton has no italic cut, so the slant is drawn rather
                        than faked by the browser, which would smear it. */}
                    <span className="block" style={{ transform: 'skewX(-8deg)' }}>
                      Know.
                    </span>
                  </h2>

                  <p className="mt-4 max-w-[28ch] text-sm leading-relaxed">
                    Everything you need to know before you hit the beach.
                  </p>

                  <a
                    className="btn btn-primary abm-cta mt-5 min-h-0 h-10 px-4 text-xs"
                    href={`mailto:${event.supportEmail}`}
                  >
                    Contact our team
                    <Arrow className="h-3 w-3" />
                  </a>

                  <p className="mt-6 text-[10px] font-semibold uppercase tracking-[0.22em]">
                    Montréal &times; {event.venueCity}
                  </p>
                </div>

                <Accordion items={event.faqs} />
              </div>
            </section>

            {/* ------------------------------------------------ partners */}
            {event.sponsors.some((sponsor) => sponsor.logo?.url) ? (
              <section aria-labelledby="partners" className="bg-surface py-14 sm:py-16">
                <div className="shell">
                  <h2 id="partners" className="eyebrow text-center">
                    Presented by
                  </h2>
                  {/* Each logo keeps its own ground, because both were supplied
                      as photographs rather than transparent artwork: one is
                      gold on white, the other white on black. Giving each a
                      tile of its own is honest about that, and does not
                      involve editing anybody's mark. */}
                  <ul className="mt-8 flex flex-wrap items-center justify-center gap-6 sm:gap-10">
                    {event.sponsors
                      .filter((sponsor) => sponsor.logo?.url)
                      .map((sponsor) => (
                        <li key={sponsor.name}>
                          <div className="relative h-20 w-44 overflow-hidden border border-line sm:h-24 sm:w-56">
                            <Photo
                              asset={sponsor.logo}
                              sizes="224px"
                              className="object-contain"
                            />
                          </div>
                        </li>
                      ))}
                  </ul>
                </div>
              </section>
            ) : null}

          </main>
        </div>

        <SideBannerRail
          side="right"
          banners={rightBanners}
          rotateEveryMs={SIDE_BANNER_ROTATION.RIGHT}
        />
      </div>

      {/* ------------------------------------------------ footer */}
      <footer className="on-dark bg-petrol py-16 text-white/70">
        <div className="shell">
          <div className="grid gap-10 border-b border-white/15 pb-10 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <Logo asset={event.logoReversed} reversed />
              <p className="mt-5 text-sm leading-relaxed">
                Presented by Afro Beach MTL &times; Steelbull Synergy Inc.
              </p>
            </div>

            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-white">Event</p>
              <ul className="mt-4 space-y-2 text-sm">
                <li>{eventDate}</li>
                <li>{event.venueName}</li>
                <li>
                  {event.venueAddress}, {event.venueCity}
                </li>
              </ul>
            </div>

            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-white">Contact</p>
              <ul className="mt-4 space-y-2 text-sm">
                <li>
                  <a className="hover:text-white" href={`mailto:${event.supportEmail}`}>
                    {event.supportEmail}
                  </a>
                </li>
                <li>
                  <a className="hover:text-white" href={`tel:${event.supportPhone.replace(/\s/g, '')}`}>
                    {event.supportPhone}
                  </a>
                </li>
                {event.whatsappNumber ? (
                  <li>
                    <a
                      className="hover:text-white"
                      href={`https://wa.me/${dialable(event.whatsappNumber)}`}
                      target="_blank"
                      rel="noreferrer noopener"
                    >
                      WhatsApp {event.whatsappNumber}
                    </a>
                  </li>
                ) : null}
                {/*
                  The flyer advertises two reservation lines and the site
                  carried only the Accra one, which left a Montreal guest with
                  no number they could ring on a bill sold as Montreal x Accra.
                */}
                {event.canadaReservationsPhone ? (
                  <li>
                    <a
                      className="hover:text-white"
                      href={`tel:+${dialable(event.canadaReservationsPhone)}`}
                    >
                      Reservations from Canada: {event.canadaReservationsPhone}
                    </a>
                  </li>
                ) : null}
                {event.instagramUrl ? (
                  <li>
                    <a
                      className="hover:text-white"
                      href={event.instagramUrl}
                      target="_blank"
                      rel="noreferrer noopener"
                    >
                      Instagram
                    </a>
                  </li>
                ) : null}
              </ul>
            </div>

            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-white">Legal</p>
              <ul className="mt-4 space-y-2 text-sm">
                {event.policies.map((policy) => (
                  <li key={policy.slug}>
                    <a className="hover:text-white" href={`/legal/${policy.slug}`}>
                      {policy.title}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <div className="flex flex-col gap-3 pt-8 text-xs sm:flex-row sm:items-center sm:justify-between">
            <p>
              &copy; {new Date(event.startsAt).getUTCFullYear()} Afro Beach MTL &times; Steelbull Synergy
              Inc. All rights reserved.
            </p>
            {/*
              This used to read "contact details and policies above are
              placeholders". Once the real reservation numbers went in, that
              sat underneath them and undercut them — a guest told the number
              is a placeholder has no reason to ring it. The policies really
              are drafts, so that half stays; the contact half returns on its
              own if a reseed puts the stand-ins back.
            */}
            <p className="text-white/45">
              {hasPlaceholderContact(event)
                ? 'Contact details and policies above are placeholders until the organisers supply the final versions.'
                : 'The policies above are drafts until the organisers supply the final versions.'}
            </p>
          </div>
        </div>
      </footer>

      {/* Sticky actions on small screens, where the header buttons scroll away. */}
      <div className="fixed inset-x-0 bottom-0 z-30 flex gap-2 border-t border-line bg-canvas p-3 sm:hidden">
        <ReserveButton className="btn btn-secondary flex-1 text-xs">Reserve a booth</ReserveButton>
        <TicketsButton className="btn btn-primary flex-1 text-xs">Get tickets</TicketsButton>
      </div>
      <div aria-hidden className="h-[4.5rem] sm:hidden" />
      </CampaignTheme>
    </PurchaseProvider>
  );
}


function ArtistCard({ artist }: { artist: PublicArtist }) {
  return (
    <article className="border border-line bg-canvas">
      <div
        className="relative aspect-[4/5] w-full overflow-hidden border-b border-line"
        style={artist.photo?.category === 'ARTIST_POSTER'
          ? { aspectRatio: `${artist.photo.width} / ${artist.photo.height}` }
          : undefined}
      >
        <Photo className={artist.photo?.category === 'ARTIST_POSTER' ? 'object-contain' : undefined} asset={artist.photo} sizes="(max-width: 640px) 100vw, 33vw" />
      </div>
      <div className="p-5">
        <p className="eyebrow">{artist.roleLabel}</p>
        <h3 className="display mt-2 text-2xl">{artist.name}</h3>
        <ArtistLinks artist={artist} />
      </div>
    </article>
  );
}

function ArtistLinks({
  artist,
}: {
  artist: { instagram: string | null; spotify: string | null; website: string | null };
}) {
  const links = [
    { href: artist.instagram, label: 'Instagram' },
    { href: artist.spotify, label: 'Spotify' },
    { href: artist.website, label: 'Website' },
  ].filter((link): link is { href: string; label: string } => Boolean(link.href));

  if (links.length === 0) return null;

  return (
    <ul className="mt-4 flex flex-wrap gap-4 text-xs">
      {links.map((link) => (
        <li key={link.label}>
          <a
            className="underline underline-offset-4 hover:no-underline"
            href={link.href}
            target="_blank"
            rel="noreferrer noopener"
          >
            {link.label}
          </a>
        </li>
      ))}
    </ul>
  );
}


