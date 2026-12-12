/**
 * What the site has actually captured: customers, orders, booth holds.
 *
 * The sibling of show-payments.ts. Read-only — it writes nothing and takes no
 * arguments, so it is safe to run against the live DATABASE_URL when someone
 * asks whether any interest has come in.
 *
 *   node --env-file=.env.local --import tsx scripts/dev/show-demand.ts
 */
import { PrismaClient } from '@prisma/client';

const db = new PrismaClient({ datasources: { db: { url: process.env.DATABASE_URL! } } });

const [customers, orders, reservations, payments, credentials, checkIns] = await Promise.all([
  db.customer.count(),
  db.order.findMany({
    orderBy: { createdAt: 'desc' },
    select: { reference: true, status: true, createdAt: true, totalMinor: true, currency: true },
  }),
  db.boothReservation.findMany({
    orderBy: { createdAt: 'desc' },
    select: { createdAt: true, status: true, heldUntil: true, booth: { select: { code: true, section: true } } },
  }),
  db.payment.count(),
  db.credential.count(),
  db.checkIn.count(),
]);

const byStatus = orders.reduce<Record<string, number>>((acc, o) => {
  acc[o.status] = (acc[o.status] ?? 0) + 1;
  return acc;
}, {});

console.log('customers        ', customers);
console.log('orders           ', orders.length, Object.keys(byStatus).length ? byStatus : '');
console.log('booth holds      ', reservations.length);
console.log('payments         ', payments);
console.log('issued tickets   ', credentials);
console.log('check-ins        ', checkIns);

if (orders.length) {
  console.log('\nmost recent orders:');
  for (const o of orders.slice(0, 10)) {
    console.log(`  ${o.createdAt.toISOString().slice(0, 16)}  ${o.reference}  ${o.status}  ${o.currency} ${(o.totalMinor / 100).toLocaleString()}`);
  }
}
if (reservations.length) {
  console.log('\nbooth holds:');
  for (const r of reservations.slice(0, 10)) {
    console.log(`  ${r.createdAt.toISOString().slice(0, 16)}  booth ${r.booth?.code ?? "?"}  ${r.status}  held until ${r.heldUntil?.toISOString().slice(0, 16) ?? '-'}`);
  }
}

await db.$disconnect();
