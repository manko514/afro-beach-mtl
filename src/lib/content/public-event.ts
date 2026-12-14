import { ARTIST_OVERRIDES } from './artist-overrides';
import { ARTIST_POSTERS } from './artist-posters';
import { CONTACT_NUMBERS } from './contact-numbers';
import { KEY_ARTWORK_OVERRIDE } from './key-artwork';
import { PACKAGE_COPY } from './package-copy';
import { cache } from 'react';
import {
  SIDE_BANNERS,
  SIDE_BANNER_ASSET_KEYS,
  type SideBannerDestination,
  type SideBannerSlot,
} from './side-banners';
import { getPrisma } from '@/lib/db/client';
import type { Currency } from '@/lib/money';

/**
 * Everything the public page needs, in one query, shaped for the client.
 *
 * Prisma rows are not sent to client components as they come: Decimal and Date
 * do not survive serialisation intact, and a row carries internal fields that
 * have no business in the browser. So this maps to a plain view model and the
 * components take that.
 *
 * `cache` dedupes within a single render pass — the page and the metadata
 * export both ask for the event and only one query runs.
 */

export type PublicSideBanner = {
  assetKey: string;
  name: string;
  role: string;
  slot: SideBannerSlot;
  destination: SideBannerDestination;
  asset: PublicAsset;
};

export type PublicAsset = {
  key: string;
  category: string;
  status: 'REQUIRED' | 'SUPPLIED' | 'APPROVED';
  requiredSpec: string;
  url: string | null;
  width: number | null;
  height: number | null;
  altText: string | null;
  credit: string | null;
  focalX: number;
  focalY: number;
};

export type PublicPackage = {
  id: string;
  slug: string;
  name: string;
  subtitle: string;
  description: string;
  priceUsdMinor: number;
  priceGhsMinor: number;
  minGuests: number;
  maxGuests: number;
  bottleCount: number;
  seatingNote: string | null;
  admissionNote: string | null;
  provisional: boolean;
  photo: PublicAsset | null;
  bottles: { name: string; category: string; quantity: number; photo: PublicAsset | null }[];
  inclusions: { label: string; kind: string }[];
  upgrades: {
    id: string;
    name: string;
    description: string | null;
    priceUsdMinor: number;
    priceGhsMinor: number;
    maxQuantity: number;
  }[];
  /** Booths of this package that nobody currently holds or owns. */
  availableBooths: number;
  totalBooths: number;
};

export type PublicTicket = {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  priceUsdMinor: number | null;
  priceGhsMinor: number | null;
  benefits: string[];
  maxPerOrder: number;
  remaining: number | null;
  onSale: boolean;
  soldOut: boolean;
  /** Why it is not on sale, in words a customer can act on. */
  unavailableReason: string | null;
  provisional: boolean;
};

export type PublicArtist = {
  id: string;
  name: string;
  role: 'HEADLINE_PERFORMANCE' | 'HOST' | 'DJ';
  roleLabel: string;
  biography: string | null;
  instagram: string | null;
  spotify: string | null;
  website: string | null;
  photo: PublicAsset | null;
};

export type PublicBooth = {
  id: string;
  code: string;
  section: string;
  packageId: string | null;
  packageName: string | null;
  capacity: number;
  x: number;
  y: number;
  width: number;
  height: number;
  isAccessible: boolean;
  state: 'AVAILABLE' | 'HELD' | 'RESERVED' | 'UNAVAILABLE';
  provisional: boolean;
};

export type PublicZone = {
  id: string;
  kind: string;
  label: string;
  x: number;
  y: number;
  width: number;
  height: number;
};

export type PublicPaymentMethod = {
  channel: 'CARD' | 'MOBILE_MONEY' | 'BANK_TRANSFER';
  label: string;
  summary: string;
};

export type PublicEvent = {
  id: string;
  slug: string;
  name: string;
  tagline: string;
  startsAt: string;
  endsAt: string;
  doorsOpenAt: string | null;
  salesMode: 'SANDBOX' | 'LIVE';
  settlementCurrency: Currency;
  venueName: string;
  venueAddress: string;
  venueCity: string;
  venueCountry: string;
  venueWebsite: string | null;
  venueMapUrl: string | null;
  minimumAge: number;
  supportEmail: string;
  supportPhone: string;
  whatsappNumber: string | null;
  /** The flyer's second reservation line, for guests calling from Canada. */
  canadaReservationsPhone: string | null;
  instagramUrl: string | null;
  holdMinutes: number;
  heroAsset: PublicAsset | null;
  /**
   * The organisers' own key artwork, once it has been approved: the flyer,
   * shown whole on its own slide at the top of the page. Null when it has
   * not been supplied, or when it is already the hero asset itself.
   */
  keyArtwork: PublicAsset | null;
  /**
   * The artist promotional banners, in the order they should appear, with
   * their artwork resolved. Only approved artwork is included, so a slot
   * whose banner has not been supplied simply does not render.
   */
  sideBanners: PublicSideBanner[];
  floorPlanAsset: PublicAsset | null;
  /** The plan drawing, only once it is cleared for publication. */
  floorPlanUrl: string | null;
  /** Width / height of that drawing, so the plan container matches it. */
  floorPlanAspect: number | null;
  logo: PublicAsset | null;
  logoReversed: PublicAsset | null;
  packages: PublicPackage[];
  tickets: PublicTicket[];
  artists: PublicArtist[];
  booths: PublicBooth[];
  zones: PublicZone[];
  gallery: { caption: string | null; asset: PublicAsset }[];
  faqs: { id: string; topic: string; question: string; answer: string }[];
  paymentMethods: PublicPaymentMethod[];
  policies: { slug: string; title: string }[];
  sponsors: { name: string; url: string | null; logo: PublicAsset | null }[];
  /**
   * Where a visitor buys a ticket, when tickets are sold somewhere else.
   *
   * Taken from the card payment instruction's external URL, which is the
   * one place the organisers record where card payments happen. While it
   * is empty, nothing on the page offers a ticket for sale: a button that
   * goes nowhere is worse than one that admits sales have not opened.
   */
  ticketsUrl: string | null;
  /**
   * The USSD string a Ghanaian buyer dials, lifted from the approved
   * mobile money instruction rather than written into the page a second
   * time. Null while the organisers have not supplied one.
   */
  ussdCode: string | null;
  /** GHS per USD, as captured. Display only — the charge is in one currency. */
  usdToGhs: number | null;
};

/**
 * What to include wherever an asset is loaded.
 *
 * Only the file's metadata — never its `data` column. Including the bytes
 * would pull every photograph on the page into memory on every render, which
 * is the one way storing images in Postgres can go badly wrong.
 */
export const ASSET_INCLUDE = {
  file: { select: { checksum: true, width: true, height: true } },
} as const;

type AssetRow = {
  key: string;
  category: string;
  status: string;
  requiredSpec: string;
  url: string | null;
  width: number | null;
  height: number | null;
  altText: string | null;
  credit: string | null;
  focalX: number;
  focalY: number;
  file?: { checksum: string; width: number | null; height: number | null } | null;
};

function toAsset(asset: AssetRow | null): PublicAsset | null {
  if (!asset) return null;
  // An uploaded file wins over an external URL. The checksum in the path is
  // what makes the response safe to cache for a year.
  const url = asset.file
    ? `/media/${encodeURIComponent(asset.key)}/${asset.file.checksum}`
    : asset.url;
  return {
    key: asset.key,
    category: asset.category,
    status: asset.status as PublicAsset['status'],
    requiredSpec: asset.requiredSpec,
    url,
    width: asset.file?.width ?? asset.width,
    height: asset.file?.height ?? asset.height,
    altText: asset.altText,
    credit: asset.credit,
    focalX: asset.focalX,
    focalY: asset.focalY,
  };
}

export const EVENT_SLUG = process.env.EVENT_SLUG ?? 'afro-beach-mtl-africa-2026';

/** The register key of the organisers' own promotional artwork. */
export const KEY_ARTWORK_KEY = 'EVENT-KEY-ARTWORK-01';

export const getPublicEvent = cache(async (): Promise<PublicEvent | null> => {
  const db = getPrisma();
  const now = new Date();

  // Loaded by key rather than from a column on Event: the artwork is one
  // entry in the asset register like any other, and only an approved entry
  // is ever served publicly.
  // One query for every banner the configuration refers to. Unapproved
  // artwork is left out here rather than filtered in the component, so a
  // banner can never be published before it has been cleared.
  const bannerRows = await db.mediaAsset.findMany({
    where: { key: { in: SIDE_BANNER_ASSET_KEYS }, status: 'APPROVED' },
    include: ASSET_INCLUDE,
  });
  const bannersByKey = new Map(bannerRows.map((row) => [row.key, row]));

  const keyArtworkRow = await db.mediaAsset.findFirst({
    where: { key: KEY_ARTWORK_KEY, status: 'APPROVED' },
    include: ASSET_INCLUDE,
  });

  const event = await db.event.findUnique({
    where: { slug: EVENT_SLUG },
    include: {
      heroAsset: { include: ASSET_INCLUDE },
      floorPlanAsset: { include: ASSET_INCLUDE },
      artists: {
        where: { isPublished: true },
        orderBy: { sortOrder: 'asc' },
        include: { photo: { include: ASSET_INCLUDE } },
      },
      packages: {
        where: { isPublished: true },
        orderBy: { sortOrder: 'asc' },
        include: {
          photo: { include: ASSET_INCLUDE },
          bottles: {
            orderBy: { sortOrder: 'asc' },
            include: { bottle: { include: { photo: { include: ASSET_INCLUDE } } } },
          },
          inclusions: { orderBy: { sortOrder: 'asc' } },
          upgrades: { where: { isActive: true, approval: 'APPROVED' }, orderBy: { sortOrder: 'asc' } },
        },
      },
      tickets: { where: { isPublished: true }, orderBy: { sortOrder: 'asc' } },
      booths: { orderBy: { code: 'asc' }, include: { package: { select: { id: true, name: true, slug: true } } } },
      zones: { orderBy: { sortOrder: 'asc' } },
      faqs: { where: { isPublished: true }, orderBy: { sortOrder: 'asc' } },
      instructions: { where: { isActive: true }, orderBy: { sortOrder: 'asc' } },
      policies: { orderBy: { title: 'asc' } },
      sponsors: { orderBy: { sortOrder: 'asc' }, include: { logo: { include: ASSET_INCLUDE } } },
      fxRates: { where: { base: 'USD', quote: 'GHS' }, orderBy: { capturedAt: 'desc' }, take: 1 },
    },
  });
  if (!event || event.status === 'ARCHIVED') return null;

  // Live reservations. An expired hold is not live, whatever its row still
  // says — the sweeper releases it, but a customer must never be shown a booth
  // as taken because a sweep has not run yet.
  const liveReservations = await db.boothReservation.findMany({
    where: {
      status: { in: ['HELD', 'CONFIRMED'] },
      booth: { eventId: event.id },
      OR: [{ status: 'CONFIRMED' }, { status: 'HELD', heldUntil: { gt: now } }],
    },
    select: { boothId: true, status: true },
  });
  const reservedBy = new Map(liveReservations.map((row) => [row.boothId, row.status]));

  const [logo, logoReversed, gallery] = await Promise.all([
    db.mediaAsset.findUnique({ where: { key: 'BRAND-LOGO-PRIMARY' }, include: ASSET_INCLUDE }),
    db.mediaAsset.findUnique({ where: { key: 'BRAND-LOGO-REVERSED' }, include: ASSET_INCLUDE }),
    db.venueGalleryItem.findMany({
      orderBy: { sortOrder: 'asc' },
      include: { asset: { include: ASSET_INCLUDE } },
    }),
  ]);

  const booths: PublicBooth[] = event.booths.map((booth) => {
    const held = reservedBy.get(booth.id);
    const state: PublicBooth['state'] = !booth.isSellable
      ? 'UNAVAILABLE'
      : held === 'CONFIRMED'
        ? 'RESERVED'
        : held === 'HELD'
          ? 'HELD'
          : 'AVAILABLE';
    return {
      id: booth.id,
      code: booth.code,
      section: booth.section,
      packageId: booth.packageId,
      // Through the same override as the card above it. A booth on the floor
      // plan labelled with the package's old name would contradict the card
      // a visitor just read, and the plan is how they pick one.
      packageName: booth.package
        ? PACKAGE_COPY[booth.package.slug]?.name ?? booth.package.name
        : null,
      capacity: booth.capacity,
      x: booth.x,
      y: booth.y,
      width: booth.width,
      height: booth.height,
      isAccessible: booth.isAccessible,
      state,
      provisional: booth.approval !== 'APPROVED',
    };
  });

  const packages: PublicPackage[] = event.packages.map((pkg) => {
    const own = booths.filter((booth) => booth.packageId === pkg.id);
    return {
      id: pkg.id,
      slug: pkg.slug,
      // The flyer renames packages faster than the rows do, and the rows are
      // the organisers' to edit. Wording only: the price, the capacity and
      // the bottle count beneath are read straight from the row, because a
      // figure a file could change is a figure nobody can trust.
      name: PACKAGE_COPY[pkg.slug]?.name ?? pkg.name,
      subtitle: PACKAGE_COPY[pkg.slug]?.subtitle ?? pkg.subtitle,
      description: pkg.description,
      priceUsdMinor: pkg.priceUsdMinor,
      priceGhsMinor: pkg.priceGhsMinor,
      minGuests: pkg.minGuests,
      maxGuests: pkg.maxGuests,
      bottleCount: pkg.bottleCount,
      seatingNote: pkg.seatingNote,
      admissionNote: pkg.admissionNote,
      provisional: pkg.approval !== 'APPROVED',
      photo: toAsset(pkg.photo),
      bottles: pkg.bottles.map((entry) => ({
        name: entry.bottle.name,
        category: entry.bottle.category,
        quantity: entry.quantity,
        photo: toAsset(entry.bottle.photo),
      })),
      inclusions: pkg.inclusions.map((inclusion) => ({ label: inclusion.label, kind: inclusion.kind })),
      upgrades: pkg.upgrades.map((upgrade) => ({
        id: upgrade.id,
        name: upgrade.name,
        description: upgrade.description,
        priceUsdMinor: upgrade.priceUsdMinor,
        priceGhsMinor: upgrade.priceGhsMinor,
        maxQuantity: upgrade.maxQuantity,
      })),
      availableBooths: own.filter((booth) => booth.state === 'AVAILABLE').length,
      totalBooths: own.length,
    };
  });

  const tickets: PublicTicket[] = event.tickets.map((ticket) => {
    const priced = ticket.priceGhsMinor !== null && ticket.priceUsdMinor !== null;
    const remaining = ticket.inventory === null ? null : Math.max(0, ticket.inventory - ticket.sold);
    const soldOut = remaining !== null && remaining === 0;
    const notYetOpen = ticket.salesStartAt !== null && ticket.salesStartAt > now;
    const closed = ticket.salesEndAt !== null && ticket.salesEndAt < now;
    const approved = ticket.approval === 'APPROVED';

    // A category priced in one currency but not the other is not on sale,
    // and says which half is missing: "pricing to be announced" next to a
    // printed dollar price reads as a mistake rather than a fact.
    const unavailableReason = !priced
      ? ticket.priceUsdMinor !== null
        ? 'Cedi price to be confirmed'
        : ticket.priceGhsMinor !== null
          ? 'Dollar price to be confirmed'
          : 'Pricing to be announced'
      : !approved
        ? 'Pricing not yet confirmed'
        : notYetOpen
          ? `On sale from ${ticket.salesStartAt!.toISOString().slice(0, 10)}`
          : closed
            ? 'Sales closed'
            : soldOut
              ? 'Sold out'
              : null;

    return {
      id: ticket.id,
      slug: ticket.slug,
      name: ticket.name,
      description: ticket.description,
      priceUsdMinor: ticket.priceUsdMinor,
      priceGhsMinor: ticket.priceGhsMinor,
      benefits: ticket.benefits,
      maxPerOrder: ticket.maxPerOrder,
      remaining,
      onSale: unavailableReason === null,
      soldOut,
      unavailableReason,
      provisional: !approved,
    };
  });

  return {
    id: event.id,
    slug: event.slug,
    name: event.name,
    tagline: event.tagline,
    startsAt: event.startsAt.toISOString(),
    endsAt: event.endsAt.toISOString(),
    doorsOpenAt: event.doorsOpenAt?.toISOString() ?? null,
    salesMode: event.salesMode,
    settlementCurrency: event.settlementCurrency,
    venueName: event.venueName,
    venueAddress: event.venueAddress,
    venueCity: event.venueCity,
    venueCountry: event.venueCountry,
    venueWebsite: event.venueWebsite,
    venueMapUrl: event.venueMapUrl,
    minimumAge: event.minimumAge,
    supportEmail: event.supportEmail,
    supportPhone: event.supportPhone,
    // The file wins over the row: see contact-numbers.ts. A deploy ships the
    // application, not the database.
    whatsappNumber: CONTACT_NUMBERS.whatsapp ?? event.whatsappNumber,
    canadaReservationsPhone: CONTACT_NUMBERS.canadaReservations,
    instagramUrl: event.instagramUrl,
    holdMinutes: event.holdMinutes,
    heroAsset: toAsset(event.heroAsset),
    // Suppressed when it is already the hero, so the slider can never show
    // the same image twice.
    sideBanners: [...SIDE_BANNERS]
      .sort((a, b) => a.priority - b.priority)
      .flatMap((banner) => {
        const row = toAsset(bannersByKey.get(banner.assetKey) ?? null);
        // A banner whose artwork ships with the release does not need a
        // register row to exist first. It used to: the row was fetched, and
        // a banner without one was dropped before the override was ever
        // looked at, so adding an artist meant reaching the production
        // database — which is the thing shipping the file is meant to avoid.
        // The row is now what fills in the gaps, not the gate.
        const asset: PublicAsset | null = banner.artwork
          ? {
              key: banner.assetKey,
              category: row?.category ?? 'ARTIST_BANNER',
              status: 'APPROVED',
              requiredSpec: row?.requiredSpec ?? 'Organiser-supplied 1:3 artist banner, shipped with the release.',
              credit: row?.credit ?? null,
              ...banner.artwork,
              focalX: 50,
              focalY: 50,
            }
          : row;
        if (!asset?.url) return [];
        return [
          {
            assetKey: banner.assetKey,
            name: banner.name,
            role: banner.role,
            slot: banner.slot,
            destination: banner.destination,
            asset,
          },
        ];
      }),
    // The override wins outright: the row still holds the pink artwork the
    // owner asked us to drop on 13 December 2026, and a deploy cannot change
    // a row. See key-artwork.ts. The row is still read so that clearing the
    // override returns the site to whatever the organisers have uploaded.
    keyArtwork:
      KEY_ARTWORK_OVERRIDE ??
      (keyArtworkRow && keyArtworkRow.id !== event.heroAssetId ? toAsset(keyArtworkRow) : null),
    floorPlanAsset: toAsset(event.floorPlanAsset),
    // Only an approved plan is served publicly, so only an approved plan is
    // offered to the seating map — otherwise it would ask for an image the
    // media route will answer with a 404.
    floorPlanUrl:
      event.floorPlanAsset?.status === 'APPROVED' ? (toAsset(event.floorPlanAsset)?.url ?? null) : null,
    floorPlanAspect:
      event.floorPlanAsset?.file?.width && event.floorPlanAsset.file.height
        ? event.floorPlanAsset.file.width / event.floorPlanAsset.file.height
        : null,
    logo: toAsset(logo),
    logoReversed: toAsset(logoReversed),
    packages,
    tickets,
    artists: event.artists.map((artist) => {
      // The bill can change without the database changing with it, so the
      // name the page shows is not always the name the row holds. The
      // poster is then looked up on the name shown, not the name stored:
      // a replaced artist must not inherit their predecessor's photograph,
      // and the biography and social links are dropped for the same reason
      // — they belonged to whoever the row was written for.
      const override = ARTIST_OVERRIDES[artist.name];
      const name = override?.name ?? artist.name;
      return {
        id: artist.id,
        name,
        role: artist.role,
        roleLabel: override?.roleLabel ?? artist.roleLabel,
        biography: override ? null : artist.biography,
        instagram: override ? null : artist.instagram,
        spotify: override ? null : artist.spotify,
        website: override ? null : artist.website,
        photo: ARTIST_POSTERS[name] ?? (override ? null : toAsset(artist.photo)),
      };
    }),
    booths,
    zones: event.zones.map((zone) => ({
      id: zone.id,
      kind: zone.kind,
      label: zone.label,
      x: zone.x,
      y: zone.y,
      width: zone.width,
      height: zone.height,
    })),
    gallery: gallery.map((item) => ({ caption: item.caption, asset: toAsset(item.asset)! })),
    faqs: event.faqs.map((faq) => ({
      id: faq.id,
      topic: faq.topic,
      question: faq.question,
      answer: faq.answer,
    })),
    // The organisers decide what is offered and what it is called; the
    // checkout renders whatever is here rather than a hard-coded list.
    paymentMethods: event.instructions.map((instruction) => ({
      channel: instruction.method,
      label: instruction.label,
      summary: instruction.summary,
    })),
    policies: event.policies.map((policy) => ({ slug: policy.slug, title: policy.title })),
    sponsors: event.sponsors.map((sponsor) => ({
      name: sponsor.name,
      url: sponsor.url,
      logo: toAsset(sponsor.logo),
    })),
    ussdCode: (() => {
      const momo = event.instructions.find(
        (instruction) => instruction.method === 'MOBILE_MONEY' && instruction.isActive,
      );
      // A dial string is the only thing in those steps shaped like
      // *123*4# — scanned for rather than parsed, so a step rewritten in
      // the admin cannot break it.
      for (const step of momo?.steps ?? []) {
        for (const word of step.split(' ')) {
          const token = word.trim();
          if (token.startsWith('*') && token.endsWith('#') && token.length >= 5) return token;
        }
      }
      return null;
    })(),
    ticketsUrl: (() => {
      const card = event.instructions.find(
        (instruction) => instruction.method === 'CARD' && instruction.isActive,
      );
      const url = card?.externalUrl?.trim();
      // Only an absolute, secure address with nothing missing from it. A
      // half-filled field must not become a broken link on a page that is
      // telling somebody where to pay.
      return url && url.startsWith('https://') && url.length > 'https://'.length + 3 && !url.includes(' ')
        ? url
        : null;
    })(),
    usdToGhs: event.fxRates[0] ? Number(event.fxRates[0].rate) : null,
  };
});
