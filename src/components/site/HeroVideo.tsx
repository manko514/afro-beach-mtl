'use client';

import { useEffect, useRef, useState } from 'react';

/**
 * The organisers' trailer, filling the top of the page.
 *
 * It starts on its own, which browsers only allow with the sound off, so the
 * first control is an unmute rather than a play. A visitor who has asked
 * their system for reduced motion gets the still frame and a button instead:
 * autoplay is exactly the continuous motion that preference exists to stop.
 *
 * **Two files, one for each shape of screen.** The reel the organisers shot
 * is 478px wide and upright, which is right for a phone and wrong for a
 * desktop: filling a landscape hero with it means enlarging it past its own
 * resolution and cropping two thirds of the frame away. So a landscape
 * master, when there is one, is used from 768px up and the upright reel
 * stays on phones, which is how the footage was framed in the first place.
 *
 * With no landscape file the component behaves exactly as before, so the
 * hero does not wait on it.
 */
export function HeroVideo({
  src,
  srcWide,
  poster,
  posterWide,
  label,
}: {
  src: string;
  /** A landscape cut, used from 768px up. Omit until there is one. */
  srcWide?: string;
  poster: string;
  posterWide?: string;
  label: string;
}) {
  const video = useRef<HTMLVideoElement>(null);
  const [reduced, setReduced] = useState(false);
  const [started, setStarted] = useState(false);
  const [muted, setMuted] = useState(true);
  // Which poster to show. Resolved after mount so the server and the first
  // paint agree on one of them rather than disagreeing about the window.
  const [wide, setWide] = useState(false);

  useEffect(() => {
    setReduced(window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    setWide(window.matchMedia('(min-width: 768px)').matches);
  }, []);

  return (
    <div className="relative h-[clamp(26rem,72vh,44rem)] w-full overflow-hidden bg-petrol">
      <video
        ref={video}
        className="h-full w-full object-cover"
        poster={wide && posterWide ? posterWide : poster}
        preload={reduced ? 'none' : 'auto'}
        autoPlay={!reduced}
        loop
        muted={muted}
        playsInline
        onPlay={() => setStarted(true)}
      >
        {/* Order matters: the browser takes the first source whose media
            query matches, so the landscape cut has to come first. */}
        {srcWide ? <source src={srcWide} media="(min-width: 768px)" type="video/mp4" /> : null}
        <source src={src} type="video/mp4" />
      </video>

      {/* One control, bottom right, out of the way of the artwork's own
          wording. It says what pressing it will do, not what the state is. */}
      {started ? (
        <button
          type="button"
          onClick={() => {
            const element = video.current;
            if (!element) return;
            element.muted = !element.muted;
            setMuted(element.muted);
          }}
          className="absolute bottom-4 right-4 flex items-center gap-2 bg-canvas px-4 py-2.5 text-xs font-semibold text-petrol transition-colors hover:bg-aqua focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
        >
          {muted ? 'Turn the sound on' : 'Turn the sound off'}
        </button>
      ) : (
        <button
          type="button"
          aria-label={label}
          onClick={() => {
            setStarted(true);
            void video.current?.play();
          }}
          className="group absolute inset-0 flex items-end justify-center p-8 focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-white"
        >
          <span className="flex items-center gap-3 bg-canvas px-5 py-3 text-sm font-semibold text-petrol transition-colors group-hover:bg-aqua">
            <svg viewBox="0 0 16 16" aria-hidden className="h-3.5 w-3.5" fill="currentColor">
              <path d="M3 1.5v13l11-6.5z" />
            </svg>
            Watch the trailer
          </span>
        </button>
      )}
    </div>
  );
}
