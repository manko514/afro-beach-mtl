import { NextResponse } from 'next/server';
import { callerIp, handle, limit, ok } from '@/lib/api';
import { createOrder } from '@/lib/orders/create';
import { orderAccessToken } from '@/lib/orders/reference';
import { createOrderInput } from '@/lib/validation/checkout';
import { EVENT_SLUG } from '@/lib/content/public-event';
import { assertSameOrigin } from '@/lib/security/csrf';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Create an order and take the inventory.
 *
 * Guest checkout: no account, no session. That means there is no ambient
 * authority for a cross-site request to abuse, so the protection here is an
 * origin check and a rate limit rather than a CSRF token — a token would be
 * handed out to anyone who asked for it and prove nothing.
 *
 * The response deliberately contains no prices the client supplied: it returns
 * what the server computed, and the client re-renders from that.
 */
export async function POST(request: Request): Promise<NextResponse> {
  return handle(async () => {
    await assertSameOrigin();
    await limit('checkout.create', callerIp(request));

    const input = createOrderInput.parse(await request.json());
    const order = await createOrder(input, { eventSlug: EVENT_SLUG });

    return ok(
      {
        reference: order.reference,
        token: orderAccessToken(order.reference),
        totalMinor: order.totalMinor,
        currency: order.currency,
        expiresAt: order.expiresAt?.toISOString() ?? null,
      },
      { status: 201 },
    );
  });
}
