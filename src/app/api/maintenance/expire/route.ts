import { NextResponse } from 'next/server';
import { timingSafeEqual } from 'node:crypto';
import { handle, ok } from '@/lib/api';
import { releaseExpired } from '@/lib/orders/expire';
import { purgeExpired } from '@/lib/security/rate-limit';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * The housekeeping sweep, run on a schedule.
 *
 * Releases unpaid holds and tidies spent rate-limit windows. Nothing depends on
 * it having run — availability reads already treat an expired hold as free —
 * so a missed run costs nothing but a few booths looking busier than they are.
 *
 * Guarded by a shared secret rather than a session: a cron runner has no
 * cookies. Without MAINTENANCE_SECRET set, the endpoint refuses rather than
 * running open to the internet.
 */
export async function POST(request: Request): Promise<NextResponse> {
  return handle(async () => {
    const expected = process.env.MAINTENANCE_SECRET;
    if (!expected) {
      return NextResponse.json(
        { error: 'MAINTENANCE_SECRET is not configured.' },
        { status: 503 },
      );
    }

    const supplied = (request.headers.get('authorization') ?? '').replace(/^Bearer\s+/i, '');
    const a = Buffer.from(supplied);
    const b = Buffer.from(expected);
    if (a.length !== b.length || !timingSafeEqual(a, b)) {
      return NextResponse.json({ error: 'Not authorised.' }, { status: 401 });
    }

    const released = await releaseExpired();
    const rateLimitRowsPurged = await purgeExpired();

    return ok({ ...released, rateLimitRowsPurged });
  });
}
