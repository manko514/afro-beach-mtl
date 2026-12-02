/** Ad-hoc inspection of one order. Usage: npm run db:inspect -- ABM-XXXXXX */
import { PrismaClient } from '@prisma/client';
const db = new PrismaClient();
const reference = process.argv[2];
const order = await db.order.findFirst({
  where: { reference },
  include: { credentials: true, payments: true, reservations: { include: { booth: true } } },
});
if (!order) { console.log('no such order'); } else {
  console.log('status', order.status, '| paid', order.amountPaidMinor, '| fee', order.feeMinor);
  console.log('payments   ', order.payments.map((p) => `${p.provider}/${p.status}/${p.providerReference}`));
  console.log('reservation', order.reservations.map((r) => `${r.booth.code}:${r.status}`));
  console.log('credentials', order.credentials.length, order.credentials.map((c) => `${c.kind} ${c.shortCode} admits ${c.maxAdmissions}`));
}
const hooks = await db.webhookEvent.findMany({ where: { provider: 'SANDBOX' } });
console.log('webhook rows', hooks.map((h) => `${h.externalId.slice(0, 24)} processed=${Boolean(h.processedAt)}`));
await db.$disconnect();
