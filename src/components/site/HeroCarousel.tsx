'use client';

import Image from 'next/image';
import { useCallback, useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { Ripples } from './Ripples';

/**
 * The top of the page: the organisers' artwork, edge to edge, and nothing
 * else competing with it.
 *
 * **The artwork is never cropped.** A flyer carries its own headline, its own
 * date and — on this event — the USSD code somebody has to dial to buy a
 * ticket. Taking a slice off the edge to make it fit a box is how that code
 * disappears. So every slide is contained rather than covered, on a Midnight
 * Navy ground: the key artwork is drawn 16:9 and fills the stage exactly,
 * and a portrait announcement sits whole in the middle with navy either
 * side. The grooves live in those bands, where there is nothing to obscure.
 *
 * **Nothing of ours is printed over the artwork at all.** The plan was an
 * overlay in the bottom-left corner, in the manner of the reference. This
 * flyer has no corner to spare — the dial code runs across the bottom of it
 * and the lockup across the top — so an overlay there would sit on the one
 * instruction a visitor needs in order to buy a ticket. The words and the
 * controls therefore share a compact strip immediately beneath the stage,
 * in the same navy, attached to the slider rather than floating under it:
 * no panel, no thumbnails, no band of white.
 *
 * It advances every nine seconds and stops when it should: while a pointer
 * rests on it, while anything inside it holds keyboard focus, while it is
 * off screen, for good once somebody works the controls, and entirely for a
 * visitor who has asked for reduced motion. There is also a button, because
 * movement a visitor cannot stop fails WCAG 2.2 whatever else it does.
 *
 * Arrow keys move it, a swipe moves it, and the counter is a live region, so
 * a screen reader is told which artwork it has landed on.
 */

export type HeroSlide = {
  key: string;
  alt: string;
  /** What this slide is, for assistive technology. */
  label: string;
  /** A picture to show. Omitted when the slide draws itself. */
  url?: string;
  /**
   * A slide the site renders rather than one it merely displays — the
   * countdown, whose number is type over a plate rather than pixels in a
   * file. It is handed the same box an image would get, so the stage, the
   * fade between slides and the controls do not know the difference.
   */
  content?: ReactNode;
};

const ADVANCE_MS = 9000;
/** Below this, a drag is a scroll rather than a swipe. */
const SWIPE_PX = 48;

export function HeroCarousel({
  slides,
  eyebrow,
  title,
  meta,
  actions,
}: {
  slides: HeroSlide[];
  eyebrow: string;
  /** Rendered inside the page's h1. */
  title: ReactNode;
  meta: string;
  actions: ReactNode;
}) {
  const [index, setIndex] = useState(0);
  const [stopped, setStopped] = useState(false);
  const [held, setHeld] = useState(false);
  const [onScreen, setOnScreen] = useState(true);
  const [reduced, setReduced] = useState(false);
  const stage = useRef<HTMLDivElement>(null);
  const touch = useRef<number | null>(null);
  const baseId = useId();
  const count = slides.length;
  const many = count > 1;

  const go = useCallback(
    (next: number) => {
      setIndex(((next % count) + count) % count);
      // Taking hold of the controls ends the automatic movement for good: a
      // visitor who has chosen an artwork should not be moved off it.
      setStopped(true);
    },
    [count],
  );

  useEffect(() => {
    const query = window.matchMedia('(prefers-reduced-motion: reduce)');
    const read = () => setReduced(query.matches);
    read();
    query.addEventListener('change', read);
    return () => query.removeEventListener('change', read);
  }, []);

  // Off screen is off: a carousel nobody is looking at should not be
  // repainting, and should not have moved on by the time they scroll back.
  useEffect(() => {
    const element = stage.current;
    if (!element || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(
      (entries) => setOnScreen(entries.some((entry) => entry.isIntersecting)),
      { threshold: 0.25 },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const running = many && !stopped && !held && !reduced && onScreen;

  useEffect(() => {
    if (!running) return;
    const timer = window.setTimeout(() => setIndex((n) => (n + 1) % count), ADVANCE_MS);
    return () => window.clearTimeout(timer);
  }, [running, count, index]);

  if (count === 0) return null;
  const active = slides[index]!;

  return (
    <div
      ref={stage}
      role="region"
      // One piece of artwork is not a carousel, and announcing it as one
      // promises a screen-reader user controls that are not there.
      aria-roledescription={many ? 'carousel' : undefined}
      aria-label="Afro Beach MTL Africa, official artwork"
      className="relative isolate w-full overflow-hidden bg-navy"
      onMouseEnter={() => setHeld(true)}
      onMouseLeave={() => setHeld(false)}
      onFocus={() => setHeld(true)}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setHeld(false);
      }}
      onKeyDown={(event) => {
        if (!many) return;
        if (event.key === 'ArrowRight') {
          event.preventDefault();
          go(index + 1);
        } else if (event.key === 'ArrowLeft') {
          event.preventDefault();
          go(index - 1);
        }
      }}
      onTouchStart={(event) => {
        touch.current = event.touches[0]?.clientX ?? null;
      }}
      onTouchEnd={(event) => {
        const from = touch.current;
        touch.current = null;
        const to = event.changedTouches[0]?.clientX;
        if (from === null || to === undefined || !many) return;
        const moved = to - from;
        if (Math.abs(moved) < SWIPE_PX) return;
        go(moved < 0 ? index + 1 : index - 1);
      }}
    >
      {/* The stage. 16:9 because that is the shape the key artwork is drawn
          in, so it fills this exactly and the page never moves between
          slides of different proportions. */}
      <div className="abm-artwork-stage relative aspect-[16/9] w-full">
        {/* Behind the slides, so they show only in the navy either side of a
            portrait announcement and never cross the artwork itself. */}
        <Ripples className="-left-24 bottom-0 h-[26rem] w-[26rem] text-white/[0.07]" />
        <Ripples className="-right-20 -top-24 h-[22rem] w-[22rem] text-white/[0.06]" />

        {slides.map((slide, position) => {
          const current = position === index;
          return (
            <div
              key={slide.key}
              className="absolute inset-0 transition-opacity duration-[800ms] ease-out motion-reduce:transition-none"
              style={{ opacity: current ? 1 : 0 }}
              aria-hidden={!current}
              inert={!current}
            >
              {slide.content ? (
                <div role="img" aria-label={slide.alt} className="h-full w-full">
                  {slide.content}
                </div>
              ) : (
                <Image
                  src={slide.url!}
                  alt={slide.alt}
                  fill
                  // The first is the page's largest paint; the rest wait until
                  // the browser is idle rather than competing with it.
                  priority={position === 0}
                  loading={position === 0 ? undefined : 'lazy'}
                  sizes="100vw"
                  className="object-contain"
                />
              )}
            </div>
          );
        })}

        {/* ------------------------------------------------- the lights */}
        {/* A lighting rig over the frame. `screen` means these can only
            add light, never take it away, so nothing on the artwork — the
            dial code least of all — is dimmed or covered. The pools sit at
            the corners and the sides, where stage lights actually fall,
            and the middle of the flyer is left alone. */}
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 z-10 overflow-hidden mix-blend-screen"
        >
          <span className="abm-stagelight abm-stagelight-1 absolute -left-[14%] -top-[22%] h-[85%] w-[46%] rounded-full bg-[#ff3f8e] blur-3xl" />
          <span className="abm-stagelight abm-stagelight-2 absolute -right-[16%] -top-[18%] h-[80%] w-[42%] rounded-full bg-[#2ee6d6] blur-3xl" />
          <span className="abm-stagelight abm-stagelight-3 absolute -bottom-[28%] left-[12%] h-[70%] w-[38%] rounded-full bg-[#ff3f8e] blur-3xl" />
          <span className="abm-stagelight abm-stagelight-4 absolute -bottom-[24%] right-[8%] h-[62%] w-[34%] rounded-full bg-[#ffb36b] blur-3xl" />
        </div>
      </div>

      {/* ------------------------------------------------------ the strip */}
      <div className="abm-hero-strip relative flex flex-wrap items-end justify-between gap-x-6 gap-y-3 bg-canvas px-4 pb-4 pt-3 sm:px-6 lg:px-8">
        <Ripples className="-bottom-44 right-6 h-[18rem] w-[18rem] text-petrol/[0.07]" />

        {/* The rig again, down here. Over the artwork these lamps are
            nearly a no-op — a bright flyer has no shadow for them to fall
            in — but the strip is dark ground, and this is where the colour
            actually swells and fades. */}
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 overflow-hidden mix-blend-screen"
        >
          <span className="abm-stagelight abm-stagelight-2 absolute -left-[6%] -top-[120%] h-[320%] w-[32%] rounded-full bg-[#ff3f8e] blur-3xl" />
          <span className="abm-stagelight abm-stagelight-4 absolute left-[34%] -top-[150%] h-[360%] w-[26%] rounded-full bg-[#2ee6d6] blur-3xl" />
          <span className="abm-stagelight abm-stagelight-1 absolute right-[6%] -top-[130%] h-[330%] w-[30%] rounded-full bg-[#ff3f8e] blur-3xl" />
        </div>

        <div
          // Keyed on the slide, so the words come up again each time the
          // artwork changes rather than sitting still through it.
          key={index}
          className="relative min-w-0 animate-[abm-rise_700ms_ease-out] motion-reduce:animate-none"
        >
          <p className="abm-hero-eyebrow text-[10px] font-semibold uppercase tracking-[0.22em] text-berry sm:text-[11px]">
            {eyebrow}
          </p>
          <h1 className="display mt-1 text-lg text-navy sm:text-xl lg:text-2xl">{title}</h1>
          <p className="abm-hero-meta mt-0.5 text-xs text-ink-muted">{meta}</p>
        </div>

        <div className="relative flex flex-wrap items-end gap-x-5 gap-y-3">
          <div className="flex flex-wrap gap-2">{actions}</div>

          {many ? (
            <div className="flex shrink-0 flex-col items-end gap-1.5">
              <p
                aria-live="polite"
                className="text-[11px] font-semibold tabular-nums tracking-[0.18em] text-ink-muted"
              >
                {String(index + 1).padStart(2, '0')} / {String(count).padStart(2, '0')}
                <span className="sr-only">: {active.label}</span>
              </p>
              <div className="flex items-center gap-2">
                <Round
                  label={stopped ? 'Start the slideshow' : 'Stop the slideshow'}
                  onClick={() => setStopped((value) => !value)}
                  pressed={stopped}
                >
                  {stopped ? (
                    <path d="M4 2v12l10-6z" />
                  ) : (
                    <path d="M5 2.5h2.5v11H5zM10.5 2.5H13v11h-2.5z" />
                  )}
                </Round>
                <Round label="Previous artwork" onClick={() => go(index - 1)}>
                  <path
                    d="M10 3 5 8l5 5"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.6"
                    strokeLinecap="square"
                  />
                </Round>
                <Round label="Next artwork" onClick={() => go(index + 1)}>
                  <path
                    d="M6 3l5 5-5 5"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.6"
                    strokeLinecap="square"
                  />
                </Round>
              </div>
            </div>
          ) : null}
        </div>

        {/* A hairline along the foot of the slider that fills over one turn.
            It is keyed on the slide and on whether the slideshow is running,
            so it restarts with each artwork and empties the moment the
            slideshow is stopped — no timer of its own to keep in step. */}
        {many ? (
          <div aria-hidden className="absolute inset-x-0 bottom-0 h-[3px] bg-teal/20">
            <div
              key={`${baseId}-${index}-${running ? 'run' : 'hold'}`}
              className={`h-full bg-teal ${running ? 'abm-hero-progress' : ''}`}
              style={running ? undefined : { width: '0%' }}
            />
          </div>
        ) : null}
      </div>
    </div>
  );
}

function Round({
  label,
  onClick,
  pressed,
  children,
}: {
  label: string;
  onClick: () => void;
  pressed?: boolean;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      aria-pressed={pressed}
      className="flex h-9 w-9 items-center justify-center rounded-full border border-navy/40 text-navy transition-colors hover:border-navy hover:bg-navy hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy"
    >
      <svg viewBox="0 0 16 16" aria-hidden className="h-3.5 w-3.5" fill="currentColor">
        {children}
      </svg>
    </button>
  );
}
