import { NextResponse } from 'next/server';
import { ZodError } from 'zod';
import { CheckoutError } from '@/lib/orders/create';
import { CsrfError } from '@/lib/security/csrf';
import { RateLimitError, consume, type LimitName } from '@/lib/security/rate-limit';
import { PaymentConfigurationError, PaymentProviderError } from '@/lib/payments/types';

/**
 * One place where an exception becomes an HTTP response.
 *
 * Known failures get a usable message and the right status. Everything else
 * gets a reference number and a flat "something went wrong": the stack goes to
 * the server log, never to the customer, because an unfiltered error message is
 * a reliable way to publish a table name or a connection string.
 */

export function ok<T>(body: T, init?: ResponseInit): NextResponse {
  return NextResponse.json(body as object, init);
}

export function fail(status: number, message: string, code?: string, extra?: Record<string, unknown>) {
  return NextResponse.json({ error: message, code: code ?? null, ...extra }, { status });
}

export async function handle(fn: () => Promise<NextResponse>): Promise<NextResponse> {
  try {
    return await fn();
  } catch (error) {
    if (error instanceof ZodError) {
      const first = error.issues[0];
      return fail(422, first?.message ?? 'That form could not be read.', 'INVALID_INPUT', {
        field: first?.path.join('.') ?? null,
      });
    }
    if (error instanceof CheckoutError) return fail(error.status, error.message, error.code);
    if (error instanceof CsrfError) return fail(error.status, error.message, 'CSRF');
    if (error instanceof RateLimitError) {
      return NextResponse.json(
        { error: error.message, code: 'RATE_LIMITED' },
        { status: 429, headers: { 'Retry-After': String(error.retryAfterSeconds) } },
      );
    }
    if (error instanceof PaymentConfigurationError) {
      return fail(503, 'Payments are not available at the moment.', 'PAYMENTS_UNAVAILABLE');
    }
    if (error instanceof PaymentProviderError) {
      return fail(502, 'The payment provider could not be reached. Please try again.', 'PROVIDER_ERROR');
    }

    const reference = Math.random().toString(36).slice(2, 10).toUpperCase();
    console.error(`[unhandled ${reference}]`, error);
    return fail(500, `Something went wrong. Quote reference ${reference} if you contact us.`, 'INTERNAL');
  }
}

/** Applies a rate limit, throwing the error `handle` knows how to render. */
export async function limit(name: LimitName, identifier: string): Promise<void> {
  const result = await consume(name, identifier);
  if (!result.allowed) throw new RateLimitError(result.retryAfterSeconds);
}

/** The caller's address, as far as the proxy chain can be trusted. */
export function callerIp(request: Request): string {
  const forwarded = request.headers.get('x-forwarded-for');
  if (forwarded) return forwarded.split(',')[0]!.trim();
  return request.headers.get('x-real-ip') ?? 'unknown';
}
