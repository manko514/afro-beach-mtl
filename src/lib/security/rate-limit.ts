import { getPrisma } from '@/lib/db/client';

/**
 * Fixed-window rate limiting, counted in Postgres.
 *
 * An in-memory counter is worthless the moment the app runs on more than one
 * instance, which on Vercel it does by the second request. The upsert below is
 * one round trip and atomic: concurrent requests in the same window increment
 * the same row rather than each creating their own.
 *
 * Fixed windows allow a burst across a boundary. That is an accepted trade for
 * one query; the limits here are sized so that double the limit in a moment is
 * still harmless.
 */

export type RateLimitResult = { allowed: boolean; remaining: number; retryAfterSeconds: number };

export const LIMITS = {
  'checkout.create': { limit: 10, windowSeconds: 60 },
  'checkout.hold': { limit: 20, windowSeconds: 60 },
  'payment.initiate': { limit: 10, windowSeconds: 60 },
  'auth.login': { limit: 8, windowSeconds: 300 },
  'auth.mfa': { limit: 10, windowSeconds: 300 },
  'promo.validate': { limit: 30, windowSeconds: 60 },
  'checkin.scan': { limit: 600, windowSeconds: 60 },
  'webhook': { limit: 600, windowSeconds: 60 },
} as const;

export type LimitName = keyof typeof LIMITS;

export async function consume(name: LimitName, identifier: string): Promise<RateLimitResult> {
  const { limit, windowSeconds } = LIMITS[name];
  const now = Date.now();
  const windowStart = new Date(Math.floor(now / (windowSeconds * 1000)) * windowSeconds * 1000);
  const bucket = `${name}:${identifier}`;
  const db = getPrisma();

  const row = await db.rateLimit.upsert({
    where: { bucket_windowStart: { bucket, windowStart } },
    create: { bucket, windowStart, count: 1 },
    update: { count: { increment: 1 } },
  });

  const retryAfterSeconds = Math.max(
    1,
    Math.ceil((windowStart.getTime() + windowSeconds * 1000 - now) / 1000),
  );

  return {
    allowed: row.count <= limit,
    remaining: Math.max(0, limit - row.count),
    retryAfterSeconds,
  };
}

/** Deletes windows that can no longer be hit. Called by the maintenance job. */
export async function purgeExpired(olderThanMs = 24 * 60 * 60 * 1000): Promise<number> {
  const db = getPrisma();
  const { count } = await db.rateLimit.deleteMany({
    where: { windowStart: { lt: new Date(Date.now() - olderThanMs) } },
  });
  return count;
}

export class RateLimitError extends Error {
  readonly status = 429;
  constructor(readonly retryAfterSeconds: number) {
    super('Too many requests. Please wait a moment and try again.');
  }
}
