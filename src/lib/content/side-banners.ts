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

export const SIDE_BANNERS: SideBannerConfig[] = [
  {
    assetKey: 'ARTIST-BANNER-KWEKU-SMOKE-01',
    // Supplied by the organiser for publication on 2026-12-04.
    artwork: {
      url: '/media/kweku-smoke-banner-2026-12-04.png',
      width: 724,
      height: 2172,
      altText: 'Afro Beach MTL Africa presents Kweku Smoke, headliner performing live, with ticket information and Steelbull Entertainment.',
    },
    name: 'Kweku Smoke',
    role: 'Headliner, performing live',
    slot: 'RIGHT',
    priority: 0,
    destination: 'TICKETS',
  },
  {
    assetKey: 'ARTIST-BANNER-STONEBWOY-01',
    // Supplied by the organiser for the right rail on 2026-12-07. It joins
    // Kweku Smoke in that slot rather than replacing him, so the rail now
    // alternates between the two every eight seconds — which is what the
    // rotation above was built for.
    artwork: {
      url: '/media/stonebwoy-banner-2026-12-07.webp',
      width: 670,
      height: 2000,
      altText:
        'Artist announcement: Stonebwoy, live performance, Ghana. Afro Beach MTL Africa, Friday 25 December 2026 at Alora Beach, Accra, Ghana. Dial *714*11*90# to purchase tickets or visit afrobeachgh.com.',
    },
    name: 'Stonebwoy',
    role: 'Live performance',
    slot: 'RIGHT',
    priority: 1,
    destination: 'TICKETS',
  },
  {
    assetKey: 'ARTIST-BANNER-DJ-DIMPLE-NIPPLE-01',
    // Supplied by the organiser for the left rail on 2026-12-07. Shipped as
    // a file rather than left to the register: the database row behind this
    // key never reached production, which is why the left rail was showing
    // the right rail's banner instead.
    artwork: {
      url: '/media/dj-dimple-nipple-banner-2026-12-07.webp',
      width: 672,
      height: 2000,
      altText:
        'Artist announcement: DJ Dimple Nipple, live DJ set, Nigeria. Afro Beach MTL Africa, Friday 25 December 2026 at Alora Beach, Accra, Ghana. Dial *714*11*90# to purchase tickets or visit afrobeachgh.com.',
    },
    name: 'DJ Dimple Nipple',
    role: 'International guest DJ',
    slot: 'LEFT',
    priority: 0,
    destination: 'TICKETS',
  },
  /*
    The rest of the lineup goes here as its artwork arrives. Each one needs a
    register entry in scripts/seed.ts and an approved 1:3 file; nothing else
    changes.

    { assetKey: 'ARTIST-BANNER-DJ-VYRUSKY-01',        name: 'DJ Vyrusky',        role: 'International DJ', slot: 'LEFT',  priority: 1, destination: 'TICKETS' },
    { assetKey: 'ARTIST-BANNER-DJ-VIPER-01',          name: 'DJ Viper',          role: 'International DJ', slot: 'RIGHT', priority: 1, destination: 'TICKETS' },
    { assetKey: 'ARTIST-BANNER-DJ-MOHTORIOUS-01',     name: 'DJ Mohtorious',     role: 'International DJ', slot: 'LEFT',  priority: 2, destination: 'TICKETS' },
    { assetKey: 'ARTIST-BANNER-DJ-BELLA-WORLDWIDE-01', name: 'DJ Bella Worldwide', role: 'International DJ', slot: 'RIGHT', priority: 2, destination: 'TICKETS' },
  */
];

/** Every asset key the banners refer to, for one query rather than several. */
export const SIDE_BANNER_ASSET_KEYS = SIDE_BANNERS.map((banner) => banner.assetKey);
