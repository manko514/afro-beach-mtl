import { NextResponse } from 'next/server';
import { callerIp, fail, handle, limit, ok } from '@/lib/api';
import { getPrisma } from '@/lib/db/client';
import { applyDiscount } from '@/lib/money';
import { promoValidateInput } from '@/lib/validation/checkout';
import { EVENT_SLUG } from '@/lib/content/public-event';
import { assertSameOrigin } from '@/lib/security/csrf';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Check a promotional code before the customer commits.
 *
 * It does not reserve the code — only createOrder does that, and under the same
 * conditional update that protects ticket inventory. So a code with one use
 * left can validate for two people and only one of them will get it. That is
 * the honest behaviour: the alternative is holding a redemption for anyone who
 * types a code into a box.
 *
 * Rate limited hard, because this endpoint is otherwise an oracle for guessing
 * codes.
 */
export async function POST(request: Request): Promise<NextResponse> {
  return handle(async () => {
    await assertSameOrigin();
    await limit('promo.validate', callerIp(request));

    const input = promoValidateInput.parse(await request.json());
    const db = getPrisma();

    const event = await db.event.findUnique({ where: { slug: EVENT_SLUG }, select: { id: true } });
    if (!event) return fail(404, 'This event is not open.', 'NO_EVENT');

    const promo = await db.promoCode.findUnique({
      where: { eventId_code: { eventId: event.id, code: input.code.toUpperCase() } },
    });

    const now = new Date();
    const usable =
      promo &&
      promo.isActive &&
      (promo.startsAt === null || promo.startsAt <= now) &&
      (promo.endsAt === null || promo.endsAt >= now) &&
      (promo.maxRedemptions === null || promo.redemptions < promo.maxRedemptions) &&
      (input.scope === 'TICKETS' ? promo.appliesToTickets : promo.appliesToBooths);

    // One message for every failure. Telling a guesser that a code exists but
    // has expired is telling them the code exists.
    if (!usable) return fail(404, 'That code is not valid for this purchase.', 'BAD_PROMO');

    const { discountMinor, totalMinor } = applyDiscount(
      input.subtotalMinor,
      promo!.type === 'PERCENTAGE'
        ? { type: 'PERCENTAGE', value: promo!.value }
        : { type: 'FIXED_AMOUNT', value: promo!.value },
    );

    return ok({
      code: promo!.code,
      type: promo!.type,
      discountMinor,
      totalMinor,
    });
  });
}
