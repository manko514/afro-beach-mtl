/**
 * How many days until the event, counted in Accra.
 *
 * The countdown is a date difference, not a duration: a visitor in Montreal
 * at 9pm on the 8th and a visitor in Accra at 2am on the 9th are looking at
 * different numbers, and the one that matters is Accra's, because that is
 * where the event is. So both ends are reduced to a calendar day in
 * `Africa/Accra` and subtracted. Ghana does not observe daylight saving and
 * has been on GMT+0 throughout, but doing it this way costs nothing and would
 * survive a change.
 */
export const EVENT_TIMEZONE = 'Africa/Accra';

/** 25 December 2026. Month is 1-based here, unlike Date. */
export const EVENT_DAY = { year: 2026, month: 12, day: 25 } as const;

const DAY_MS = 86_400_000;

const formatter = new Intl.DateTimeFormat('en-GB', {
  timeZone: EVENT_TIMEZONE,
  year: 'numeric',
  month: 'numeric',
  day: 'numeric',
});

/** The calendar date in Accra at the given instant. */
export function accraDate(now: Date = new Date()): { year: number; month: number; day: number } {
  const parts = formatter.formatToParts(now);
  const read = (type: 'year' | 'month' | 'day') =>
    Number(parts.find((part) => part.type === type)?.value);
  return { year: read('year'), month: read('month'), day: read('day') };
}

/**
 * Days remaining. Zero on the day itself and **negative afterwards**.
 *
 * The negative half matters. The brief's own sketch clamped at zero with
 * `Math.max(0, …)`, which reads correctly right up to the event and then says
 * "TODAY IS THE DAY" every day for the rest of time — and the same brief asks
 * for the slide to be retired after the 25th. A clamped count cannot tell the
 * 25th from the 26th, so nothing is clamped here and the callers decide.
 */
export function daysUntilEvent(now: Date = new Date()): number {
  const today = accraDate(now);
  const from = Date.UTC(today.year, today.month - 1, today.day);
  const to = Date.UTC(EVENT_DAY.year, EVENT_DAY.month - 1, EVENT_DAY.day);
  return Math.round((to - from) / DAY_MS);
}

export type CountdownCopy = {
  /** The big number, or null on the day itself. */
  number: string | null;
  /** The line beneath it. */
  label: string;
};

/**
 * What the artwork should say. Null once the event has passed, which is the
 * signal to drop the slide rather than to print something.
 */
export function countdownCopy(days: number): CountdownCopy | null {
  if (days < 0) return null;
  if (days === 0) return { number: null, label: 'TODAY IS THE DAY!' };
  if (days === 1) return { number: '1', label: 'DAY TO GO' };
  return { number: String(days), label: 'DAYS TO GO' };
}

const wallClock = new Intl.DateTimeFormat('en-GB', {
  timeZone: EVENT_TIMEZONE,
  hour12: false,
  year: 'numeric',
  month: 'numeric',
  day: 'numeric',
  hour: 'numeric',
  minute: 'numeric',
  second: 'numeric',
});

/**
 * Milliseconds until the next midnight in Accra, so a page left open rolls
 * over on time rather than up to a polling interval late.
 *
 * Worked out from the wall clock Accra is showing, not from an assumed
 * offset: read the hour, minute and second there and subtract them from a
 * whole day. Ghana has been on GMT+0 throughout and does not observe daylight
 * saving, so the arithmetic would survive either way, but this costs nothing
 * and does not bake the assumption in.
 */
export function msUntilAccraMidnight(now: Date = new Date()): number {
  const parts = wallClock.formatToParts(now);
  const read = (type: 'hour' | 'minute' | 'second') =>
    Number(parts.find((part) => part.type === type)?.value ?? 0);
  // Accra can report hour 24 for midnight itself under hour12: false.
  const hour = read('hour') % 24;
  const elapsed = (hour * 3600 + read('minute') * 60 + read('second')) * 1000;
  return Math.max(1_000, DAY_MS - elapsed);
}

/**
 * The alt text for the slide, which has to say the number it is showing.
 *
 * It lives here rather than beside the component because the page builds its
 * slide list on the server, and a function exported from a 'use client'
 * module cannot be called there — only rendered.
 */
export function countdownAlt(days: number): string {
  const copy = countdownCopy(days);
  const lead = copy?.number
    ? `Afro Beach MTL Africa: ${copy.number} ${copy.label.toLowerCase()}.`
    : 'Afro Beach MTL Africa: today is the day.';
  return `${lead} 25 December 2026 at Alora Beach, Accra, Ghana. Dial *714*11*90# or visit afrobeachgh.com for tickets.`;
}
