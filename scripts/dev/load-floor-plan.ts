/**
 * Loads a floor plan into the asset register from the command line.
 *
 * The admin can do this by dropping a file on /admin/content; this exists so
 * the plan can be loaded into a deployment without a browser session, and it
 * goes through exactly the same inspection — the bytes decide what the file is,
 * not its name.
 *
 *   node --import tsx scripts/dev/load-floor-plan.ts <path> "<licence reference>"
 */
import { readFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { PrismaClient } from '@prisma/client';
import { inspect } from '../../src/lib/media/inspect';

const [path, licenceRef] = process.argv.slice(2);
if (!path) throw new Error('Usage: load-floor-plan.ts <path> "<licence reference>"');

const db = new PrismaClient({ datasources: { db: { url: process.env.DATABASE_URL! } } });

const asset = await db.mediaAsset.findUniqueOrThrow({ where: { key: 'FLOORPLAN-01' } });
const bytes = new Uint8Array(readFileSync(path));
const inspection = inspect(bytes, asset.category);

const previousFileId = asset.fileId;

await db.$transaction(async (tx) => {
  const file = await tx.mediaFile.create({
    data: {
      id: randomUUID(),
      contentType: inspection.contentType,
      byteSize: inspection.byteSize,
      width: inspection.width,
      height: inspection.height,
      checksum: inspection.checksum,
      data: Buffer.from(bytes),
      originalName: path.split(/[\\/]/).pop() ?? null,
    },
  });

  await tx.mediaAsset.update({
    where: { id: asset.id },
    data: {
      fileId: file.id,
      width: inspection.width,
      height: inspection.height,
      altText: 'Floor plan of Alora Beach Resort showing the numbered seating positions.',
      // A licence reference is required before anything is published; without
      // one the database refuses the APPROVED status outright.
      ...(licenceRef ? { licenceRef, status: 'APPROVED' as const } : { status: 'SUPPLIED' as const }),
    },
  });

  if (previousFileId) await tx.mediaFile.delete({ where: { id: previousFileId } }).catch(() => {});
});

await db.auditLog.create({
  data: {
    action: 'media.upload',
    entity: 'MediaAsset',
    entityId: asset.id,
    actorLabel: 'scripts/dev/load-floor-plan.ts',
    after: {
      key: asset.key,
      contentType: inspection.contentType,
      width: inspection.width,
      height: inspection.height,
      checksum: inspection.checksum,
    },
  },
});

console.log(
  `FLOORPLAN-01: ${inspection.contentType} ${inspection.width}x${inspection.height}, ` +
    `${(inspection.byteSize / 1024).toFixed(0)}KB, ${licenceRef ? 'approved' : 'supplied (not published)'}`,
);
await db.$disconnect();
