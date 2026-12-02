/**
 * Renames a booth package and sets the line beneath it.
 *
 * The slug is left alone on purpose: booths, orders and the wordmark styling
 * all key off it, and a name is a label the organisers may change again.
 *
 *   node --import tsx scripts/dev/rename-package.ts <slug> "<name>" ["<subtitle>"]
 */
import { PrismaClient } from '@prisma/client';

const [slug, name, subtitle] = process.argv.slice(2);
if (!slug || !name) throw new Error('Usage: rename-package.ts <slug> "<name>" ["<subtitle>"]');

const db = new PrismaClient({ datasources: { db: { url: process.env.DATABASE_URL! } } });
const before = await db.boothPackage.findFirstOrThrow({ where: { slug } });
const after = await db.boothPackage.update({
  where: { id: before.id },
  data: { name, ...(subtitle ? { subtitle } : {}) },
});

await db.auditLog.create({
  data: {
    action: 'content.package.rename',
    entity: 'BoothPackage',
    entityId: before.id,
    actorLabel: 'scripts/dev/rename-package.ts',
    before: { name: before.name, subtitle: before.subtitle },
    after: { name: after.name, subtitle: after.subtitle },
  },
});

console.log(`${slug}: "${before.name}" -> "${after.name}" | ${after.subtitle}`);
await db.$disconnect();
