import { NextResponse } from 'next/server';
import { callerIp, fail, handle, limit, ok } from '@/lib/api';
import { getPrisma } from '@/lib/db/client';
import { verifyPassword } from '@/lib/auth/password';
import { requiresMfa } from '@/lib/auth/rbac';
import { PARTNER_COOKIE, STAFF_COOKIE, createSession, setSessionCookie } from '@/lib/auth/session';
import { audit } from '@/lib/security/audit';
import { assertSameOrigin } from '@/lib/security/csrf';
import { loginInput } from '@/lib/validation/checkout';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const MAX_ATTEMPTS = 8;
const LOCK_MINUTES = 15;

/**
 * Sign in, step one.
 *
 * A correct password does not get you a usable session: it gets you a session
 * with mfaSatisfied = false, which every guard rejects. Only /api/auth/mfa
 * flips it. That is why the second factor cannot be skipped by replaying this
 * endpoint or by holding on to the cookie it sets.
 *
 * Two layers of brute-force defence, because they stop different attacks: a
 * per-IP rate limit stops one machine hammering many accounts, and a per-account
 * lockout stops a botnet hammering one account from many addresses.
 *
 * Failures all say the same thing. "No such user" tells an attacker which
 * addresses are worth attacking.
 */
export async function POST(request: Request): Promise<NextResponse> {
  return handle(async () => {
    await assertSameOrigin();
    const ip = callerIp(request);
    await limit('auth.login', ip);

    const body = await request.json();
    const { email, password } = loginInput.parse(body);
    const scope = body?.scope === 'partner' ? 'partner' : 'staff';
    const db = getPrisma();

    const staff = scope === 'staff' ? await db.staffAccount.findUnique({ where: { email } }) : null;
    const partner = scope === 'partner' ? await db.partnerAccount.findUnique({ where: { email } }) : null;
    const account = staff ?? partner;

    const generic = fail(401, 'Those details are not correct.', 'BAD_CREDENTIALS');

    if (!account || !account.isActive) {
      // Still spend the time a real verification would, so the response time
      // does not reveal whether the address exists.
      await verifyPassword(password, 'scrypt$32768$8$1$32$AAAA$AAAA');
      return generic;
    }

    if (account.lockedUntil && account.lockedUntil > new Date()) {
      return fail(
        423,
        'This account is temporarily locked after too many failed attempts. Try again shortly.',
        'LOCKED',
      );
    }

    const correct = await verifyPassword(password, account.passwordHash);

    if (!correct) {
      const attempts = account.failedAttempts + 1;
      const lock = attempts >= MAX_ATTEMPTS ? new Date(Date.now() + LOCK_MINUTES * 60_000) : null;
      const data = { failedAttempts: attempts, ...(lock ? { lockedUntil: lock } : {}) };
      if (scope === 'staff') {
        await db.staffAccount.update({ where: { id: account.id }, data });
      } else {
        await db.partnerAccount.update({ where: { id: account.id }, data });
      }
      return generic;
    }

    // Partners always carry a second factor — they are looking at money they
    // do not control. Staff depends on the role; only door staff are exempt,
    // because they sign in on a shared phone at a gate in the dark.
    const needsMfa = staff ? requiresMfa(staff.role) : true;
    const enrolled = Boolean(account.totpSecret);

    const reset = { failedAttempts: 0, lockedUntil: null, lastLoginAt: new Date() };
    if (scope === 'staff') {
      await db.staffAccount.update({ where: { id: account.id }, data: reset });
    } else {
      await db.partnerAccount.update({ where: { id: account.id }, data: reset });
    }

    const { token, session } = await createSession(
      db,
      scope === 'staff' ? { staffId: account.id } : { partnerId: account.id },
      {
        ipAddress: ip,
        userAgent: request.headers.get('user-agent'),
        // A role that needs a second factor never gets a satisfied session here.
        mfaSatisfied: !needsMfa,
      },
    );

    await setSessionCookie(scope === 'staff' ? STAFF_COOKIE : PARTNER_COOKIE, token);

    await audit(db, {
      action: 'auth.password',
      entity: scope === 'staff' ? 'StaffAccount' : 'PartnerAccount',
      entityId: account.id,
      staffId: scope === 'staff' ? account.id : null,
      actorLabel: account.email,
      ipAddress: ip,
      after: { sessionId: session.id, mfaSatisfied: !needsMfa },
    });

    return ok({
      next: needsMfa ? (enrolled ? 'mfa' : 'enrol') : 'done',
      scope,
    });
  });
}
