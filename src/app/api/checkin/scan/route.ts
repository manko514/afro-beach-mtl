import { NextResponse } from 'next/server';
import { fail, handle, limit, ok } from '@/lib/api';
import { currentStaff } from '@/lib/auth/session';
import { can } from '@/lib/auth/rbac';
import { admit } from '@/lib/checkin/admit';
import { checkInInput } from '@/lib/validation/checkout';
import { assertSameOrigin } from '@/lib/security/csrf';
import { EVENT_SLUG } from '@/lib/content/public-event';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * The door.
 *
 * Authentication, rate limiting and input parsing live here; the admission
 * decision itself is in lib/checkin/admit.ts so it can be tested against a real
 * database rather than through a pretend browser.
 *
 * A refusal is still a 200 with a result, because the scanner has to show the
 * door supervisor something useful either way and an HTTP error would be
 * swallowed by the offline queue as a transport failure and retried for ever.
 */
export async function POST(request: Request): Promise<NextResponse> {
  return handle(async () => {
    await assertSameOrigin();
    const principal = await currentStaff();
    if (!principal) return fail(401, 'Sign in to scan.', 'NO_SESSION');
    if (!can(principal.staff.role, 'checkin.scan')) {
      return fail(403, 'Your role may not scan.', 'FORBIDDEN');
    }

    await limit('checkin.scan', principal.staff.id);

    const input = checkInInput.parse(await request.json());
    const outcome = await admit(
      { id: principal.staff.id, role: principal.staff.role },
      {
        token: input.token,
        shortCode: input.shortCode,
        guests: input.guests,
        deviceLabel: input.deviceLabel,
        scannedAt: input.scannedAt ? new Date(input.scannedAt) : undefined,
        clientEventId: input.clientEventId,
        overrideReason: input.overrideReason,
      },
      EVENT_SLUG,
    );

    return ok(outcome);
  });
}
