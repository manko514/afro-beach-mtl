'use client';

import Image from 'next/image';
import { useEffect, useState } from 'react';
import { usePurchase } from '@/components/checkout/PurchaseProvider';
import { countdownCopy, daysUntilEvent, msUntilAccraMidnight } from '@/lib/countdown';
import {
  ART_H,
  ART_W,
  CREAM,
  DAY_LABEL_BASELINE,
  DAY_LABEL_SIZE,
  DAY_LABEL_TRACKING,
  DIAL_BAR,
  LABEL_BASELINE,
  LABEL_CENTRE,
  LABEL_SHADOW_Y,
  LABEL_SIZE,
  LABEL_TRACKING,
  NUMBER_BASELINE,
  NUMBER_CENTRE,
  NUMBER_SHADOW_Y,
  NUMBER_SIZE,
  NUMBER_STRETCH,
  SHADOW,
  TEAL,
  splitNumber,
} from '@/lib/countdown-art';

/** The dial bar as CSS percentages, so the button tracks the picture. */
const DIAL_BOX = {
  left: `${(DIAL_BAR.x / ART_W) * 100}%`,
  top: `${(DIAL_BAR.y / ART_H) * 100}%`,
  width: `${(DIAL_BAR.w / ART_W) * 100}%`,
  height: `${(DIAL_BAR.h / ART_H) * 100}%`,
};

/**
 * The organisers' countdown flyer, with the number drawn rather than baked in.
 *
 * The supplied artwork said "20 DAYS TO GO" in pixels, which was true on
 * 4 December and wrong by the 8th. `scripts/dev/make-countdown-plate.py` takes
 * that type back out — reconstructing the three rings that ran behind it — and
 * this draws the day's number into the hole it left.
 *
 * **The type is an SVG overlay sharing the artwork's own coordinate system**,
 * not absolutely positioned CSS. The viewBox is the flyer at its native
 * 1672 x 941, so every number below is a measurement taken off the original:
 * the digits sat on a baseline at y 555, centred on x 830, 336 pixels tall.
 * Because the SVG scales with the image, those measurements hold at every
 * width without a single breakpoint, and nothing can drift out of the ring or
 * clip at a size nobody tested. A percentage-positioned div would have needed
 * one set of numbers per breakpoint and still have been a pixel out somewhere.
 *
 * The number updates on its own. It is computed on the server for the first
 * paint, so there is no flash of the wrong day, then recomputed in the browser
 * and again at Accra midnight — the page does not have to be reloaded for the
 * number to change, and a tab left open overnight is correct in the morning.
 */

export type CountdownArtworkProps = {
  /** The plate: the artwork with the old number lifted out. */
  plateUrl: string;
  /** Computed on the server, so the first paint is already right. */
  initialDays: number;
  /** Fires the site's own ticket flow; the dial bar is wired to it. */
  onBuyTickets?: () => void;
  /** Set on the slide the carousel shows first. */
  priority?: boolean;
  /**
   * Hold `initialDays` instead of following the clock. The admin export tool
   * previews a date the operator typed, which the live ticking would
   * immediately overwrite with today's.
   */
  frozen?: boolean;
};

export function CountdownArtwork({
  plateUrl,
  initialDays,
  onBuyTickets,
  priority = false,
  frozen = false,
}: CountdownArtworkProps) {
  const [days, setDays] = useState(initialDays);

  useEffect(() => {
    if (frozen) {
      setDays(initialDays);
      return;
    }

    // Correct the server's figure against the browser's clock immediately —
    // they agree unless the page was served before midnight and read after.
    setDays(daysUntilEvent());

    let midnight: number;
    const schedule = () => {
      midnight = window.setTimeout(() => {
        setDays(daysUntilEvent());
        schedule();
      }, msUntilAccraMidnight());
    };
    schedule();

    // A minute-by-minute safety net, for a machine that wakes from sleep with
    // its timers skipped, or a clock that jumps.
    const tick = window.setInterval(() => setDays(daysUntilEvent()), 60_000);

    return () => {
      window.clearTimeout(midnight);
      window.clearInterval(tick);
    };
  }, [frozen, initialDays]);

  const copy = countdownCopy(days);

  // Past the event there is nothing to count. The slide is dropped from the
  // deck on the next page load; until then the artwork stands on its own.
  const digits = copy?.number ?? null;
  const label = copy?.label ?? '';

  return (
    <div className="relative h-full w-full">
      <Image
        src={plateUrl}
        alt=""
        fill
        priority={priority}
        loading={priority ? undefined : 'lazy'}
        sizes="100vw"
        className="object-contain"
      />

      {/*
        One <svg> over the picture, in the picture's coordinates. preserve
        AspectRatio matches the image's object-contain, so the type sits in
        the same place the old number did at any size.
      */}
      <svg
        viewBox={`0 0 ${ART_W} ${ART_H}`}
        preserveAspectRatio="xMidYMid meet"
        className="pointer-events-none absolute inset-0 h-full w-full"
        aria-hidden
      >
        <g className="abm-countdown-breathe" style={{ fontFamily: 'var(--font-poster)' }}>
          {digits ? (
            <text
              x={NUMBER_CENTRE}
              y={NUMBER_BASELINE}
              textAnchor="middle"
              fontSize={NUMBER_SIZE}
              fontWeight={700}
              transform={`translate(${NUMBER_CENTRE} 0) scale(${NUMBER_STRETCH} 1) translate(${-NUMBER_CENTRE} 0)`}
              style={{ filter: `drop-shadow(0 ${NUMBER_SHADOW_Y}px 0 ${SHADOW})` }}
            >
              {/*
                Two-tone, as the original was: the last digit cream, anything
                before it teal. "20" was teal-then-cream and "17" reads the
                same way, so the treatment survives the count down to a single
                digit, which is simply cream.
              */}
              {splitNumber(digits).teal ? (
                <tspan fill={TEAL}>{splitNumber(digits).teal}</tspan>
              ) : null}
              <tspan fill={CREAM}>{splitNumber(digits).cream}</tspan>
            </text>
          ) : null}

          <text
            x={LABEL_CENTRE}
            y={digits ? LABEL_BASELINE : DAY_LABEL_BASELINE}
            textAnchor="middle"
            fontSize={digits ? LABEL_SIZE : DAY_LABEL_SIZE}
            fontWeight={700}
            letterSpacing={digits ? LABEL_TRACKING : DAY_LABEL_TRACKING}
            fill={CREAM}
            style={{ filter: `drop-shadow(0 ${LABEL_SHADOW_Y}px 0 ${SHADOW})` }}
          >
            {label}
          </text>
        </g>
      </svg>

      {/*
        The dial bar is the artwork's own call to action, so it behaves like
        one. It is a real button over that part of the picture rather than a
        link drawn on top, which keeps the keyboard and the screen reader
        honest about what it does.
      */}
      {onBuyTickets ? (
        <button
          type="button"
          onClick={onBuyTickets}
          style={DIAL_BOX}
          className="absolute rounded-full focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white"
        >
          <span className="sr-only">
            Buy tickets. Or dial star 714 star 11 star 90 hash from a Ghanaian number.
          </span>
        </button>
      ) : null}
    </div>
  );
}

/**
 * The same artwork, wired to the site's ticket flow.
 *
 * Kept apart from the component above so that one stays presentational: the
 * export tool in the admin renders it outside the checkout provider, where
 * `usePurchase` would have nothing to talk to.
 */
export function CountdownSlide(props: Omit<CountdownArtworkProps, 'onBuyTickets'>) {
  const { buyTickets } = usePurchase();
  return <CountdownArtwork {...props} onBuyTickets={buyTickets} />;
}
