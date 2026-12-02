import { createHmac } from 'node:crypto';
import { headers } from 'next/headers';
import { safeEqual } from '@/lib/auth/session';

/**
 * CSRF.
 *
 * Two independent checks, because each misses a case the other catches:
 *
 *  1. Origin must match. This alone defeats every classic form post, and it
 *     needs no token plumbing. It fails only where a browser omits the header.
 *  2. A token derived from the session's own secret, submitted in a header.
 *     SameSite=Lax already blocks cross-site POSTs in current browsers, so this
 *     is the belt to that pair of braces — and the one that still works when a
 *     proxy rewrites Origin.
 *
 * Public, unauthenticated endpoints (checkout) are not CSRF targets in the
 * meaningful sense: there is no ambient authority to abuse. They are protected
 * by rate limiting instead.
 */

export function csrfToken(csrfSecret: string): string {
  return createHmac('sha256', csrfSecret).update('afro-beach-csrf-v1').digest('base64url');
}

export async function assertSameOrigin(): Promise<void> {
  const h = await headers();
  const origin = h.get('origin');
  const host = h.get('host');
  if (!origin) {
    // No Origin on a state-changing request is itself suspicious.
    throw new CsrfError('This request did not carry an Origin header.');
  }
  let originHost: string;
  try {
    originHost = new URL(origin).host;
  } catch {
    throw new CsrfError('This request carried an unreadable Origin header.');
  }
  if (!host || originHost !== host) {
    throw new CsrfError('This request came from another site.');
  }
}

export async function assertCsrf(csrfSecret: string): Promise<void> {
  await assertSameOrigin();
  const h = await headers();
  const supplied = h.get('x-csrf-token');
  if (!supplied || !safeEqual(supplied, csrfToken(csrfSecret))) {
    throw new CsrfError('This request did not carry a valid CSRF token.');
  }
}

export class CsrfError extends Error {
  readonly status = 403;
}
