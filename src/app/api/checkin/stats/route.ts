import { NextResponse } from 'next/server';
import { fail, handle, ok } from '@/lib/api';
import { getPrisma } from '@/lib/db/client';
import { currentStaff } from '@/lib/auth/session';
import { can } from '@/lib/auth/rbac';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Live attendance, for the board at the gate. */
export async function GET(): Promise<NextResponse> {
  return handle(async () => {
    const principal = await currentStaff();
    if (!principal) return fail(401, 'Sign in.', 'NO_SESSION');
    if (!can(principal.staff.role, 'checkin.scan')) return fail(403, 'Not permitted.', 'FORBIDDEN');

    const db = getPrisma();
    const [credentials, admitted, blocked, overrides] = await Promise.all([
      db.credential.aggregate({ _sum: { maxAdmissions: true, usedAdmissions: true }, where: { revokedAt: null } }),
      db.checkIn.count({ where: { result: { in: ['ADMITTED', 'SUPERVISOR_OVERRIDE'] } } }),
      db.checkIn.count({ where: { result: { in: ['DUPLICATE_BLOCKED', 'OVER_ALLOWANCE_BLOCKED', 'INVALID'] } } }),
      db.checkIn.count({ where: { result: 'SUPERVISOR_OVERRIDE' } }),
    ]);

    return ok({
      expected: credentials._sum.maxAdmissions ?? 0,
      insideCount: credentials._sum.usedAdmissions ?? 0,
      scansAdmitted: admitted,
      scansBlocked: blocked,
      overrides,
    });
  });
}
