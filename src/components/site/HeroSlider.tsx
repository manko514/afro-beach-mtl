'use client';

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';

/**
 * The top of the page, when there is more than one thing to show there.
 *
 * Two slides, not a carousel of many: the headline over the venue photograph,
 * and the organisers' own artwork shown whole. They are rendered on the server
 * and handed in as children, so the markup of each slide stays where it is
 * read — this component only decides which one is visible, and how tall the
 * hero is while it shows.
 *
 * **The height follows the slide.** A landscape flyer and a full-bleed
 * photograph are not the same shape, and forcing them into one box letterboxes
 * whichever one does not fit — bars of dead colour around the artwork. So the
 * hero is as tall as the slide being shown and animates between the two over
 * the same half second as the crossfade. Nothing is cropped and nothing is
 * padded.
 *
 * Deliberately plain otherwise. It advances on its own every eight seconds but
 * stops for good the moment anybody touches a control, so a visitor reading a
 * slide is never moved off it, and it does not advance at all for a visitor
 * who has asked their system for reduced motion.
 *
 * Every slide stays in the document, so both are measurable and the one that
 * is leaving can fade rather than vanish. Hidden slides are `inert`, which
 * takes their buttons out of the tab order and hides them from a screen
 * reader, so the two "Reserve a VIP booth" buttons never both answer to the
 * same keystroke.
 */

const ADVANCE_MS = 8000;

export function HeroSlider({
  slides,
  labels,
}: {
  slides: ReactNode[];
  labels: string[];
}) {
  const [index, setIndex] = useState(0);
  const [auto, setAuto] = useState(true);
  const [paused, setPaused] = useState(false);
  // Null until the browser has measured: the server cannot know how tall an
  // image will render, so the markup falls back to a min-height that matches
  // the photographic slide and the first paint is already the right size.
  const [height, setHeight] = useState<number | null>(null);
  const slideRefs = useRef<(HTMLDivElement | null)[]>([]);
  const count = slides.length;

  const go = useCallback(
    (next: number) => {
      setIndex(((next % count) + count) % count);
      // A manual move ends the automatic one. Someone who has taken hold of
      // the controls should not have the page moving under them afterwards.
      setAuto(false);
    },
    [count],
  );

  // Measured before paint, and again whenever a slide changes size — an image
  // finishing its load, or the window being resized.
  useLayoutEffect(() => {
    if (count < 2) return;
    const measure = () => {
      const element = slideRefs.current[index];
      if (element) setHeight(element.offsetHeight);
    };
    measure();
    const observer = new ResizeObserver(measure);
    for (const element of slideRefs.current) if (element) observer.observe(element);
    return () => observer.disconnect();
  }, [index, count]);

  useEffect(() => {
    if (!auto || paused || count < 2) return;
    if (
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      return;
    }
    const timer = window.setTimeout(
      () => setIndex((current) => (current + 1) % count),
      ADVANCE_MS,
    );
    return () => window.clearTimeout(timer);
  }, [auto, paused, count, index]);

  if (count === 0) return null;
  if (count === 1) return <>{slides[0]}</>;

  return (
    <div
      role="region"
      aria-roledescription="carousel"
      aria-label="Afro Beach MTL Africa"
      // A hairline right around the hero — slides and controls together — so
      // it reads as one panel rather than two things that happen to be
      // stacked. Petrol, because the pale border disappears against teal.
      className="relative isolate border border-petrol"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setPaused(false);
      }}
      onKeyDown={(event) => {
        if (event.key === 'ArrowRight') {
          event.preventDefault();
          go(index + 1);
        } else if (event.key === 'ArrowLeft') {
          event.preventDefault();
          go(index - 1);
        }
      }}
    >
      <div
        className="relative min-h-[34rem] overflow-hidden transition-[height] duration-500 motion-reduce:transition-none sm:min-h-[40rem] lg:min-h-[44rem]"
        style={height === null ? undefined : { height, minHeight: 0 }}
      >
        {slides.map((slide, position) => {
          const current = position === index;
          return (
            <div
              key={labels[position] ?? position}
              ref={(element) => {
                slideRefs.current[position] = element;
              }}
              // Laid on top of one another and sized by their own content, so
              // the container can be told how tall the visible one is.
              className="absolute inset-x-0 top-0 transition-opacity duration-500 motion-reduce:transition-none"
              style={{ opacity: current ? 1 : 0 }}
              aria-hidden={!current}
              inert={!current}
            >
              {slide}
            </div>
          );
        })}
      </div>

      {/* Controls sit under the slides, on the page's own background, rather
          than floating over the artwork. Nothing is printed on top of what the
          organisers supplied. */}
      <div className="bg-canvas">
        <div className="shell flex items-center gap-4 py-3">
          <div className="flex items-center gap-2" role="tablist" aria-label="Choose a slide">
            {slides.map((_, position) => {
              const current = position === index;
              return (
                <button
                  key={labels[position] ?? position}
                  type="button"
                  role="tab"
                  aria-selected={current}
                  aria-label={labels[position] ?? `Slide ${position + 1}`}
                  onClick={() => go(position)}
                  className={`h-[3px] w-10 transition-colors ${
                    current ? 'bg-petrol' : 'bg-line hover:bg-seafoam'
                  }`}
                />
              );
            })}
          </div>

          <p className="text-xs text-ink-muted" aria-live="polite">
            {labels[index]}
          </p>

          <div className="ml-auto flex items-center gap-2">
            <SliderArrow label="Previous slide" onClick={() => go(index - 1)} direction="left" />
            <SliderArrow label="Next slide" onClick={() => go(index + 1)} direction="right" />
          </div>
        </div>
      </div>
    </div>
  );
}

function SliderArrow({
  label,
  onClick,
  direction,
}: {
  label: string;
  onClick: () => void;
  direction: 'left' | 'right';
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      className="flex h-9 w-9 items-center justify-center rounded-[var(--radius-button)] border border-line text-petrol transition-colors hover:border-petrol hover:bg-aqua"
    >
      <svg viewBox="0 0 16 16" aria-hidden className="h-3.5 w-3.5" fill="none">
        <path
          d={direction === 'left' ? 'M10 2 4 8l6 6' : 'M6 2l6 6-6 6'}
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinecap="square"
        />
      </svg>
    </button>
  );
}
