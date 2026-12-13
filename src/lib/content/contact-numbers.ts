/**
 * The reservation numbers, as files rather than database rows.
 *
 * Same reason as artist-posters.ts and package-photos.ts: a deploy ships the
 * application, not the database, so a number that exists only as a column on
 * the Event row will never reach the live site without someone holding the
 * production credential. These are on the flyer in circulation, so they have
 * to be on the page.
 *
 * Set an entry to null to fall back to whatever the database holds.
 */
export const CONTACT_NUMBERS = {
  /**
   * WhatsApp is the Ghana line. It is the same number as the support phone,
   * which is deliberate — the flyer prints one Ghanaian number and people
   * will try it on WhatsApp whether or not we link it.
   */
  whatsapp: '+233 24 852 7464' as string | null,

  /**
   * Reservations from Canada. The flyer's second number, and the one a
   * Montreal guest can actually ring without an international call; the site
   * carried only the Accra number until now, on a bill sold as Montreal x
   * Accra.
   */
  canadaReservations: '+1 (514) 566 6486' as string | null,
};

/** Strips a displayed number to the digits a tel: or wa.me link needs. */
export function dialable(display: string): string {
  return display.replace(/\D/g, '');
}

/**
 * Whether any contact detail on the page is still a stand-in.
 *
 * The footer used to carry a flat "contact details and policies above are
 * placeholders" line. Once the real numbers went in, that line sat directly
 * beneath them and undercut them — a guest who reads that the number is a
 * placeholder has no reason to ring it.
 *
 * It is a test rather than a constant because the email and phone come from
 * the Event row, not from this file, so a reseed can quietly put
 * `tickets@example.invalid` back. If that happens the warning must return on
 * its own; nobody will be watching the footer.
 *
 * Blocker 7 of docs/PRODUCTION-READINESS.md names the seeded stand-ins.
 */
export function hasPlaceholderContact(contact: {
  supportEmail: string;
  supportPhone: string;
  whatsappNumber?: string | null;
  instagramUrl?: string | null;
}): boolean {
  const digitsLookUnset = (value: string | null | undefined): boolean =>
    typeof value === 'string' && /^0+$/.test(dialable(value).replace(/^233|^1/, ''));

  return (
    /example\.(invalid|com)$/i.test(contact.supportEmail) ||
    digitsLookUnset(contact.supportPhone) ||
    digitsLookUnset(contact.whatsappNumber) ||
    // A bare profile-less link to the platform's front page is a stand-in.
    /^https?:\/\/(www\.)?instagram\.com\/?$/i.test(contact.instagramUrl ?? 'none')
  );
}
