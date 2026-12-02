/**
 * Loads an artist's promotional image from the command line.
 *
 * Same inspection as an upload through the admin; the focal point is given
 * because the artist cards are portrait and most supplied artwork is not.
 *
 *   node --import tsx scripts/dev/load-artist-photo.ts <KEY> <path> <focalX> <focalY> "<licence>"
 */
import { readFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { PrismaClient } from '@prisma/client';
import { inspect } from '../../src/lib/media/inspect';

const [key, path, fx, fy, licenceRef] = process.argv.slice(2);
if (!key || !path) throw new Error('Usage: load-artist-photo.ts <KEY> <path> [focalX] [focalY] "<licence>"');

const db = new PrismaClient({ datasources: { db: { url: process.env.DATABASE_URL! } } });
const asset = await db.mediaAsset.findUniqueOrThrow({ where: { key } });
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
      originalName: path.split(/[\/]/).pop() ?? null,
    },
  });
  await tx.mediaAsset.update({
    where: { id: asset.id },
    data: {
      fileId: file.id,
      width: inspection.width,
      height: inspection.height,
      focalX: fx ? Number(fx) : 50,
      focalY: fy ? Number(fy) : 50,
      ...(licenceRef ? { licenceRef, status: 'APPROVED' as const } : { status: 'SUPPLIED' as const }),
    },
  });
  if (previousFileId) await tx.mediaFile.delete({ where: { id: previousFileId } }).catch(() => {});
});

console.log(`${key}: ${inspection.contentType} ${inspection.width}x${inspection.height}, focal ${fx ?? 50}/${fy ?? 50}, ${licenceRef ? 'approved' : 'supplied'}`);
await db.$disconnect();
