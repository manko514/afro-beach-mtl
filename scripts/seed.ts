/**
 * Seed.
 *
 * Read this file as the project's statement of what is and is not confirmed.
 *
 * Everything commercial lands as PROVISIONAL, because the brief says plainly
 * that the figures in the reference mock-up are not to be assumed approved.
 * Ticket prices are left null rather than invented, which makes the categories
 * visible and unsellable until someone enters a real one. Every photograph is
 * an asset-register row with status REQUIRED, so the site renders a labelled
 * placeholder instead of a generated beach.
 *
 * Re-running is safe: everything is upserted on a natural key.
 */
import { PrismaClient, type Prisma } from '@prisma/client';
import { hashPassword } from '../src/lib/auth/password';

const db = new PrismaClient();

const EVENT_SLUG = 'afro-beach-mtl-africa-2026';

/** 25 December 2026. Ghana keeps UTC year-round, so these are local times too. */
const STARTS_AT = new Date('2026-12-25T14:00:00.000Z');
const ENDS_AT = new Date('2026-12-26T02:00:00.000Z');
const DOORS_AT = new Date('2026-12-25T13:00:00.000Z');

type AssetSeed = {
  key: string;
  category: Prisma.MediaAssetCreateInput['category'];
  requiredSpec: string;
  sortOrder?: number;
};

const ASSETS: AssetSeed[] = [
  {
    key: 'BRAND-LOGO-PRIMARY',
    category: 'LOGO',
    requiredSpec:
      'The original Afro Beach MTL Africa logo in its official colours. SVG preferred, otherwise transparent PNG at 1200px wide. Supplied by the organisers — this site must not redesign it.',
  },
  {
    key: 'BRAND-LOGO-REVERSED',
    category: 'LOGO',
    requiredSpec:
      'The same logo in a single-colour reversed (white) form, for the dark footer. SVG preferred.',
  },
  {
    key: 'EVENT-KEY-ARTWORK-01',
    category: 'LOGO',
    requiredSpec:
      'The event’s own key artwork, drawn 16:9 to fill the carousel stage exactly: at least 1672 × 941, which is the stage’s own pixel size. Shown across the top of the page with nothing printed over it, so whatever it says is what visitors read. Artwork of any other shape is shown whole and centred instead of being cropped to fit.',
  },
  {
    key: 'ARTIST-BANNER-STONEBWOY-01',
    category: 'ARTIST',
    requiredSpec:
      'Vertical promotional banner for the headline live performance. Drawn 1:3 — 600 by 1800 or larger — which is the shape of a full-height rail on a 1920 by 1080 screen. The rail runs the whole height of the window, so on a shorter or narrower window the artwork is cropped at the SIDES: keep the face and all wording inside the middle third, and let the background run to the edges. Never a white margin.',
  },
  {
    key: 'ARTIST-BANNER-DJ-DIMPLE-NIPPLE-01',
    category: 'ARTIST',
    requiredSpec:
      'Vertical promotional banner for the international guest DJ. Drawn 1:3 — 600 by 1800 or larger — which is the shape of a full-height rail on a 1920 by 1080 screen. The rail runs the whole height of the window, so on a shorter or narrower window the artwork is cropped at the SIDES: keep the face and all wording inside the middle third, and let the background run to the edges. Never a white margin.',
  },
  {
    key: 'ALORA-HERO-01',
    category: 'VENUE',
    requiredSpec:
      'Alora Beach Resort, landscape, at least 2400x1350. Beachfront or terrace at golden hour, with room at the left for the headline. Must be a real photograph of Alora, supplied by the venue or licensed from its media library.',
    sortOrder: 0,
  },
  {
    key: 'ALORA-AERIAL-01',
    category: 'VENUE',
    requiredSpec:
      'Alora Beach Resort from the air, landscape, at least 2000px wide, showing the resort against the shoreline.',
    sortOrder: 1,
  },
  {
    key: 'ALORA-BEACHFRONT-01',
    category: 'VENUE',
    requiredSpec: 'The beachfront at Alora at eye level, landscape, at least 1600px wide.',
    sortOrder: 2,
  },
  {
    key: 'ALORA-LOUNGE-01',
    category: 'VENUE',
    requiredSpec:
      'An actual hospitality space at Alora — terrace, lounge or restaurant — landscape, at least 1600px wide.',
    sortOrder: 3,
  },
  {
    key: 'ALORA-POOL-01',
    category: 'VENUE',
    requiredSpec: 'The pool deck at Alora in the evening, landscape, at least 1600px wide.',
    sortOrder: 4,
  },
  {
    key: 'FLOORPLAN-01',
    category: 'FLOOR_PLAN',
    requiredSpec:
      'The approved Alora event floor plan showing stage, DJ booth, dance floor, entrances, exits and every numbered booth. PDF or PNG at 300dpi.',
  },
  {
    key: 'PKG-AKWAABA-01',
    category: 'BOTTLE_SERVICE',
    requiredSpec:
      'Approved bottle-service photograph for The Hype booth (key kept from its former name, Akwaaba). Landscape, at least 1600px wide. A real table setting, not a stock image.',
  },
  {
    key: 'PKG-DIMPLES-01',
    category: 'BOTTLE_SERVICE',
    requiredSpec:
      'Approved bottle-service photograph for the Dimples After Dark booth. Landscape, at least 1600px wide.',
  },
  {
    key: 'PKG-BOMBELE-01',
    category: 'BOTTLE_SERVICE',
    requiredSpec:
      'Approved bottle-service photograph for the BHIM Royalty signature booth (key kept from its former name, Bombele). Landscape, at least 1600px wide.',
  },
  {
    key: 'SPONSOR-AFRO-BEACH-MTL',
    category: 'SPONSOR',
    requiredSpec: 'Afro Beach MTL presenting-partner logo. SVG or transparent PNG, 600px wide minimum.',
  },
  {
    key: 'SPONSOR-STEELBULL',
    category: 'SPONSOR',
    requiredSpec:
      'Steelbull Synergy Inc. presenting-partner logo. SVG or transparent PNG, 600px wide minimum.',
  },
];

const BOTTLES: { name: string; category: string; volumeMl: number | null }[] = [
  { name: 'Ace of Spades Brut', category: 'Champagne', volumeMl: 750 },
  { name: 'Moët & Chandon Brut', category: 'Champagne', volumeMl: 750 },
  { name: 'Belaire Rosé', category: 'Sparkling', volumeMl: 750 },
  { name: 'Don Julio 1942', category: 'Tequila', volumeMl: 750 },
  { name: 'Clase Azul Reposado', category: 'Tequila', volumeMl: 750 },
  // Added 5 December 2026 from the booths-packages flyer.
  { name: 'Hennessy VSOP', category: 'Cognac', volumeMl: 750 },
  { name: 'Hennessy XO', category: 'Cognac', volumeMl: 750 },
  { name: 'Casamigos Blanco', category: 'Tequila', volumeMl: 750 },
  { name: 'Casamigos Reposado', category: 'Tequila', volumeMl: 750 },
  { name: 'Moët Nectar Rosé', category: 'Champagne', volumeMl: 750 },
  // Added 7 December 2026: it replaces Don Julio 1942 on BHIM Royalty. Don
  // Julio stays in the catalogue — it is a real bottle on Alora's menu, and
  // removing it would orphan any booth already sold against it.
  { name: 'Casamigos Añejo', category: 'Tequila', volumeMl: 750 },
];

const ARTISTS: {
  name: string;
  role: 'HEADLINE_PERFORMANCE' | 'HOST' | 'DJ';
  roleLabel: string;
  sortOrder: number;
}[] = [
  // Stonebwoy replaced Kweku Smoke on 7 December 2026. A database already
  // seeded still holds the old name; src/lib/content/artist-overrides.ts is
  // what makes the live site right without an edit to that row.
  { name: 'Stonebwoy', role: 'HEADLINE_PERFORMANCE', roleLabel: 'Special live performance', sortOrder: 0 },
  { name: 'Ogee The MC', role: 'HOST', roleLabel: 'Hosted by', sortOrder: 1 },
  { name: 'DJ Vyrusky', role: 'DJ', roleLabel: 'International DJ', sortOrder: 2 },
  { name: 'DJ Mohtorious', role: 'DJ', roleLabel: 'International DJ', sortOrder: 3 },
  { name: 'DJ Viper', role: 'DJ', roleLabel: 'International DJ', sortOrder: 4 },
  { name: 'DJ Dimple Nipple', role: 'DJ', roleLabel: 'International DJ', sortOrder: 5 },
  { name: 'DJ Bella Worldwide', role: 'DJ', roleLabel: 'International DJ', sortOrder: 6 },
];

const FAQS: { topic: string; question: string; answer: string }[] = [
  {
    topic: 'Location and hours',
    question: 'Where and when does Afro Beach MTL Africa take place?',
    answer:
      'Alora Beach Resort, Laboma Beach, Accra, on Friday 25 December 2026. Doors and final set times are confirmed by the organisers nearer the date and will appear here.',
  },
  {
    topic: 'Age restrictions',
    question: 'Is there an age restriction?',
    answer:
      'Entry is 18 and over. Photographic identification is required at the door for every guest, including guests admitted on a VIP booth allowance.',
  },
  {
    topic: 'Dress code',
    question: 'What is the dress code?',
    answer:
      'Beach-smart. The organisers will confirm the final wording of the dress code before tickets go on sale.',
  },
  {
    topic: 'Tickets',
    question: 'How do I buy a ticket?',
    answer:
      'Tickets are bought on this page. Choose a category, enter your details and pay by card, mobile money or bank transfer. Your QR credential is issued as soon as the payment is verified.',
  },
  {
    topic: 'VIP booths',
    question: 'How does a VIP booth reservation work?',
    answer:
      'Choose a package, pick an available booth on the seating plan and complete payment. The booth is held for you while you pay and becomes yours once the payment clears. If payment is not completed within the hold period the booth is released automatically.',
  },
  {
    topic: 'Bottle service',
    question: 'What is included in bottle service?',
    answer:
      'Each package includes a set number of bottles with mixers and dedicated service. The exact bottle selection for each package is confirmed against the organisers’ approved package schedule and shown on the package page.',
  },
  {
    topic: 'Payment methods',
    question: 'Which payment methods do you accept?',
    answer:
      'Visa and Mastercard, Ghana mobile money (MTN MoMo, Telecel Cash and AT Money) and, for booth reservations, bank transfer approved in advance by the organisers.',
  },
  {
    topic: 'Guest admission',
    question: 'How are my booth guests admitted?',
    answer:
      'A booth credential admits the number of guests included in the package. Guests may arrive separately; the door records each admission against the booth allowance.',
  },
  {
    topic: 'Refunds and cancellations',
    question: 'Can I cancel or get a refund?',
    answer:
      'The refund and cancellation terms are set by the organisers and are published in full in the refund policy linked in the footer. They are confirmed before sales open.',
  },
  {
    topic: 'Parking and transport',
    question: 'Is there parking, and how do I get there?',
    answer:
      'Alora Beach Resort is on Laboma Beach in Accra. Parking and transport arrangements are confirmed by the venue and will be published here with directions and a map link.',
  },
  {
    topic: 'Security',
    question: 'What security arrangements are in place?',
    answer:
      'The event is staffed by licensed security. Bags are subject to search and prohibited items are listed in the terms and conditions.',
  },
  {
    topic: 'Customer support',
    question: 'How do I contact the organisers?',
    answer:
      'Use the contact details in the footer. Quote your order reference, which appears on your confirmation and begins with ABM-.',
  },
];

const POLICIES: { slug: string; title: string; body: string }[] = [
  {
    slug: 'terms',
    title: 'Terms and conditions',
    body: 'DRAFT — the organisers’ terms and conditions are to be supplied and approved before sales open. This placeholder is deliberately not enforceable text.',
  },
  {
    slug: 'privacy',
    title: 'Privacy policy',
    body: 'DRAFT — to be supplied. It must describe what customer data is collected, the lawful basis, retention, and the rights of data subjects under Ghana’s Data Protection Act, 2012 (Act 843).',
  },
  {
    slug: 'refunds',
    title: 'Refund policy',
    body: 'DRAFT — the organisers’ refund terms are to be supplied and approved before sales open.',
  },
  {
    slug: 'cancellation',
    title: 'Cancellation policy',
    body: 'DRAFT — booth cancellation terms, including any notice period and retained deposit, are to be supplied and approved before sales open.',
  },
  {
    slug: 'reservation-conditions',
    title: 'Reservation conditions',
    body: 'DRAFT — booth reservation conditions, including arrival times, minimum spend and guest substitution, are to be supplied and approved before sales open.',
  },
];

async function main() {
  console.log('Seeding Afro Beach MTL Africa…');

  // -------------------------------------------------- asset register
  const assets = new Map<string, string>();
  for (const asset of ASSETS) {
    const row = await db.mediaAsset.upsert({
      where: { key: asset.key },
      create: {
        key: asset.key,
        category: asset.category,
        requiredSpec: asset.requiredSpec,
        sortOrder: asset.sortOrder ?? 0,
      },
      // The spec may be refined; a supplied file and its status are never
      // clobbered by a re-seed.
      update: { requiredSpec: asset.requiredSpec, sortOrder: asset.sortOrder ?? 0 },
    });
    assets.set(asset.key, row.id);
  }

  // -------------------------------------------------- event
  const event = await db.event.upsert({
    where: { slug: EVENT_SLUG },
    create: {
      slug: EVENT_SLUG,
      name: 'Afro Beach MTL Africa',
      tagline: 'From Montreal to the Motherland.',
      startsAt: STARTS_AT,
      endsAt: ENDS_AT,
      doorsOpenAt: DOORS_AT,
      status: 'PUBLISHED',
      salesMode: 'SANDBOX',
      settlementCurrency: 'GHS',
      venueName: 'Alora Beach Resort',
      venueAddress: 'Laboma Beach, Accra',
      venueCity: 'Accra',
      venueCountry: 'Ghana',
      venueWebsite: 'https://alorabeachresort.com/',
      venueMapUrl: 'https://www.google.com/maps/search/?api=1&query=Alora+Beach+Resort+Accra',
      minimumAge: 18,
      // Placeholders, listed in the readiness report until the organisers supply real ones.
      supportEmail: 'tickets@example.invalid',
      supportPhone: '+233 00 000 0000',
      whatsappNumber: '+233 00 000 0000',
      instagramUrl: 'https://instagram.com/',
      holdMinutes: 24 * 60,
      heroAssetId: assets.get('ALORA-HERO-01')!,
      floorPlanAssetId: assets.get('FLOORPLAN-01')!,
    },
    // Only the hold window is refreshed. Which asset is the hero, and which is
    // the floor plan, are choices an administrator makes on /admin/content —
    // a re-seed must not quietly undo them.
    update: { holdMinutes: 24 * 60 },
  });

  // -------------------------------------------------- display exchange rate
  //
  // 12.00 GHS per USD is the rate implied by the mock-up's own pairs: 15 000/1 250,
  // 35 000/2 917 and 60 000/5 000 all give 12. It is recorded as derived, not
  // quoted, so nobody mistakes it for a treasury rate.
  const existingRate = await db.fxRate.findFirst({ where: { eventId: event.id, base: 'USD', quote: 'GHS' } });
  if (!existingRate) {
    await db.fxRate.create({
      data: {
        eventId: event.id,
        base: 'USD',
        quote: 'GHS',
        rate: '12.000000',
        source: 'derived-from-reference-package-pairs (provisional)',
      },
    });
  }

  // -------------------------------------------------- artists
  for (const artist of ARTISTS) {
    const key = `ARTIST-${artist.name.toUpperCase().replace(/[^A-Z0-9]+/g, '-')}`;
    const photo = await db.mediaAsset.upsert({
      where: { key },
      create: {
        key,
        category: 'ARTIST',
        requiredSpec: `Official promotional photograph of ${artist.name}, supplied by the artist or their management. Portrait orientation, at least 1200x1500, with written permission to publish.`,
        sortOrder: artist.sortOrder,
      },
      update: {},
    });
    await db.artist.upsert({
      where: { eventId_name: { eventId: event.id, name: artist.name } },
      create: { ...artist, eventId: event.id, photoId: photo.id },
      update: {
        role: artist.role,
        roleLabel: artist.roleLabel,
        sortOrder: artist.sortOrder,
        photoId: photo.id,
      },
    });
  }

  // -------------------------------------------------- bottles
  const bottleIds = new Map<string, string>();
  for (const bottle of BOTTLES) {
    const key = `BOTTLE-${bottle.name.toUpperCase().replace(/[^A-Z0-9]+/g, '-')}`;
    const photo = await db.mediaAsset.upsert({
      where: { key },
      create: {
        key,
        category: 'BOTTLE_SERVICE',
        requiredSpec: `Product photograph of ${bottle.name} on a plain background, at least 800x1200, licensed for use.`,
      },
      update: {},
    });
    const row = await db.bottle.upsert({
      where: { name: bottle.name },
      create: { ...bottle, photoId: photo.id },
      update: { category: bottle.category, photoId: photo.id },
    });
    bottleIds.set(bottle.name, row.id);
  }

  // -------------------------------------------------- booth packages
  //
  // The figures below are transcribed from the reference mock-up and from the
  // brief's note on Bombele. They are PROVISIONAL until checked against the
  // signed package schedule — the release guard will not let the site take real
  // money while any of them still is.
  const packages = [
    {
      slug: 'akwaaba',
      // Renamed on the flyer of 7 December 2026, from Akwaaba. The slug is
      // deliberately left alone: the booths and the orders are keyed on it.
      name: 'The Hype',
      subtitle: 'VIP Booth Package',
      description:
        'A private VIP booth with dedicated bottle service, for a small group. Seating, service and admission for your party are included.',
      // GH₵20,000 confirmed by the owner on 5 December 2026, from the
      // booths-packages flyer that now opens the page. The dollar figure
      // follows from it at 12.0 GHS/USD, the same rate the other two
      // packages already use (35,000/2,917 and 60,000/5,000), and matches
      // the flyer. Capacity and bottle count were confirmed the same day and
      // now match it too: 4 bottles, and a party of up to 6.
      //
      // maxGuests, not minGuests, carries the flyer's figure. On the flyer a
      // package is "N VIP TICKETS"; on the card it is a range, and for the
      // other two the flyer's N is already the TOP of that range (8 tickets
      // = 5-8 guests, 12 = 8-12). Only this package's top was wrong, at 5.
      // Setting both ends to 6 would print "6-6 guests" and break a
      // convention the other two already follow. The lower end of 3 was
      // never contradicted by anything, so it stands.
      //
      // $1,667, not the $1,666 the flyer prints. The booth booking system of
      // 7 December 2026 sets it out as 20,000 GHS / $1,667, and 20,000 / 12
      // is 1,666.67: the document rounds up where the flyer rounded down. A
      // dollar is nothing to a guest and everything to a reconciliation, so
      // the newer document wins.
      priceUsdMinor: 166_700,
      priceGhsMinor: 2_000_000,
      minGuests: 3,
      maxGuests: 6,
      bottleCount: 4,
      photoKey: 'PKG-AKWAABA-01',
      sortOrder: 0,
      // From the flyer, 5 December 2026. Totals 4, matching bottleCount.
      bottles: [
        { name: 'Hennessy VSOP', quantity: 1 },
        { name: 'Casamigos Blanco', quantity: 1 },
        { name: 'Belaire Rosé', quantity: 2 },
      ] as { name: string; quantity: number }[],
    },
    {
      slug: 'dimples',
      name: 'Dimples After Dark',
      subtitle: 'VIP Booth Package',
      description:
        'A larger private booth with extended bottle service, suited to a group arriving together.',
      priceUsdMinor: 291_700,
      priceGhsMinor: 3_500_000,
      minGuests: 5,
      maxGuests: 8,
      bottleCount: 6,
      photoKey: 'PKG-DIMPLES-01',
      sortOrder: 1,
      // From the flyer, 5 December 2026. Totals 6, matching bottleCount.
      bottles: [
        { name: 'Hennessy VSOP', quantity: 1 },
        { name: 'Casamigos Reposado', quantity: 1 },
        { name: 'Moët Nectar Rosé', quantity: 2 },
        { name: 'Belaire Rosé', quantity: 2 },
      ] as { name: string; quantity: number }[],
    },
    {
      slug: 'bombele',
      // Renamed on the flyer of 7 December 2026, from Bombele. BHIM is
      // Stonebwoy's own movement, and he took the headline slot the same day.
      name: 'BHIM Royalty',
      subtitle: 'Signature VIP Booth',
      description:
        'The signature booth: premium position, eight bottles, dedicated service and express entry for your group.',
      // Revised on 7 December 2026 by the booth booking system, from 60,000
      // GHS: "Bombele is revised: 70,000 GHS (was 60,000), Casamigos Añejo
      // replaces Don Julio 1942. Flyer to update."
      //
      // The booths-packages flyer still prints 60,000 and Don Julio, and the
      // document itself says that flyer is the thing that has to change — so
      // the document is the later word, not a contradiction of it. $5,833 is
      // 70,000 at the same 12.0 GHS/USD as the other two.
      priceUsdMinor: 583_300,
      priceGhsMinor: 7_000_000,
      minGuests: 8,
      maxGuests: 12,
      bottleCount: 8,
      photoKey: 'PKG-BOMBELE-01',
      sortOrder: 2,
      // Replaced from the flyer, 5 December 2026. The list transcribed from
      // the old reference mock-up also came to 8 but was a different eight
      // (2 Ace of Spades, 2 Don Julio, 1 Clase Azul, 2 Belaire, 1 Moët Brut).
      //
      // The flyer writes two of these without a cuvee - "Ace of Spades" and
      // "Clase Azul" - and they are mapped to the Brut and the Reposado
      // already in the catalogue rather than creating near-duplicate rows.
      // Those are each house's signature bottling, but the flyer does not
      // say so: worth one question to the organisers.
      bottles: [
        { name: 'Ace of Spades Brut', quantity: 1 },
        { name: 'Clase Azul Reposado', quantity: 1 },
        // Casamigos Añejo in place of Don Julio 1942, per the booth booking
        // system of 7 December 2026.
        { name: 'Casamigos Añejo', quantity: 1 },
        { name: 'Hennessy XO', quantity: 1 },
        { name: 'Moët Nectar Rosé', quantity: 4 },
      ],
    },
  ];

  // The card prints bottleCount and the drawer prints the list. They are two
  // fields, so they can disagree, and a card reading "4 bottles" over a list
  // of three is the kind of thing nobody notices until a guest counts them.
  for (const pkg of packages) {
    const listed = pkg.bottles.reduce((sum, entry) => sum + entry.quantity, 0);
    if (listed !== pkg.bottleCount) {
      throw new Error(
        `${pkg.slug}: bottleCount is ${pkg.bottleCount} but the list comes to ${listed}.`,
      );
    }
  }

  const packageIds = new Map<string, string>();
  for (const pkg of packages) {
    const row = await db.boothPackage.upsert({
      where: { eventId_slug: { eventId: event.id, slug: pkg.slug } },
      create: {
        eventId: event.id,
        slug: pkg.slug,
        name: pkg.name,
        subtitle: pkg.subtitle,
        description: pkg.description,
        priceUsdMinor: pkg.priceUsdMinor,
        priceGhsMinor: pkg.priceGhsMinor,
        minGuests: pkg.minGuests,
        maxGuests: pkg.maxGuests,
        bottleCount: pkg.bottleCount,
        seatingNote:
          'Booth position is chosen on the seating plan at checkout, subject to the approved floor plan.',
        admissionNote: `Admission for up to ${pkg.maxGuests} guests is included with the booth.`,
        sortOrder: pkg.sortOrder,
        photoId: assets.get(pkg.photoKey)!,
      },
      update: {
        priceUsdMinor: pkg.priceUsdMinor,
        priceGhsMinor: pkg.priceGhsMinor,
        minGuests: pkg.minGuests,
        maxGuests: pkg.maxGuests,
        bottleCount: pkg.bottleCount,
        photoId: assets.get(pkg.photoKey)!,
      },
    });
    packageIds.set(pkg.slug, row.id);

    for (const [index, entry] of pkg.bottles.entries()) {
      await db.packageBottle.upsert({
        where: { packageId_bottleId: { packageId: row.id, bottleId: bottleIds.get(entry.name)! } },
        create: {
          packageId: row.id,
          bottleId: bottleIds.get(entry.name)!,
          quantity: entry.quantity,
          sortOrder: index,
        },
        update: { quantity: entry.quantity, sortOrder: index },
      });
    }

    // Upsert alone only ever adds. Re-seeding a database that already held an
    // earlier list would leave its dropped bottles attached to the package
    // for ever, so the package would not match the flyer however often this
    // ran. Bombele's list was replaced on 5 December 2026 and hit exactly
    // this.
    await db.packageBottle.deleteMany({
      where: {
        packageId: row.id,
        bottleId: { notIn: pkg.bottles.map((entry) => bottleIds.get(entry.name)!) },
      },
    });

    const inclusions = [
      { label: 'Private VIP booth', kind: 'seating' },
      { label: 'Dedicated bottle service', kind: 'service' },
      { label: 'Mixers: water, soft drinks and juices', kind: 'mixers' },
      { label: `Admission for up to ${pkg.maxGuests} guests`, kind: 'admission' },
      { label: 'Access to VIP amenities', kind: 'amenity' },
    ];
    if (pkg.slug === 'bombele') {
      inclusions.splice(3, 0, { label: 'Express entry for your group', kind: 'admission' });
    }

    await db.packageInclusion.deleteMany({ where: { packageId: row.id } });
    await db.packageInclusion.createMany({
      data: inclusions.map((inclusion, index) => ({ ...inclusion, packageId: row.id, sortOrder: index })),
    });

    // Upgrades exist but are inactive and unpriced: an administrator prices and
    // approves them before they are ever offered at checkout.
    await db.packageUpgrade.upsert({
      where: { packageId_name: { packageId: row.id, name: 'Additional bottle' } },
      create: {
        packageId: row.id,
        name: 'Additional bottle',
        description: 'One extra bottle from the approved list, added to your booth on arrival.',
        priceUsdMinor: 0,
        priceGhsMinor: 0,
        maxQuantity: 6,
        isActive: false,
        sortOrder: 0,
      },
      update: {},
    });
    await db.packageUpgrade.upsert({
      where: { packageId_name: { packageId: row.id, name: 'Additional guest pass' } },
      create: {
        packageId: row.id,
        name: 'Additional guest pass',
        description: 'One extra admission beyond the booth allowance.',
        priceUsdMinor: 0,
        priceGhsMinor: 0,
        maxQuantity: 4,
        isActive: false,
        sortOrder: 1,
      },
      update: {},
    });
  }

  // -------------------------------------------------- how to pay
  //
  // No money is taken online. A buyer in Ghana dials a USSD code and pays by
  // mobile money; a buyer in Montreal pays by card on VeeTickets. A person
  // confirms both in the admin dashboard.
  //
  // The steps below are placeholders. The real dial string, menu options and
  // merchant number are not guessed at: a wrong digit in a merchant number is
  // money sent to a stranger, and that is not a mistake to make on a customer's
  // behalf. They are marked PROVISIONAL and block live sales until confirmed.
  const instructions = [
    {
      method: 'MOBILE_MONEY' as const,
      label: 'Mobile money',
      summary: 'MTN MoMo, Telecel Cash or AT Money, paid from your phone.',
      heading: 'Pay by mobile money',
      steps: [
        'TO BE CONFIRMED — dial the USSD code for your network.',
        'TO BE CONFIRMED — choose the menu options for a merchant payment.',
        'TO BE CONFIRMED — enter the merchant number and check the name shown matches the organisers.',
        'Enter the amount: {amount}',
        'Enter {reference} as the payment reference.',
        'Approve the payment with your mobile money PIN.',
      ],
      note: 'Keep your order reference {reference} — the organisers match your payment by it. Your booth is held while you pay. Once the organisers confirm the payment your booth is reserved and your QR credential is issued to this order.',
      externalUrl: null,
      sortOrder: 0,
    },
    {
      method: 'CARD' as const,
      label: 'Card payment on VeeTickets',
      summary: 'Visa or Mastercard, including international cards.',
      heading: 'Pay by card on VeeTickets',
      steps: [
        'Open the {event} event page on VeeTickets.',
        'Complete the card payment for {amount}.',
        'Enter {reference} where VeeTickets asks for a note or reference, so the organisers can match your payment to your booth.',
      ],
      note: 'TO BE CONFIRMED — the VeeTickets event link has not been supplied yet. Your booth is held while you pay. Once the organisers confirm the payment your booth is reserved and your QR credential is issued to this order.',
      externalUrl: null,
      sortOrder: 1,
    },
    {
      method: 'BANK_TRANSFER' as const,
      label: 'Bank transfer',
      summary: 'Arranged directly with the organisers.',
      heading: 'Pay by bank transfer',
      steps: [
        'TO BE CONFIRMED — bank, account name and account number.',
        'Transfer {amount}.',
        'Use {reference} as the transfer reference.',
      ],
      note: 'Send your transfer confirmation to the organisers so the booth can be released to you.',
      externalUrl: null,
      sortOrder: 2,
    },
  ];

  for (const instruction of instructions) {
    await db.paymentInstruction.upsert({
      where: { eventId_method: { eventId: event.id, method: instruction.method } },
      create: {
        eventId: event.id,
        ...instruction,
        // Bank transfer is not part of the announced flow; it exists, switched
        // off, in case the organisers want it.
        isActive: instruction.method !== 'BANK_TRANSFER',
      },
      // Never clobber wording an administrator has corrected.
      update: { sortOrder: instruction.sortOrder },
    });
  }

  // -------------------------------------------------- ticket categories
  //
  // No prices. The brief says not to invent them, so the categories exist, are
  // visible, and cannot be bought until a real price is entered in the admin.
  const tickets = [
    {
      slug: 'early-bird',
      name: 'Early Bird',
      description: 'Limited release, on sale first.',
      benefits: ['General admission', 'Limited allocation'],
      sortOrder: 0,
    },
    {
      slug: 'general-admission',
      name: 'General Admission',
      description: 'Entry to Afro Beach MTL Africa.',
      benefits: ['General admission'],
      sortOrder: 1,
    },
    {
      slug: 'vip-admission',
      name: 'VIP Admission',
      description: 'Entry with access to the VIP area. Does not include a booth or bottle service.',
      benefits: ['Entry to the VIP area', 'Dedicated VIP bar'],
      sortOrder: 2,
    },
  ];
  for (const ticket of tickets) {
    await db.ticketCategory.upsert({
      where: { eventId_slug: { eventId: event.id, slug: ticket.slug } },
      create: { ...ticket, eventId: event.id },
      update: {
        description: ticket.description,
        benefits: ticket.benefits,
        sortOrder: ticket.sortOrder,
      },
    });
  }

  // -------------------------------------------------- the floor plan
  //
  // These are the numbered positions on the venue's own drawing, which the
  // organisers supplied on 2 December 2026 (asset FLOORPLAN-01). Coordinates
  // are percentages of that image, so the markers sit on the numbers however
  // the plan is scaled.
  //
  // Three things here are still guesses and are flagged PROVISIONAL:
  // which package each position belongs to, how many guests each seats, and
  // which positions are step-free. The seating *type* is not a guess — it is
  // what the drawing shows.
  //
  // The synthetic zones that described the placeholder grid are removed: the
  // real plan draws its own stage, bar, pool and reception.
  await db.floorPlanZone.deleteMany({ where: { eventId: event.id } });

  type PlanPosition = {
    code: string;
    section: string;
    kind: string;
    capacity: number;
    packageSlug: string;
    x: number;
    y: number;
  };

  const positions: PlanPosition[] = [
    // Cabanas A — the raised deck along the top of the plan.
    { code: '9', section: 'Cabanas A', kind: 'Cabana', capacity: 6, packageSlug: 'dimples', x: 17.9, y: 14.6 },
    { code: '10', section: 'Cabanas A', kind: 'Cabana', capacity: 6, packageSlug: 'dimples', x: 21.3, y: 14.6 },
    { code: '11', section: 'Cabanas A', kind: 'Cabana', capacity: 6, packageSlug: 'dimples', x: 32.7, y: 14.6 },
    { code: '12', section: 'Cabanas A', kind: 'Cabana', capacity: 6, packageSlug: 'dimples', x: 36.5, y: 14.6 },
    { code: '13', section: 'Cabanas A', kind: 'Cabana', capacity: 6, packageSlug: 'dimples', x: 45.0, y: 14.6 },
    { code: '14', section: 'Cabanas A', kind: 'Cabana', capacity: 6, packageSlug: 'dimples', x: 48.7, y: 14.6 },

    // The three circular daybeds in front of the cabanas.
    { code: '15', section: 'Daybeds', kind: 'Circular daybed', capacity: 10, packageSlug: 'bombele', x: 20.2, y: 30.0 },
    { code: '16', section: 'Daybeds', kind: 'Circular daybed', capacity: 10, packageSlug: 'bombele', x: 33.9, y: 30.0 },
    { code: '17', section: 'Daybeds', kind: 'Circular daybed', capacity: 10, packageSlug: 'bombele', x: 47.3, y: 30.0 },

    // Loungers down the western edge.
    { code: '1', section: 'Beachfront loungers', kind: 'Lounger', capacity: 4, packageSlug: 'akwaaba', x: 4.9, y: 11.1 },
    { code: '2', section: 'Beachfront loungers', kind: 'Lounger', capacity: 4, packageSlug: 'akwaaba', x: 10.8, y: 16.0 },
    { code: '3', section: 'Beachfront loungers', kind: 'Lounger', capacity: 4, packageSlug: 'akwaaba', x: 5.6, y: 21.4 },
    { code: '4', section: 'Beachfront loungers', kind: 'Lounger', capacity: 4, packageSlug: 'akwaaba', x: 10.8, y: 23.6 },
    { code: '5', section: 'Beachfront loungers', kind: 'Lounger', capacity: 4, packageSlug: 'akwaaba', x: 6.4, y: 32.0 },
    { code: '6', section: 'Beachfront loungers', kind: 'Lounger', capacity: 4, packageSlug: 'akwaaba', x: 8.9, y: 47.0 },
    { code: '7', section: 'Beachfront loungers', kind: 'Lounger', capacity: 4, packageSlug: 'akwaaba', x: 9.4, y: 51.6 },
    { code: '8', section: 'Beachfront loungers', kind: 'Lounger', capacity: 4, packageSlug: 'akwaaba', x: 10.0, y: 64.0 },

    // Poolside, at the edge of the adults' section.
    { code: '34', section: 'Poolside', kind: 'Poolside seating', capacity: 6, packageSlug: 'dimples', x: 25.9, y: 62.6 },
    { code: '35', section: 'Poolside', kind: 'Poolside seating', capacity: 6, packageSlug: 'dimples', x: 29.9, y: 62.6 },
    { code: '36', section: 'Poolside', kind: 'Poolside seating', capacity: 6, packageSlug: 'dimples', x: 35.6, y: 62.6 },
    { code: '37', section: 'Poolside', kind: 'Poolside seating', capacity: 6, packageSlug: 'dimples', x: 39.3, y: 62.6 },

    // Tables across the garden on the eastern side.
    { code: '18', section: 'Garden tables', kind: 'Table', capacity: 4, packageSlug: 'akwaaba', x: 69.0, y: 13.6 },
    { code: '19', section: 'Garden tables', kind: 'Table', capacity: 4, packageSlug: 'akwaaba', x: 78.3, y: 13.6 },
    { code: '20', section: 'Garden tables', kind: 'Table', capacity: 4, packageSlug: 'akwaaba', x: 67.6, y: 23.4 },
    { code: '21', section: 'Garden tables', kind: 'Table', capacity: 4, packageSlug: 'akwaaba', x: 72.2, y: 25.4 },
    { code: '22', section: 'Garden tables', kind: 'Table', capacity: 4, packageSlug: 'akwaaba', x: 72.2, y: 36.3 },
    { code: '24', section: 'Garden tables', kind: 'Table', capacity: 4, packageSlug: 'akwaaba', x: 56.9, y: 40.7 },
    { code: '25', section: 'Garden tables', kind: 'Table', capacity: 4, packageSlug: 'akwaaba', x: 65.6, y: 40.7 },
    { code: '26', section: 'Garden tables', kind: 'Table', capacity: 4, packageSlug: 'akwaaba', x: 72.2, y: 45.4 },
    { code: '28', section: 'Garden tables', kind: 'Table', capacity: 4, packageSlug: 'akwaaba', x: 72.2, y: 54.6 },
    { code: '30', section: 'Garden tables', kind: 'Table', capacity: 4, packageSlug: 'akwaaba', x: 56.9, y: 60.2 },
    { code: '31', section: 'Garden tables', kind: 'Table', capacity: 4, packageSlug: 'akwaaba', x: 65.6, y: 60.2 },
    { code: '32', section: 'Garden tables', kind: 'Table', capacity: 4, packageSlug: 'akwaaba', x: 72.2, y: 64.0 },

    // Banquettes along the eastern boundary.
    { code: '23', section: 'Terrace banquettes', kind: 'Banquette', capacity: 8, packageSlug: 'bombele', x: 77.4, y: 35.3 },
    { code: '27', section: 'Terrace banquettes', kind: 'Banquette', capacity: 8, packageSlug: 'bombele', x: 77.4, y: 47.0 },
    { code: '29', section: 'Terrace banquettes', kind: 'Banquette', capacity: 8, packageSlug: 'bombele', x: 77.4, y: 53.2 },
    { code: '33', section: 'Terrace banquettes', kind: 'Banquette', capacity: 8, packageSlug: 'bombele', x: 77.4, y: 64.9 },
  ];

  for (const position of positions) {
    await db.booth.upsert({
      where: { eventId_code: { eventId: event.id, code: position.code } },
      create: {
        eventId: event.id,
        code: position.code,
        section: `${position.section} · ${position.kind}`,
        packageId: packageIds.get(position.packageSlug)!,
        capacity: position.capacity,
        x: position.x,
        y: position.y,
        width: 2.6,
        height: 4,
      },
      // Positions and package mapping are corrected in the admin, so a re-seed
      // must not undo that work. Only the description is refreshed.
      update: { section: `${position.section} · ${position.kind}` },
    });
  }

  // Remove whatever the placeholder grid left behind — but never a position
  // somebody has already reserved or is holding.
  const liveCodes = new Set(positions.map((position) => position.code));
  const stale = await db.booth.findMany({
    where: { eventId: event.id, code: { notIn: [...liveCodes] } },
    include: { _count: { select: { reservations: true } } },
  });
  const removable = stale.filter((booth) => booth._count.reservations === 0).map((booth) => booth.id);
  if (removable.length > 0) {
    await db.booth.deleteMany({ where: { id: { in: removable } } });
  }
  const kept = stale.length - removable.length;
  if (kept > 0) {
    console.log(`  ${kept} old booths kept because they carry reservations — release those first.`);
  }

  // -------------------------------------------------- FAQ, policies, sponsors
  await db.faqEntry.deleteMany({ where: { eventId: event.id } });
  await db.faqEntry.createMany({
    data: FAQS.map((faq, index) => ({ ...faq, eventId: event.id, sortOrder: index })),
  });

  for (const policy of POLICIES) {
    await db.policy.upsert({
      where: { eventId_slug: { eventId: event.id, slug: policy.slug } },
      create: { ...policy, eventId: event.id },
      update: {},
    });
  }

  const sponsors = [
    { name: 'Afro Beach MTL', logoKey: 'SPONSOR-AFRO-BEACH-MTL' },
    { name: 'Steelbull Synergy Inc.', logoKey: 'SPONSOR-STEELBULL' },
  ];
  for (const [index, sponsor] of sponsors.entries()) {
    await db.sponsor.upsert({
      where: { eventId_name: { eventId: event.id, name: sponsor.name } },
      create: {
        eventId: event.id,
        name: sponsor.name,
        sortOrder: index,
        logoId: assets.get(sponsor.logoKey)!,
      },
      update: { sortOrder: index, logoId: assets.get(sponsor.logoKey)! },
    });
  }

  await db.venueGalleryItem.deleteMany({});
  const gallery = ['ALORA-AERIAL-01', 'ALORA-BEACHFRONT-01', 'ALORA-LOUNGE-01', 'ALORA-POOL-01'];
  for (const [index, key] of gallery.entries()) {
    await db.venueGalleryItem.create({ data: { assetId: assets.get(key)!, sortOrder: index } });
  }

  // -------------------------------------------------- accounts
  //
  // Development credentials come from the environment. The defaults live in
  // .env.example, which is the only place a password belongs.
  //
  // The guard is on WHERE this is pointing, not on a flag.
  //
  // Prisma loads .env of its own accord, so a developer's ADMIN_SEED_PASSWORD
  // and SEED_ACCOUNTS=true come along for the ride when the seed is aimed at a
  // production database from the command line. An env-var flag therefore
  // guards nothing — it is carried by the very file it was meant to defend
  // against, and it planted a published password on the live database twice
  // before this was written.
  //
  // So: development accounts are created only when the database is on this
  // machine. Anything else needs SEED_ACCOUNTS_REMOTE=true, typed deliberately.
  const databaseHost = (() => {
    try {
      return new URL(process.env.DATABASE_URL ?? '').hostname;
    } catch {
      return '';
    }
  })();
  const isLocalDatabase = ['127.0.0.1', 'localhost', '::1'].includes(databaseHost);
  const seedAccounts = isLocalDatabase || process.env.SEED_ACCOUNTS_REMOTE === 'true';

  const adminEmail = process.env.ADMIN_SEED_EMAIL ?? 'admin@afrobeach.local';
  const adminPassword = process.env.ADMIN_SEED_PASSWORD;

  if (seedAccounts && adminPassword) {
    await db.staffAccount.upsert({
      where: { email: adminEmail },
      create: {
        email: adminEmail,
        fullName: 'Seed Administrator',
        role: 'SUPER_ADMIN',
        passwordHash: await hashPassword(adminPassword),
        // No TOTP secret: the first sign-in enrols one and shows it once.
      },
      update: {},
    });
    await db.staffAccount.upsert({
      where: { email: process.env.DOOR_SEED_EMAIL ?? 'door@afrobeach.local' },
      create: {
        email: process.env.DOOR_SEED_EMAIL ?? 'door@afrobeach.local',
        fullName: 'Seed Door Staff',
        role: 'DOOR_STAFF',
        passwordHash: await hashPassword(adminPassword),
      },
      update: {},
    });
    await db.staffAccount.upsert({
      where: { email: process.env.SUPERVISOR_SEED_EMAIL ?? 'supervisor@afrobeach.local' },
      create: {
        email: process.env.SUPERVISOR_SEED_EMAIL ?? 'supervisor@afrobeach.local',
        fullName: 'Seed Door Supervisor',
        role: 'DOOR_SUPERVISOR',
        passwordHash: await hashPassword(adminPassword),
      },
      update: {},
    });
    const partners = [
      {
        email: process.env.PARTNER_MTL_EMAIL ?? 'partner.mtl@afrobeach.local',
        organisation: 'AFRO_BEACH_MTL' as const,
        fullName: 'Afro Beach MTL',
      },
      {
        email: process.env.PARTNER_STEELBULL_EMAIL ?? 'partner.steelbull@afrobeach.local',
        organisation: 'STEELBULL_SYNERGY' as const,
        fullName: 'Steelbull Synergy Inc.',
      },
    ];
    for (const partner of partners) {
      await db.partnerAccount.upsert({
        where: { email: partner.email },
        create: {
          email: partner.email,
          fullName: partner.fullName,
          organisation: partner.organisation,
          passwordHash: await hashPassword(adminPassword),
        },
        update: {},
      });
    }
    console.log(`  accounts seeded (admin: ${adminEmail}) — password taken from ADMIN_SEED_PASSWORD`);
  } else {
    console.log(
      seedAccounts
        ? '  ADMIN_SEED_PASSWORD is not set; no accounts were created.'
        : `  No accounts created — the database at ${databaseHost || 'an unknown host'} is not local. ` +
          'Create people in /admin/people, or set SEED_ACCOUNTS_REMOTE=true if you really mean to.',
    );
  }

  console.log('Seed complete:', {
    assets: await db.mediaAsset.count(),
    packages: await db.boothPackage.count(),
    booths: await db.booth.count(),
    artists: await db.artist.count(),
    tickets: await db.ticketCategory.count(),
    faqs: await db.faqEntry.count(),
  });
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
