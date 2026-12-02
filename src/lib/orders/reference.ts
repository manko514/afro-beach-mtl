import { createHmac, randomInt, timingSafeEqual } from 'node:crypto';

/**
 * Order references and the token that guards them.
 *
 * The reference is short, unambiguous when read over a phone, and not
 * sequential — a sequential reference tells a competitor exactly how many
 * booths have sold.
 *
 * Crockford's base-32 alphabet: no I, L, O or U, so there is no 1/I or 0/O
 * confusion on a printed confirmation and nothing accidentally spells a word.
 */
const ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';

export function newOrderReference(prefix = 'ABM'): string {
  let body = '';
  for (let i = 0; i < 6; i += 1) body += ALPHABET[randomInt(ALPHABET.length)];
  return `${prefix}-${body}`;
}

/**
 * The confirmation page is reachable by link, with no account, so the reference
 * alone must not be enough to open it — six characters is guessable at scale.
 * The link carries an HMAC of the reference as well. No column is needed: the
 * token is derivable whenever the server has the secret.
 */
export function orderAccessToken(reference: string, secret = process.env.SESSION_SECRET): string {
  if (!secret) throw new Error('SESSION_SECRET is not set; order links cannot be signed.');
  return createHmac('sha256', secret).update(`order:${reference}`).digest('base64url').slice(0, 32);
}

export function verifyOrderAccessToken(
  reference: string,
  token: string,
  secret = process.env.SESSION_SECRET,
): boolean {
  if (!token) return false;
  const expected = orderAccessToken(reference, secret);
  if (expected.length !== token.length) return false;
  return timingSafeEqual(Buffer.from(expected), Buffer.from(token));
}

/** A short code a door supervisor can read aloud and type. */
export function newShortCode(): string {
  let body = '';
  for (let i = 0; i < 8; i += 1) body += ALPHABET[randomInt(ALPHABET.length)];
  return body;
}
