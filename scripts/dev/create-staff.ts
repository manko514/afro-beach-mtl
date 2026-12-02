/**
 * Creates a staff account from the command line.
 *
 * The admin has a screen for this — `/admin/people` — and that is where
 * accounts should normally be created, because it shows the generated password
 * to the person creating it and records who did it.
 *
 * This exists for the two cases the screen cannot cover: seeding the very first
 * administrator on a new deployment, and getting back in when every super
 * administrator is locked out. There is no password-reset email behind this
 * application, so one command-line way in has to exist.
 *
 *   STAFF_PASSWORD=... node --import tsx scripts/dev/create-staff.ts \
 *     <email> "<full name>" <ROLE>
 *
 * Leave STAFF_PASSWORD unset and one is generated and printed. Printing a
 * password is acceptable here and nowhere else: this runs on an operator's own
 * terminal, at their request, for an account that does not exist yet.
 */
import { randomBytes } from 'node:crypto';
import { PrismaClient, type StaffRole } from '@prisma/client';
import { hashPassword } from '../../src/lib/auth/password';

const ROLES: StaffRole[] = [
  'SUPER_ADMIN',
  'ADMIN',
  'FINANCE',
  'CONTENT_EDITOR',
  'DOOR_SUPERVISOR',
  'DOOR_STAFF',
];

const [emailArg, fullName, roleArg] = process.argv.slice(2);
const email = emailArg?.trim().toLowerCase();
const role = roleArg?.trim().toUpperCase() as StaffRole | undefined;

if (!email || !fullName || !role) {
  throw new Error('Usage: create-staff.ts <email> "<full name>" <ROLE>');
}
if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw new Error(`"${email}" is not an email address.`);
if (!ROLES.includes(role)) throw new Error(`Role must be one of: ${ROLES.join(', ')}`);

const db = new PrismaClient({ datasources: { db: { url: process.env.DATABASE_URL! } } });

const existing = await db.staffAccount.findUnique({ where: { email } });
if (existing) {
  // Never silently overwrite: that would reset a working account's password
  // because of a typo in an email address.
  throw new Error(
    `${email} already exists as ${existing.role}. Use reset-staff-password.ts to issue a new password.`,
  );
}

const password = process.env.STAFF_PASSWORD ?? randomBytes(12).toString('base64url');
const created = await db.staffAccount.create({
  data: { email, fullName, role, passwordHash: await hashPassword(password) },
});

await db.auditLog.create({
  data: {
    action: 'staff.create',
    entity: 'StaffAccount',
    entityId: created.id,
    // No acting staff member: this did not go through a signed-in session, and
    // the audit trail should say so rather than imply someone was logged in.
    actorLabel: 'scripts/dev/create-staff.ts',
    after: { email: created.email, fullName: created.fullName, role: created.role },
  },
});

console.log(`Created ${created.email} as ${created.role}.`);
console.log(
  process.env.STAFF_PASSWORD
    ? 'Password: taken from STAFF_PASSWORD.'
    : `Password: ${password}\n(Shown once. It is not stored anywhere in plain text.)`,
);
console.log('They enrol an authenticator on their first sign-in.');

await db.$disconnect();
