import { timingSafeEqual } from 'node:crypto';
import type { Currency } from '@/lib/money';
import {
  PaymentConfigurationError,
  PaymentProviderError,
  type InitiateRequest,
  type InitiateResult,
  type PaymentProvider,
  type RefundRequest,
  type RefundResult,
  type VerifiedPayment,
  type WebhookParseResult,
} from './types';

/**
 * Flutterwave.
 *
 * The one of the three that can charge in USD as well as GHS, which matters if
 * the organisers want Montreal buyers billed in dollars rather than converted
 * at the card network's rate. Its mobile-money coverage in Ghana is good but
 * its settlement terms for a Ghanaian merchant are the thing to check before
 * choosing it — see docs/PAYMENTS.md.
 *
 * Flutterwave prices in major units.
 */

const API = 'https://api.flutterwave.com/v3';

export class FlutterwaveProvider implements PaymentProvider {
  readonly name = 'FLUTTERWAVE' as const;
  readonly channels = ['CARD', 'MOBILE_MONEY'] as const;
  readonly settlementCurrencies = ['GHS', 'USD'] as const satisfies readonly Currency[];

  constructor(
    private readonly secretKey = process.env.FLUTTERWAVE_SECRET_KEY,
    private readonly webhookHash = process.env.FLUTTERWAVE_WEBHOOK_HASH,
    private readonly fetchImpl: typeof fetch = fetch,
  ) {}

  isConfigured(): boolean {
    return Boolean(this.secretKey);
  }

  private key(): string {
    if (!this.secretKey) throw new PaymentConfigurationError('FLUTTERWAVE_SECRET_KEY is not set.');
    return this.secretKey;
  }

  async initiate(request: InitiateRequest): Promise<InitiateResult> {
    const response = await this.fetchImpl(`${API}/payments`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${this.key()}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        tx_ref: request.reference,
        amount: request.amountMinor / 100,
        currency: request.currency,
        redirect_url: request.callbackUrl,
        payment_options: request.channel === 'MOBILE_MONEY' ? 'mobilemoneyghana' : 'card',
        customer: {
          email: request.customer.email,
          name: request.customer.fullName,
          phonenumber: request.customer.phoneE164,
        },
        customizations: { title: 'Afro Beach MTL Africa' },
        meta: request.metadata,
      }),
    });
    const body = (await response.json().catch(() => null)) as
      | { status: string; data?: { link: string } }
      | null;
    if (!response.ok || body?.status !== 'success' || !body.data?.link) {
      throw new PaymentProviderError(`Flutterwave returned ${response.status}.`, this.name);
    }
    return { kind: 'redirect', providerReference: request.reference, authorizationUrl: body.data.link };
  }

  async verify(providerReference: string): Promise<VerifiedPayment> {
    const response = await this.fetchImpl(
      `${API}/transactions/verify_by_reference?tx_ref=${encodeURIComponent(providerReference)}`,
      { headers: { Authorization: `Bearer ${this.key()}` } },
    );
    const body = (await response.json().catch(() => null)) as {
      data?: {
        status?: string;
        amount?: number;
        currency?: string;
        app_fee?: number;
        payment_type?: string;
        processor_response?: string;
        tx_ref?: string;
      };
    } | null;
    if (!response.ok || !body?.data) {
      throw new PaymentProviderError(`Flutterwave verify returned ${response.status}.`, this.name);
    }
    const raw = (body.data.status ?? '').toLowerCase();
    const status: VerifiedPayment['status'] =
      raw === 'successful' ? 'SUCCEEDED' : raw === 'failed' ? 'FAILED' : raw === 'cancelled' ? 'ABANDONED' : 'PENDING';
    return {
      providerReference: body.data.tx_ref ?? providerReference,
      status,
      amountMinor: Math.round((body.data.amount ?? 0) * 100),
      currency: (body.data.currency ?? 'GHS') as Currency,
      feeMinor: body.data.app_fee === undefined ? null : Math.round(body.data.app_fee * 100),
      channel: body.data.payment_type === 'mobilemoneygh' ? 'MOBILE_MONEY' : 'CARD',
      failureReason: status === 'SUCCEEDED' ? null : (body.data.processor_response ?? null),
      raw: body.data,
    };
  }

  /**
   * Flutterwave sends a fixed shared secret in `verif-hash` rather than an HMAC
   * of the body. That authenticates the sender but not the message, so the
   * payload is treated as a nudge only and the real state comes from verify().
   */
  parseWebhook(rawBody: string, headers: Headers): WebhookParseResult {
    const supplied = headers.get('verif-hash') ?? '';
    const expected = this.webhookHash ?? '';
    const signatureOk =
      expected.length > 0 &&
      supplied.length === expected.length &&
      timingSafeEqual(Buffer.from(supplied), Buffer.from(expected));

    const parsed = JSON.parse(rawBody) as {
      event?: string;
      data?: { id?: number; tx_ref?: string };
    };
    return {
      externalId: String(parsed.data?.id ?? parsed.data?.tx_ref ?? 'unknown'),
      eventType: parsed.event ?? 'charge.completed',
      providerReference: parsed.data?.tx_ref ?? '',
      signatureOk,
      raw: parsed,
    };
  }

  async refund(request: RefundRequest): Promise<RefundResult> {
    const response = await this.fetchImpl(
      `${API}/transactions/${encodeURIComponent(request.providerReference)}/refund`,
      {
        method: 'POST',
        headers: { Authorization: `Bearer ${this.key()}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ amount: request.amountMinor / 100 }),
      },
    );
    const body = (await response.json().catch(() => null)) as { status?: string } | null;
    return {
      providerReference: null,
      status: response.ok && body?.status === 'success' ? 'PROCESSING' : 'FAILED',
      failureReason: response.ok ? null : `Flutterwave returned ${response.status}.`,
    };
  }
}
