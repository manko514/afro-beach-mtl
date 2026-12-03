'use client';

import { useState } from 'react';

/**
 * The running band of words under the Destination panel.
 *
 * The movement is a CSS animation on a track holding the words twice over,
 * shifted by exactly half its width: at the end of a loop the second copy
 * stands where the first began, so there is no seam and nothing to reset.
 * Because it is CSS, the band is already in place and already moving before
 * any JavaScript runs, and it survives a failed bundle intact.
 *
 * It stops when a pointer rests on it and when anything inside it takes
 * keyboard focus, and there is a button to stop it outright — movement that
 * cannot be stopped is a failure of WCAG 2.2's pause requirement, and this
 * one runs for the whole time the section is on screen.
 *
 * The second copy is hidden from assistive technology, so the words are
 * announced once rather than twice.
 */
export function FestivalTicker({ words }: { words: string[] }) {
  const [paused, setPaused] = useState(false);

  const group = (key: string, hidden: boolean) => (
    <ul
      key={key}
      className="abm-ticker-group flex shrink-0 items-center"
      aria-hidden={hidden ? true : undefined}
    >
      {words.map((word) => (
        <li key={word} className="flex items-center whitespace-nowrap">
          <span>{word}</span>
          <span aria-hidden className="px-5 text-seafoam sm:px-7">
            &#10033;
          </span>
        </li>
      ))}
    </ul>
  );

  // Each half of the track has to be at least as wide as the band itself, or
  // the shift at the end of a loop leaves a gap where the words run out.
  // Three passes of the words covers the widest screen the site lays out for.
  const half = (side: string, hidden: boolean) =>
    [0, 1, 2].map((n) => group(`${side}-${n}`, hidden || n > 0));

  return (
    <div
      className="abm-ticker relative flex items-center overflow-hidden bg-petrol py-3 text-[11px] font-semibold uppercase tracking-[0.22em] text-teal sm:text-xs"
      data-paused={paused ? 'true' : undefined}
    >
      <div className="abm-ticker-track flex w-max">
        {half('a', false)}
        {half('b', true)}
      </div>

      <button
        type="button"
        onClick={() => setPaused((value) => !value)}
        aria-pressed={paused}
        className="absolute right-2 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center bg-petrol text-teal transition-colors hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal"
      >
        <svg viewBox="0 0 16 16" aria-hidden className="h-3 w-3" fill="currentColor">
          {paused ? <path d="M3 1.5v13l11-6.5z" /> : <path d="M4 2h3v12H4zM9 2h3v12H9z" />}
        </svg>
        <span className="sr-only">{paused ? 'Start the moving band' : 'Stop the moving band'}</span>
      </button>
    </div>
  );
}
