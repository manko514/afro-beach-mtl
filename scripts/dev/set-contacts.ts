/**
 * Sets the event's public contact details.
 *
 *   node --import tsx scripts/dev/set-contacts.ts --email a@b.com --phone "+233 ..." [--whatsapp "+233 ..."]
 *
 * Only what is passed is changed; a detail nobody has confirmed keeps its
 * placeholder rather than borrowing another one that looks close enough.
 */
import { PrismaClient } from '@prisma/client';

const args = process.argv.slice(2);
function flag(name: string): string | undefined {
  const at = args.indexOf(`--${name}`);
  if (at < 0) return undefined;
  const value = args[at + 1];
  if (!value || value.startsWith('--')) throw new Error(`--${name} needs a value`);
  return value;
}

const email = flag('email');
const phone = flag('phone');
const whatsapp = flag('whatsapp');
if (!email && !phone && !whatsapp) throw new Error('Nothing to set.');
if (email && !email.includes('@')) throw new Error('That is not an email address.');

const db = new PrismaClient({ datasources: { db: { url: process.env.DATABASE_URL! } } });
const before = await db.event.findFirstOrThrow();
const after = await db.event.update({
  where: { id: before.id },
  data: {
    ...(email ? { supportEmail: email } : {}),
    ...(phone ? { supportPhone: phone } : {}),
    ...(whatsapp ? { whatsappNumber: whatsapp } : {}),
  },
});

await db.auditLog.create({
  data: {
    action: 'content.contacts',
    entity: 'Event',
    entityId: before.id,
    actorLabel: 'scripts/dev/set-contacts.ts',
    before: {
      supportEmail: before.supportEmail,
      supportPhone: before.supportPhone,
      whatsappNumber: before.whatsappNumber,
    },
    after: {
      supportEmail: after.supportEmail,
      supportPhone: after.supportPhone,
      whatsappNumber: after.whatsappNumber,
    },
  },
});

console.log(
  `email ${before.supportEmail} -> ${after.supportEmail}\n` +
    `phone ${before.supportPhone} -> ${after.supportPhone}\n` +
    `whatsapp ${before.whatsappNumber} -> ${after.whatsappNumber}`,
);
await db.$disconnect();
