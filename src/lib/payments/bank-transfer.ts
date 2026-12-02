import type { Currency } from '@/lib/money';
import type {
  InitiateRequest,
  InitiateResult,
  PaymentProvider,
  RefundRequest,
  RefundResult,
  VerifiedPayment,
  WebhookParseResult,
} from './types';
import { formatMoney } from '@/lib/money';

/**
 * Bank transfer.
 *
 * Not a processor: a way of recording that the customer intends to pay into the
 * organisers' account, with the booth held while they do. Nothing here can mark
 * an order paid. Finance confirms the receipt in the admin dashboard, which
 * writes an audit entry naming who confirmed it.
 *
 * The brief calls for "administrator-approved bank transfers", and this is what
 * that means in practice: an offline payment with a human in the loop and a
 * record of which human.
 */
export class BankTransferProvider implements PaymentProvider {
  readonly name = 'BANK_TRANSFER' as const;
  readonly channels = ['BANK_TRANSFER'] as const;
  readonly settlementCurrencies = ['GHS', 'USD'] as const satisfies readonly Currency[];

  constructor(
    private readonly details = {
      bankName: process.env.BANK_TRANSFER_BANK_NAME,
      accountName: process.env.BANK_TRANSFER_ACCOUNT_NAME,
      accountNumber: process.env.BANK_TRANSFER_ACCOUNT_NUMBER,
      branch: process.env.BANK_TRANSFER_BRANCH,
      swift: process.env.BANK_TRANSFER_SWIFT,
    },
  ) {}

  isConfigured(): boolean {
    return Boolean(this.details.bankName && this.details.accountName && this.details.accountNumber);
  }

  async initiate(request: InitiateRequest): Promise<InitiateResult> {
    const lines = [
      `Bank: ${this.details.bankName ?? '—'}`,
      `Account name: ${this.details.accountName ?? '—'}`,
      `Account number: ${this.details.accountNumber ?? '—'}`,
      ...(this.details.branch ? [`Branch: ${this.details.branch}`] : []),
      ...(this.details.swift ? [`SWIFT: ${this.details.swift}`] : []),
      `Amount: ${formatMoney(request.amountMinor, request.currency)}`,
      `Reference: ${request.reference}`,
    ];
    return {
      kind: 'instructions',
      providerReference: request.reference,
      instructions: {
        heading: 'Pay by bank transfer',
        lines,
        note: 'Quote the reference exactly. Your booth is held until the hold expires; send your transfer confirmation to the organisers to have the reservation confirmed.',
      },
    };
  }

  async verify(providerReference: string): Promise<VerifiedPayment> {
    // There is nothing to ask. A bank transfer only ever becomes real when a
    // person says so, so this stays PENDING for ever and the admin records it.
    return {
      providerReference,
      status: 'PENDING',
      amountMinor: 0,
      currency: 'GHS',
      feeMinor: null,
      channel: 'BANK_TRANSFER',
      failureReason: null,
      raw: { note: 'Bank transfers are confirmed by an administrator, not by an API.' },
    };
  }

  parseWebhook(): WebhookParseResult {
    throw new Error('Bank transfers have no webhook.');
  }

  async refund(_request: RefundRequest): Promise<RefundResult> {
    return {
      providerReference: null,
      status: 'FAILED',
      failureReason: 'A bank transfer is refunded by the organisers’ bank. Record it here once sent.',
    };
  }
}
