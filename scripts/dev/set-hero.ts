/**
 * Points the event's hero at a registered asset, by key, from the command line.
 *
 * The admin can do this on /admin/content; this exists so a deployment can be
 * set up without a browser session. It refuses anything that is not approved
 * and does not have a file, because the page would then render a placeholder.
 *
 *   node --import tsx scripts/dev/set-hero.ts <ASSET-KEY> ["<alt text>"]
 */
import { PrismaClient } from '@prisma/client';

const [key, altText] = process.argv.slice(2);
if (!key) throw new Error('Usage: set-hero.ts <ASSET-KEY> ["<alt text>"]');

const db = new PrismaClient({ datasources: { db: { url: process.env.DATABASE_URL! } } });

const asset = await db.mediaAsset.findUniqueOrThrow({ where: { key } });
if (asset.status !== 'APPROVED' || !asset.fileId) {
  throw new Error(`${key} is ${asset.status}${asset.fileId ? '' : ' with no file'} — it would render as a placeholder.`);
}

if (altText) await db.mediaAsset.update({ where: { id: asset.id }, data: { altText } });

const event = await db.event.findFirstOrThrow();
await db.event.update({ where: { id: event.id }, data: { heroAssetId: asset.id } });

await db.auditLog.create({
  data: {
    action: 'content.hero',
    entity: 'Event',
    entityId: event.id,
    actorLabel: 'scripts/dev/set-hero.ts',
    after: { heroAssetKey: asset.key, category: asset.category },
  },
});

console.log(
  `hero -> ${asset.key} (${asset.category}) ${asset.width}x${asset.height}; ` +
    `approved assets: ${await db.mediaAsset.count({ where: { status: 'APPROVED' } })} of ${await db.mediaAsset.count()}`,
);
await db.$disconnect();
