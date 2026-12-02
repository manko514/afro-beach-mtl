import type { Currency } from '@/lib/money';
import { formatMoney } from '@/lib/money';
import { getPrisma } from '@/lib/db/client';
import type {
  InitiateRequest,
  InitiateResult,
  PaymentProvider,
  RefundRequest,
  RefundResult,
  VerifiedPayment,
  WebhookParseResult,
} from './types';

/**
 * Payments this application cannot confirm.
 *
 * Afro Beach takes no money online. A buyer in Ghana dials a USSD code and
 * pays by mobile money; a buyer in Montreal pays by card on VeeTickets. In
 * both cases the money lands somewhere this application cannot see, and a
 * person has to check it arrived and say so.
 *
 * That is not a limitation to work around — it is the business, and the design
 * follows it honestly:
 *
 *  - `initiate` returns instructions, never a redirect to something that takes
 *    a card. The instructions come from the database so the organisers can fix
 *    a wrong digit without a deployment.
 *  - `verify` returns PENDING for ever. Nothing automated will ever move one of
 *    these orders to PAID; only `recordOfflinePayment` in the admin does, and
 *    that writes down which member of staff said so.
 *  - There is no webhook, because there is nobody to send one.
 *
 * The consequence the whole product has to respect: a booth is *held*, not
 * sold, until someone confirms. The hold window is therefore measured in hours,
 * not minutes.
 */
export class OfflineProvider implements PaymentProvider {
  readonly name = 'OFFLINE' as const;
  readonly channels = ['MOBILE_MONEY', 'CARD', 'BANK_TRANSFER'] as const;
  readonly settlementCurrencies = ['GHS', 'USD'] as const satisfies readonly Currency[];

  isConfigured(): boolean {
    return true;
  }

  async initiate(request: InitiateRequest): Promise<InitiateResult> {
    const instruction = await loadInstruction(request.metadata.event ?? '', request.channel);

    if (!instruction) {
      return {
        kind: 'instructions',
        providerReference: request.reference,
        instructions: {
          heading: 'Payment instructions are being finalised',
          lines: [
            'Your order is placed and your booth is held.',
            `Quote ${request.reference} when the organisers contact you.`,
          ],
          note: 'The organisers have not yet published the steps for this payment method. They will be in touch to take payment.',
        },
      };
    }

    return {
      kind: 'instructions',
      providerReference: request.reference,
      instructions: {
        heading: instruction.heading,
        lines: instruction.steps.map((step) =>
          fill(step, {
            amount: formatMoney(request.amountMinor, request.currency),
            reference: request.reference,
            event: 'Afro Beach MTL Africa',
          }),
        ),
        note: instruction.note
          ? fill(instruction.note, {
              amount: formatMoney(request.amountMinor, request.currency),
              reference: request.reference,
              event: 'Afro Beach MTL Africa',
            })
          : undefined,
        externalUrl: instruction.externalUrl ?? undefined,
      },
    };
  }

  async verify(providerReference: string): Promise<VerifiedPayment> {
    // Deliberately permanent. There is no API to ask.
    return {
      providerReference,
      status: 'PENDING',
      amountMinor: 0,
      currency: 'GHS',
      feeMinor: null,
      channel: null,
      failureReason: null,
      raw: { note: 'This payment is confirmed by a person in the admin dashboard, not by an API.' },
    };
  }

  parseWebhook(): WebhookParseResult {
    throw new Error('Offline payments have no webhook.');
  }

  async refund(_request: RefundRequest): Promise<RefundResult> {
    return {
      providerReference: null,
      status: 'FAILED',
      failureReason:
        'This payment was taken outside the site — by mobile money or on VeeTickets — so it has to be refunded the same way. Send the money back, then record the refund here.',
    };
  }
}

/** Substitutes {amount}, {reference} and {event} into an instruction step. */
export function fill(template: string, values: Record<string, string>): string {
  return template.replace(/\{(\w+)\}/g, (match, key: string) => values[key] ?? match);
}

async function loadInstruction(eventSlug: string, channel: 'CARD' | 'MOBILE_MONEY' | 'BANK_TRANSFER') {
  const db = getPrisma();
  const event = await db.event.findUnique({ where: { slug: eventSlug }, select: { id: true } });
  if (!event) return null;
  return db.paymentInstruction.findFirst({
    where: { eventId: event.id, method: channel, isActive: true },
  });
}
