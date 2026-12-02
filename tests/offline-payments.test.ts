import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { OfflineProvider, fill } from '@/lib/payments/offline';
import { activeProviderName } from '@/lib/payments';
import { collectReleaseBlockers, mayGoLive } from '@/lib/release-guard';
import { createEvent, disconnect, resetDatabase, testDb, type Fixture } from './helpers/fixtures';

/**
 * Afro Beach takes no money online.
 *
 * What these tests protect is the honesty of that: nothing automated may ever
 * mark one of these orders paid, the instructions a customer is shown must come
 * from the organisers rather than from code, and placeholder text must not be
 * able to reach a customer who is about to send money somewhere.
 */

const EVENT_SLUG = 'afro-beach-mtl-africa-2026';
const provider = new OfflineProvider();
let fixture: Fixture;

beforeEach(async () => {
  await resetDatabase();
  fixture = await createEvent();
});

afterAll(async () => {
  await disconnect();
});

async function addInstruction(overrides: Partial<Parameters<typeof makeData>[0]> = {}) {
  const db = testDb();
  return db.paymentInstruction.create({ data: makeData(overrides) });
}

function makeData(overrides: Record<string, unknown> = {}) {
  return {
    eventId: fixture.event.id,
    method: 'MOBILE_MONEY' as const,
    label: 'Mobile money',
    summary: 'MTN MoMo, Telecel Cash or AT Money.',
    heading: 'Pay by mobile money',
    steps: [
      'Dial *170#.',
      'Choose 1 for Transfer Money.',
      'Enter the amount: {amount}',
      'Enter {reference} as the reference.',
    ],
    note: 'Quote {reference} when you pay.',
    approval: 'APPROVED' as const,
    ...overrides,
  };
}

const request = {
  reference: 'ABM-7Q4K2D',
  amountMinor: 6_000_000,
  currency: 'GHS' as const,
  customer: { email: 'b@example.invalid', fullName: 'Buyer', phoneE164: '+233240000000' },
  channel: 'MOBILE_MONEY' as const,
  callbackUrl: 'https://example.invalid/return',
  metadata: { order: 'ABM-7Q4K2D', event: EVENT_SLUG },
};

describe('the offline provider', () => {
  it('is the default, so a missing env var cannot start a real charge', () => {
    const env = (overrides: Record<string, string> = {}) =>
      overrides as unknown as NodeJS.ProcessEnv;
    expect(activeProviderName(env())).toBe('OFFLINE');
    expect(activeProviderName(env({ PAYMENTS_PROVIDER: 'offline' }))).toBe('OFFLINE');
    expect(activeProviderName(env({ PAYMENTS_PROVIDER: 'OFFLINE' }))).toBe('OFFLINE');
  });

  it('returns the organisers’ own steps, with the amount and reference filled in', async () => {
    await addInstruction();
    const result = await provider.initiate(request);

    expect(result.kind).toBe('instructions');
    if (result.kind !== 'instructions') throw new Error('expected instructions');

    expect(result.instructions.heading).toBe('Pay by mobile money');
    expect(result.instructions.lines).toContain('Dial *170#.');
    expect(result.instructions.lines).toContain('Enter the amount: GH₵60,000');
    expect(result.instructions.lines).toContain('Enter ABM-7Q4K2D as the reference.');
    expect(result.instructions.note).toBe('Quote ABM-7Q4K2D when you pay.');
  });

  it('passes through the payment link for the card route', async () => {
    await addInstruction({
      method: 'CARD',
      label: 'Card on VeeTickets',
      heading: 'Pay by card',
      steps: ['Open the {event} page on VeeTickets.'],
      externalUrl: 'https://veetickets.com/event/example',
    });

    const result = await provider.initiate({ ...request, channel: 'CARD' });
    if (result.kind !== 'instructions') throw new Error('expected instructions');
    expect(result.instructions.externalUrl).toBe('https://veetickets.com/event/example');
    expect(result.instructions.lines[0]).toContain('Afro Beach MTL Africa');
  });

  it('says so plainly when the organisers have published nothing', async () => {
    const result = await provider.initiate(request);
    if (result.kind !== 'instructions') throw new Error('expected instructions');
    expect(result.instructions.heading).toMatch(/being finalised/i);
    // It must still tell the customer their reference, because that is how
    // the organisers will find them.
    expect(result.instructions.lines.join(' ')).toContain('ABM-7Q4K2D');
  });

  it('never reports a payment as succeeded, however often it is asked', async () => {
    for (let i = 0; i < 3; i += 1) {
      const verified = await provider.verify('ABM-7Q4K2D');
      expect(verified.status).toBe('PENDING');
    }
  });

  it('has no webhook to be spoofed', () => {
    expect(() => provider.parseWebhook()).toThrow(/no webhook/i);
  });

  it('refuses to pretend it can refund, and says where the money actually is', async () => {
    const result = await provider.refund({
      providerReference: 'ABM-7Q4K2D',
      amountMinor: 1000,
      currency: 'GHS',
      reason: 'customer cancelled',
    });
    expect(result.status).toBe('FAILED');
    expect(result.failureReason).toMatch(/VeeTickets|mobile money/i);
  });
});

describe('substitution', () => {
  it('replaces only the placeholders it knows', () => {
    expect(fill('Send {amount} quoting {reference}', { amount: 'GH₵10', reference: 'ABM-1' })).toBe(
      'Send GH₵10 quoting ABM-1',
    );
    expect(fill('Dial *170# and press {unknown}', { amount: 'x' })).toBe('Dial *170# and press {unknown}');
  });
});

describe('what blocks live sales', () => {
  it('blocks while the instructions are unapproved', async () => {
    await addInstruction({ approval: 'PROVISIONAL' });
    const blockers = await collectReleaseBlockers(testDb(), fixture.event.id);
    expect(blockers.some((b) => b.area === 'payments' && /unconfirmed/i.test(b.label))).toBe(true);
    expect(mayGoLive(blockers)).toBe(false);
  });

  it('blocks when a step still says TO BE CONFIRMED, even if someone approved it', async () => {
    await addInstruction({
      approval: 'APPROVED',
      steps: ['TO BE CONFIRMED — dial the USSD code.', 'Enter {amount}'],
    });
    const blockers = await collectReleaseBlockers(testDb(), fixture.event.id);
    expect(blockers.some((b) => b.area === 'payments' && /placeholder/i.test(b.label))).toBe(true);
  });

  it('blocks a card method with no link to send anyone to', async () => {
    await addInstruction({
      method: 'CARD',
      approval: 'APPROVED',
      steps: ['Pay {amount} on VeeTickets.'],
      externalUrl: null,
    });
    const blockers = await collectReleaseBlockers(testDb(), fixture.event.id);
    expect(blockers.some((b) => b.area === 'payments' && /link is missing/i.test(b.label))).toBe(true);
  });

  it('blocks when no payment method is offered at all', async () => {
    const blockers = await collectReleaseBlockers(testDb(), fixture.event.id);
    expect(blockers.some((b) => b.area === 'payments' && /No payment method/i.test(b.label))).toBe(true);
  });

  it('stops blocking on payments once a method is complete and approved', async () => {
    await addInstruction({ approval: 'APPROVED' });
    const blockers = await collectReleaseBlockers(testDb(), fixture.event.id);
    expect(blockers.filter((b) => b.area === 'payments')).toHaveLength(0);
    // The other blockers are still there — this test is about payments only.
    expect(mayGoLive(blockers)).toBe(false);
  });
});
