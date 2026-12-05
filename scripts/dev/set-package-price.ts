/**
 * Sets a booth package's price, in whole currency units.
 *
 * The sibling of set-ticket-price.ts, and for the same reason: a price is a
 * row in the database, not a line in the code, so a deploy does not move it.
 * Changing what the live site charges means running this against the live
 * DATABASE_URL, or editing the package on /admin/packages.
 *
 * Prices are stored in minor units; this takes the figure as a person writes
 * it and converts. Either currency may be omitted. Approval state is NOT
 * touched: a package that was PROVISIONAL stays PROVISIONAL at its new price,
 * because a figure being corrected is not the same as a figure being cleared
 * for sale.
 *
 *   node --import tsx scripts/dev/set-package-price.ts <slug> --ghs 20000 [--usd 1666]
 */
import { PrismaClient } from '@prisma/client';

const [slug, ...rest] = process.argv.slice(2);
if (!slug) throw new Error('Usage: set-package-price.ts <slug> --ghs <n> [--usd <n>]');

function flag(name: string): number | undefined {
  const at = rest.indexOf(`--${name}`);
  if (at < 0) return undefined;
  const value = Number(rest[at + 1]);
  if (!Number.isFinite(value) || value <= 0) throw new Error(`--${name} needs a positive number`);
  return Math.round(value * 100);
}

const ghs = flag('ghs');
const usd = flag('usd');
if (ghs === undefined && usd === undefined) throw new Error('Give --ghs, --usd, or both.');

const db = new PrismaClient({ datasources: { db: { url: process.env.DATABASE_URL! } } });

const before = await db.boothPackage.findFirstOrThrow({ where: { slug } });
const after = await db.boothPackage.update({
  where: { id: before.id },
  data: {
    ...(ghs === undefined ? {} : { priceGhsMinor: ghs }),
    ...(usd === undefined ? {} : { priceUsdMinor: usd }),
  },
});

await db.auditLog.create({
  data: {
    action: 'content.package.price',
    entity: 'BoothPackage',
    entityId: after.id,
    actorLabel: 'scripts/dev/set-package-price.ts',
    before: { usd: before.priceUsdMinor, ghs: before.priceGhsMinor },
    after: { usd: after.priceUsdMinor, ghs: after.priceGhsMinor },
  },
});

console.log(
  `${after.name} (${after.slug}): GH₵${(after.priceGhsMinor / 100).toLocaleString()} / US$${(after.priceUsdMinor / 100).toLocaleString()} — approval ${after.approval}`,
);

await db.$disconnect();
