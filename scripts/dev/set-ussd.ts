/**
 * Writes the confirmed USSD dial string into the mobile money instruction.
 *
 * The page reads the code out of these steps, so this is the one place it
 * lives. The remaining steps stay as they are: a dial string is not a menu,
 * and the menu options and merchant number are still owed.
 *
 *   node --import tsx scripts/dev/set-ussd.ts "*714*11*90#"
 */
import { PrismaClient } from '@prisma/client';

const [code] = process.argv.slice(2);
if (!code || !code.startsWith('*') || !code.endsWith('#')) {
  throw new Error('Usage: set-ussd.ts "*123*4#"');
}

const db = new PrismaClient({ datasources: { db: { url: process.env.DATABASE_URL! } } });
const momo = await db.paymentInstruction.findFirstOrThrow({ where: { method: 'MOBILE_MONEY' } });
const steps = [...momo.steps];
steps[0] = `Dial ${code} on the phone your mobile money is registered to.`;
const after = await db.paymentInstruction.update({ where: { id: momo.id }, data: { steps } });

await db.auditLog.create({
  data: {
    action: 'content.payment.ussd',
    entity: 'PaymentInstruction',
    entityId: momo.id,
    actorLabel: 'scripts/dev/set-ussd.ts',
    before: { steps: momo.steps },
    after: { steps: after.steps },
  },
});

console.log(`step 1: ${after.steps[0]}`);
await db.$disconnect();
