'use client';

import { useEffect, useRef, useState } from 'react';

/**
 * The event's music, with a control that is always there.
 *
 * **It starts as early as the browser allows.** Audio that begins before a
 * visitor has touched the page is blocked everywhere — Chrome, Safari and
 * Firefox all refuse it, and no amount of code gets around that. So there
 * are two attempts: one on arrival, which succeeds for a returning visitor
 * the browser already trusts, and one on the first press, tap or keystroke
 * anywhere on the page, which is a gesture the browser accepts. In practice
 * the second is indistinguishable from automatic: the music is playing by
 * the time anybody has done anything.
 *
 * The listeners are removed the moment they fire, so this happens once.
 *
 * The choice is remembered for the session, so moving around the site does
 * not restart the track or re-ask the question.
 *
 * The control renders on the server too. It used to wait for mount, which
 * meant the audio element did not exist when the effect ran and the player
 * was never wired up at all: the markup here is static, so there was never
 * anything to defer.
 *
 * The control is permanent rather than appearing only while playing, because
 * a visitor must always be able to stop sound they did not choose — that is
 * WCAG 2.2's audio-control requirement, and it is also just manners.
 */

const CHOICE = 'abm.music';

export function MusicToggle({ src, title }: { src: string; title: string }) {
  const audio = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    const element = audio.current;
    if (!element) return;
    // Before the opt-out check, not after. The volume used to be set only on
    // the path that also tries to start the track, so a visitor who had
    // pressed pause and then pressed play again got the track at full volume
    // — the one person on the page who had already said they wanted less of
    // it. The level belongs to the element, not to the attempt.
    element.volume = 0.45;
    if (window.sessionStorage.getItem(CHOICE) === 'off') return;

    const events = ['pointerdown', 'keydown', 'touchstart'] as const;
    const stopListening = () => {
      for (const event of events) window.removeEventListener(event, start);
    };
    function start() {
      stopListening();
      if (window.sessionStorage.getItem(CHOICE) === 'off') return;
      void element?.play().catch(() => undefined);
    }

    // The straightforward attempt. A refusal is the normal outcome and is
    // not worth reporting; the gesture below picks it up instead.
    void element
      .play()
      .then(stopListening)
      .catch(() => undefined);
    for (const event of events) window.addEventListener(event, start, { once: false });
    return stopListening;
  }, []);

  return (
    // Lifted clear of the phone's fixed ticket bar, which is about 76px tall
    // and otherwise sits on top of this control.
    <div className="fixed bottom-24 left-4 z-30 print:hidden sm:bottom-4">
      {/* Metadata only, not the audio.
          The track is 4MB. With preload="auto" every visitor paid for it on
          arrival whether or not they ever heard a note — on a Ghanaian mobile
          connection that is the single largest thing the page fetches, and
          most of it was wasted on anyone who pressed pause or never pressed
          anything. The browser now fetches the file when play() is called,
          which is either the attempt above or the visitor's own press.
          The cost is a moment of silence before the first note instead of a
          moment of silence while 4MB arrives in the background; the saving is
          every visitor who does not want music. */}
      <audio
        ref={audio}
        src={src}
        loop
        preload="metadata"
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
      />
      <button
        type="button"
        onClick={() => {
          const element = audio.current;
          if (!element) return;
          if (element.paused) {
            window.sessionStorage.setItem(CHOICE, 'on');
            void element.play().catch(() => undefined);
          } else {
            window.sessionStorage.setItem(CHOICE, 'off');
            element.pause();
          }
        }}
        aria-pressed={playing}
        className="abm-music-toggle flex items-center gap-2 border border-petrol bg-canvas px-4 py-2.5 text-xs font-semibold text-petrol shadow-none transition-colors hover:bg-aqua focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-petrol"
      >
        <svg viewBox="0 0 16 16" aria-hidden className="h-3.5 w-3.5" fill="currentColor">
          {playing ? <path d="M4 2h3v12H4zM9 2h3v12H9z" /> : <path d="M3 1.5v13l11-6.5z" />}
        </svg>
        {playing ? 'Pause the music' : 'Play the music'}
        <span className="sr-only">: {title}</span>
      </button>
    </div>
  );
}
