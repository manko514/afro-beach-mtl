import { describe, expect, it } from 'vitest';
import { applyDiscount, convert, formatMoney, majorToMinor, sumLines } from '@/lib/money';
import { base32Decode, base32Encode, generateTotpSecret, totpCode, verifyTotp } from '@/lib/auth/totp';
import { assertPasswordShape, hashPassword, verifyPassword } from '@/lib/auth/password';
import { newOrderReference, orderAccessToken, verifyOrderAccessToken } from '@/lib/orders/reference';
import { contentSecurityPolicy, securityHeaders } from '@/lib/security/headers';
import { credentialToken, hashCredentialToken } from '@/lib/orders/credentials';
import { poolerSafeUrl } from '@/lib/db/client';

const SECRET = 'test-secret-0123456789abcdef0123456789abcdef';

describe('money', () => {
  it('formats whole amounts without decimals and partial amounts with them', () => {
    expect(formatMoney(6_000_000, 'GHS')).toBe('GH₵60,000');
    expect(formatMoney(500_000, 'USD')).toBe('US$5,000');
    expect(formatMoney(291_750, 'USD')).toBe('US$2,917.50');
  });

  it('converts major to minor without float drift', () => {
    // 0.1 + 0.2 is why every amount in this codebase is an integer.
    expect(majorToMinor(1150.1, 'GHS')).toBe(115_010);
    expect(majorToMinor(0.1 + 0.2, 'USD')).toBe(30);
  });

  it('caps a discount at the subtotal rather than producing a negative total', () => {
    expect(applyDiscount(10_000, { type: 'FIXED_AMOUNT', value: 25_000 })).toEqual({
      discountMinor: 10_000,
      totalMinor: 0,
    });
  });

  it('treats a percentage as basis points', () => {
    expect(applyDiscount(6_000_000, { type: 'PERCENTAGE', value: 1250 })).toEqual({
      discountMinor: 750_000,
      totalMinor: 5_250_000,
    });
  });

  it('refuses to add two currencies together', () => {
    expect(() =>
      sumLines([
        { lineTotalMinor: 100, currency: 'GHS' },
        { lineTotalMinor: 100, currency: 'USD' },
      ]),
    ).toThrow(/Mixed currencies/);
  });

  it('refuses a conversion rate that is not a positive number', () => {
    expect(() => convert(100, 0)).toThrow();
    expect(() => convert(100, Number.NaN)).toThrow();
    expect(convert(500_000, 12)).toBe(6_000_000);
  });
});

describe('totp', () => {
  it('round-trips base32', () => {
    const buffer = Buffer.from('afro beach mtl africa');
    expect(base32Decode(base32Encode(buffer)).equals(buffer)).toBe(true);
  });

  it('accepts the current code and the steps either side', () => {
    const secret = generateTotpSecret();
    const now = Date.now();
    expect(verifyTotp(secret, totpCode(secret, now), now)).toBe(true);
    expect(verifyTotp(secret, totpCode(secret, now, -1), now)).toBe(true);
    expect(verifyTotp(secret, totpCode(secret, now, 1), now)).toBe(true);
  });

  it('rejects a code from outside the drift window', () => {
    const secret = generateTotpSecret();
    const now = Date.now();
    // Two steps away is a minute old. The window is deliberately not that wide.
    expect(verifyTotp(secret, totpCode(secret, now, -3), now)).toBe(false);
  });

  it('rejects a code from a different secret', () => {
    const now = Date.now();
    const mine = generateTotpSecret();
    const theirs = generateTotpSecret();
    // The precondition matters: the code is genuinely valid for its own secret.
    expect(verifyTotp(theirs, totpCode(theirs, now), now)).toBe(true);
    expect(verifyTotp(mine, totpCode(theirs, now), now)).toBe(false);
  });

  it('rejects malformed input rather than throwing', () => {
    const secret = generateTotpSecret();
    expect(verifyTotp(secret, '')).toBe(false);
    expect(verifyTotp(secret, '12345')).toBe(false);
    expect(verifyTotp(secret, 'abcdef')).toBe(false);
  });
});

describe('passwords', () => {
  it('verifies a correct password and rejects a wrong one', async () => {
    const stored = await hashPassword('a-sufficiently-long-password');
    expect(await verifyPassword('a-sufficiently-long-password', stored)).toBe(true);
    expect(await verifyPassword('a-sufficiently-long-passworD', stored)).toBe(false);
  });

  it('produces a different hash each time', async () => {
    const a = await hashPassword('a-sufficiently-long-password');
    const b = await hashPassword('a-sufficiently-long-password');
    expect(a).not.toBe(b);
  });

  it('refuses a short password', () => {
    expect(() => assertPasswordShape('short')).toThrow(/at least 12/);
  });

  it('returns false rather than throwing on a malformed stored hash', async () => {
    expect(await verifyPassword('anything', 'not-a-hash')).toBe(false);
    expect(await verifyPassword('anything', 'scrypt$a$b$c$d$e$f')).toBe(false);
  });
});

describe('order references', () => {
  it('uses an alphabet with no ambiguous characters', () => {
    for (let i = 0; i < 200; i += 1) {
      expect(newOrderReference()).toMatch(/^ABM-[0-9A-HJ-KM-NP-TV-Z]{6}$/);
    }
  });

  it('accepts its own access token and rejects another reference’s', () => {
    const token = orderAccessToken('ABM-AAAAAA', SECRET);
    expect(verifyOrderAccessToken('ABM-AAAAAA', token, SECRET)).toBe(true);
    expect(verifyOrderAccessToken('ABM-BBBBBB', token, SECRET)).toBe(false);
    expect(verifyOrderAccessToken('ABM-AAAAAA', '', SECRET)).toBe(false);
    expect(verifyOrderAccessToken('ABM-AAAAAA', `${token}x`, SECRET)).toBe(false);
  });
});

describe('credential tokens', () => {
  it('derives the same token for an id every time, and a different one per id', () => {
    const a = credentialToken('credential-a', SECRET);
    expect(credentialToken('credential-a', SECRET)).toBe(a);
    expect(credentialToken('credential-b', SECRET)).not.toBe(a);
  });

  it('stores only a hash that cannot be read back', () => {
    const token = credentialToken('credential-a', SECRET);
    const hash = hashCredentialToken(token);
    expect(hash).toMatch(/^[0-9a-f]{64}$/);
    expect(hash).not.toContain(token);
  });
});

describe('security headers', () => {
  it('forbids framing, plugins and eval in production', () => {
    const csp = contentSecurityPolicy({ NODE_ENV: 'production' } as NodeJS.ProcessEnv);
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).toContain("object-src 'none'");
    expect(csp).not.toContain('unsafe-eval');
  });

  it('allows a configured payment host without widening the whole policy', () => {
    const csp = contentSecurityPolicy({
      NODE_ENV: 'production',
      NEXT_PUBLIC_PAYMENT_SCRIPT_HOSTS: 'https://js.paystack.co',
    } as NodeJS.ProcessEnv);
    expect(csp).toContain('https://js.paystack.co');
    expect(csp).not.toContain('*');
  });

  it('ships the headers a reviewer will look for', () => {
    const names = securityHeaders({ NODE_ENV: 'production' } as NodeJS.ProcessEnv).map((h) => h.key);
    expect(names).toEqual(
      expect.arrayContaining([
        'Content-Security-Policy',
        'X-Content-Type-Options',
        'X-Frame-Options',
        'Referrer-Policy',
        'Permissions-Policy',
        'Strict-Transport-Security',
      ]),
    );
  });
});

describe('connection string', () => {
  const POOLER = 'postgresql://postgres.ref:pw@aws-1-eu-west-1.pooler.supabase.com';

  it('adds the parameters the transaction pooler cannot work without', () => {
    // Without these, every query fails with 42P05 and every page returns 500 —
    // which is how production went down on 8 December 2026.
    const fixed = new URL(poolerSafeUrl(`${POOLER}:6543/postgres`));
    expect(fixed.searchParams.get('pgbouncer')).toBe('true');
    expect(fixed.searchParams.get('connection_limit')).toBe('1');
  });

  it('leaves the session pooler and a local database alone', () => {
    expect(poolerSafeUrl(`${POOLER}:5432/postgres`)).toBe(`${POOLER}:5432/postgres`);
    expect(poolerSafeUrl('postgresql://postgres:postgres@127.0.0.1:5461/afro')).toBe(
      'postgresql://postgres:postgres@127.0.0.1:5461/afro',
    );
  });

  it('does not overwrite a deliberate choice already in the URL', () => {
    const kept = poolerSafeUrl(`${POOLER}:6543/postgres?pgbouncer=true&connection_limit=5`);
    expect(new URL(kept).searchParams.get('connection_limit')).toBe('5');
  });

  it('hands a string that is not a URL to Prisma rather than throwing', () => {
    expect(poolerSafeUrl('not-a-url')).toBe('not-a-url');
  });
});
