import { PrismaClient } from '@prisma/client';
const db = new PrismaClient({ datasources: { db: { url: process.env.DATABASE_URL! } } });
const e = await db.event.findFirstOrThrow();
console.log({
  supportEmail: e.supportEmail,
  supportPhone: e.supportPhone,
  whatsappNumber: e.whatsappNumber,
  instagramUrl: e.instagramUrl,
  venueWebsite: e.venueWebsite,
});
await db.$disconnect();
