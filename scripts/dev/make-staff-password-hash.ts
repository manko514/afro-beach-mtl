/**
 * Generates a staff password and prints only its hash.
 *
 * The companion to reset-staff-password.ts, for the case that script cannot
 * handle: nobody can reach the database. On 8 December 2026 both
 * DIRECT_DATABASE_URL and ADMIN_INITIAL_PASSWORD were marked Sensitive in
 * Vercel, which makes them write-only even for the owner, and Supabase does
 * not show a database password after creation. That locks the admin and the
 * database at the same time, and the only way in is the Supabase dashboard's
 * SQL Editor — which can run an UPDATE, but cannot compute an scrypt hash.
 *
 * So this computes the hash here, using the application's own hashPassword so
 * the format cannot drift, and writes the password to a file instead of
 * printing it. The hash goes on the terminal, where it is safe: it is what the
 * database stores, and recovering the password from it is the thing scrypt
 * exists to prevent. The password goes only to the file, so it can be handed
 * to whoever needs it without passing through a terminal, a shell history, a
 * transcript, or anybody's screen on the way.
 *
 *   node --import tsx scripts/dev/make-staff-password-hash.ts <file-to-write>
 *
 * Then, in the SQL Editor:
 *
 *   update "StaffAccount" set "passwordHash" = '<hash>', "totpSecret" = null,
 *     "totpEnrolledAt" = null, "failedAttempts" = 0, "lockedUntil" = null,
 *     "updatedAt" = now() where "email" = '<address>';
 *   update "Session" set "revokedAt" = now() where "staffId" in
 *     (select "id" from "StaffAccount" where "email" = '<address>');
 *
 * Clearing the second factor is deliberate and matches reset-staff-password.ts:
 * whoever holds the new password enrols a fresh authenticator on their next
 * sign-in. Delete the file once the password has been used.
 */
import { randomBytes } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { hashPassword } from '../../src/lib/auth/password';

const target = process.argv[2];
if (!target) {
  console.error('Usage: node --import tsx scripts/dev/make-staff-password-hash.ts <file-to-write>');
  process.exit(1);
}

/**
 * No ambiguous glyphs. This gets read off a screen and typed by hand, and a
 * password that cannot be transcribed is a password that gets reset again.
 */
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789';
const LENGTH = 24;

// rejection sampling, so every character is equally likely — a plain modulo
// over 256 would quietly favour the first 24 letters of the alphabet.
const limit = 256 - (256 % ALPHABET.length);
let password = '';
while (password.length < LENGTH) {
  for (const byte of randomBytes(LENGTH)) {
    if (byte >= limit) continue;
    password += ALPHABET[byte % ALPHABET.length];
    if (password.length === LENGTH) break;
  }
}

const path = resolve(target);
writeFileSync(path, password + '\n', { encoding: 'utf8', mode: 0o600 });

console.log(`password written to: ${path}`);
console.log('hash:');
console.log(await hashPassword(password));
