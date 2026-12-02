/**
 * Sets (or clears) the external address on the card payment instruction —
 * where tickets are actually bought.
 *
 * The page reads this one field: while it is empty nothing offers a ticket
 * for sale, and the moment it holds an https address every "Get tickets"
 * hands the visitor over to it.
 *
 *   node --import tsx scripts/dev/set-card-url.ts <https url | --clear>
 */
import { PrismaClient } from '@prisma/client';

const [value] = process.argv.slice(2);
if (!value) throw new Error('Usage: set-card-url.ts <https url | --clear>');
const url = value === '--clear' ? null : value;
if (url !== null && !url.startsWith('https://')) throw new Error('The address must start with https://');

const db = new PrismaClient({ datasources: { db: { url: process.env.DATABASE_URL! } } });
const card = await db.paymentInstruction.findFirstOrThrow({ where: { method: 'CARD' } });
const after = await db.paymentInstruction.update({
  where: { id: card.id },
  data: { externalUrl: url },
});

await db.auditLog.create({
  data: {
    action: 'content.payment.externalUrl',
    entity: 'PaymentInstruction',
    entityId: card.id,
    actorLabel: 'scripts/dev/set-card-url.ts',
    before: { externalUrl: card.externalUrl },
    after: { externalUrl: after.externalUrl },
  },
});

console.log(`CARD externalUrl: ${card.externalUrl ?? 'none'} -> ${after.externalUrl ?? 'none'}`);
await db.$disconnect();
