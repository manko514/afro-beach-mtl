import { createHmac, timingSafeEqual } from 'node:crypto';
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
 * Hubtel.
 *
 * A Ghanaian processor with direct mobile-money rails and a local settlement
 * account. GHS only — it is the right second provider for a Ghana-settled
 * event and the wrong one for an international card audience, which is why it
 * is selectable rather than default. See docs/PAYMENTS.md.
 *
 * Hubtel prices in major units (cedis), not minor, so amounts are divided here
 * and nowhere else. Getting this wrong by a factor of a hundred is the classic
 * Ghana integration bug and it is contained to the two lines below.
 */

const API = 'https://payproxyapi.hubtel.com';

export class HubtelProvider implements PaymentProvider {
  readonly name = 'HUBTEL' as const;
  readonly channels = ['MOBILE_MONEY', 'CARD'] as const;
  readonly settlementCurrencies = ['GHS'] as const satisfies readonly Currency[];

  constructor(
    private readonly clientId = process.env.HUBTEL_CLIENT_ID,
    private readonly clientSecret = process.env.HUBTEL_CLIENT_SECRET,
    private readonly merchantAccount = process.env.HUBTEL_MERCHANT_ACCOUNT,
    private readonly webhookSecret = process.env.HUBTEL_WEBHOOK_SECRET,
    private readonly fetchImpl: typeof fetch = fetch,
  ) {}

  isConfigured(): boolean {
    return Boolean(this.clientId && this.clientSecret && this.merchantAccount);
  }

  private authHeader(): string {
    if (!this.isConfigured()) {
      throw new PaymentConfigurationError('Hubtel credentials are not set.');
    }
    return `Basic ${Buffer.from(`${this.clientId}:${this.clientSecret}`).toString('base64')}`;
  }

  async initiate(request: InitiateRequest): Promise<InitiateResult> {
    if (request.currency !== 'GHS') {
      throw new PaymentProviderError('Hubtel settles in GHS only.', this.name);
    }
    const response = await this.fetchImpl(`${API}/items/initiate`, {
      method: 'POST',
      headers: { Authorization: this.authHeader(), 'Content-Type': 'application/json' },
      body: JSON.stringify({
        totalAmount: request.amountMinor / 100,
        description: `Afro Beach MTL Africa — ${request.reference}`,
        callbackUrl: `${request.callbackUrl.split('?')[0]}/webhook`,
        returnUrl: request.callbackUrl,
        merchantAccountNumber: this.merchantAccount,
        clientReference: request.reference,
        payeeName: request.customer.fullName,
        payeeMobileNumber: request.customer.phoneE164,
        payeeEmail: request.customer.email,
      }),
    });
    const body = (await response.json().catch(() => null)) as
      | { status: string; data?: { checkoutUrl: string; clientReference: string } }
      | null;
    if (!response.ok || !body?.data?.checkoutUrl) {
      throw new PaymentProviderError(`Hubtel returned ${response.status}.`, this.name);
    }
    return {
      kind: 'redirect',
      providerReference: body.data.clientReference ?? request.reference,
      authorizationUrl: body.data.checkoutUrl,
    };
  }

  async verify(providerReference: string): Promise<VerifiedPayment> {
    const response = await this.fetchImpl(
      `${API}/transactions/${encodeURIComponent(this.merchantAccount!)}/status?clientReference=${encodeURIComponent(providerReference)}`,
      { headers: { Authorization: this.authHeader() } },
    );
    const body = (await response.json().catch(() => null)) as {
      data?: { status?: string; amount?: number; charges?: number; clientReference?: string };
    } | null;
    if (!response.ok || !body?.data) {
      throw new PaymentProviderError(`Hubtel status returned ${response.status}.`, this.name);
    }
    const raw = (body.data.status ?? '').toLowerCase();
    const status: VerifiedPayment['status'] =
      raw === 'paid' || raw === 'success'
        ? 'SUCCEEDED'
        : raw === 'failed'
          ? 'FAILED'
          : raw === 'cancelled'
            ? 'ABANDONED'
            : 'PENDING';
    return {
      providerReference: body.data.clientReference ?? providerReference,
      status,
      amountMinor: Math.round((body.data.amount ?? 0) * 100),
      currency: 'GHS',
      feeMinor: body.data.charges === undefined ? null : Math.round(body.data.charges * 100),
      channel: 'MOBILE_MONEY',
      failureReason: status === 'SUCCEEDED' ? null : (body.data.status ?? null),
      raw: body.data,
    };
  }

  parseWebhook(rawBody: string, headers: Headers): WebhookParseResult {
    const parsed = JSON.parse(rawBody) as {
      ResponseCode?: string;
      Data?: { ClientReference?: string; CheckoutId?: string; Status?: string };
    };
    // Hubtel's callback carries no signature of its own, so the callback URL
    // carries a secret path segment and we additionally require an HMAC header
    // when one is configured. Either way the payload is never trusted: the
    // status is re-fetched from the API before an order moves.
    const supplied = headers.get('x-hubtel-signature');
    let signatureOk = false;
    if (this.webhookSecret && supplied) {
      const expected = createHmac('sha256', this.webhookSecret).update(rawBody).digest('hex');
      signatureOk =
        supplied.length === expected.length &&
        timingSafeEqual(Buffer.from(supplied), Buffer.from(expected));
    }
    return {
      externalId: parsed.Data?.CheckoutId ?? parsed.Data?.ClientReference ?? 'unknown',
      eventType: parsed.Data?.Status ?? 'status',
      providerReference: parsed.Data?.ClientReference ?? '',
      signatureOk,
      raw: parsed,
    };
  }

  async refund(_request: RefundRequest): Promise<RefundResult> {
    // Hubtel refunds are raised through the merchant portal, not the API we
    // hold credentials for. Saying so is better than pretending to try.
    return {
      providerReference: null,
      status: 'FAILED',
      failureReason:
        'Hubtel refunds are raised in the Hubtel merchant portal. Record the refund here once it has been processed.',
    };
  }
}
