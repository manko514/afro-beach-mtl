import { describe, expect, it } from 'vitest';

import { CONTACT_NUMBERS, dialable, hasPlaceholderContact } from '@/lib/content/contact-numbers';

/**
 * The real contact details, as they stand on the live Event row. The footer
 * disclaimer must NOT call these placeholders.
 */
const REAL = {
  supportEmail: 'groupmanko@gmail.com',
  supportPhone: '+233 24 852 7464',
  whatsappNumber: '+233 24 852 7464',
  instagramUrl: null,
};

/** The stand-ins scripts/seed.ts writes, named in readiness blocker 7. */
const SEEDED = {
  supportEmail: 'tickets@example.invalid',
  supportPhone: '+233 00 000 0000',
  whatsappNumber: '+233 00 000 0000',
  instagramUrl: 'https://instagram.com/',
};

describe('dialable', () => {
  it('strips a displayed number to the digits wa.me needs', () => {
    expect(dialable('+233 24 852 7464')).toBe('233248527464');
    expect(dialable('+1 (514) 566 6486')).toBe('15145666486');
  });
});

describe('the shipped reservation numbers', () => {
  // These are printed on a flyer already in circulation. A typo here is a
  // guest ringing a stranger, so the digits are asserted, not just the shape.
  it('dial to the two numbers on the flyer', () => {
    expect(dialable(CONTACT_NUMBERS.whatsapp!)).toBe('233248527464');
    expect(dialable(CONTACT_NUMBERS.canadaReservations!)).toBe('15145666486');
  });
});

describe('hasPlaceholderContact', () => {
  it('is false for the real details, so the footer stops calling them placeholders', () => {
    expect(hasPlaceholderContact(REAL)).toBe(false);
  });

  // Each of these asserts the warning comes back on its own after a reseed.
  // A single "the seeded set is a placeholder" case would pass even if only
  // one of the four checks worked, which is the trap this file exists to avoid.
  it('is true for the whole seeded set', () => {
    expect(hasPlaceholderContact(SEEDED)).toBe(true);
  });

  it('catches an example.invalid support email on its own', () => {
    expect(hasPlaceholderContact({ ...REAL, supportEmail: 'tickets@example.invalid' })).toBe(true);
    expect(hasPlaceholderContact({ ...REAL, supportEmail: 'tickets@example.com' })).toBe(true);
  });

  it('catches an all-zero phone on its own, country code and all', () => {
    expect(hasPlaceholderContact({ ...REAL, supportPhone: '+233 00 000 0000' })).toBe(true);
    expect(hasPlaceholderContact({ ...REAL, supportPhone: '+1 000 000 0000' })).toBe(true);
  });

  it('catches an all-zero WhatsApp number on its own', () => {
    expect(hasPlaceholderContact({ ...REAL, whatsappNumber: '+233 00 000 0000' })).toBe(true);
  });

  it('catches a bare instagram.com link on its own', () => {
    expect(hasPlaceholderContact({ ...REAL, instagramUrl: 'https://instagram.com/' })).toBe(true);
    expect(hasPlaceholderContact({ ...REAL, instagramUrl: 'https://www.instagram.com' })).toBe(true);
  });

  it('accepts a real instagram profile', () => {
    expect(hasPlaceholderContact({ ...REAL, instagramUrl: 'https://instagram.com/afrobeachmtl' })).toBe(
      false,
    );
  });

  it('does not mistake a real number that merely contains zeros', () => {
    expect(hasPlaceholderContact({ ...REAL, supportPhone: '+233 20 100 2000' })).toBe(false);
  });
});
