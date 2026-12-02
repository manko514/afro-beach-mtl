import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { BoothTakenError, CheckoutError, createOrder } from '@/lib/orders/create';
import { releaseExpired } from '@/lib/orders/expire';
import { settlePayment } from '@/lib/orders/settle';
import { collectReleaseBlockers, mayGoLive } from '@/lib/release-guard';
import { SandboxProvider, recordSandboxOutcome } from '@/lib/payments/sandbox';
import {
  createEvent,
  customerInput,
  disconnect,
  resetDatabase,
  testDb,
  type Fixture,
} from './helpers/fixtures';

/**
 * The journeys the brief asks us to test: simultaneous reservations, failed
 * payments, duplicate webhooks, expired holds, refunds and credential reuse.
 *
 * These run against a real Postgres, which is the only way they mean anything —
 * the double-booking test passes trivially against a fake that has no unique
 * index, and that is exactly the bug it exists to catch.
 */

const EVENT_SLUG = 'afro-beach-mtl-africa-2026';
let fixture: Fixture;

beforeEach(async () => {
  await resetDatabase();
  fixture = await createEvent();
});

afterAll(async () => {
  await disconnect();
});

describe('creating a booth order', () => {
  it('holds the booth, prices from the database and locks the total', async () => {
    const order = await createOrder(
      {
        customer: customerInput(),
        cart: { kind: 'BOOTH', packageId: fixture.pkg.id, boothId: fixture.booths[0]!.id, guestCount: 10, upgrades: [] },
      },
      { eventSlug: EVENT_SLUG },
    );

    expect(order.totalMinor).toBe(6_000_000);
    expect(order.currency).toBe('GHS');
    expect(order.expiresAt).toBeInstanceOf(Date);

    const db = testDb();
    const row = await db.order.findUniqueOrThrow({
      where: { reference: order.reference },
      include: { reservations: true, items: true },
    });
    expect(row.status).toBe('PENDING_PAYMENT');
    expect(row.reservations).toHaveLength(1);
    expect(row.reservations[0]!.status).toBe('HELD');
    expect(row.reservations[0]!.guestAllowance).toBe(12);
    expect(row.items[0]!.lineTotalMinor).toBe(6_000_000);
  });

  it('lets exactly one of two simultaneous reservations win the same booth', async () => {
    const boothId = fixture.booths[0]!.id;
    const attempt = (email: string) =>
      createOrder(
        {
          customer: customerInput(email),
          cart: { kind: 'BOOTH', packageId: fixture.pkg.id, boothId, guestCount: 10, upgrades: [] },
        },
        { eventSlug: EVENT_SLUG },
      );

    const results = await Promise.allSettled([
      attempt('one@example.invalid'),
      attempt('two@example.invalid'),
      attempt('three@example.invalid'),
    ]);

    const won = results.filter((result) => result.status === 'fulfilled');
    const lost = results.filter((result) => result.status === 'rejected');

    expect(won).toHaveLength(1);
    expect(lost).toHaveLength(2);
    for (const failure of lost) {
      expect((failure as PromiseRejectedResult).reason).toBeInstanceOf(BoothTakenError);
    }

    // And the database agrees: one live reservation, not three.
    const db = testDb();
    const live = await db.boothReservation.count({
      where: { boothId, status: { in: ['HELD', 'CONFIRMED'] } },
    });
    expect(live).toBe(1);
  });

  it('refuses a booth that belongs to a different package', async () => {
    await expect(
      createOrder(
        {
          customer: customerInput(),
          cart: {
            kind: 'BOOTH',
            packageId: fixture.pkg.id,
            boothId: fixture.otherBooth.id,
            guestCount: 4,
            upgrades: [],
          },
        },
        { eventSlug: EVENT_SLUG },
      ),
    ).rejects.toThrow(/different package/);
  });

  it('refuses more guests than the booth admits', async () => {
    await expect(
      createOrder(
        {
          customer: customerInput(),
          cart: { kind: 'BOOTH', packageId: fixture.pkg.id, boothId: fixture.booths[0]!.id, guestCount: 30, upgrades: [] },
        },
        { eventSlug: EVENT_SLUG },
      ),
    ).rejects.toThrow(/admits up to 12/);
  });

  it('refuses an upgrade that has not been approved', async () => {
    const db = testDb();
    const upgrade = await db.packageUpgrade.create({
      data: {
        packageId: fixture.pkg.id,
        name: 'Additional bottle',
        priceGhsMinor: 100_000,
        priceUsdMinor: 8_500,
        isActive: true,
        approval: 'PROVISIONAL',
      },
    });

    // The precondition: the upgrade genuinely exists and is active.
    expect(await db.packageUpgrade.findUnique({ where: { id: upgrade.id } })).not.toBeNull();

    await expect(
      createOrder(
        {
          customer: customerInput(),
          cart: {
            kind: 'BOOTH',
            packageId: fixture.pkg.id,
            boothId: fixture.booths[0]!.id,
            guestCount: 10,
            upgrades: [{ upgradeId: upgrade.id, quantity: 1 }],
          },
        },
        { eventSlug: EVENT_SLUG },
      ),
    ).rejects.toThrow(/no longer offered/);
  });
});

describe('live sales gating', () => {
  it('refuses to sell a provisional package once the event is live', async () => {
    const db = testDb();
    await db.event.update({ where: { id: fixture.event.id }, data: { salesMode: 'LIVE' } });

    await expect(
      createOrder(
        {
          customer: customerInput(),
          cart: { kind: 'BOOTH', packageId: fixture.pkg.id, boothId: fixture.booths[0]!.id, guestCount: 10, upgrades: [] },
        },
        { eventSlug: EVENT_SLUG },
      ),
    ).rejects.toThrow(/not yet released/);
  });

  it('sells the same package once it has been approved', async () => {
    const db = testDb();
    await db.event.update({ where: { id: fixture.event.id }, data: { salesMode: 'LIVE' } });
    await db.boothPackage.update({ where: { id: fixture.pkg.id }, data: { approval: 'APPROVED' } });

    const order = await createOrder(
      {
        customer: customerInput(),
        cart: { kind: 'BOOTH', packageId: fixture.pkg.id, boothId: fixture.booths[0]!.id, guestCount: 10, upgrades: [] },
      },
      { eventSlug: EVENT_SLUG },
    );
    expect(order.totalMinor).toBe(6_000_000);
  });

  it('blocks going live while anything commercial is provisional, and says what', async () => {
    const db = testDb();
    const blockers = await collectReleaseBlockers(db, fixture.event.id);
    expect(mayGoLive(blockers)).toBe(false);
    expect(blockers.some((blocker) => blocker.area === 'packages')).toBe(true);
    expect(blockers.some((blocker) => blocker.area === 'tickets')).toBe(true);
  });
});

describe('tickets', () => {
  it('will not sell a category with no published price', async () => {
    await expect(
      createOrder(
        {
          customer: customerInput(),
          cart: { kind: 'TICKETS', lines: [{ ticketId: fixture.unpricedTicket.id, quantity: 1 }] },
        },
        { eventSlug: EVENT_SLUG },
      ),
    ).rejects.toThrow(/not on sale yet/);
  });

  it('never oversells its inventory, however many buyers arrive at once', async () => {
    const buy = (email: string, quantity: number) =>
      createOrder(
        {
          customer: customerInput(email),
          cart: { kind: 'TICKETS', lines: [{ ticketId: fixture.ticket.id, quantity }] },
        },
        { eventSlug: EVENT_SLUG },
      );

    // Inventory is 2. Four people each want one.
    const results = await Promise.allSettled([
      buy('a@example.invalid', 1),
      buy('b@example.invalid', 1),
      buy('c@example.invalid', 1),
      buy('d@example.invalid', 1),
    ]);

    expect(results.filter((result) => result.status === 'fulfilled')).toHaveLength(2);

    const db = testDb();
    const ticket = await db.ticketCategory.findUniqueOrThrow({ where: { id: fixture.ticket.id } });
    expect(ticket.sold).toBe(2);
    expect(ticket.sold).toBeLessThanOrEqual(ticket.inventory!);
  });
});

describe('promotional codes', () => {
  it('applies a percentage discount and claims the redemption once', async () => {
    const db = testDb();
    await db.promoCode.create({
      data: {
        eventId: fixture.event.id,
        code: 'MTL10',
        type: 'PERCENTAGE',
        value: 1000,
        maxRedemptions: 1,
        appliesToBooths: true,
        appliesToTickets: false,
      },
    });

    const first = await createOrder(
      {
        customer: customerInput('one@example.invalid'),
        cart: { kind: 'BOOTH', packageId: fixture.pkg.id, boothId: fixture.booths[0]!.id, guestCount: 10, upgrades: [] },
        promoCode: 'mtl10',
      },
      { eventSlug: EVENT_SLUG },
    );
    expect(first.totalMinor).toBe(5_400_000);

    // The second buyer is a genuine, otherwise-valid order — it fails only
    // because the single redemption has gone.
    await expect(
      createOrder(
        {
          customer: customerInput('two@example.invalid'),
          cart: { kind: 'BOOTH', packageId: fixture.pkg.id, boothId: fixture.booths[1]!.id, guestCount: 10, upgrades: [] },
          promoCode: 'MTL10',
        },
        { eventSlug: EVENT_SLUG },
      ),
    ).rejects.toBeInstanceOf(CheckoutError);

    expect((await db.promoCode.findFirstOrThrow({ where: { code: 'MTL10' } })).redemptions).toBe(1);
  });

  it('never over-redeems a one-use code, even when two orders race for it', async () => {
    const db = testDb();
    await db.promoCode.create({
      data: {
        eventId: fixture.event.id,
        code: 'RACE',
        type: 'PERCENTAGE',
        value: 1000,
        maxRedemptions: 1,
        appliesToBooths: true,
      },
    });

    // Both pass the "is this code usable" read at the same moment, so the
    // conditional UPDATE is the only thing standing between us and two
    // customers each getting the single remaining redemption.
    const attempt = (email: string, boothIndex: number) =>
      createOrder(
        {
          customer: customerInput(email),
          cart: {
            kind: 'BOOTH',
            packageId: fixture.pkg.id,
            boothId: fixture.booths[boothIndex]!.id,
            guestCount: 10,
            upgrades: [],
          },
          promoCode: 'RACE',
        },
        { eventSlug: EVENT_SLUG },
      );

    const results = await Promise.allSettled([
      attempt('one@example.invalid', 0),
      attempt('two@example.invalid', 1),
    ]);

    expect(results.filter((result) => result.status === 'fulfilled')).toHaveLength(1);
    const promo = await db.promoCode.findFirstOrThrow({ where: { code: 'RACE' } });
    expect(promo.redemptions).toBe(1);
    expect(promo.redemptions).toBeLessThanOrEqual(promo.maxRedemptions!);
  });

  it('refuses a code that does not apply to what is being bought', async () => {
    const db = testDb();
    await db.promoCode.create({
      data: {
        eventId: fixture.event.id,
        code: 'TICKETSONLY',
        type: 'PERCENTAGE',
        value: 1000,
        appliesToBooths: false,
        appliesToTickets: true,
      },
    });

    await expect(
      createOrder(
        {
          customer: customerInput(),
          cart: { kind: 'BOOTH', packageId: fixture.pkg.id, boothId: fixture.booths[0]!.id, guestCount: 10, upgrades: [] },
          promoCode: 'TICKETSONLY',
        },
        { eventSlug: EVENT_SLUG },
      ),
    ).rejects.toBeInstanceOf(CheckoutError);
  });
});

describe('expiry', () => {
  it('releases the booth, the ticket inventory and the promo redemption', async () => {
    const db = testDb();
    await db.promoCode.create({
      data: {
        eventId: fixture.event.id,
        code: 'HOLD',
        type: 'FIXED_AMOUNT',
        value: 10_000,
        maxRedemptions: 1,
        appliesToTickets: true,
      },
    });

    const order = await createOrder(
      {
        customer: customerInput(),
        cart: { kind: 'TICKETS', lines: [{ ticketId: fixture.ticket.id, quantity: 2 }] },
        promoCode: 'HOLD',
      },
      { eventSlug: EVENT_SLUG },
    );

    // Preconditions: the inventory and the redemption really were taken.
    expect((await db.ticketCategory.findUniqueOrThrow({ where: { id: fixture.ticket.id } })).sold).toBe(2);
    expect((await db.promoCode.findFirstOrThrow({ where: { code: 'HOLD' } })).redemptions).toBe(1);

    await db.order.update({
      where: { reference: order.reference },
      data: { expiresAt: new Date(Date.now() - 1000) },
    });

    const swept = await releaseExpired();
    expect(swept.ordersExpired).toBe(1);

    expect((await db.ticketCategory.findUniqueOrThrow({ where: { id: fixture.ticket.id } })).sold).toBe(0);
    expect((await db.promoCode.findFirstOrThrow({ where: { code: 'HOLD' } })).redemptions).toBe(0);
    expect((await db.order.findUniqueOrThrow({ where: { reference: order.reference } })).status).toBe('EXPIRED');
  });

  it('never expires an order that has been paid in the meantime', async () => {
    const db = testDb();
    const order = await createOrder(
      {
        customer: customerInput(),
        cart: { kind: 'BOOTH', packageId: fixture.pkg.id, boothId: fixture.booths[0]!.id, guestCount: 10, upgrades: [] },
      },
      { eventSlug: EVENT_SLUG },
    );
    await db.order.update({
      where: { reference: order.reference },
      data: { status: 'PAID', expiresAt: new Date(Date.now() - 1000) },
    });

    await releaseExpired();

    const after = await db.order.findUniqueOrThrow({
      where: { reference: order.reference },
      include: { reservations: true },
    });
    expect(after.status).toBe('PAID');
    expect(after.reservations[0]!.status).toBe('HELD');
  });

  it('lets a new customer take a booth whose hold has expired, before any sweep runs', async () => {
    const db = testDb();
    const boothId = fixture.booths[0]!.id;

    const first = await createOrder(
      {
        customer: customerInput('one@example.invalid'),
        cart: { kind: 'BOOTH', packageId: fixture.pkg.id, boothId, guestCount: 10, upgrades: [] },
      },
      { eventSlug: EVENT_SLUG },
    );
    await db.boothReservation.updateMany({
      where: { order: { reference: first.reference } },
      data: { heldUntil: new Date(Date.now() - 1000) },
    });

    // No sweep. The order path must handle the stale hold itself.
    const second = await createOrder(
      {
        customer: customerInput('two@example.invalid'),
        cart: { kind: 'BOOTH', packageId: fixture.pkg.id, boothId, guestCount: 10, upgrades: [] },
      },
      { eventSlug: EVENT_SLUG },
    );
    expect(second.reference).not.toBe(first.reference);

    const live = await db.boothReservation.count({
      where: { boothId, status: { in: ['HELD', 'CONFIRMED'] } },
    });
    expect(live).toBe(1);
  });
});

describe('settling a payment', () => {
  const provider = new SandboxProvider('test-secret-0123456789abcdef0123456789abcdef');

  async function placeAndInitiate() {
    const order = await createOrder(
      {
        customer: customerInput(),
        cart: { kind: 'BOOTH', packageId: fixture.pkg.id, boothId: fixture.booths[0]!.id, guestCount: 10, upgrades: [] },
      },
      { eventSlug: EVENT_SLUG },
    );
    const db = testDb();
    const row = await db.order.findUniqueOrThrow({ where: { reference: order.reference } });
    await db.payment.create({
      data: {
        orderId: row.id,
        provider: 'SANDBOX',
        method: 'CARD',
        status: 'INITIATED',
        currency: 'GHS',
        amountMinor: row.totalMinor,
        providerReference: row.reference,
        salesMode: row.salesMode,
      },
    });
    return row;
  }

  it('marks the order paid, confirms the booth and issues one credential', async () => {
    const order = await placeAndInitiate();
    await recordSandboxOutcome(order.reference, {
      status: 'SUCCEEDED',
      amountMinor: order.totalMinor,
      currency: 'GHS',
    });

    const verified = await provider.verify(order.reference);
    const outcome = await settlePayment(provider, verified, order.reference);
    expect(outcome.kind).toBe('paid');

    const db = testDb();
    const after = await db.order.findUniqueOrThrow({
      where: { id: order.id },
      include: { reservations: true, credentials: true, payments: true },
    });
    expect(after.status).toBe('PAID');
    expect(after.amountPaidMinor).toBe(order.totalMinor);
    expect(after.reservations[0]!.status).toBe('CONFIRMED');
    expect(after.credentials).toHaveLength(1);
    expect(after.credentials[0]!.maxAdmissions).toBe(12);
    expect(after.payments[0]!.status).toBe('SUCCEEDED');
  });

  it('is idempotent: settling twice does not issue a second credential', async () => {
    const order = await placeAndInitiate();
    await recordSandboxOutcome(order.reference, {
      status: 'SUCCEEDED',
      amountMinor: order.totalMinor,
      currency: 'GHS',
    });
    const verified = await provider.verify(order.reference);

    await settlePayment(provider, verified, order.reference);
    const second = await settlePayment(provider, verified, order.reference);
    expect(second).toEqual({ kind: 'paid', reference: order.reference, alreadyPaid: true });

    const db = testDb();
    expect(await db.credential.count({ where: { orderId: order.id } })).toBe(1);
  });

  it('refuses to mark an order paid when the provider reports a different amount', async () => {
    const order = await placeAndInitiate();
    await recordSandboxOutcome(order.reference, {
      status: 'SUCCEEDED',
      amountMinor: 5_000, // fifty cedis against a sixty-thousand-cedi booth
      currency: 'GHS',
    });

    const verified = await provider.verify(order.reference);
    const outcome = await settlePayment(provider, verified, order.reference);
    expect(outcome.kind).toBe('mismatch');

    const db = testDb();
    const after = await db.order.findUniqueOrThrow({
      where: { id: order.id },
      include: { credentials: true, reservations: true },
    });
    expect(after.status).toBe('PENDING_PAYMENT');
    expect(after.credentials).toHaveLength(0);
    expect(after.reservations[0]!.status).toBe('HELD');
  });

  it('leaves the booth held when a card is declined, so the customer can try again', async () => {
    const order = await placeAndInitiate();
    await recordSandboxOutcome(order.reference, {
      status: 'FAILED',
      amountMinor: order.totalMinor,
      currency: 'GHS',
    });

    const verified = await provider.verify(order.reference);
    const outcome = await settlePayment(provider, verified, order.reference);
    expect(outcome.kind).toBe('failed');

    const db = testDb();
    const after = await db.order.findUniqueOrThrow({
      where: { id: order.id },
      include: { reservations: true, payments: true },
    });
    expect(after.status).toBe('PENDING_PAYMENT');
    expect(after.reservations[0]!.status).toBe('HELD');
    expect(after.payments[0]!.status).toBe('FAILED');
  });

  it('reports an unknown order rather than inventing one', async () => {
    await recordSandboxOutcome('ABM-ZZZZZZ', { status: 'SUCCEEDED', amountMinor: 100, currency: 'GHS' });
    const verified = await provider.verify('ABM-ZZZZZZ');
    const outcome = await settlePayment(provider, verified, 'ABM-ZZZZZZ');
    expect(outcome.kind).toBe('unknown-order');
  });
});

describe('webhook signatures', () => {
  const provider = new SandboxProvider('test-secret-0123456789abcdef0123456789abcdef');

  it('accepts a correctly signed delivery', () => {
    const body = JSON.stringify({
      deliveryId: 'd1',
      event: 'charge.completed',
      reference: 'ABM-AAAAAA',
      status: 'SUCCEEDED',
    });
    const headers = new Headers({
      'x-sandbox-signature': provider.signature('ABM-AAAAAA', 'SUCCEEDED'),
    });
    expect(provider.parseWebhook(body, headers).signatureOk).toBe(true);
  });

  it('rejects a delivery whose body has been altered after signing', () => {
    const signature = provider.signature('ABM-AAAAAA', 'SUCCEEDED');
    const tampered = JSON.stringify({
      deliveryId: 'd1',
      event: 'charge.completed',
      reference: 'ABM-AAAAAA',
      status: 'FAILED',
    });
    const headers = new Headers({ 'x-sandbox-signature': signature });
    expect(provider.parseWebhook(tampered, headers).signatureOk).toBe(false);
  });

  it('rejects a delivery with no signature at all', () => {
    const body = JSON.stringify({
      deliveryId: 'd1',
      event: 'charge.completed',
      reference: 'ABM-AAAAAA',
      status: 'SUCCEEDED',
    });
    expect(provider.parseWebhook(body, new Headers()).signatureOk).toBe(false);
  });
});
