import { getPrisma } from '@/lib/db/client';
import type { PaymentProvider, VerifiedPayment } from '@/lib/payments';
import { issueCredentials } from './credentials';

/**
 * Applying a verified payment to an order.
 *
 * Called from three places — the return from the hosted page, the webhook, and
 * a reconciliation sweep — and each may arrive first, twice, or out of order.
 * So this is written to be safe to call any number of times with the same
 * input, and the rules it enforces are the ones that stop money and inventory
 * disagreeing:
 *
 *  1. The amount and currency must match the order exactly. A provider
 *     reporting a smaller amount than the order is an underpayment, not a sale,
 *     and the order stays unpaid while a human looks at it.
 *  2. An order that is already PAID is left alone. Credentials are issued once.
 *  3. Confirming the booth and marking the order paid happen in one
 *     transaction, so there is no window where money is in and the booth is
 *     still only held.
 */

export type SettleOutcome =
  | { kind: 'paid'; reference: string; alreadyPaid: boolean }
  | { kind: 'pending'; reference: string }
  | { kind: 'failed'; reference: string; reason: string }
  | { kind: 'mismatch'; reference: string; reason: string }
  | { kind: 'unknown-order'; reference: string };

export async function settlePayment(
  provider: PaymentProvider,
  verified: VerifiedPayment,
  orderReference: string,
): Promise<SettleOutcome> {
  const db = getPrisma();

  const order = await db.order.findUnique({
    where: { reference: orderReference },
    include: { payments: true },
  });
  if (!order) return { kind: 'unknown-order', reference: orderReference };

  const payment = order.payments.find(
    (row) => row.provider === provider.name && row.providerReference === verified.providerReference,
  );

  if (verified.status === 'PENDING') {
    if (payment) {
      await db.payment.update({
        where: { id: payment.id },
        data: { status: 'PENDING', providerPayload: verified.raw as never },
      });
    }
    return { kind: 'pending', reference: order.reference };
  }

  if (verified.status === 'FAILED' || verified.status === 'ABANDONED') {
    if (payment) {
      await db.payment.update({
        where: { id: payment.id },
        data: {
          status: verified.status,
          failureReason: verified.failureReason,
          providerPayload: verified.raw as never,
        },
      });
    }
    // The booth hold is deliberately left alone: the customer may try again
    // with another card inside the hold window, and taking the booth away the
    // instant a card is declined is how you lose a five-thousand-dollar sale.
    return {
      kind: 'failed',
      reference: order.reference,
      reason: verified.failureReason ?? 'The payment did not complete.',
    };
  }

  // -------- succeeded

  if (order.status === 'PAID' || order.status === 'REFUNDED') {
    return { kind: 'paid', reference: order.reference, alreadyPaid: true };
  }

  if (verified.currency !== order.currency || verified.amountMinor !== order.totalMinor) {
    const reason = `The provider reported ${verified.amountMinor} ${verified.currency} against an order of ${order.totalMinor} ${order.currency}.`;
    if (payment) {
      await db.payment.update({
        where: { id: payment.id },
        data: { status: 'PENDING', failureReason: reason, providerPayload: verified.raw as never },
      });
    }
    // Loud, because this is either a misconfiguration or an attempt to pay a
    // five-thousand-dollar booth with fifty cedis.
    console.error(`[payment mismatch] order=${order.reference} ${reason}`);
    return { kind: 'mismatch', reference: order.reference, reason };
  }

  await db.$transaction(async (tx) => {
    if (payment) {
      await tx.payment.update({
        where: { id: payment.id },
        data: {
          status: 'SUCCEEDED',
          feeMinor: verified.feeMinor,
          verifiedAt: new Date(),
          failureReason: null,
          providerPayload: verified.raw as never,
        },
      });
    } else {
      // A payment we never initiated but the provider says happened: record it
      // rather than discard it, so reconciliation can see it.
      await tx.payment.create({
        data: {
          orderId: order.id,
          provider: provider.name,
          method: verified.channel ?? 'CARD',
          status: 'SUCCEEDED',
          currency: verified.currency,
          amountMinor: verified.amountMinor,
          feeMinor: verified.feeMinor,
          providerReference: verified.providerReference,
          verifiedAt: new Date(),
          providerPayload: verified.raw as never,
          salesMode: order.salesMode,
        },
      });
    }

    await tx.order.update({
      where: { id: order.id },
      data: {
        status: 'PAID',
        amountPaidMinor: verified.amountMinor,
        feeMinor: verified.feeMinor ?? 0,
        paidAt: new Date(),
        expiresAt: null,
      },
    });

    await tx.boothReservation.updateMany({
      where: { orderId: order.id, status: 'HELD' },
      // heldUntil is left as it was: once the status is CONFIRMED the sweeper
      // no longer looks at it, and rewriting it would lose the record of when
      // the hold was originally taken.
      data: { status: 'CONFIRMED', confirmedAt: new Date() },
    });

    await issueCredentials(tx, order.id);
  });

  return { kind: 'paid', reference: order.reference, alreadyPaid: false };
}
