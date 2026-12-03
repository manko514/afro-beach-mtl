import { Photo } from '@/components/media/Photo';
import { FestivalTicker } from './FestivalTicker';
import { MotionPanel } from './Motion';
import { Parallax } from './Parallax';
import type { PublicAsset } from '@/lib/content/public-event';

/**
 * The Destination panel: one composition, four bands.
 *
 * A petrol strip, the date beside the venue, the photograph, and the running
 * band of words. It is built as a single bordered panel rather than four
 * stacked sections so the edges line up and the whole thing reads as one
 * piece of print.
 *
 * Everything here comes from the event record — the venue, its address, the
 * doors, the minimum age, the map link and the resort's own site. Nothing is
 * written into the markup that an organiser cannot change in the admin.
 *
 * The motion is described in Motion.tsx and in the `.abm-*` rules in
 * globals.css. The short version: it is all additive. Remove every script
 * from this page and the panel still arrives complete, in its finished
 * state, with the band of words still moving.
 */

const TICKER_WORDS = ['Montréal', 'Accra', 'Music', 'Culture', 'Christmas'];

export function Destination({
  venueName,
  venueAddress,
  venueCity,
  venueCountry,
  venueMapUrl,
  venueWebsite,
  doorsOpen,
  minimumAge,
  shortDate,
  longDate,
  year,
  photo,
}: {
  venueName: string;
  venueAddress: string;
  venueCity: string;
  venueCountry: string;
  venueMapUrl: string | null;
  venueWebsite: string | null;
  /** Already formatted, e.g. "1:00 PM". Null when the venue has not said. */
  doorsOpen: string | null;
  minimumAge: number;
  /** 25.12.26 */
  shortDate: string;
  /** 25 December 2026, for anyone the numerals do not serve. */
  longDate: string;
  year: number;
  photo: PublicAsset | null;
}) {
  return (
    <section id="venue" className="bg-canvas py-14 sm:py-20 lg:py-24">
      <div className="shell">
        <MotionPanel className="relative overflow-hidden border border-petrol">

          {/* ---------------------------------------------------- strip */}
          <div className="flex items-center justify-between gap-4 bg-petrol px-5 py-3 text-[10px] font-semibold uppercase tracking-[0.22em] text-teal sm:px-7 sm:text-[11px]">
            <span>
              Afro Beach MTL &times; {venueCountry}
            </span>
            <span>{year}</span>
          </div>

          <div className="grid lg:grid-cols-2">
            {/* ------------------------------------------- the date side */}
            <div
              className="relative isolate flex flex-col justify-center overflow-hidden bg-teal px-6 py-10 text-petrol sm:px-10 sm:py-14"
              style={{ containerType: 'inline-size' }}
            >
              {/* Ripples, drawn as a record's grooves and an ocean's rings at
                  the same time. Behind everything, and out of the
                  accessibility tree: there is nothing here to read. */}
              <svg
                aria-hidden
                viewBox="0 0 200 200"
                fill="none"
                stroke="currentColor"
                className="abm-ripple pointer-events-none absolute -right-16 top-1/2 -z-10 h-[30rem] w-[30rem] -translate-y-1/2 text-seafoam/70"
              >
                <circle cx="100" cy="100" r="96" strokeWidth="1" />
                <circle cx="100" cy="100" r="78" strokeWidth="10" />
                <circle cx="100" cy="100" r="56" strokeWidth="1" />
                <circle cx="100" cy="100" r="26" strokeWidth="6" />
              </svg>

              <p
                data-reveal
                style={{ '--abm-step': 0 } as React.CSSProperties}
                className="text-[10px] font-semibold uppercase tracking-[0.22em] sm:text-[11px]"
              >
                Christmas on the coast
              </p>

              {/* The date rises from behind its own edge rather than fading
                  in. The wrapper clips; the span inside is what moves. */}
              <p className="mt-4 overflow-hidden pb-[0.06em]" data-reveal-mask>
                <span
                  aria-hidden
                  className="display block leading-[0.9]"
                  style={{
                    fontWeight: 800,
                    letterSpacing: '-0.035em',
                    // Sized against this panel, not the window: above 1440px
                    // the artist rails take a third of the screen and a
                    // viewport-based size would overflow here and nowhere
                    // else.
                    fontSize: 'clamp(2.5rem, 21cqi, 5rem)',
                  }}
                >
                  {shortDate}
                </span>
                <span className="sr-only">{longDate}</span>
              </p>

              <p
                data-reveal
                style={{ '--abm-step': 2 } as React.CSSProperties}
                className="mt-4 text-[10px] font-semibold uppercase tracking-[0.22em] sm:text-[11px]"
              >
                Montréal &times; {venueCity}
              </p>

              {/* The water. One tile of four wave periods, drawn twice and
                  shifted by exactly half its width, so the loop has no seam. */}
              <div
                aria-hidden
                className="pointer-events-none relative mt-8 h-10 w-full max-w-[16rem] overflow-hidden"
              >
                <svg
                  viewBox="0 0 240 40"
                  preserveAspectRatio="none"
                  fill="none"
                  stroke="currentColor"
                  className="abm-waves h-full w-[200%] text-petrol/45"
                >
                  {[2, 11, 20, 29].map((y) => (
                    <path
                      key={y}
                      strokeWidth="1.2"
                      d={`M0 ${y} q 15 -7 30 0 t 30 0 t 30 0 t 30 0 t 30 0 t 30 0 t 30 0 t 30 0`}
                    />
                  ))}
                </svg>
              </div>
            </div>

            {/* ---------------------------------------- the details side */}
            <div className="border-t border-petrol bg-surface px-6 py-10 sm:px-10 sm:py-14 lg:border-l lg:border-t-0">
              <p
                data-reveal
                style={{ '--abm-step': 1 } as React.CSSProperties}
                className="text-[10px] font-semibold uppercase tracking-[0.22em] text-ink-muted sm:text-[11px]"
              >
                Meet us by the ocean
              </p>

              <h2
                data-reveal
                style={{ '--abm-step': 2 } as React.CSSProperties}
                className="display mt-4 text-[2rem] sm:text-[2.75rem] lg:text-[3rem]"
              >
                {venueName}.
              </h2>

              <p
                data-reveal
                style={{ '--abm-step': 3 } as React.CSSProperties}
                className="mt-4 text-base font-semibold"
              >
                {venueAddress}, {venueCountry}.
              </p>

              <p
                data-reveal
                style={{ '--abm-step': 4 } as React.CSSProperties}
                className="mt-2 max-w-prose text-sm leading-relaxed text-ink-muted"
              >
                An international gathering of music, culture and nightlife on the shores of{' '}
                {venueCity}. Directions, parking and transport are published here once the venue
                confirms them.
              </p>

              <dl
                data-reveal
                style={{ '--abm-step': 5 } as React.CSSProperties}
                className="mt-8 grid grid-cols-2 gap-6 border-t border-line pt-6"
              >
                {doorsOpen ? (
                  <div>
                    <dt className="text-xs text-ink-muted">Doors open</dt>
                    <dd className="mt-1 text-xl font-bold">{doorsOpen}</dd>
                  </div>
                ) : null}
                <div>
                  <dt className="text-xs text-ink-muted">Admission</dt>
                  <dd className="mt-1 text-xl font-bold">{minimumAge}+</dd>
                  <dd className="mt-1 text-xs text-ink-muted">
                    With photographic identification
                  </dd>
                </div>
              </dl>

              <div
                data-reveal
                style={{ '--abm-step': 6 } as React.CSSProperties}
                className="mt-8 flex flex-col gap-3"
              >
                {venueMapUrl ? (
                  <a
                    className="btn btn-primary abm-cta w-full justify-between"
                    href={venueMapUrl}
                    target="_blank"
                    rel="noreferrer noopener"
                  >
                    Get directions
                    <Arrow />
                  </a>
                ) : null}
                {venueWebsite ? (
                  <a
                    className="btn btn-quiet abm-cta w-full justify-between"
                    href={venueWebsite}
                    target="_blank"
                    rel="noreferrer noopener"
                  >
                    Explore the resort
                    <Arrow />
                  </a>
                ) : null}
              </div>
            </div>
          </div>

          {/* ----------------------------------------------- photograph */}
          {/* The frame holds its shape before the image arrives, so nothing
              below it moves as the page loads, and it is wiped open from the
              left rather than faded. The inner frame is bled outwards so the
              parallax never drags an edge into view. */}
          <div
            data-reveal-image
            className="relative aspect-[21/9] w-full overflow-hidden border-t border-petrol"
          >
            <Parallax className="absolute inset-[-3%]">
              <div data-reveal-zoom className="absolute inset-0">
                <Photo
                  asset={photo}
                  sizes="(max-width: 1024px) 100vw, 1280px"
                  fallbackKey="ALORA-AERIAL-01"
                  fallbackSpec="Aerial photograph of Alora Beach Resort."
                />
              </div>
            </Parallax>
          </div>

          <FestivalTicker words={TICKER_WORDS} />
        </MotionPanel>
      </div>
    </section>
  );
}

/** The diagonal mark on both calls to action. It leans out on hover. */
function Arrow() {
  return (
    <svg viewBox="0 0 16 16" aria-hidden className="abm-arrow h-3.5 w-3.5" fill="none">
      <path d="M4 12 12 4M6 4h6v6" stroke="currentColor" strokeWidth="1.6" strokeLinecap="square" />
    </svg>
  );
}
