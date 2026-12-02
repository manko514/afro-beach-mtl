/**
 * Live smoke test: places a sandbox booth order against the deployed site.
 *
 * The thing this proves that local testing cannot is that Prisma's interactive
 * transactions — which is how a booth is held atomically — survive a
 * transaction-mode connection pooler on a serverless runtime. That is the
 * classic production-only failure for this stack.
 *
 * It cleans up after itself.
 */
import { PrismaClient } from '@prisma/client';

const BASE = process.argv[2] ?? 'https://afro-beach-mtl.vercel.app';
const db = new PrismaClient({ datasources: { db: { url: process.env.DATABASE_URL! } } });
const log = (ok: boolean, name: string, detail = '') =>
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`);

const pkg = await db.boothPackage.findFirstOrThrow({ where: { slug: 'bombele' } });
const booth = await db.booth.findFirstOrThrow({
  where: { packageId: pkg.id, isSellable: true, reservations: { none: { status: { in: ['HELD', 'CONFIRMED'] } } } },
  orderBy: { code: 'asc' },
});

const response = await fetch(`${BASE}/api/checkout/orders`, {
  method: 'POST',
  headers: { 'content-type': 'application/json', Origin: BASE },
  body: JSON.stringify({
    customer: {
      fullName: 'Deployment Smoke Test',
      email: 'smoke-test@example.invalid',
      phoneE164: '+233240000000',
      marketingOptIn: false,
    },
    cart: { kind: 'BOOTH', packageId: pkg.id, boothId: booth.id, guestCount: 10, upgrades: [] },
  }),
});
const body = (await response.json()) as { reference?: string; totalMinor?: number; error?: string };

log(response.ok, 'order created on production', body.error ?? `${body.reference} / ${body.totalMinor}`);

if (body.reference) {
  const order = await db.order.findUnique({
    where: { reference: body.reference },
    include: { reservations: { include: { booth: true } }, items: true },
  });
  log(order?.status === 'PENDING_PAYMENT', 'order persisted', order?.status ?? 'missing');
  log(order?.reservations.length === 1, 'booth held in the same transaction', order?.reservations[0]?.booth.code ?? 'none');
  log(order?.totalMinor === pkg.priceGhsMinor, 'priced from the database', String(order?.totalMinor));
  log(order?.salesMode === 'SANDBOX', 'stamped as a test order', order?.salesMode ?? '');

  // The booth must now be unavailable to anyone else.
  const second = await fetch(`${BASE}/api/checkout/orders`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', Origin: BASE },
    body: JSON.stringify({
      customer: { fullName: 'Second Buyer', email: 'smoke-test-2@example.invalid', phoneE164: '+233240000001', marketingOptIn: false },
      cart: { kind: 'BOOTH', packageId: pkg.id, boothId: booth.id, guestCount: 10, upgrades: [] },
    }),
  });
  const secondBody = (await second.json()) as { code?: string };
  log(second.status === 409 || secondBody.code === 'BOOTH_TAKEN', 'the same booth cannot be taken twice', secondBody.code ?? String(second.status));

  // Clean up: nothing of this should survive in the organisers' data.
  await db.order.deleteMany({ where: { customer: { email: { startsWith: 'smoke-test' } } } });
  await db.customer.deleteMany({ where: { email: { startsWith: 'smoke-test' } } });
  const left = await db.order.count();
  log(left === 0, 'test data removed', `${left} orders remain`);
}

await db.$disconnect();
