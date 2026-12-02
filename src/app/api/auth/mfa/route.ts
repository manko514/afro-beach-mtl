import { NextResponse } from 'next/server';
import { callerIp, fail, handle, limit, ok } from '@/lib/api';
import { getPrisma } from '@/lib/db/client';
import { generateTotpSecret, totpUri, verifyTotp } from '@/lib/auth/totp';
import { PARTNER_COOKIE, STAFF_COOKIE, pendingMfaSession } from '@/lib/auth/session';
import { audit } from '@/lib/security/audit';
import { assertSameOrigin } from '@/lib/security/csrf';
import { mfaInput } from '@/lib/validation/checkout';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Sign in, step two.
 *
 * Only a session that has already presented a correct password can reach this
 * — pendingMfaSession returns nothing for anything else — so a valid six-digit
 * code on its own is worth nothing.
 *
 * GET starts enrolment for an account with no secret yet, returning the
 * otpauth URI once. POST checks a code and, on success, flips the session to
 * satisfied, which is the moment it becomes a usable session.
 */

export async function GET(request: Request): Promise<NextResponse> {
  return handle(async () => {
    const scope = new URL(request.url).searchParams.get('scope') === 'partner' ? 'partner' : 'staff';
    const principal = await pendingMfaSession(scope === 'staff' ? STAFF_COOKIE : PARTNER_COOKIE);
    if (!principal) return fail(401, 'Sign in again.', 'NO_PENDING_SESSION');

    const account = principal.kind === 'staff' ? principal.staff : principal.partner;
    if (account.totpSecret) return ok({ enrolled: true });

    const secret = generateTotpSecret();
    const db = getPrisma();
    if (principal.kind === 'staff') {
      await db.staffAccount.update({ where: { id: account.id }, data: { totpSecret: secret } });
    } else {
      await db.partnerAccount.update({ where: { id: account.id }, data: { totpSecret: secret } });
    }

    // Shown once, at enrolment. It is not retrievable afterwards.
    return ok({ enrolled: false, secret, uri: totpUri(secret, account.email) });
  });
}

export async function POST(request: Request): Promise<NextResponse> {
  return handle(async () => {
    await assertSameOrigin();
    const ip = callerIp(request);
    await limit('auth.mfa', ip);

    const body = await request.json();
    const scope = body?.scope === 'partner' ? 'partner' : 'staff';
    const { code } = mfaInput.parse(body);

    const principal = await pendingMfaSession(scope === 'staff' ? STAFF_COOKIE : PARTNER_COOKIE);
    if (!principal) return fail(401, 'Sign in again.', 'NO_PENDING_SESSION');

    const account = principal.kind === 'staff' ? principal.staff : principal.partner;
    if (!account.totpSecret) return fail(400, 'This account is not enrolled yet.', 'NOT_ENROLLED');
    if (!verifyTotp(account.totpSecret, code)) {
      return fail(401, 'That code is not correct.', 'BAD_CODE');
    }

    const db = getPrisma();
    await db.session.update({
      where: { id: principal.session.id },
      data: { mfaSatisfied: true },
    });

    if (!account.totpEnrolledAt) {
      if (principal.kind === 'staff') {
        await db.staffAccount.update({ where: { id: account.id }, data: { totpEnrolledAt: new Date() } });
      } else {
        await db.partnerAccount.update({ where: { id: account.id }, data: { totpEnrolledAt: new Date() } });
      }
    }

    await audit(db, {
      action: 'auth.mfa',
      entity: principal.kind === 'staff' ? 'StaffAccount' : 'PartnerAccount',
      entityId: account.id,
      staffId: principal.kind === 'staff' ? account.id : null,
      actorLabel: account.email,
      ipAddress: ip,
    });

    return ok({ ok: true });
  });
}
