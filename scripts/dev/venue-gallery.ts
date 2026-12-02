/**
 * Shows the venue gallery in order, and optionally moves one entry to the
 * front. The half-page panel on the page leads with the first entry that is
 * approved and has a file, so the order here decides which photograph a
 * visitor sees first.
 *
 *   node --import tsx scripts/dev/venue-gallery.ts            # list
 *   node --import tsx scripts/dev/venue-gallery.ts <ASSET-KEY> # move to front
 */
import { PrismaClient } from '@prisma/client';

const [lead] = process.argv.slice(2);
const db = new PrismaClient({ datasources: { db: { url: process.env.DATABASE_URL! } } });

const items = await db.venueGalleryItem.findMany({
  orderBy: { sortOrder: 'asc' },
  include: { asset: true },
});

if (lead) {
  const target = items.find((item) => item.asset.key === lead);
  if (!target) throw new Error(`${lead} is not in the venue gallery.`);
  const rest = items.filter((item) => item.id !== target.id);
  await db.$transaction([
    ...[target, ...rest].map((item, index) =>
      db.venueGalleryItem.update({ where: { id: item.id }, data: { sortOrder: index } }),
    ),
  ]);
}

const after = await db.venueGalleryItem.findMany({
  orderBy: { sortOrder: 'asc' },
  include: { asset: true },
});
console.log(
  after.map((i) => `${i.sortOrder} ${i.asset.key} [${i.asset.status}]`).join('\n'),
);
await db.$disconnect();
