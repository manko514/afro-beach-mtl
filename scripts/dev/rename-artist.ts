/**
 * Renames an artist, and the asset-register entry that is keyed off the name.
 *
 * The seed derives an artist's photograph key from their name, so a rename
 * done only on the artist row would leave the old register entry behind and
 * make the next seed create a second one. This moves both, in one transaction,
 * and refuses rather than guessing if the destination already exists.
 *
 *   node --import tsx scripts/dev/rename-artist.ts "<old name>" "<new name>"
 */
import { PrismaClient } from '@prisma/client';

const [oldName, newName] = process.argv.slice(2);
if (!oldName || !newName) {
  throw new Error('Usage: rename-artist.ts "<old name>" "<new name>"');
}

const assetKey = (name: string) => `ARTIST-${name.toUpperCase().replace(/[^A-Z0-9]+/g, '-')}`;
const oldKey = assetKey(oldName);
const newKey = assetKey(newName);

const db = new PrismaClient({ datasources: { db: { url: process.env.DATABASE_URL! } } });

const artist = await db.artist.findFirst({ where: { name: oldName } });
if (!artist) throw new Error(`No artist named "${oldName}".`);
if (await db.artist.findFirst({ where: { name: newName, eventId: artist.eventId } })) {
  throw new Error(`An artist named "${newName}" already exists — merge them by hand.`);
}

await db.$transaction(async (tx) => {
  if (oldKey !== newKey) {
    const existing = await tx.mediaAsset.findUnique({ where: { key: oldKey } });
    if (existing) {
      if (await tx.mediaAsset.findUnique({ where: { key: newKey } })) {
        throw new Error(`Asset ${newKey} already exists — merge them by hand.`);
      }
      await tx.mediaAsset.update({
        where: { key: oldKey },
        data: {
          key: newKey,
          requiredSpec: existing.requiredSpec.split(oldName).join(newName),
          altText: existing.altText ? existing.altText.split(oldName).join(newName) : null,
        },
      });
    }
  }

  await tx.artist.update({ where: { id: artist.id }, data: { name: newName } });

  await tx.auditLog.create({
    data: {
      action: 'content.artist.rename',
      entity: 'Artist',
      entityId: artist.id,
      actorLabel: 'scripts/dev/rename-artist.ts',
      before: { name: oldName, assetKey: oldKey },
      after: { name: newName, assetKey: newKey },
    },
  });
});

console.log(`${oldName} -> ${newName}${oldKey === newKey ? '' : `; asset ${oldKey} -> ${newKey}`}`);
await db.$disconnect();
