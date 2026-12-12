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
