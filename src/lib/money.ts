/**
 * Money.
 *
 * Every amount in this codebase is an integer number of minor units — cents for
 * USD, pesewas for GHS — paired with a currency. No float ever touches a price.
 * `0.1 + 0.2` is the reason.
 */

export type Currency = 'USD' | 'GHS';

const SYMBOL: Record<Currency, string> = { USD: 'US$', GHS: 'GH\u20B5' };
const MINOR_UNITS: Record<Currency, number> = { USD: 2, GHS: 2 };

export function minorToMajor(minor: number, currency: Currency): number {
  return minor / 10 ** MINOR_UNITS[currency];
}

export function majorToMinor(major: number, currency: Currency): number {
  return Math.round(major * 10 ** MINOR_UNITS[currency]);
}

/**
 * Formats for display. Whole amounts lose the decimals, because
 * "US$5,000" reads as a price and "US$5,000.00" reads as an invoice.
 */
export function formatMoney(minor: number, currency: Currency): string {
  const major = minorToMajor(minor, currency);
  const whole = minor % 10 ** MINOR_UNITS[currency] === 0;
  const digits = whole ? 0 : MINOR_UNITS[currency];
  const body = new Intl.NumberFormat('en-US', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(major);
  return `${SYMBOL[currency]}${body}`;
}

export function currencySymbol(currency: Currency): string {
  return SYMBOL[currency];
}

/**
 * Converts using a captured rate.
 *
 * The rate is the number of `quote` units one `base` unit buys. Rounding is
 * half-up on the minor unit, and the result is never negative.
 */
export function convert(minor: number, rate: number): number {
  if (!Number.isFinite(rate) || rate <= 0) throw new Error('A conversion rate must be a positive finite number.');
  return Math.max(0, Math.round(minor * rate));
}

/**
 * Applies a discount and returns the new total, floored at zero.
 * Percentage discounts are in basis points so 12.5% is expressible as 1250.
 */
export function applyDiscount(
  subtotalMinor: number,
  discount: { type: 'PERCENTAGE'; value: number } | { type: 'FIXED_AMOUNT'; value: number },
): { discountMinor: number; totalMinor: number } {
  const raw =
    discount.type === 'PERCENTAGE'
      ? Math.round((subtotalMinor * discount.value) / 10_000)
      : discount.value;
  const discountMinor = Math.min(Math.max(0, raw), subtotalMinor);
  return { discountMinor, totalMinor: subtotalMinor - discountMinor };
}

/** Sums line totals. Throws if the currencies disagree rather than quietly adding apples to oranges. */
export function sumLines(lines: { lineTotalMinor: number; currency: Currency }[]): {
  totalMinor: number;
  currency: Currency;
} {
  if (lines.length === 0) throw new Error('Cannot total an empty order.');
  const currency = lines[0]!.currency;
  let totalMinor = 0;
  for (const line of lines) {
    if (line.currency !== currency) {
      throw new Error(`Mixed currencies in one order: ${currency} and ${line.currency}.`);
    }
    totalMinor += line.lineTotalMinor;
  }
  return { totalMinor, currency };
}
