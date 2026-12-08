import { describe, expect, it } from 'vitest';
import {
  accraDate,
  countdownCopy,
  daysUntilEvent,
  msUntilAccraMidnight,
} from '@/lib/countdown';
import { ART_H, ART_W, splitNumber } from '@/lib/countdown-art';
import { EXPORT_FORMATS, exportFilename } from '@/lib/countdown-canvas';

/** An instant, written in UTC, so each case says exactly what it means. */
const at = (iso: string) => new Date(iso);

describe('countdown', () => {
  it('counts the days the brief asks for', () => {
    expect(daysUntilEvent(at('2026-12-08T12:00:00Z'))).toBe(17);
    expect(daysUntilEvent(at('2026-12-09T12:00:00Z'))).toBe(16);
    expect(daysUntilEvent(at('2026-12-10T12:00:00Z'))).toBe(15);
    expect(daysUntilEvent(at('2026-12-24T12:00:00Z'))).toBe(1);
    expect(daysUntilEvent(at('2026-12-25T12:00:00Z'))).toBe(0);
  });

  it('counts in Accra, not where the visitor happens to be', () => {
    // 9pm on the 8th in Montreal is 2am on the 9th in Accra, and Accra is
    // what the flyer is counting. Both of these are the same instant.
    expect(daysUntilEvent(at('2026-12-09T02:00:00Z'))).toBe(16);
    expect(accraDate(at('2026-12-09T02:00:00Z'))).toEqual({ year: 2026, month: 12, day: 9 });
    // And one second before Accra midnight it is still the 8th there.
    expect(daysUntilEvent(at('2026-12-08T23:59:59Z'))).toBe(17);
  });

  it('goes negative after the event rather than sticking at zero', () => {
    // The brief's sketch clamped with Math.max(0, …), which would have said
    // "TODAY IS THE DAY" on Boxing Day and every day after it.
    expect(daysUntilEvent(at('2026-12-26T12:00:00Z'))).toBe(-1);
    expect(daysUntilEvent(at('2027-01-05T12:00:00Z'))).toBe(-11);
  });

  it('says the right thing on each of the days that read differently', () => {
    expect(countdownCopy(17)).toEqual({ number: '17', label: 'DAYS TO GO' });
    expect(countdownCopy(2)).toEqual({ number: '2', label: 'DAYS TO GO' });
    expect(countdownCopy(1)).toEqual({ number: '1', label: 'DAY TO GO' });
    expect(countdownCopy(0)).toEqual({ number: null, label: 'TODAY IS THE DAY!' });
  });

  it('retires the slide once the event has passed', () => {
    expect(countdownCopy(-1)).toBeNull();
    expect(countdownCopy(daysUntilEvent(at('2026-12-26T00:30:00Z')))).toBeNull();
  });

  it('wakes at Accra midnight rather than a fixed interval later', () => {
    const hour = 3_600_000;
    expect(msUntilAccraMidnight(at('2026-12-08T23:00:00Z'))).toBe(hour);
    expect(msUntilAccraMidnight(at('2026-12-08T12:00:00Z'))).toBe(12 * hour);
    // Never zero, so a timer scheduled on it cannot spin.
    expect(msUntilAccraMidnight(at('2026-12-08T23:59:59.500Z'))).toBeGreaterThan(0);
  });
});

describe('flyer exports', () => {
  it('names a file after what it actually says', () => {
    const square = EXPORT_FORMATS.find((format) => format.id === 'ig-square')!;
    expect(exportFilename(17, '2026-12-08', square)).toBe(
      'countdown-17-days-to-go-2026-12-08-ig-square.png',
    );
    // The singular has to survive into the filename too, or the 24th's file
    // is indistinguishable from any other.
    expect(exportFilename(1, '2026-12-24', square)).toBe(
      'countdown-1-day-to-go-2026-12-24-ig-square.png',
    );
    expect(exportFilename(0, '2026-12-25', square)).toBe(
      'countdown-event-day-2026-12-25-ig-square.png',
    );
  });

  it('offers a square that is taller than the artwork, not a crop of it', () => {
    // The dial bar is the flyer's only call to action and it runs nearly the
    // full width, so a 1:1 centre crop would cut its ends off. The square
    // must therefore be taller than the artwork scaled to its width.
    const square = EXPORT_FORMATS.find((format) => format.id === 'ig-square')!;
    expect(square.height).toBeGreaterThan((square.width / ART_W) * ART_H);

    // The landscape slot is wider than 16:9, so there it is a crop — of sky
    // above the logo and sand below the bar, where there is nothing.
    const landscape = EXPORT_FORMATS.find((format) => format.id === 'ig-landscape')!;
    expect(landscape.height).toBeLessThan((landscape.width / ART_W) * ART_H);
  });

  it('splits the number the way the artwork did', () => {
    expect(splitNumber('20')).toEqual({ teal: '2', cream: '0' });
    expect(splitNumber('17')).toEqual({ teal: '1', cream: '7' });
    // A single digit is simply cream; there is no teal part to orphan.
    expect(splitNumber('9')).toEqual({ teal: '', cream: '9' });
  });
});
