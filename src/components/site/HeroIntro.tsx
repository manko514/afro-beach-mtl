'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { HeroSlider } from './HeroSlider';

/**
 * The film that opens the page, and the hero it hands over to.
 *
 * On arrival the trailer fades up in the hero's place and plays once. When it
 * finishes it fades out and the ordinary hero slider takes the same space —
 * the same height, so nothing below it moves at the handover. It does not
 * come back: the slider stays until the page is loaded again, which is what
 * makes it an opening rather than a loop.
 *
 * **Anyone can leave early.** Forty-six seconds is a long time to hold a page
 * hostage, so there is a Skip button, Escape does the same, and the film is
 * muted until somebody asks for sound — browsers would block it otherwise.
 *
 * **A visitor who has asked for reduced motion never sees it.** They get the
 * hero straight away and nothing is downloaded: an autoplaying film is
 * exactly the motion that preference exists to prevent.
 */

const FADE_MS = 900;

export function HeroIntro({
  src,
  srcWide,
  poster,
  posterWide,
  slides,
  labels,
}: {
  src: string;
  srcWide?: string;
  poster: string;
  posterWide?: string;
  slides: ReactNode[];
  labels: string[];
}) {
  // Starts true so the server and the first paint agree on the quiet version;
  // the effect turns the film on once we know the visitor accepts motion.
  const [skipIntro, setSkipIntro] = useState(true);
  const [visible, setVisible] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [sound, setSound] = useState(false);
  const [wide, setWide] = useState(false);
  const video = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    setWide(window.matchMedia('(min-width: 768px)').matches);
    setSkipIntro(false);
    // A frame later, so the fade has somewhere to travel from.
    const id = window.requestAnimationFrame(() => setVisible(true));
    return () => window.cancelAnimationFrame(id);
  }, []);

  function finish() {
    setLeaving(true);
    window.setTimeout(() => setSkipIntro(true), FADE_MS);
  }

  if (skipIntro) {
    return <HeroSlider slides={slides} labels={labels} />;
  }

  return (
    <div
      className="relative w-full overflow-hidden bg-petrol transition-opacity ease-out motion-reduce:transition-none"
      style={{
        height: 'var(--hero-height)',
        opacity: leaving || !visible ? 0 : 1,
        transitionDuration: `${FADE_MS}ms`,
      }}
      onKeyDown={(event) => {
        if (event.key === 'Escape') finish();
      }}
    >
      <video
        ref={video}
        // Contain, not cover. The reel is 9:16 and the hero is landscape,
        // so filling the box means cutting the top and the bottom off the
        // frame — the logo at the start and the dial code at the end are
        // both in the part that would go. Shown whole on the petrol ground
        // instead: narrower on a wide screen, but all of it. A landscape
        // master fills the width with nothing lost.
        className="mx-auto h-full w-auto max-w-full object-contain"
        poster={wide && posterWide ? posterWide : poster}
        autoPlay
        muted={!sound}
        playsInline
        preload="auto"
        onEnded={finish}
        // If the browser refuses to play it at all, do not leave a visitor
        // staring at a still frame where the hero should be.
        onError={finish}
      >
        {srcWide ? <source src={srcWide} media="(min-width: 768px)" type="video/mp4" /> : null}
        <source src={src} type="video/mp4" />
      </video>

      <div className="absolute bottom-4 right-4 flex gap-2">
        <button
          type="button"
          onClick={() => {
            const element = video.current;
            if (!element) return;
            element.muted = sound;
            setSound(!sound);
          }}
          className="bg-canvas px-4 py-2.5 text-xs font-semibold text-petrol transition-colors hover:bg-aqua focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
        >
          {sound ? 'Turn the sound off' : 'Turn the sound on'}
        </button>
        <button
          type="button"
          onClick={finish}
          className="bg-canvas px-4 py-2.5 text-xs font-semibold text-petrol transition-colors hover:bg-aqua focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
        >
          Skip
        </button>
      </div>
    </div>
  );
}
