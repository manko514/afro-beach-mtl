'use client';

import { useRef, useState } from 'react';

/**
 * The organisers' trailer, at the top of the page.
 *
 * It does not play by itself. The file is nine and a half megabytes and a
 * good share of this audience is on a phone in Accra, so `preload="none"`
 * means nothing is fetched until somebody asks for it — and an autoplaying
 * video is the sort of continuous motion the design brief rules out. What
 * loads with the page is a still frame of 38KB.
 *
 * Once it is playing it keeps the browser's own controls, which are the ones
 * a visitor already knows how to use and the ones a screen reader and a
 * keyboard already understand.
 */
export function HeroVideo({
  src,
  poster,
  label,
}: {
  src: string;
  poster: string;
  label: string;
}) {
  const video = useRef<HTMLVideoElement>(null);
  const [started, setStarted] = useState(false);

  return (
    <div className="relative mx-auto aspect-[9/16] w-full max-w-[19rem] overflow-hidden bg-petrol">
      <video
        ref={video}
        className="h-full w-full object-cover"
        poster={poster}
        preload="none"
        playsInline
        controls={started}
        onPlay={() => setStarted(true)}
        onEnded={() => setStarted(false)}
      >
        <source src={src} type="video/mp4" />
      </video>

      {started ? null : (
        <button
          type="button"
          aria-label={label}
          onClick={() => {
            setStarted(true);
            void video.current?.play();
          }}
          className="group absolute inset-0 flex items-end justify-center p-6 focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-white"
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
