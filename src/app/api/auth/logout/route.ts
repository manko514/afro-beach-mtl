import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { handle, ok } from '@/lib/api';
import { getPrisma } from '@/lib/db/client';
import { PARTNER_COOKIE, STAFF_COOKIE, clearSessionCookie, hashToken } from '@/lib/auth/session';
import { assertSameOrigin } from '@/lib/security/csrf';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Revokes the row as well as clearing the cookie: a stolen token dies too. */
export async function POST(): Promise<NextResponse> {
  return handle(async () => {
    await assertSameOrigin();
    const jar = await cookies();
    const db = getPrisma();

    for (const name of [STAFF_COOKIE, PARTNER_COOKIE]) {
      const token = jar.get(name)?.value;
      if (!token) continue;
      await db.session
        .updateMany({ where: { tokenHash: hashToken(token) }, data: { revokedAt: new Date() } })
        .catch(() => {});
      await clearSessionCookie(name);
    }

    return ok({ ok: true });
  });
}
