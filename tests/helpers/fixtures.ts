import { PrismaClient } from '@prisma/client';
import { hashPassword } from '@/lib/auth/password';

/**
 * Test fixtures.
 *
 * Deliberately minimal and built per test rather than seeded once: a shared
 * fixture that every test mutates is how a suite ends up passing in one order
 * and failing in another.
 */

let client: PrismaClient | undefined;

export function testDb(): PrismaClient {
  client ??= new PrismaClient({ datasources: { db: { url: process.env.DATABASE_URL! } } });
  return client;
}

export async function disconnect(): Promise<void> {
  await client?.$disconnect();
  client = undefined;
}

/** Empties every table, in dependency order. */
export async function resetDatabase(): Promise<void> {
  const db = testDb();
  await db.$executeRawUnsafe(`
    TRUNCATE TABLE
      "CheckIn", "Credential", "Refund", "Payment", "WebhookEvent",
      "BoothReservation", "OrderItem", "Order", "Customer",
      "PromoCode", "FxRate", "Booth", "FloorPlanZone", "PaymentInstruction",
      "PackageUpgrade", "PackageInclusion", "PackageBottle", "Bottle",
      "BoothPackage", "TicketCategory", "Artist", "Sponsor", "FaqEntry", "Policy",
      "VenueGalleryItem", "Event", "MediaAsset",
      "AuditLog", "Session", "StaffAccount", "PartnerAccount", "RateLimit"
    RESTART IDENTITY CASCADE`);
}

export type Fixture = Awaited<ReturnType<typeof createEvent>>;

export async function createEvent(
  options: { salesMode?: 'SANDBOX' | 'LIVE'; holdMinutes?: number; approved?: boolean } = {},
) {
  const db = testDb();
  const approval = options.approved ? ('APPROVED' as const) : ('PROVISIONAL' as const);

  const event = await db.event.create({
    data: {
      slug: 'afro-beach-mtl-africa-2026',
      name: 'Afro Beach MTL Africa',
      tagline: 'From Montreal to the Motherland.',
      startsAt: new Date('2026-12-25T14:00:00Z'),
      endsAt: new Date('2026-12-26T02:00:00Z'),
      status: 'PUBLISHED',
      salesMode: options.salesMode ?? 'SANDBOX',
      settlementCurrency: 'GHS',
      venueName: 'Alora Beach Resort',
      venueAddress: 'Laboma Beach, Accra',
      venueCity: 'Accra',
      venueCountry: 'Ghana',
      supportEmail: 'tickets@example.invalid',
      supportPhone: '+233000000000',
      holdMinutes: options.holdMinutes ?? 20,
    },
  });

  const pkg = await db.boothPackage.create({
    data: {
      eventId: event.id,
      slug: 'bombele',
      name: 'Bombele',
      subtitle: 'Signature VIP Booth',
      description: 'The signature booth.',
      priceUsdMinor: 500_000,
      priceGhsMinor: 6_000_000,
      minGuests: 8,
      maxGuests: 12,
      bottleCount: 8,
      approval,
    },
  });

  const otherPackage = await db.boothPackage.create({
    data: {
      eventId: event.id,
      slug: 'akwaaba',
      name: 'Akwaaba',
      subtitle: 'VIP Booth Package',
      description: 'A private VIP booth.',
      priceUsdMinor: 125_000,
      priceGhsMinor: 1_500_000,
      minGuests: 3,
      maxGuests: 5,
      bottleCount: 3,
      approval,
    },
  });

  const booths = await Promise.all(
    ['A01', 'A02', 'A03'].map((code) =>
      db.booth.create({
        data: {
          eventId: event.id,
          code,
          section: 'A — Stage side',
          packageId: pkg.id,
          capacity: 12,
          x: 10,
          y: 10,
          approval,
        },
      }),
    ),
  );

  const otherBooth = await db.booth.create({
    data: {
      eventId: event.id,
      code: 'C01',
      section: 'C — Terrace',
      packageId: otherPackage.id,
      capacity: 5,
      x: 10,
      y: 50,
      approval,
    },
  });

  const ticket = await db.ticketCategory.create({
    data: {
      eventId: event.id,
      slug: 'general-admission',
      name: 'General Admission',
      priceUsdMinor: 5_000,
      priceGhsMinor: 60_000,
      inventory: 2,
      maxPerOrder: 5,
      benefits: ['General admission'],
      approval,
    },
  });

  const unpricedTicket = await db.ticketCategory.create({
    data: {
      eventId: event.id,
      slug: 'early-bird',
      name: 'Early Bird',
      benefits: [],
      approval,
    },
  });

  return { event, pkg, otherPackage, booths, otherBooth, ticket, unpricedTicket };
}

export function customerInput(email = 'buyer@example.invalid') {
  return {
    fullName: 'Test Buyer',
    email,
    phoneE164: '+233241234567',
    marketingOptIn: false,
  };
}

export async function createStaff(
  role: 'SUPER_ADMIN' | 'DOOR_STAFF' | 'DOOR_SUPERVISOR' = 'DOOR_STAFF',
  email = `${role.toLowerCase()}@example.invalid`,
) {
  const db = testDb();
  return db.staffAccount.create({
    data: {
      email,
      fullName: `Test ${role}`,
      role,
      passwordHash: await hashPassword('a-long-enough-test-password'),
    },
  });
}
