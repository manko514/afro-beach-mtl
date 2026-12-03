import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import {
  getPublicEvent,
  type PublicArtist,
  type PublicAsset,
} from '@/lib/content/public-event';
import { PurchaseProvider } from '@/components/checkout/PurchaseProvider';
import { SiteHeader } from '@/components/site/SiteHeader';
import { ReserveButton, TicketsButton, ViewPackageButton } from '@/components/site/Buttons';
import { BrowsablePlan } from '@/components/site/BrowsablePlan';
import { Photo } from '@/components/media/Photo';
import { HeroSlider } from '@/components/site/HeroSlider';
import { SideBannerCards, SideBannerRail } from '@/components/site/SideBanner';
import { HowToBuy } from '@/components/site/HowToBuy';
import { MusicToggle } from '@/components/site/MusicToggle';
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
  return {
    title: `${event.name} — ${formatDate(event.startsAt)}, ${event.venueName}, ${event.venueCity}`,
    description: `${event.tagline} An international beach experience at ${event.venueName}, ${event.venueCity}.`,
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

  // Key artwork speaks for itself; a venue photograph is a backdrop for our
  // own words. The asset's category is what tells them apart.
  const heroIsArtwork =
    event.heroAsset?.status === 'APPROVED' && event.heroAsset.category !== 'VENUE';

  // The venue panel leads with a photograph that can actually be published.
  // While most of the venue photography is still owed, the one approved
  // image would otherwise sit in a 150px thumbnail with a placeholder
  // filling the half-page panel beside it, which is the wrong way round.
  const publishable = event.gallery.filter(
    (item) => item.asset.status === 'APPROVED' && item.asset.url,
  );
  const heroPhoto = publishable[0]?.asset ?? null;
  // The venue section takes the next one along, so the hero's photograph is
  // not repeated halfway down the page.
  const venueLead =
    publishable.find((item) => item.asset.key !== heroPhoto?.key) ?? publishable[0] ?? null;

  // The promotions either side of the page, and the same ones as cards where
  // a rail will not fit.
  const leftBanners = event.sideBanners.filter((banner) => banner.slot === 'LEFT');
  const rightBanners = event.sideBanners.filter((banner) => banner.slot === 'RIGHT');

  // The top of the page. The photograph (or its placeholder) is always the
  // first slide unless the admin has chosen artwork as the hero asset, in
  // which case that artwork is the page's own top and there is nothing to
  // slide between.
  const heroSlides = [
    heroIsArtwork && event.heroAsset?.url ? (
      <ArtworkSlide
        key="hero-asset"
        asset={event.heroAsset}
        eventDate={eventDate}
        venueName={event.venueName}
        venueCity={event.venueCity}
      />
    ) : (
      <PhotographSlide
        key="venue-photograph"
        asset={heroPhoto}
        eventDate={eventDate}
        venueName={event.venueName}
        venueCity={event.venueCity}
        venueCountry={event.venueCountry}
      />
    ),
  ];
  const heroLabels = [heroIsArtwork ? 'Official event artwork' : 'From Montreal to the Motherland'];

  if (event.keyArtwork?.url) {
    heroSlides.push(
      <ArtworkSlide
        key="key-artwork"
        asset={event.keyArtwork}
        eventDate={eventDate}
        venueName={event.venueName}
        venueCity={event.venueCity}
      />,
    );
    heroLabels.push('Official event artwork');
  }
  // Event structured data. Offers are included only for packages the
  // organisers have approved — publishing a provisional price as a machine
  // readable offer is how a wrong figure ends up in a search result.
  const structuredData = {
    '@context': 'https://schema.org',
    '@type': 'MusicEvent',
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
          <MusicToggle src="/media/bombele.mp3" title="Kweku Smoke, Bombele" />

          <SiteHeader logo={event.logoReversed ?? event.logo} />

          <main id="main">
            {/* ------------------------------------------------ hero */}
            {/*
              Two kinds of slide, decided by what the asset is.

              A photograph of the venue is a backdrop: the headline, the date and
              the buttons are printed over it, with a gradient so the type stays
              readable. Key artwork is not a backdrop — a flyer already carries its
              own headline, date, venue and call to action, and printing ours on top
              gives two competing sets of type saying the same thing. So artwork is
              shown whole, at its own proportions, with nothing over it and the
              buttons underneath.

              When both exist the hero is a slider of the two. When only one does,
              HeroSlider renders it on its own with no controls at all.
            */}
            <section id="home">
              <HeroSlider labels={heroLabels} slides={heroSlides} />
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
                      className="mt-6 uppercase leading-[0.86] animate-[abm-rise_600ms_ease-out] motion-reduce:animate-none"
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
                          className="mb-3 h-5 w-8 shrink-0 fill-petrol"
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
                        className="mt-2 text-[1.25rem] uppercase leading-tight sm:text-[1.375rem]"
                        style={{ fontFamily: 'var(--font-condensed)' }}
                      >
                        {item.title}
                      </h3>
                      <span aria-hidden className="mt-3 block h-0.5 w-8 bg-petrol" />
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
                      <div className="relative aspect-[16/10] w-full overflow-hidden">
                        <Photo asset={pkg.photo} sizes="(max-width: 768px) 100vw, 33vw" />
                      </div>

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
                {event.sideBanners.length > 0 ? (
                  <div className="mt-12">
                    <SideBannerCards banners={event.sideBanners} />
                  </div>
                ) : null}

                {headline ? (
                  <div className="mt-14 grid gap-8 border border-line bg-canvas p-6 sm:p-8 lg:grid-cols-[22rem_1fr] lg:gap-14">
                    <div className="relative aspect-[4/5] w-full overflow-hidden">
                      <Photo asset={headline.photo} sizes="(max-width: 1024px) 100vw, 22rem" />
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
            <section id="venue" className="bg-surface py-14 sm:py-20 lg:py-28">
              <div className="shell">
                {/* The photograph beside the details, aligned to the top so
                    the picture keeps its own shape instead of being stretched
                    to whatever height the table beside it happens to need.

                    16:9 is close enough to the shape a venue photograph is
                    taken in that almost nothing is cut, and the frame is never
                    wider than the photograph's own pixels — a small file is
                    shown smaller rather than soft. */}
                <div className="grid items-start gap-10 lg:grid-cols-2 lg:gap-14">
                  <div
                    className="relative aspect-[16/9] w-full"
                    style={
                      venueLead?.asset.width
                        ? { maxWidth: `${venueLead.asset.width}px` }
                        : undefined
                    }
                  >
                    <Photo
                      asset={venueLead?.asset ?? null}
                      sizes="(max-width: 1024px) 100vw, 560px"
                      fallbackKey="ALORA-AERIAL-01"
                      fallbackSpec="Aerial photograph of Alora Beach Resort."
                    />
                  </div>

                  <div className="w-full max-w-xl">
                    <p className="eyebrow">The destination</p>
                    <h2 className="display mt-4 text-[2rem] sm:text-[3rem] lg:text-[3.5rem]">
                      {event.venueName}, {event.venueCity}
                    </h2>
                    <div className="rule-accent mt-6" />

                    <dl className="mt-8 border-t border-line text-sm">
                      <Row label="Address" value={`${event.venueAddress}, ${event.venueCity}, ${event.venueCountry}`} />
                      <Row label="Date" value={eventDate} />
                      {event.doorsOpenAt ? (
                        <Row
                          label="Doors"
                          value={new Date(event.doorsOpenAt).toLocaleTimeString('en-GB', {
                            hour: '2-digit',
                            minute: '2-digit',
                            timeZone: 'UTC',
                          })}
                        />
                      ) : null}
                      <Row label="Admission" value={`${event.minimumAge}+ with photographic identification`} />
                    </dl>

                    <p className="mt-8 max-w-prose text-sm leading-relaxed text-ink-muted">
                      An international gathering of music, culture and nightlife on the shores of{' '}
                      {event.venueCity}. Directions, parking and transport are published here once the venue
                      confirms them.
                    </p>

                    <div className="mt-8 flex flex-wrap gap-3">
                      {event.venueMapUrl ? (
                        <a
                          className="btn btn-secondary"
                          href={event.venueMapUrl}
                          target="_blank"
                          rel="noreferrer noopener"
                        >
                          Open in Google Maps
                        </a>
                      ) : null}
                      {event.venueWebsite ? (
                        <a
                          className="btn btn-quiet"
                          href={event.venueWebsite}
                          target="_blank"
                          rel="noreferrer noopener"
                        >
                          Visit the resort
                        </a>
                      ) : null}
                    </div>

                  </div>
                </div>
              </div>
            </section>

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
            <section id="faq" className="bg-canvas py-14 sm:py-20 lg:py-28">
              <div className="shell grid gap-12 lg:grid-cols-[1fr_1.8fr] lg:gap-20">
                <div>
                  <p className="eyebrow">Questions</p>
                  <h2 className="display mt-4 text-3xl sm:text-4xl">Frequently asked</h2>
                  <div className="rule-accent mt-6" />
                  <p className="mt-6 text-sm leading-relaxed text-ink-muted">
                    Anything else, write to{' '}
                    <a className="underline underline-offset-4" href={`mailto:${event.supportEmail}`}>
                      {event.supportEmail}
                    </a>
                    .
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
                      href={`https://wa.me/${event.whatsappNumber.replace(/\D/g, '')}`}
                      target="_blank"
                      rel="noreferrer noopener"
                    >
                      WhatsApp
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
            <p className="text-white/45">
              Contact details and policies above are placeholders until the organisers supply the final
              versions.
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
    </PurchaseProvider>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-6 border-b border-line py-3">
      <dt className="text-ink-muted">{label}</dt>
      <dd className="text-right font-medium">{value}</dd>
    </div>
  );
}

function ArtistCard({ artist }: { artist: PublicArtist }) {
  return (
    <article className="border border-line bg-canvas">
      <div className="relative aspect-[4/5] w-full overflow-hidden border-b border-line">
        <Photo asset={artist.photo} sizes="(max-width: 640px) 100vw, 33vw" />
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

/**
 * The hero the film hands over to: the event in words on sea teal, the venue
 * in a photograph beside it. It takes the same height as the film, so the
 * page does not move when one replaces the other.
 */
function PhotographSlide({
  asset,
  eventDate,
  venueName,
  venueCity,
  venueCountry,
}: {
  asset: PublicAsset | null;
  eventDate: string;
  venueName: string;
  venueCity: string;
  venueCountry: string;
}) {
  return (
    <div className="flex items-center overflow-hidden bg-teal" style={{ height: 'var(--hero-height)' }}>
      <div className="shell py-12">
        <div className="grid items-center gap-10 lg:grid-cols-[1fr_1fr] lg:gap-16">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-petrol">
              {eventDate} &middot; {venueCity}, {venueCountry}
            </p>
            <h1 className="display mt-5 max-w-[13ch] text-[2.5rem] text-petrol sm:text-[3.25rem] lg:text-[4rem]">
              From Montreal to the Motherland.
            </h1>
            <div className="rule-accent mt-7" />
            <p className="mt-6 max-w-[34ch] text-base leading-relaxed text-petrol">
              An international beach experience at {venueName}.
            </p>
            {/* Full width on a phone: two content-sized buttons stacked read
                as a mistake rather than a pair. */}
            <div className="mt-8 flex max-w-sm flex-col gap-3 sm:max-w-none sm:flex-row">
              <TicketsButton className="btn btn-primary w-full px-8 sm:w-auto">
                Get your tickets
              </TicketsButton>
              <ReserveButton className="btn btn-quiet w-full px-8 sm:w-auto">
                Reserve a booth
              </ReserveButton>
            </div>
          </div>

          <div className="relative hidden aspect-[4/3] w-full overflow-hidden lg:block">
            <Photo
              asset={asset}
              sizes="(max-width: 1024px) 100vw, 560px"
              fallbackKey="ALORA-HERO-01"
              fallbackSpec="Hero photograph of Alora Beach Resort."
            />
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * The organisers' own artwork, in the same box as the headline slide.
 *
 * Both slides are exactly one hero tall and the full width of the column, so
 * the slider changes picture without the page moving. The artwork fills that
 * box: it is drawn 16:9 and the box is close to it, so what the crop takes is
 * a sliver of the sky and the sand rather than any of the wording.
 */
function ArtworkSlide({
  asset,
  eventDate,
  venueName,
  venueCity,
}: {
  asset: PublicAsset;
  eventDate: string;
  venueName: string;
  venueCity: string;
}) {
  return (
    <div
      className="flex w-full flex-col bg-canvas"
      style={{ height: 'var(--hero-height)' }}
    >
      <div className="relative min-h-0 flex-1">
        <Photo asset={asset} priority sizes="100vw" />
      </div>
      <div className="shell flex shrink-0 flex-col gap-3 py-4 sm:flex-row sm:items-center">
        <ReserveButton className="btn btn-primary w-full px-7 sm:w-auto">
          Reserve a VIP booth
        </ReserveButton>
        <TicketsButton className="btn btn-secondary w-full px-7 sm:w-auto">
          Get tickets
        </TicketsButton>
        <p className="text-xs text-ink-muted sm:ml-auto">
          {eventDate} &middot; {venueName}, {venueCity}
        </p>
      </div>
    </div>
  );
}
