import { NextResponse } from 'next/server';
import { handle, ok } from '@/lib/api';
import { getPrisma } from '@/lib/db/client';
import { EVENT_SLUG } from '@/lib/content/public-event';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Live booth availability.
 *
 * Polled by the seating plan while it is open, so it returns the smallest
 * useful thing: an id and a state. An expired hold counts as available here
 * even if the sweeper has not run, because showing a customer a booth as taken
 * when it is free costs a sale.
 */
export async function GET(): Promise<NextResponse> {
  return handle(async () => {
    const db = getPrisma();
    const now = new Date();

    const event = await db.event.findUnique({ where: { slug: EVENT_SLUG }, select: { id: true } });
    if (!event) return ok({ booths: [] });

    const [booths, reservations] = await Promise.all([
      db.booth.findMany({
        where: { eventId: event.id },
        select: { id: true, isSellable: true },
      }),
      db.boothReservation.findMany({
        where: {
          booth: { eventId: event.id },
          OR: [{ status: 'CONFIRMED' }, { status: 'HELD', heldUntil: { gt: now } }],
        },
        select: { boothId: true, status: true },
      }),
    ]);

    const taken = new Map(reservations.map((row) => [row.boothId, row.status]));

    return ok({
      at: now.toISOString(),
      booths: booths.map((booth) => ({
        id: booth.id,
        state: !booth.isSellable
          ? 'UNAVAILABLE'
          : taken.get(booth.id) === 'CONFIRMED'
            ? 'RESERVED'
            : taken.get(booth.id) === 'HELD'
              ? 'HELD'
              : 'AVAILABLE',
      })),
    });
  });
}
