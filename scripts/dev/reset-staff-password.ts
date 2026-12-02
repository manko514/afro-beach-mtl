/**
 * Resets a staff account's password.
 *
 * There is no password-change screen yet, so this is how a credential is
 * rotated. Takes the new password from STAFF_NEW_PASSWORD rather than argv, so
 * it does not end up in a shell history.
 *
 *   STAFF_NEW_PASSWORD=... node --import tsx scripts/dev/reset-staff-password.ts <email>
 */
import { PrismaClient } from '@prisma/client';
import { hashPassword } from '../../src/lib/auth/password';

const email = process.argv[2];
const password = process.env.STAFF_NEW_PASSWORD;
if (!email || !password) throw new Error('Usage: STAFF_NEW_PASSWORD=... … <email>');

const db = new PrismaClient({ datasources: { db: { url: process.env.DATABASE_URL! } } });
const updated = await db.staffAccount.update({
  where: { email },
  // The second factor is cleared too: whoever holds the new password enrols a
  // fresh authenticator on their next sign-in.
  data: {
    passwordHash: await hashPassword(password),
    totpSecret: null,
    totpEnrolledAt: null,
    failedAttempts: 0,
    lockedUntil: null,
  },
});
await db.session.updateMany({ where: { staffId: updated.id }, data: { revokedAt: new Date() } });
console.log(`password reset for ${updated.email}; existing sessions revoked`);
await db.$disconnect();
