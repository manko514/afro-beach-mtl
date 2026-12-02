import { getPrisma } from '@/lib/db/client';

/**
 * Releasing what was never paid for.
 *
 * Two things expire: the hold on a booth, and the ticket inventory an unpaid
 * order is sitting on. Both are returned here.
 *
 * This runs on a schedule, but nothing depends on it having run: every read of
 * booth availability also treats an expired hold as free, and createOrder
 * releases a stale hold on the booth it is about to take. The sweep is
 * housekeeping, not correctness — which is the right way round, because a cron
 * job that silently stops is a thing that happens.
 */

export type SweepResult = {
  reservationsReleased: number;
  ordersExpired: number;
  ticketsReturned: number;
};

export async function releaseExpired(now: Date = new Date()): Promise<SweepResult> {
  const db = getPrisma();

  const expiredOrders = await db.order.findMany({
    where: {
      status: { in: ['PENDING_PAYMENT', 'DRAFT'] },
      expiresAt: { lte: now },
    },
    include: { items: true },
  });

  let ticketsReturned = 0;

  for (const order of expiredOrders) {
    // One transaction per order: a slow sweep that releases most orders beats
    // one long transaction that releases none because a single row deadlocked.
    await db.$transaction(async (tx) => {
      // Re-read inside the transaction. Another request may have paid for this
      // order in the moment between the query above and here, and expiring a
      // paid order would hand someone else a booth that has been sold.
      const current = await tx.order.findUnique({ where: { id: order.id }, select: { status: true } });
      if (!current || (current.status !== 'PENDING_PAYMENT' && current.status !== 'DRAFT')) return;

      await tx.boothReservation.updateMany({
        where: { orderId: order.id, status: 'HELD' },
        data: { status: 'RELEASED', releasedAt: now },
      });

      for (const item of order.items) {
        if (item.kind !== 'TICKET' || !item.ticketId) continue;
        // Never below zero, however the counters got there.
        await tx.$executeRaw`
          UPDATE "TicketCategory"
             SET "sold" = GREATEST(0, "sold" - ${item.quantity})
           WHERE "id" = ${item.ticketId}`;
        ticketsReturned += item.quantity;
      }

      if (order.promoCodeId) {
        await tx.$executeRaw`
          UPDATE "PromoCode"
             SET "redemptions" = GREATEST(0, "redemptions" - 1)
           WHERE "id" = ${order.promoCodeId}`;
      }

      await tx.order.update({
        where: { id: order.id },
        data: { status: 'EXPIRED', expiresAt: null },
      });
    });
  }

  // Holds whose order is in some other state but which have outlived
  // themselves — belt and braces against a path that forgot to release one.
  const { count: reservationsReleased } = await db.boothReservation.updateMany({
    where: { status: 'HELD', heldUntil: { lte: now }, order: { status: { not: 'PAID' } } },
    data: { status: 'RELEASED', releasedAt: now },
  });

  return { reservationsReleased, ordersExpired: expiredOrders.length, ticketsReturned };
}
