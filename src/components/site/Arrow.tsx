/**
 * The diagonal mark that sits on the end of a call to action.
 *
 * It leans a couple of pixels out of the button on hover and on keyboard
 * focus — see `.abm-cta .abm-arrow` in globals.css — so give the button the
 * `abm-cta` class alongside this.
 */
export function Arrow({ className = 'h-3.5 w-3.5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 16 16" aria-hidden className={`abm-arrow ${className}`} fill="none">
      <path d="M4 12 12 4M6 4h6v6" stroke="currentColor" strokeWidth="1.6" strokeLinecap="square" />
    </svg>
  );
}
