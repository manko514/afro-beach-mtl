import { createHmac, timingSafeEqual } from 'node:crypto';
import type { Currency } from '@/lib/money';
import {
  PaymentConfigurationError,
  PaymentProviderError,
  type InitiateRequest,
  type InitiateResult,
  type PaymentChannel,
  type PaymentProvider,
  type RefundRequest,
  type RefundResult,
  type VerifiedPayment,
  type WebhookParseResult,
} from './types';

/**
 * Paystack.
 *
 * Chosen as the default for this event — see docs/PAYMENTS.md for the
 * comparison. In short: Paystack settles GHS to a Ghanaian merchant account,
 * carries all three mobile-money networks natively, and accepts international
 * Visa and Mastercard on the same integration, which is exactly the set the
 * brief asks for. Its hosted checkout keeps card data out of this application.
 *
 * Amounts: Paystack takes the smallest unit, which is what we store, so there
 * is no conversion and no rounding step to get wrong.
 */

const API = 'https://api.paystack.co';

type PaystackResponse<T> = { status: boolean; message: string; data: T };

function channelsFor(channel: PaymentChannel): string[] {
  switch (channel) {
    case 'CARD':
      return ['card'];
    case 'MOBILE_MONEY':
      return ['mobile_money'];
    case 'BANK_TRANSFER':
      return ['bank_transfer'];
  }
}

export class PaystackProvider implements PaymentProvider {
  readonly name = 'PAYSTACK' as const;
  readonly channels = ['CARD', 'MOBILE_MONEY'] as const;
  readonly settlementCurrencies = ['GHS'] as const satisfies readonly Currency[];

  constructor(
    private readonly secretKey = process.env.PAYSTACK_SECRET_KEY,
    private readonly fetchImpl: typeof fetch = fetch,
  ) {}

  isConfigured(): boolean {
    return Boolean(this.secretKey);
  }

  private key(): string {
    if (!this.secretKey) {
      throw new PaymentConfigurationError('PAYSTACK_SECRET_KEY is not set.');
    }
    return this.secretKey;
  }

  private async call<T>(path: string, init?: RequestInit): Promise<T> {
    const response = await this.fetchImpl(`${API}${path}`, {
      ...init,
      headers: {
        Authorization: `Bearer ${this.key()}`,
        'Content-Type': 'application/json',
        ...(init?.headers ?? {}),
      },
    });
    const body = (await response.json().catch(() => null)) as PaystackResponse<T> | null;
    if (!response.ok || !body?.status) {
      throw new PaymentProviderError(body?.message ?? `Paystack returned ${response.status}.`, this.name);
    }
    return body.data;
  }

  async initiate(request: InitiateRequest): Promise<InitiateResult> {
    const data = await this.call<{ authorization_url: string; reference: string }>(
      '/transaction/initialize',
      {
        method: 'POST',
        body: JSON.stringify({
          email: request.customer.email,
          amount: request.amountMinor,
          currency: request.currency,
          reference: request.reference,
          callback_url: request.callbackUrl,
          channels: channelsFor(request.channel),
          metadata: {
            ...request.metadata,
            custom_fields: [
              { display_name: 'Order', variable_name: 'order', value: request.reference },
            ],
          },
        }),
      },
    );
    return { kind: 'redirect', providerReference: data.reference, authorizationUrl: data.authorization_url };
  }

  async verify(providerReference: string): Promise<VerifiedPayment> {
    const data = await this.call<{
      status: string;
      reference: string;
      amount: number;
      currency: string;
      fees: number | null;
      channel: string | null;
      gateway_response: string | null;
    }>(`/transaction/verify/${encodeURIComponent(providerReference)}`);

    const status: VerifiedPayment['status'] =
      data.status === 'success'
        ? 'SUCCEEDED'
        : data.status === 'abandoned'
          ? 'ABANDONED'
          : data.status === 'failed' || data.status === 'reversed'
            ? 'FAILED'
            : 'PENDING';

    return {
      providerReference: data.reference,
      status,
      amountMinor: data.amount,
      currency: data.currency as Currency,
      feeMinor: data.fees ?? null,
      channel: data.channel === 'mobile_money' ? 'MOBILE_MONEY' : data.channel === 'card' ? 'CARD' : null,
      failureReason: status === 'SUCCEEDED' ? null : (data.gateway_response ?? null),
      raw: data,
    };
  }

  /**
   * Paystack signs the raw body with HMAC-SHA512 of the secret key.
   *
   * The body must be the bytes as received — parsing and re-serialising the
   * JSON changes whitespace and key order and the signature stops matching.
   * The caller reads `request.text()` and passes it straight through.
   */
  parseWebhook(rawBody: string, headers: Headers): WebhookParseResult {
    const supplied = headers.get('x-paystack-signature') ?? '';
    const expected = createHmac('sha512', this.key()).update(rawBody).digest('hex');
    const signatureOk =
      supplied.length === expected.length &&
      timingSafeEqual(Buffer.from(supplied), Buffer.from(expected));

    const parsed = JSON.parse(rawBody) as {
      event: string;
      data: { id?: number | string; reference: string };
    };

    return {
      // Paystack's transaction id is stable per delivery subject; combined with
      // the event name it is unique enough to make a replay a no-op.
      externalId: `${parsed.event}:${parsed.data.id ?? parsed.data.reference}`,
      eventType: parsed.event,
      providerReference: parsed.data.reference,
      signatureOk,
      raw: parsed,
    };
  }

  async refund(request: RefundRequest): Promise<RefundResult> {
    const data = await this.call<{ status: string; id: number }>('/refund', {
      method: 'POST',
      body: JSON.stringify({
        transaction: request.providerReference,
        amount: request.amountMinor,
        merchant_note: request.reason.slice(0, 200),
      }),
    });
    return {
      providerReference: String(data.id),
      status: data.status === 'processed' ? 'COMPLETED' : 'PROCESSING',
      failureReason: null,
    };
  }
}
