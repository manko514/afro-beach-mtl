/**
 * Puts the top of the page back to the photographic hero.
 *
 * The hero asset is ALORA-HERO-01 — the venue photograph the brief asks for.
 * Until a licensed file is supplied it renders as a labelled placeholder with
 * the headline over it, which is the design the brief describes.
 *
 *   node --import tsx scripts/dev/reset-hero.ts
 */
import { PrismaClient } from '@prisma/client';

const db = new PrismaClient({ datasources: { db: { url: process.env.DATABASE_URL! } } });

const hero = await db.mediaAsset.findUniqueOrThrow({ where: { key: 'ALORA-HERO-01' } });
const event = await db.event.findFirstOrThrow();
await db.event.update({ where: { id: event.id }, data: { heroAssetId: hero.id } });

await db.auditLog.create({
  data: {
    action: 'content.hero',
    entity: 'Event',
    entityId: event.id,
    actorLabel: 'scripts/dev/reset-hero.ts',
    after: { heroAssetKey: hero.key, category: hero.category },
  },
});

console.log(`hero -> ${hero.key} (${hero.category}, ${hero.status})`);
await db.$disconnect();
