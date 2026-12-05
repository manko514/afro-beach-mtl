/**
 * Prints every booth package as the site will show it: price, capacity,
 * bottle count and the bottles themselves.
 *
 * The card prints bottleCount and the drawer prints the list, so the two can
 * drift apart; this puts them on the same line. Run it against the live
 * DATABASE_URL to see what the live site is actually charging, which is not
 * necessarily what scripts/seed.ts says — the seed only governs a database
 * being built from scratch.
 *
 *   node --import tsx scripts/dev/show-packages.ts
 */
import { PrismaClient } from '@prisma/client';

const db = new PrismaClient({ datasources: { db: { url: process.env.DATABASE_URL! } } });

const packages = await db.boothPackage.findMany({
  orderBy: { sortOrder: 'asc' },
  include: { bottles: { include: { bottle: true }, orderBy: { sortOrder: 'asc' } } },
});

for (const pkg of packages) {
  const listed = pkg.bottles.reduce((sum, entry) => sum + entry.quantity, 0);
  const agree = listed === pkg.bottleCount ? '' : `  <-- list comes to ${listed}`;
  console.log(
    `${pkg.name} (${pkg.slug}) — GH₵${(pkg.priceGhsMinor / 100).toLocaleString()} / US$${(
      pkg.priceUsdMinor / 100
    ).toLocaleString()} · ${pkg.minGuests}–${pkg.maxGuests} guests · ${pkg.bottleCount} bottles · ${pkg.approval}${agree}`,
  );
  if (pkg.bottles.length === 0) console.log('     (no bottles listed)');
  for (const entry of pkg.bottles) {
    console.log(`     ${entry.quantity} × ${entry.bottle.name}`);
  }
}

await db.$disconnect();
