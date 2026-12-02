/**
 * Approves a supplied asset for publication, recording why it may be used.
 *
 * The licence reference is not decoration: the database refuses the APPROVED
 * status without one, because an image on the public page is either the
 * organisers' to publish or it is somebody else's property. Whatever is passed
 * here is what the asset register will show as the basis.
 *
 *   node --import tsx scripts/dev/approve-asset.ts <ASSET-KEY> "<licence reference>"
 */
import { PrismaClient } from '@prisma/client';

const [key, licenceRef] = process.argv.slice(2);
if (!key || !licenceRef) {
  throw new Error('Usage: approve-asset.ts <ASSET-KEY> "<licence reference>"');
}

const db = new PrismaClient({ datasources: { db: { url: process.env.DATABASE_URL! } } });

const asset = await db.mediaAsset.findUniqueOrThrow({ where: { key } });
if (!asset.fileId && !asset.url) {
  throw new Error(`${key} has no file — there is nothing to approve.`);
}

const updated = await db.mediaAsset.update({
  where: { key },
  data: { status: 'APPROVED', licenceRef },
});

await db.auditLog.create({
  data: {
    action: 'media.approve',
    entity: 'MediaAsset',
    entityId: asset.id,
    actorLabel: 'scripts/dev/approve-asset.ts',
    before: { status: asset.status, licenceRef: asset.licenceRef },
    after: { status: updated.status, licenceRef: updated.licenceRef },
  },
});

console.log(`${key}: ${asset.status} -> ${updated.status} (${updated.licenceRef})`);
await db.$disconnect();
