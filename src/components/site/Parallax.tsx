'use client';

import { useEffect, useRef, type ReactNode } from 'react';

/**
 * A slow vertical drift on the venue photograph as the page scrolls past it.
 *
 * The movement is deliberately small — twenty pixels from end to end — and it
 * is written to a custom property rather than straight onto `transform`, so
 * the element can also carry the entrance animation's own transform without
 * the two fighting over the same declaration.
 *
 * It does nothing at all on a phone, on a machine with very few cores, or for
 * a visitor who has asked for reduced motion. A parallax is the first thing
 * to drop: it costs a scroll listener and a repaint on every frame, and it
 * adds nothing a reader needs. The frame it moves inside is bled outwards,
 * so there is never an edge to see.
 */
export function Parallax({
  children,
  className = '',
  max = 20,
}: {
  children: ReactNode;
  className?: string;
  /** Total travel, in pixels, from entering the viewport to leaving it. */
  max?: number;
}) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    if (
      window.matchMedia('(prefers-reduced-motion: reduce)').matches ||
      window.matchMedia('(max-width: 1023px)').matches ||
      (navigator.hardwareConcurrency ?? 8) <= 2
    ) {
      return;
    }

    let frame = 0;
    const update = () => {
      frame = 0;
      const box = element.getBoundingClientRect();
      const middle = box.top + box.height / 2;
      const span = window.innerHeight / 2 + box.height / 2;
      // -1 when the frame is below the fold, +1 when it has gone past.
      const progress = Math.max(-1, Math.min(1, (window.innerHeight / 2 - middle) / span));
      element.style.setProperty('--abm-parallax', `${(progress * (max / 2)).toFixed(2)}px`);
    };

    const onScroll = () => {
      if (frame === 0) frame = window.requestAnimationFrame(update);
    };

    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      if (frame !== 0) window.cancelAnimationFrame(frame);
    };
  }, [max]);

  return (
    <div
      ref={ref}
      className={className}
      style={{ transform: 'translate3d(0, var(--abm-parallax, 0px), 0)', willChange: 'transform' }}
    >
      {children}
    </div>
  );
}
