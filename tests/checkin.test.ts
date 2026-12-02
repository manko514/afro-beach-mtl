import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { admit } from '@/lib/checkin/admit';
import { createOrder } from '@/lib/orders/create';
import { settlePayment } from '@/lib/orders/settle';
import { SandboxProvider, recordSandboxOutcome } from '@/lib/payments/sandbox';
import { credentialToken } from '@/lib/orders/credentials';
import {
  createEvent,
  createStaff,
  customerInput,
  disconnect,
  resetDatabase,
  testDb,
  type Fixture,
} from './helpers/fixtures';

/**
 * The door, against a real database.
 *
 * The interesting cases here are all the ones that happen at four in the
 * afternoon with a queue: the same party scanned twice, a phone that synced an
 * old scan, a booth trying to bring in more people than it paid for, and a
 * credential from an order that was refunded an hour ago.
 */

const EVENT_SLUG = 'afro-beach-mtl-africa-2026';
const SECRET = 'test-secret-0123456789abcdef0123456789abcdef';
const provider = new SandboxProvider(SECRET);

let fixture: Fixture;

beforeEach(async () => {
  await resetDatabase();
  fixture = await createEvent();
});

afterAll(async () => {
  await disconnect();
});

/** Buys and pays for a booth, returning its issued credential. */
async function paidBoothCredential() {
  const order = await createOrder(
    {
      customer: customerInput(),
      cart: { kind: 'BOOTH', packageId: fixture.pkg.id, boothId: fixture.booths[0]!.id, guestCount: 12, upgrades: [] },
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
  await recordSandboxOutcome(row.reference, {
    status: 'SUCCEEDED',
    amountMinor: row.totalMinor,
    currency: 'GHS',
  });
  await settlePayment(provider, await provider.verify(row.reference), row.reference);

  const credential = await db.credential.findFirstOrThrow({ where: { orderId: row.id } });
  return { order: row, credential };
}

describe('admitting a booth party', () => {
  it('admits against the short code and counts the guests', async () => {
    const staff = await createStaff('DOOR_STAFF');
    const { credential } = await paidBoothCredential();

    const outcome = await admit(staff, { shortCode: credential.shortCode, guests: 4 }, EVENT_SLUG);

    expect(outcome.result).toBe('ADMITTED');
    expect(outcome.guestsAdmitted).toBe(4);
    expect(outcome.remaining).toBe(8);

    const db = testDb();
    expect((await db.credential.findUniqueOrThrow({ where: { id: credential.id } })).usedAdmissions).toBe(4);
  });

  it('admits against the QR token as well as the typed code', async () => {
    const staff = await createStaff('DOOR_STAFF');
    const { credential } = await paidBoothCredential();

    const outcome = await admit(
      staff,
      { token: credentialToken(credential.id, SECRET), guests: 2 },
      EVENT_SLUG,
    );
    expect(outcome.result).toBe('ADMITTED');
    expect(outcome.boothCode).toBe('A01');
  });

  it('lets a party arrive in stages until the allowance runs out, then blocks', async () => {
    const staff = await createStaff('DOOR_STAFF');
    const { credential } = await paidBoothCredential();

    expect((await admit(staff, { shortCode: credential.shortCode, guests: 7 }, EVENT_SLUG)).result).toBe('ADMITTED');
    expect((await admit(staff, { shortCode: credential.shortCode, guests: 5 }, EVENT_SLUG)).result).toBe('ADMITTED');

    const third = await admit(staff, { shortCode: credential.shortCode, guests: 1 }, EVENT_SLUG);
    expect(third.result).toBe('DUPLICATE_BLOCKED');
    expect(third.canOverride).toBe(false);

    const db = testDb();
    expect((await db.credential.findUniqueOrThrow({ where: { id: credential.id } })).usedAdmissions).toBe(12);
  });

  it('blocks a group larger than the remaining allowance without admitting anyone', async () => {
    const staff = await createStaff('DOOR_STAFF');
    const { credential } = await paidBoothCredential();

    await admit(staff, { shortCode: credential.shortCode, guests: 10 }, EVENT_SLUG);
    const outcome = await admit(staff, { shortCode: credential.shortCode, guests: 5 }, EVENT_SLUG);

    expect(outcome.result).toBe('OVER_ALLOWANCE_BLOCKED');
    expect(outcome.remaining).toBe(2);

    const db = testDb();
    // Nobody was let in on the blocked scan — the counter did not move.
    expect((await db.credential.findUniqueOrThrow({ where: { id: credential.id } })).usedAdmissions).toBe(10);
  });

  it('never lets two doors take the last admissions at the same moment', async () => {
    const staff = await createStaff('DOOR_STAFF');
    const { credential } = await paidBoothCredential();
    await admit(staff, { shortCode: credential.shortCode, guests: 10 }, EVENT_SLUG);

    // Two guests left, two doors each scanning two.
    const [a, b] = await Promise.all([
      admit(staff, { shortCode: credential.shortCode, guests: 2 }, EVENT_SLUG),
      admit(staff, { shortCode: credential.shortCode, guests: 2 }, EVENT_SLUG),
    ]);

    const admitted = [a, b].filter((outcome) => outcome.result === 'ADMITTED');
    expect(admitted).toHaveLength(1);

    const db = testDb();
    const after = await db.credential.findUniqueOrThrow({ where: { id: credential.id } });
    expect(after.usedAdmissions).toBe(12);
    expect(after.usedAdmissions).toBeLessThanOrEqual(after.maxAdmissions);
  });
});

describe('supervisor overrides', () => {
  it('refuses an override from door staff, and records the refusal', async () => {
    const staff = await createStaff('DOOR_STAFF');
    const { credential } = await paidBoothCredential();
    await admit(staff, { shortCode: credential.shortCode, guests: 12 }, EVENT_SLUG);

    const outcome = await admit(
      staff,
      { shortCode: credential.shortCode, guests: 1, overrideReason: 'the promoter says so' },
      EVENT_SLUG,
    );
    expect(outcome.result).toBe('DUPLICATE_BLOCKED');

    const db = testDb();
    expect((await db.credential.findUniqueOrThrow({ where: { id: credential.id } })).usedAdmissions).toBe(12);
    expect(await db.checkIn.count({ where: { result: 'DUPLICATE_BLOCKED' } })).toBe(1);
  });

  it('allows a supervisor to override, and records who and why', async () => {
    const supervisor = await createStaff('DOOR_SUPERVISOR');
    const { credential } = await paidBoothCredential();
    await admit(supervisor, { shortCode: credential.shortCode, guests: 12 }, EVENT_SLUG);

    const outcome = await admit(
      supervisor,
      { shortCode: credential.shortCode, guests: 1, overrideReason: 'guest swapped out at the door' },
      EVENT_SLUG,
    );
    expect(outcome.result).toBe('SUPERVISOR_OVERRIDE');

    const db = testDb();
    const record = await db.checkIn.findFirstOrThrow({ where: { result: 'SUPERVISOR_OVERRIDE' } });
    expect(record.supervisorId).toBe(supervisor.id);
    expect(record.overrideReason).toBe('guest swapped out at the door');
  });
});

describe('offline synchronisation', () => {
  it('replaying a queued scan returns the first decision and admits nobody twice', async () => {
    const staff = await createStaff('DOOR_STAFF');
    const { credential } = await paidBoothCredential();
    const clientEventId = 'offline-scan-0001';

    const first = await admit(
      staff,
      { shortCode: credential.shortCode, guests: 5, clientEventId },
      EVENT_SLUG,
    );
    expect(first.result).toBe('ADMITTED');
    expect(first.replayed).toBeUndefined();

    const replay = await admit(
      staff,
      { shortCode: credential.shortCode, guests: 5, clientEventId },
      EVENT_SLUG,
    );
    expect(replay.result).toBe('ADMITTED');
    expect(replay.replayed).toBe(true);

    const db = testDb();
    expect((await db.credential.findUniqueOrThrow({ where: { id: credential.id } })).usedAdmissions).toBe(5);
    expect(await db.checkIn.count({ where: { credentialId: credential.id } })).toBe(1);
  });
});

describe('credentials that must not work', () => {
  it('rejects a credential whose order was refunded', async () => {
    const staff = await createStaff('DOOR_STAFF');
    const { credential } = await paidBoothCredential();
    const db = testDb();

    // The precondition: it works before it is revoked.
    expect((await admit(staff, { shortCode: credential.shortCode, guests: 1 }, EVENT_SLUG)).result).toBe('ADMITTED');

    await db.credential.update({ where: { id: credential.id }, data: { revokedAt: new Date() } });

    const outcome = await admit(staff, { shortCode: credential.shortCode, guests: 1 }, EVENT_SLUG);
    expect(outcome.result).toBe('INVALID');
    expect(outcome.message).toMatch(/revoked/);
  });

  it('rejects a credential whose order is no longer paid', async () => {
    const staff = await createStaff('DOOR_STAFF');
    const { order, credential } = await paidBoothCredential();
    const db = testDb();

    await db.order.update({ where: { id: order.id }, data: { status: 'CANCELLED' } });

    const outcome = await admit(staff, { shortCode: credential.shortCode, guests: 1 }, EVENT_SLUG);
    expect(outcome.result).toBe('INVALID');
    expect(outcome.message).toMatch(/not paid/);
  });

  it('rejects a sandbox credential at a live door', async () => {
    const staff = await createStaff('DOOR_STAFF');
    const { credential } = await paidBoothCredential();
    const db = testDb();

    // The order was placed in sandbox; the event has since gone live.
    await db.event.update({ where: { id: fixture.event.id }, data: { salesMode: 'LIVE' } });

    const outcome = await admit(staff, { shortCode: credential.shortCode, guests: 1 }, EVENT_SLUG);
    expect(outcome.result).toBe('INVALID');
    expect(outcome.message).toMatch(/test credential/);
  });

  it('rejects a code that does not exist, without recording a check-in against nothing', async () => {
    const staff = await createStaff('DOOR_STAFF');
    const outcome = await admit(staff, { shortCode: 'ZZZZZZZZ', guests: 1 }, EVENT_SLUG);
    expect(outcome.result).toBe('INVALID');

    const db = testDb();
    expect(await db.checkIn.count()).toBe(0);
  });

  it('rejects a token signed with the wrong secret', async () => {
    const staff = await createStaff('DOOR_STAFF');
    const { credential } = await paidBoothCredential();

    const forged = credentialToken(credential.id, 'a-different-application-secret');
    const outcome = await admit(staff, { token: forged, guests: 1 }, EVENT_SLUG);
    expect(outcome.result).toBe('INVALID');

    // And the genuine token still works, so the test is not passing vacuously.
    expect(
      (await admit(staff, { token: credentialToken(credential.id, SECRET), guests: 1 }, EVENT_SLUG)).result,
    ).toBe('ADMITTED');
  });
});
