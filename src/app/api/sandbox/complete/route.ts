import { randomUUID } from 'node:crypto';
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { fail, handle, ok } from '@/lib/api';
import { SandboxProvider, recordSandboxOutcome, sandboxEnabled } from '@/lib/payments/sandbox';
import { assertSameOrigin } from '@/lib/security/csrf';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const input = z.object({
  reference: z.string().trim().min(3).max(40),
  amountMinor: z.number().int().positive(),
  currency: z.enum(['GHS', 'USD']),
  outcome: z.enum(['SUCCEEDED', 'FAILED', 'ABANDONED']),
  /** Sends the same webhook twice, to prove the duplicate is a no-op. */
  duplicate: z.boolean().default(false),
});

/**
 * The sandbox test page posts here.
 *
 * It records the outcome and then delivers a real, signed webhook to this
 * application's own webhook endpoint — the same endpoint a live provider would
 * call, through the same signature check and the same idempotency claim. The
 * only thing simulated is which outcome the bank chose.
 */
export async function POST(request: Request): Promise<NextResponse> {
  return handle(async () => {
    if (!sandboxEnabled()) return fail(404, 'Not found.', 'NO_SANDBOX');
    await assertSameOrigin();

    const body = input.parse(await request.json());
    await recordSandboxOutcome(body.reference, {
      status: body.outcome,
      amountMinor: body.amountMinor,
      currency: body.currency,
    });

    const provider = new SandboxProvider();
    const origin = new URL(request.url).origin;
    const deliveries = body.duplicate ? 2 : 1;
    const deliveryId = randomUUID();
    const results: number[] = [];

    for (let i = 0; i < deliveries; i += 1) {
      const payload = JSON.stringify({
        // Deliberately the same delivery id both times: that is what a
        // duplicate delivery is, and the second one must do nothing.
        deliveryId,
        event: 'charge.completed',
        reference: body.reference,
        status: body.outcome,
      });
      const response = await fetch(`${origin}/api/webhooks/sandbox`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-sandbox-signature': provider.signature(body.reference, body.outcome),
        },
        body: payload,
      });
      results.push(response.status);
    }

    return ok({ delivered: results });
  });
}
