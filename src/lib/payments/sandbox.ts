import { createHmac, timingSafeEqual } from 'node:crypto';
import type { Currency } from '@/lib/money';
import { getPrisma } from '@/lib/db/client';
import {
  PaymentConfigurationError,
  type InitiateRequest,
  type InitiateResult,
  type PaymentProvider,
  type RefundRequest,
  type RefundResult,
  type VerifiedPayment,
  type WebhookParseResult,
} from './types';

/**
 * The sandbox provider.
 *
 * A real, signed, end-to-end payment flow against a test page served by this
 * application, so every journey the brief asks us to test — success, failure,
 * abandonment, duplicate webhook, expired hold — can be exercised without a
 * merchant account.
 *
 * It is not a pretend "payment succeeded" button. The test page posts a signed
 * outcome, the webhook is signature-checked like any other, and verify() reads
 * back the recorded outcome. The one thing that differs from a real provider is
 * that the outcome is chosen by the tester rather than by a bank.
 *
 * It refuses to exist in production unless someone deliberately sets
 * ALLOW_SANDBOX_PAYMENTS=true, and the order it produces is stamped
 * salesMode=SANDBOX, which keeps it out of every revenue figure.
 */

type Outcome = { status: VerifiedPayment['status']; amountMinor: number; currency: Currency };

/**
 * Outcomes live in the database, not in a module-level map: on a serverless
 * runtime the verify call lands in a different instance from the one that
 * recorded the outcome, and an in-memory store would simply lose it. The
 * SandboxOutcome rows ride in the WebhookEvent table, which already exists for
 * exactly this purpose and is already idempotent.
 */
export async function recordSandboxOutcome(reference: string, outcome: Outcome): Promise<void> {
  const db = getPrisma();
  await db.webhookEvent.upsert({
    where: { provider_externalId: { provider: 'SANDBOX', externalId: `outcome:${reference}` } },
    create: {
      provider: 'SANDBOX',
      externalId: `outcome:${reference}`,
      eventType: 'sandbox.outcome',
      signatureOk: true,
      payload: { reference, ...outcome },
    },
    update: { payload: { reference, ...outcome } },
  });
}

async function readSandboxOutcome(reference: string): Promise<Outcome | null> {
  const db = getPrisma();
  const row = await db.webhookEvent.findUnique({
    where: { provider_externalId: { provider: 'SANDBOX', externalId: `outcome:${reference}` } },
  });
  if (!row) return null;
  const payload = row.payload as { status?: string; amountMinor?: number; currency?: string } | null;
  if (!payload?.status) return null;
  return {
    status: payload.status as Outcome['status'],
    amountMinor: payload.amountMinor ?? 0,
    currency: (payload.currency ?? 'GHS') as Currency,
  };
}

export function sandboxEnabled(env: NodeJS.ProcessEnv = process.env): boolean {
  if (env.NODE_ENV !== 'production') return true;
  return env.ALLOW_SANDBOX_PAYMENTS === 'true';
}

export class SandboxProvider implements PaymentProvider {
  readonly name = 'SANDBOX' as const;
  readonly channels = ['CARD', 'MOBILE_MONEY', 'BANK_TRANSFER'] as const;
  readonly settlementCurrencies = ['GHS', 'USD'] as const satisfies readonly Currency[];

  constructor(private readonly secret = process.env.SESSION_SECRET ?? 'sandbox') {}

  isConfigured(): boolean {
    return sandboxEnabled();
  }

  private assertAllowed(): void {
    if (!sandboxEnabled()) {
      throw new PaymentConfigurationError(
        'The sandbox provider is disabled in production. Configure a licensed payment provider.',
      );
    }
  }

  signature(reference: string, status: string): string {
    return createHmac('sha256', this.secret).update(`${reference}:${status}`).digest('hex');
  }

  async initiate(request: InitiateRequest): Promise<InitiateResult> {
    this.assertAllowed();
    const url = new URL('/sandbox/pay', request.callbackUrl);
    url.searchParams.set('reference', request.reference);
    url.searchParams.set('amount', String(request.amountMinor));
    url.searchParams.set('currency', request.currency);
    url.searchParams.set('return', request.callbackUrl);
    return { kind: 'redirect', providerReference: request.reference, authorizationUrl: url.toString() };
  }

  async verify(providerReference: string): Promise<VerifiedPayment> {
    this.assertAllowed();
    const outcome = await readSandboxOutcome(providerReference);
    if (!outcome) {
      return {
        providerReference,
        status: 'PENDING',
        amountMinor: 0,
        currency: 'GHS',
        feeMinor: null,
        channel: null,
        failureReason: null,
        raw: { note: 'No sandbox outcome has been recorded for this reference yet.' },
      };
    }
    return {
      providerReference,
      status: outcome.status,
      amountMinor: outcome.amountMinor,
      currency: outcome.currency,
      // A plausible Ghanaian card fee, so fee reporting has something to show.
      feeMinor: outcome.status === 'SUCCEEDED' ? Math.round(outcome.amountMinor * 0.0195) : null,
      channel: 'CARD',
      failureReason: outcome.status === 'SUCCEEDED' ? null : 'Sandbox outcome chosen by the tester.',
      raw: { sandbox: true, ...outcome },
    };
  }

  parseWebhook(rawBody: string, headers: Headers): WebhookParseResult {
    const parsed = JSON.parse(rawBody) as {
      deliveryId: string;
      event: string;
      reference: string;
      status: string;
    };
    const supplied = headers.get('x-sandbox-signature') ?? '';
    const expected = this.signature(parsed.reference, parsed.status);
    const signatureOk =
      supplied.length === expected.length &&
      timingSafeEqual(Buffer.from(supplied), Buffer.from(expected));
    return {
      // Deliberately the delivery id and not the reference, so a replayed
      // delivery collides and a genuine second event does not.
      externalId: parsed.deliveryId,
      eventType: parsed.event,
      providerReference: parsed.reference,
      signatureOk,
      raw: parsed,
    };
  }

  async refund(request: RefundRequest): Promise<RefundResult> {
    this.assertAllowed();
    return { providerReference: `sbx_rf_${request.providerReference}`, status: 'COMPLETED', failureReason: null };
  }
}
