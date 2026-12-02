/**
 * Sets an asset's focal point, as percentages from the top left.
 *
 * Every frame on the site crops to a different shape; the focal point is how
 * an asset says which part of it must stay in view.
 *
 *   node --import tsx scripts/dev/set-focal.ts <ASSET-KEY> <x> <y>
 */
import { PrismaClient } from '@prisma/client';

const [key, x, y] = process.argv.slice(2);
if (!key || x === undefined || y === undefined) {
  throw new Error('Usage: set-focal.ts <ASSET-KEY> <x> <y>');
}

const db = new PrismaClient({ datasources: { db: { url: process.env.DATABASE_URL! } } });
const asset = await db.mediaAsset.update({
  where: { key },
  data: { focalX: Number(x), focalY: Number(y) },
});
console.log(`${asset.key}: focal ${asset.focalX}/${asset.focalY}`);
await db.$disconnect();
