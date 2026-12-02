import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { cookies } from 'next/headers';
import type { PartnerAccount, Session, StaffAccount } from '@prisma/client';
import { getPrisma, type DbClient } from '@/lib/db/client';
import { requiresMfa } from './rbac';

/**
 * Server-side sessions.
 *
 * The cookie carries a random token; the database stores only its SHA-256.
 * A leaked database backup therefore does not hand anyone a live session, and
 * there is nothing to forge because the token is not a signed claim — it is a
 * lookup key that must exist in a row we control. Revocation is a row update,
 * which a stateless JWT could not give us.
 */

export const STAFF_COOKIE = 'abm_staff_session';
export const PARTNER_COOKIE = 'abm_partner_session';
const TTL_MS = 8 * 60 * 60 * 1000; // a working day
const IDLE_MS = 60 * 60 * 1000; // an hour of inactivity

export function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

function newToken(): string {
  return randomBytes(32).toString('base64url');
}

export type SessionPrincipal =
  | { kind: 'staff'; session: Session; staff: StaffAccount }
  | { kind: 'partner'; session: Session; partner: PartnerAccount };

export async function createSession(
  db: DbClient,
  principal: { staffId: string } | { partnerId: string },
  context: { ipAddress?: string | null; userAgent?: string | null; mfaSatisfied: boolean },
): Promise<{ token: string; session: Session }> {
  const token = newToken();
  const session = await db.session.create({
    data: {
      tokenHash: hashToken(token),
      csrfSecret: randomBytes(32).toString('base64url'),
      mfaSatisfied: context.mfaSatisfied,
      ipAddress: context.ipAddress ?? null,
      userAgent: context.userAgent?.slice(0, 400) ?? null,
      expiresAt: new Date(Date.now() + TTL_MS),
      ...('staffId' in principal ? { staffId: principal.staffId } : { partnerId: principal.partnerId }),
    },
  });
  return { token, session };
}

export async function setSessionCookie(name: string, token: string): Promise<void> {
  const jar = await cookies();
  jar.set(name, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: TTL_MS / 1000,
  });
}

export async function clearSessionCookie(name: string): Promise<void> {
  const jar = await cookies();
  jar.set(name, '', { httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production', path: '/', maxAge: 0 });
}

async function loadSession(token: string | undefined): Promise<SessionPrincipal | null> {
  if (!token) return null;
  const db = getPrisma();
  const session = await db.session.findUnique({
    where: { tokenHash: hashToken(token) },
    include: { staff: true, partner: true },
  });
  if (!session) return null;

  const now = Date.now();
  const dead =
    session.revokedAt !== null ||
    session.expiresAt.getTime() <= now ||
    now - session.lastSeenAt.getTime() > IDLE_MS;

  if (dead) {
    if (!session.revokedAt) {
      await db.session.update({ where: { id: session.id }, data: { revokedAt: new Date() } });
    }
    return null;
  }

  // Touch at most once a minute; every request would be a write per page view.
  if (now - session.lastSeenAt.getTime() > 60_000) {
    await db.session.update({ where: { id: session.id }, data: { lastSeenAt: new Date() } });
  }

  if (session.staff) {
    if (!session.staff.isActive) return null;
    return { kind: 'staff', session, staff: session.staff };
  }
  if (session.partner) {
    if (!session.partner.isActive) return null;
    return { kind: 'partner', session, partner: session.partner };
  }
  return null;
}

/** The signed-in member of staff, or null. Enforces the MFA gate. */
export async function currentStaff(): Promise<{ session: Session; staff: StaffAccount } | null> {
  const jar = await cookies();
  const principal = await loadSession(jar.get(STAFF_COOKIE)?.value);
  if (!principal || principal.kind !== 'staff') return null;
  if (requiresMfa(principal.staff.role) && !principal.session.mfaSatisfied) return null;
  return { session: principal.session, staff: principal.staff };
}

/** The signed-in partner, or null. Partners always need a second factor. */
export async function currentPartner(): Promise<{ session: Session; partner: PartnerAccount } | null> {
  const jar = await cookies();
  const principal = await loadSession(jar.get(PARTNER_COOKIE)?.value);
  if (!principal || principal.kind !== 'partner') return null;
  if (!principal.session.mfaSatisfied) return null;
  return { session: principal.session, partner: principal.partner };
}

/**
 * The half-authenticated session that has given a password but not yet a
 * one-time code. Only the MFA endpoint may use it.
 */
export async function pendingMfaSession(
  cookieName: string,
): Promise<SessionPrincipal | null> {
  const jar = await cookies();
  const principal = await loadSession(jar.get(cookieName)?.value);
  if (!principal || principal.session.mfaSatisfied) return null;
  return principal;
}

export async function revokeSession(db: DbClient, sessionId: string): Promise<void> {
  await db.session.update({ where: { id: sessionId }, data: { revokedAt: new Date() } });
}

/** Constant-time compare for anything secret that is not a password. */
export function safeEqual(a: string, b: string): boolean {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  if (left.length !== right.length) return false;
  return timingSafeEqual(left, right);
}
