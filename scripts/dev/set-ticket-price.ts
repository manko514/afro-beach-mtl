/**
 * Sets a ticket category's price, in whole currency units.
 *
 * Prices are stored in minor units; this takes the figure as a person writes
 * it and converts. A currency may be omitted, and omitting one is meaningful:
 * a category with no cedi price is not on sale to anybody paying in cedis.
 *
 *   node --import tsx scripts/dev/set-ticket-price.ts <slug> --usd 30 [--ghs 360]
 */
import { PrismaClient } from '@prisma/client';

const [slug, ...rest] = process.argv.slice(2);
if (!slug) throw new Error('Usage: set-ticket-price.ts <slug> --usd <n> [--ghs <n>]');

function flag(name: string): number | undefined {
  const at = rest.indexOf(`--${name}`);
  if (at < 0) return undefined;
  const value = Number(rest[at + 1]);
  if (!Number.isFinite(value) || value <= 0) throw new Error(`--${name} needs a positive number`);
  return Math.round(value * 100);
}

const usd = flag('usd');
const ghs = flag('ghs');
if (usd === undefined && ghs === undefined) throw new Error('Give --usd, --ghs, or both.');

const db = new PrismaClient({ datasources: { db: { url: process.env.DATABASE_URL! } } });
const before = await db.ticketCategory.findFirstOrThrow({ where: { slug } });
const after = await db.ticketCategory.update({
  where: { id: before.id },
  data: {
    ...(usd === undefined ? {} : { priceUsdMinor: usd }),
    ...(ghs === undefined ? {} : { priceGhsMinor: ghs }),
  },
});

await db.auditLog.create({
  data: {
    action: 'content.ticket.price',
    entity: 'TicketCategory',
    entityId: after.id,
    actorLabel: 'scripts/dev/set-ticket-price.ts',
    before: { usd: before.priceUsdMinor, ghs: before.priceGhsMinor },
    after: { usd: after.priceUsdMinor, ghs: after.priceGhsMinor },
  },
});

console.log(`${after.slug}: usd=${after.priceUsdMinor} ghs=${after.priceGhsMinor} (${after.approval})`);
await db.$disconnect();
