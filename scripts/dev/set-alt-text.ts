/**
 * Sets an asset's alternative text from the command line.
 *
 *   node --import tsx scripts/dev/set-alt-text.ts <ASSET-KEY> "<alt text>"
 */
import { PrismaClient } from '@prisma/client';

const [key, altText] = process.argv.slice(2);
if (!key || !altText) throw new Error('Usage: set-alt-text.ts <ASSET-KEY> "<alt text>"');

const db = new PrismaClient({ datasources: { db: { url: process.env.DATABASE_URL! } } });
const asset = await db.mediaAsset.update({ where: { key }, data: { altText } });
console.log(`${asset.key}: ${asset.altText}`);
await db.$disconnect();
