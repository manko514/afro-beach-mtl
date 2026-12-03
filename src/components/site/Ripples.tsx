/**
 * The festival's grooves: concentric rings that read as a record and as water
 * at the same time.
 *
 * One drawing, used in every place the site wants a quiet piece of brand
 * behind the type — the Destination panel, the festival guide, and the bands
 * either side of a portrait flyer in the hero. Keeping it here means the
 * weights, the drift and the opacity are the same everywhere rather than
 * three near-misses.
 *
 * It is always decorative: `aria-hidden`, never interactive, and always
 * behind the content, so it can never take a word off the page. The drift is
 * defined in globals.css as `.abm-ripple`, runs over 22 seconds, and stops
 * for a visitor who has asked for reduced motion.
 */
export function Ripples({ className = '' }: { className?: string }) {
  return (
    <svg
      aria-hidden
      viewBox="0 0 200 200"
      fill="none"
      stroke="currentColor"
      className={`abm-ripple pointer-events-none absolute -z-10 ${className}`}
    >
      <circle cx="100" cy="100" r="96" strokeWidth="1" />
      <circle cx="100" cy="100" r="78" strokeWidth="7" />
      <circle cx="100" cy="100" r="56" strokeWidth="1" />
      <circle cx="100" cy="100" r="26" strokeWidth="5" />
    </svg>
  );
}
