'use client';

import { useEffect, useRef, useState } from 'react';
import { usePurchase } from '@/components/checkout/PurchaseProvider';
import { Photo, type PhotoAsset } from '@/components/media/Photo';
import type { SideBannerDestination } from '@/lib/content/side-banners';

/**
 * An artist promotional banner.
 *
 * Two shapes of the same thing. `SideBannerRail` is the column that stands
 * beside the page on a wide screen; `SideBannerCards` is the swipeable strip
 * that replaces it when there is no room for a rail. Both take the same list,
 * so an artist added to the configuration appears in both without being
 * written twice.
 *
 * The artwork is the organisers' own and is published exactly as supplied: it
 * is never cropped, recoloured or printed over. The name and role beneath it
 * are captions, not a second headline.
 *
 * Clicking a banner opens the existing ticket flow — the same one the header
 * and the hero use. There is no second checkout, and no payment instruction is
 * printed here: what a buyer is told about paying lives in one place, the
 * payment instructions the organisers approve in the admin.
 */

export type Banner = {
  assetKey: string;
  name: string;
  role: string;
  destination: SideBannerDestination;
  asset: PhotoAsset;
};

function useDestination(destination: SideBannerDestination) {
  const { buyTickets } = usePurchase();
  return () => {
    if (destination === 'TICKETS') {
      buyTickets();
      return;
    }
    document.getElementById('booths')?.scrollIntoView({ behavior: 'smooth' });
  };
}

/**
 * Which banner a slot is showing.
 *
 * One banner means no timer at all. Rotation only starts when a slot holds
 * several and an interval has been set, and it never starts for a visitor who
 * has asked their system for reduced motion.
 */
function useRotation(count: number, everyMs: number | null) {
  const [index, setIndex] = useState(0);

  useEffect(() => {
    if (count < 2 || everyMs === null) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const timer = window.setInterval(() => setIndex((current) => (current + 1) % count), everyMs);
    return () => window.clearInterval(timer);
  }, [count, everyMs]);

  return Math.min(index, Math.max(count - 1, 0));
}

/**
 * Fades a rail up the first time it is seen, and never again.
 *
 * It observes rather than animating on load, so a rail that is already in
 * view fades as the page settles and one further down waits its turn. A
 * visitor who has asked for reduced motion is shown it outright, as is
 * anybody whose browser has no IntersectionObserver.
 *
 * **There is also a deadline.** A browser does not always deliver
 * intersections to a tab that is not in front — a page opened in a
 * background tab can sit there with the observer never firing — and a banner
 * that is invisible until an effect decides otherwise is worse than no
 * effect at all. So the reveal happens anyway after a second, whatever the
 * observer does. Being seen is never conditional on the effect working.
 */
function useRevealOnce<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [shown, setShown] = useState(false);

  useEffect(() => {
    if (shown) return;
    const element = ref.current;
    if (
      !element ||
      typeof IntersectionObserver === 'undefined' ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      setShown(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setShown(true);
          observer.disconnect();
        }
      },
      { rootMargin: '0px 0px -10% 0px' },
    );
    observer.observe(element);
    const deadline = window.setTimeout(() => setShown(true), 1000);
    return () => {
      observer.disconnect();
      window.clearTimeout(deadline);
    };
  }, [shown]);

  return { ref, shown };
}

export function SideBannerRail({
  banners,
  rotateEveryMs,
  side,
}: {
  banners: Banner[];
  rotateEveryMs: number | null;
  side: 'left' | 'right';
}) {
  const index = useRotation(banners.length, rotateEveryMs);
  const { ref, shown } = useRevealOnce<HTMLElement>();
  const banner = banners[index];
  if (!banner) return null;

  return (
    <aside
      ref={ref}
      data-side={side}
      aria-label={`${side === 'left' ? 'Left' : 'Right'} artist promotion`}
      // Full height of the viewport, flush to the browser's edge, square: the
      // rail is part of one composition with the page between the two, not an
      // advertisement placed beside it. It starts at the very top — the
      // navigation sits inside the centre column rather than across all three,
      // so nothing is printed over the artwork.
      //
      // Sticky rather than fixed, so it travels with the content and stops of
      // its own accord where the content row ends: the footer sits outside
      // that row, and nothing follows a visitor into it.
      className="abm-banner-rail sticky top-0 hidden h-[100dvh] shrink-0 self-start overflow-hidden bg-petrol min-[1440px]:block"
      // The artwork is drawn 1:3 and the rail is now as tall as the window, so
      // the width that crops nothing is exactly a third of that height. Taking
      // it from the height rather than fixing it per breakpoint means a 1920
      // by 1080 screen shows the artwork whole, while a narrower window gives
      // the rail only what the centre column can spare — the clamp keeps the
      // page readable, and whatever is left over is taken off the sides rather
      // than by stretching the photograph.
      //
      // The reserve is 62rem, not 56rem. At 56rem the centre column left the
      // header bar about 750px, which the navigation filled to within 10px:
      // widening it at all pushed Get tickets past the gutter. 62rem buys the
      // bar the ~830px it needs. The cost falls here, and only in the band
      // where this term binds rather than 100dvh/3: the rail is 224px instead
      // of 272px at 1440x900, so more of the artwork is taken off the sides.
      // At 1920x1080 the height term still wins and nothing changes.
      style={{
        width: 'clamp(10rem, min(calc(100dvh / 3), calc((100vw - 62rem) / 2)), 22.5rem)',
      }}
    >
      <div
        className="h-full transition-[opacity,transform] duration-700 ease-out motion-reduce:transition-none"
        style={{ opacity: shown ? 1 : 0, transform: shown ? 'none' : 'translateY(0.75rem)' }}
      >
        {/* Keyed on the artwork, so a rail that rotates fades its new
            banner in rather than replacing it between frames. */}
        <div key={banner.assetKey} className="h-full animate-[abm-fade-in_500ms_ease-out]">
          <RailBanner banner={banner} />
        </div>
      </div>
    </aside>
  );
}

/**
 * The whole rail is the button.
 *
 * No caption and no second call to action beneath it: the artwork already
 * carries the artist's name and their billing, and repeating both underneath
 * is what made the rails read as advertisements rather than part of the page.
 * The accessible name comes from the artwork's alternative text, which the
 * register requires before anything can be published.
 */
function RailBanner({ banner }: { banner: Banner }) {
  const open = useDestination(banner.destination);

  return (
    <button
      type="button"
      onClick={open}
      aria-label={`${banner.name} — ${banner.role}. Get tickets.`}
      className="block h-full w-full cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-white"
    >
      {/* The artwork is drawn 1:3 and the viewport is rarely exactly that, so
          it fills the rail and the overflow is taken off the sides — the
          register asks for the face and the wording to be clear of the outer
          8% for exactly this reason. It is never stretched. */}
      <Photo
        asset={banner.asset}
        sizes="(min-width: 1920px) 250px, (min-width: 1440px) 200px, 180px"
      />
    </button>
  );
}

function BannerBody({ banner }: { banner: Banner }) {
  const open = useDestination(banner.destination);

  return (
    <div className="flex flex-col gap-3">
      <button
        type="button"
        onClick={open}
        className="block w-full border border-line bg-petrol focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-petrol"
      >
        {/* A 1:3 frame, which is the shape the register asks the artwork to
            be drawn in. Giving the frame the shape rather than leaving it to
            the file means the space is reserved before the file arrives, so
            nothing on the page moves as it loads — and since the artwork is
            drawn to the same shape, filling the frame crops nothing. */}
        <div className="relative aspect-[1/3] w-full">
          <Photo
            asset={banner.asset}
            sizes="(min-width: 640px) 288px, 224px"
          />
        </div>
      </button>
      <div>
        <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-ink-muted">
          {banner.role}
        </p>
        <p className="mt-1 text-sm font-semibold leading-tight">{banner.name}</p>
      </div>
      <button type="button" onClick={open} className="btn btn-secondary h-10 w-full text-xs">
        Get tickets
      </button>
    </div>
  );
}

/**
 * The same banners where a rail will not fit.
 *
 * A single row that scrolls sideways and snaps, so a phone swipes through it
 * with the browser's own scrolling rather than a script: no drag handlers to
 * fight, no animation to suppress, and it works before the JavaScript arrives.
 * On a tablet the same row simply shows both at once.
 */
export function SideBannerCards({ banners }: { banners: Banner[] }) {
  if (banners.length === 0) return null;

  return (
    <div className="min-[1440px]:hidden">
      <ul
        className="-mx-gutter flex snap-x snap-mandatory gap-4 overflow-x-auto px-gutter pb-2 sm:mx-0 sm:grid sm:grid-cols-2 sm:gap-6 sm:overflow-visible sm:px-0"
        style={{ scrollbarWidth: 'thin' }}
      >
        {banners.map((banner) => (
          <li
            key={banner.assetKey}
            className="w-[14rem] shrink-0 snap-center sm:w-full sm:max-w-[18rem] sm:shrink"
          >
            <BannerBody banner={banner} />
          </li>
        ))}
      </ul>
      <p className="mt-2 text-[11px] text-ink-muted sm:hidden">Swipe for more</p>
    </div>
  );
}
