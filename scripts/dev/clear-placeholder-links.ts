/**
 * Removes contact links that are still placeholders.
 *
 * A placeholder shown as text reads as "to be confirmed"; the same
 * placeholder behind a link is a live, clickable address that goes nowhere —
 * or worse, somewhere. The fields are optional, so the page simply drops the
 * link until a real one is supplied.
 *
 *   node --import tsx scripts/dev/clear-placeholder-links.ts
 */
import { PrismaClient } from '@prisma/client';

const db = new PrismaClient({ datasources: { db: { url: process.env.DATABASE_URL! } } });
const event = await db.event.findFirstOrThrow();

const digitsAreFake = (value: string | null) =>
  value !== null && /^0+$/.test(value.replace(/\D/g, '').replace(/^233/, ''));
const instagramIsFake =
  event.instagramUrl !== null && /^https:\/\/(www\.)?instagram\.com\/?$/i.test(event.instagramUrl.trim());

const data = {
  ...(digitsAreFake(event.whatsappNumber) ? { whatsappNumber: null } : {}),
  ...(instagramIsFake ? { instagramUrl: null } : {}),
};

if (Object.keys(data).length === 0) {
  console.log('nothing to clear');
} else {
  const after = await db.event.update({ where: { id: event.id }, data });
  await db.auditLog.create({
    data: {
      action: 'content.contacts',
      entity: 'Event',
      entityId: event.id,
      actorLabel: 'scripts/dev/clear-placeholder-links.ts',
      before: { whatsappNumber: event.whatsappNumber, instagramUrl: event.instagramUrl },
      after: { whatsappNumber: after.whatsappNumber, instagramUrl: after.instagramUrl },
    },
  });
  console.log(`whatsapp -> ${after.whatsappNumber ?? 'removed'}; instagram -> ${after.instagramUrl ?? 'removed'}`);
}
await db.$disconnect();
