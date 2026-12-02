import { randomBytes, scrypt as scryptCb, timingSafeEqual, type ScryptOptions } from 'node:crypto';
import { promisify } from 'node:util';

/**
 * promisify picks the three-argument overload, which loses the options object
 * we need to raise the cost parameters. The cast restores the right shape.
 */
const scrypt = promisify(scryptCb) as (
  password: string | Buffer,
  salt: string | Buffer,
  keylen: number,
  options: ScryptOptions,
) => Promise<Buffer>;

/**
 * Password hashing.
 *
 * scrypt from Node's own crypto, not argon2 or bcrypt, because both of those
 * are native modules and this project has to build on a Windows laptop without
 * a toolchain as readily as it does on a Linux builder. scrypt with these
 * parameters is a memory-hard KDF in the same class; the cost is encoded in the
 * stored string so it can be raised later without invalidating old hashes.
 *
 * Format: scrypt$N$r$p$keylen$saltB64$hashB64
 */

const N = 2 ** 15; // 32768
const r = 8;
const p = 1;
const KEY_LENGTH = 32;
// scrypt needs roughly 128 * N * r bytes; Node's default cap is below that.
const MAX_MEMORY = 256 * N * r;

export async function hashPassword(password: string): Promise<string> {
  assertPasswordShape(password);
  const salt = randomBytes(16);
  const derived = (await scrypt(password.normalize('NFKC'), salt, KEY_LENGTH, {
    N,
    r,
    p,
    maxmem: MAX_MEMORY,
  }));
  return ['scrypt', N, r, p, KEY_LENGTH, salt.toString('base64'), derived.toString('base64')].join('$');
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const parts = stored.split('$');
  if (parts.length !== 7 || parts[0] !== 'scrypt') return false;
  const [, nRaw, rRaw, pRaw, lenRaw, saltB64, hashB64] = parts;
  const n = Number(nRaw);
  const rr = Number(rRaw);
  const pp = Number(pRaw);
  const len = Number(lenRaw);
  if (![n, rr, pp, len].every((value) => Number.isInteger(value) && value > 0)) return false;

  const expected = Buffer.from(hashB64!, 'base64');
  if (expected.length !== len) return false;

  const derived = (await scrypt(password.normalize('NFKC'), Buffer.from(saltB64!, 'base64'), len, {
    N: n,
    r: rr,
    p: pp,
    maxmem: Math.max(MAX_MEMORY, 256 * n * rr),
  }));

  return timingSafeEqual(derived, expected);
}

/**
 * Minimum shape, checked where passwords are set rather than at the login form.
 * Length does most of the work; composition rules mostly produce Passw0rd!.
 */
export function assertPasswordShape(password: string): void {
  const value = password.normalize('NFKC');
  if (value.length < 12) throw new Error('A password must be at least 12 characters long.');
  if (value.length > 256) throw new Error('A password must be at most 256 characters long.');
}
