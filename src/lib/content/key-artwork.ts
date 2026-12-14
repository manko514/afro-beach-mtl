import type { PublicAsset } from './public-event';

/**
 * The hero key artwork, as a file rather than a database row.
 *
 * Same reason as artist-posters.ts and side-banners.ts: a deploy ships the
 * application, not the database, so replacing the artwork by editing the
 * MediaAsset row would never reach the live site without a production
 * credential. AGENTS.md records four deploys lost to exactly that.
 *
 * WHAT THIS REPLACES. The row holds the organisers' own key artwork, a neon
 * pink and cyan banner naming Ogee The MC as host. It is the only piece of the
 * campaign drawn in that palette — everything else, the posters, the booths
 * flyer and the artist rails, is the dark green and gold of the Detty December
 * Special Edition. The owner saw it on the live site on 13 December 2026 and
 * asked for it to be removed or redrawn in the approved design, and chose
 * redrawn.
 *
 * WHAT IT IS. Assembled by scripts/dev/make-ogee-banner.py from the approved
 * poster supplied on 8 December 2026 and from nothing else, so every mark on
 * it is one the organisers have already signed off: the Afro Beach lockup, the
 * DETTY DECEMBER badge, the date and venue, the dial bar, the reservations
 * pill and the sponsor row are lifted whole, and Ogee is cut from the same
 * sheet. Only HOSTED BY and OGEE THE MC are set, in Segoe UI Black Italic,
 * because on the poster they lie across his chest and cannot be lifted.
 *
 * So the ARRANGEMENT is mine and the PARTS are theirs. That makes it a stand-in
 * of the same kind as the rebuilt festival poster beside it in this carousel,
 * not a finished piece of design: replace it outright when their designer
 * sends a real 16:9 banner, and delete this file when they do.
 */
export const KEY_ARTWORK_OVERRIDE: PublicAsset = {
  key: 'EVENT-KEY-ARTWORK-01',
  // 'LOGO' is what the EVENT-KEY-ARTWORK-01 row carries in scripts/seed.ts.
  // PublicAsset types this as a plain string, so a wrong value would not have
  // been caught by the compiler; it is copied from the row deliberately.
  category: 'LOGO',
  url: '/media/ogee-banner-green-1672x941-2026-12-13.webp',
  // 1672 x 941 — the carousel stage exactly, so it fills it with no crop.
  width: 1672,
  height: 941,
  altText:
    'Afro Beach MTL Africa, Detty December Special Edition. Hosted by Ogee The MC, from Ghana. ' +
    'Friday 25 December 2026 at Alora Beach Resort, Accra, Ghana. ' +
    'Dial *714*11*90# to purchase tickets, or visit afrobeachgh.com. ' +
    'For table reservations: +233 24 852 7464, or WhatsApp +1 (514) 566 6486.',
  credit: null,
  requiredSpec:
    'Rebuilt in the approved green-and-gold design from the poster of 8 December 2026. ' +
    'Replace with the designer\u2019s own 16:9 banner when one is supplied.',
  status: 'APPROVED',
  // Drawn to the stage, so there is nothing to crop and nothing to favour.
  focalX: 50,
  focalY: 50,
};
