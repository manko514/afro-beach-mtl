/**
 * The artist promotional banners that stand beside the page.
 *
 * A list rather than markup, so a new artist is a new entry and an uploaded
 * file — never a redesign. Everything the brief asks a banner to carry is a
 * field here: who it is, what they are doing, which side it stands on, the
 * order it appears in, where it sends a visitor who clicks it, and whether the
 * slot rotates between several artists.
 *
 * Each entry names an asset-register key. Nothing is published from this file
 * on its own: the asset has to be uploaded, licensed and approved like every
 * other image on the site, and a slot whose artwork is not approved simply
 * does not appear.
 *
 * Rotation is set to eight seconds. A slot cycles only once it holds more than
 * one approved banner, and a visitor who has asked their system for reduced
 * motion is never rotated.
 */

export type SideBannerSlot = 'LEFT' | 'RIGHT';

/** Where a click on the banner takes the visitor. */
export type SideBannerDestination = 'TICKETS' | 'BOOTHS';

export type SideBannerConfig = {
  /** Asset register key for the 1:3 artwork. */
  assetKey: string;
  name: string;
  /** What they are doing at the event, in the organisers' words. */
  role: string;
  slot: SideBannerSlot;
  /** Lower comes first within a slot. */
  priority: number;
  destination: SideBannerDestination;
  /** Organiser-approved replacement bundled with the release. */
  artwork?: { url: string; width: number; height: number; altText: string };
};

/**
 * Milliseconds between banners in a slot that holds more than one. Null is off.
 *
 * Eight seconds, on the organisers' instruction. A slot holding a single
 * approved banner never rotates and never sets a timer, so this does nothing
 * visible until the rest of the lineup's artwork is uploaded — at which point
 * each rail begins cycling on its own, except for a visitor who has asked
 * their system for reduced motion.
 */
export const SIDE_BANNER_ROTATION: Record<SideBannerSlot, number | null> = {
  LEFT: 8000,
  RIGHT: 8000,
};

/**
 * The artwork itself, declared once per artist.
 *
 * An artist now stands on both rails, so the file, its dimensions and its
 * alternative text would otherwise be written twice and drift apart. The
 * placements below reference these; only the slot and the order differ.
 */
const STONEBWOY = {
  assetKey: 'ARTIST-BANNER-STONEBWOY-01',
  name: 'Stonebwoy',
  role: 'Live performance',
  destination: 'TICKETS',
  // Supplied by the organiser on 2026-12-07.
  artwork: {
    url: '/media/stonebwoy-banner-2026-12-07.webp',
    width: 670,
    height: 2000,
    altText:
      'Artist announcement: Stonebwoy, live performance, Ghana. Afro Beach MTL Africa, Friday 25 December 2026 at Alora Beach, Accra, Ghana. Dial *714*11*90# to purchase tickets or visit afrobeachgh.com.',
  },
} satisfies Omit<SideBannerConfig, 'slot' | 'priority'>;

const DJ_DIMPLE_NIPPLE = {
  assetKey: 'ARTIST-BANNER-DJ-DIMPLE-NIPPLE-01',
  name: 'DJ Dimple Nipple',
  role: 'International guest DJ',
  destination: 'TICKETS',
  // Supplied by the organiser on 2026-12-07. Shipped as a file rather than
  // left to the register: the database row behind this key never reached
  // production, which is why the left rail once showed the right rail's
  // banner instead.
  artwork: {
    url: '/media/dj-dimple-nipple-banner-2026-12-07.webp',
    width: 672,
    height: 2000,
    altText:
      'Artist announcement: DJ Dimple Nipple, live DJ set, Nigeria. Afro Beach MTL Africa, Friday 25 December 2026 at Alora Beach, Accra, Ghana. Dial *714*11*90# to purchase tickets or visit afrobeachgh.com.',
  },
} satisfies Omit<SideBannerConfig, 'slot' | 'priority'>;

/**
 * Both artists on both rails, in opposite order.
 *
 * On the organisers' instruction of 2026-12-07: Kweku Smoke came off the bill
 * altogether and the two artists that remain share both rails. The order is
 * deliberately
 * mirrored — the right rail opens on Stonebwoy, the left on DJ Dimple Nipple —
 * so the two rails are never showing the same artist at the same moment. Both
 * rotate on the same eight-second timer and both start at the first entry, so
 * that opposition holds for as long as the page is open rather than drifting.
 *
 * Stonebwoy took the headline slot. His rail artwork is the only photograph
 * of him the organisers have supplied, which is why the lineup card shows a
 * silhouette drawn from it rather than a flyer of its own.
 */
export const SIDE_BANNERS: SideBannerConfig[] = [
  { ...STONEBWOY, slot: 'RIGHT', priority: 0 },
  { ...DJ_DIMPLE_NIPPLE, slot: 'LEFT', priority: 0 },
  { ...DJ_DIMPLE_NIPPLE, slot: 'RIGHT', priority: 1 },
  { ...STONEBWOY, slot: 'LEFT', priority: 1 },
  /*
    The rest of the lineup goes here as its artwork arrives. Each one needs a
    register entry in scripts/seed.ts and an approved 1:3 file; nothing else
    changes.

    { assetKey: 'ARTIST-BANNER-DJ-VYRUSKY-01',         name: 'DJ Vyrusky',         role: 'International DJ', slot: 'LEFT',  priority: 2, destination: 'TICKETS' },
    { assetKey: 'ARTIST-BANNER-DJ-BELLA-WORLDWIDE-01', name: 'DJ Bella Worldwide', role: 'International DJ', slot: 'RIGHT', priority: 2, destination: 'TICKETS' },
  */
];

/**
 * Every asset key the banners refer to, for one query rather than several.
 *
 * Deduplicated: an artist standing on both rails is two placements but one
 * register entry, and asking the database for the same key twice is noise.
 */
export const SIDE_BANNER_ASSET_KEYS = [...new Set(SIDE_BANNERS.map((banner) => banner.assetKey))];
