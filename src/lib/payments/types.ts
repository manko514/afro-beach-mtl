import type { Currency } from '@/lib/money';

/**
 * The payment seam.
 *
 * Nothing in the order code knows which processor is in use. A provider is
 * handed an amount, a currency and a reference, and gives back somewhere to
 * send the customer; later it tells us, over a signed webhook, what happened,
 * and we verify that independently by asking it directly. The verification call
 * — not the webhook, and never the browser — is what moves an order to PAID.
 *
 * Card data never reaches this application. Every provider here is used in its
 * hosted or tokenised mode, so no PAN or CVV is ever in our process, our logs
 * or our database. That is a deliberate scope decision: it keeps us out of
 * PCI-DSS SAQ-D and there is no business reason to take on that obligation.
 */

export type ProviderName =
  | 'PAYSTACK'
  | 'HUBTEL'
  | 'FLUTTERWAVE'
  | 'BANK_TRANSFER'
  | 'SANDBOX'
  /** Mobile money by USSD, a card on VeeTickets — confirmed by a person. */
  | 'OFFLINE';

export type PaymentChannel = 'CARD' | 'MOBILE_MONEY' | 'BANK_TRANSFER';

export type InitiateRequest = {
  /** Our order reference. Becomes the provider's own reference where it can be set. */
  reference: string;
  amountMinor: number;
  currency: Currency;
  customer: { email: string; fullName: string; phoneE164: string };
  channel: PaymentChannel;
  /** Where the provider returns the customer afterwards. */
  callbackUrl: string;
  /** Opaque data echoed back on the webhook. Never anything sensitive. */
  metadata: Record<string, string>;
};

export type InitiateResult =
  | {
      kind: 'redirect';
      providerReference: string;
      authorizationUrl: string;
    }
  | {
      kind: 'instructions';
      providerReference: string;
      /**
       * Rendered to the customer: the USSD steps, or where to pay by card.
       * `externalUrl` is offered as a button where one applies.
       */
      instructions: { heading: string; lines: string[]; note?: string; externalUrl?: string };
    };

export type VerifiedPayment = {
  providerReference: string;
  status: 'SUCCEEDED' | 'PENDING' | 'FAILED' | 'ABANDONED';
  amountMinor: number;
  currency: Currency;
  /** The provider's own fee, where it reports one. */
  feeMinor: number | null;
  channel: PaymentChannel | null;
  failureReason: string | null;
  /** The raw payload, stored for reconciliation. Must never contain card data. */
  raw: unknown;
};

export type WebhookParseResult = {
  /** The provider's unique id for this delivery. The webhook idempotency key. */
  externalId: string;
  eventType: string;
  providerReference: string;
  signatureOk: boolean;
  raw: unknown;
};

export type RefundRequest = {
  providerReference: string;
  amountMinor: number;
  currency: Currency;
  reason: string;
};

export type RefundResult = {
  providerReference: string | null;
  status: 'PROCESSING' | 'COMPLETED' | 'FAILED';
  failureReason: string | null;
};

export interface PaymentProvider {
  readonly name: ProviderName;
  /** Channels this provider is configured to accept here. */
  readonly channels: readonly PaymentChannel[];
  /** Currencies it can actually settle in for this merchant. */
  readonly settlementCurrencies: readonly Currency[];
  /** False when the keys are missing, so the UI can hide the option honestly. */
  isConfigured(): boolean;
  initiate(request: InitiateRequest): Promise<InitiateResult>;
  /** Asks the provider directly. The only thing allowed to confirm an order. */
  verify(providerReference: string): Promise<VerifiedPayment>;
  /** Validates the signature and extracts the identifiers. Does not trust the body. */
  parseWebhook(rawBody: string, headers: Headers): WebhookParseResult;
  refund(request: RefundRequest): Promise<RefundResult>;
}

export class PaymentConfigurationError extends Error {
  readonly status = 503;
}

export class PaymentProviderError extends Error {
  readonly status = 502;
  constructor(
    message: string,
    readonly providerName: ProviderName,
  ) {
    super(message);
  }
}
