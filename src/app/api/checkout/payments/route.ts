import { NextResponse } from 'next/server';
import { callerIp, fail, handle, limit, ok } from '@/lib/api';
import { getPrisma } from '@/lib/db/client';
import { activeProviderName, providerByName } from '@/lib/payments';
import { beginPaymentInput } from '@/lib/validation/checkout';
import { assertSameOrigin } from '@/lib/security/csrf';
import { orderAccessToken } from '@/lib/orders/reference';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Begin a payment against an existing order.
 *
 * The amount comes from the order row, never from the request. A client that
 * sends a total is ignored; a client that tampers with one has nothing to
 * tamper with.
 *
 * Re-initiating is allowed and expected — a customer who abandons a card page
 * and comes back needs a fresh authorisation URL — so each attempt gets its own
 * provider reference, derived from the order reference plus an attempt number,
 * which keeps the provider's idempotency and ours in step.
 */
export async function POST(request: Request): Promise<NextResponse> {
  return handle(async () => {
    await assertSameOrigin();
    await limit('payment.initiate', callerIp(request));

    const input = beginPaymentInput.parse(await request.json());
    const db = getPrisma();

    const order = await db.order.findUnique({
      where: { reference: input.reference },
      include: { customer: true, payments: true, event: true },
    });
    if (!order) return fail(404, 'That order could not be found.', 'NO_ORDER');

    if (order.status === 'PAID') {
      return ok({ kind: 'already-paid', reference: order.reference, token: orderAccessToken(order.reference) });
    }
    if (order.status !== 'PENDING_PAYMENT' && order.status !== 'PARTIALLY_PAID') {
      return fail(409, 'This order can no longer be paid. Please start again.', 'ORDER_NOT_PAYABLE');
    }
    if (order.expiresAt && order.expiresAt <= new Date()) {
      return fail(410, 'This order has expired and the booth has been released.', 'ORDER_EXPIRED');
    }

    // With the offline provider every channel is offline, bank transfer
    // included — the instructions come from the database, not from env vars.
    const active = activeProviderName();
    const providerName =
      active === 'OFFLINE' ? 'OFFLINE' : input.channel === 'BANK_TRANSFER' ? 'BANK_TRANSFER' : active;
    const provider = providerByName(providerName);

    if (!provider.isConfigured()) {
      return fail(503, 'That payment method is not available at the moment.', 'PAYMENTS_UNAVAILABLE');
    }
    if (!provider.channels.includes(input.channel)) {
      return fail(400, 'That payment method is not offered here.', 'CHANNEL_UNAVAILABLE');
    }
    if (!provider.settlementCurrencies.includes(order.currency)) {
      return fail(400, `Payments in ${order.currency} are not available through this method.`, 'CURRENCY_UNAVAILABLE');
    }

    const attempt = order.payments.filter((payment) => payment.provider === providerName).length + 1;
    const providerReference = attempt === 1 ? order.reference : `${order.reference}-${attempt}`;

    const origin = new URL(request.url).origin;
    const result = await provider.initiate({
      reference: providerReference,
      amountMinor: order.totalMinor,
      currency: order.currency,
      customer: {
        email: order.customer.email,
        fullName: order.customer.fullName,
        phoneE164: order.customer.phoneE164,
      },
      channel: input.channel,
      callbackUrl: `${origin}/api/payments/return?reference=${encodeURIComponent(order.reference)}`,
      // Metadata is echoed back by the provider and may end up in its dashboard
      // and its logs, so it carries identifiers only — no name, no email.
      metadata: { order: order.reference, event: order.event.slug },
    });

    await db.payment.create({
      data: {
        orderId: order.id,
        provider: providerName,
        method: input.channel,
        status: 'INITIATED',
        currency: order.currency,
        amountMinor: order.totalMinor,
        providerReference: result.providerReference,
        authorizationUrl: result.kind === 'redirect' ? result.authorizationUrl : null,
        salesMode: order.salesMode,
      },
    });

    return ok(
      result.kind === 'redirect'
        ? { kind: 'redirect', authorizationUrl: result.authorizationUrl, salesMode: order.salesMode }
        : {
            kind: 'instructions',
            instructions: result.instructions,
            reference: order.reference,
            token: orderAccessToken(order.reference),
            salesMode: order.salesMode,
            // When the customer must come back to this, say until when.
            heldUntil: order.expiresAt?.toISOString() ?? null,
          },
    );
  });
}
