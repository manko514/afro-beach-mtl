import type { Currency } from '@/lib/money';
import { BankTransferProvider } from './bank-transfer';
import { OfflineProvider } from './offline';
import { FlutterwaveProvider } from './flutterwave';
import { HubtelProvider } from './hubtel';
import { PaystackProvider } from './paystack';
import { SandboxProvider, sandboxEnabled } from './sandbox';
import { getPrisma } from '@/lib/db/client';
import { PaymentConfigurationError, type PaymentChannel, type PaymentProvider, type ProviderName } from './types';

export * from './types';
export { sandboxEnabled, recordSandboxOutcome } from './sandbox';

/**
 * Which processor handles online payments.
 *
 * One online provider is active at a time, named by PAYMENTS_PROVIDER. Bank
 * transfer sits alongside it always (when configured), because it is an offline
 * arrangement rather than a competing processor.
 *
 * Defaulting to the sandbox outside production is deliberate: a missing
 * environment variable should produce an obviously-fake payment, not a silent
 * attempt at a real one.
 */
export function activeProviderName(env: NodeJS.ProcessEnv = process.env): ProviderName {
  const configured = (env.PAYMENTS_PROVIDER ?? '').trim().toUpperCase();

  // The default. Afro Beach takes no money online: mobile money is paid by
  // USSD and cards are paid on VeeTickets, and a person confirms both.
  if (configured === 'OFFLINE' || configured === '') return 'OFFLINE';

  if (configured === 'PAYSTACK' || configured === 'HUBTEL' || configured === 'FLUTTERWAVE') {
    return configured;
  }
  if (configured === 'SANDBOX') {
    if (!sandboxEnabled(env)) {
      throw new PaymentConfigurationError(
        'The sandbox provider is disabled in production. Set PAYMENTS_PROVIDER=offline, or name a licensed provider.',
      );
    }
    return 'SANDBOX';
  }
  throw new PaymentConfigurationError(`PAYMENTS_PROVIDER="${configured}" is not a provider this build knows.`);
}

const registry: Record<ProviderName, () => PaymentProvider> = {
  PAYSTACK: () => new PaystackProvider(),
  HUBTEL: () => new HubtelProvider(),
  FLUTTERWAVE: () => new FlutterwaveProvider(),
  BANK_TRANSFER: () => new BankTransferProvider(),
  SANDBOX: () => new SandboxProvider(),
  OFFLINE: () => new OfflineProvider(),
};

export function providerByName(name: ProviderName): PaymentProvider {
  return registry[name]();
}

export function onlineProvider(): PaymentProvider {
  return providerByName(activeProviderName());
}

export type PaymentOption = {
  provider: ProviderName;
  channel: PaymentChannel;
  label: string;
  description: string;
  available: boolean;
  unavailableReason: string | null;
};

/**
 * The payment choices to offer.
 *
 * With the offline provider these come from the PaymentInstruction rows, so
 * the organisers decide what is offered and what it is called. With a card
 * processor configured they come from the provider's own capabilities instead.
 *
 * An option that cannot actually be taken is shown disabled with the reason
 * rather than hidden, so a customer who expected mobile money is told why it is
 * not there instead of assuming the site is broken.
 */
export async function paymentOptions(currency: Currency, eventId: string): Promise<PaymentOption[]> {
  const name = activeProviderName();

  if (name === 'OFFLINE') {
    const db = getPrisma();
    const rows = await db.paymentInstruction.findMany({
      where: { eventId, isActive: true },
      orderBy: { sortOrder: 'asc' },
    });
    return rows.map((row) => ({
      provider: 'OFFLINE' as const,
      channel: row.method,
      label: row.label,
      description: row.summary,
      available: true,
      unavailableReason: null,
    }));
  }

  const online = providerByName(name);
  const bank = new BankTransferProvider();
  const supportsCurrency = online.settlementCurrencies.includes(currency);
  const configured = online.isConfigured();

  const reasonFor = (channel: PaymentChannel): string | null => {
    if (!online.channels.includes(channel)) return `${titleCase(online.name)} does not offer this here.`;
    if (!configured) return 'Not configured for this environment.';
    if (!supportsCurrency) return `${titleCase(online.name)} does not settle in ${currency}.`;
    return null;
  };

  return [
    {
      provider: online.name,
      channel: 'CARD',
      label: 'Card payment',
      description: 'Visa, Mastercard and international cards.',
      available: reasonFor('CARD') === null,
      unavailableReason: reasonFor('CARD'),
    },
    {
      provider: online.name,
      channel: 'MOBILE_MONEY',
      label: 'Mobile money',
      description: 'MTN MoMo, Telecel Cash and AT Money.',
      available: reasonFor('MOBILE_MONEY') === null,
      unavailableReason: reasonFor('MOBILE_MONEY'),
    },
    {
      provider: 'BANK_TRANSFER',
      channel: 'BANK_TRANSFER',
      label: 'Bank transfer',
      description: 'Details issued after you place the order.',
      available: bank.isConfigured(),
      unavailableReason: bank.isConfigured() ? null : 'Bank details have not been configured.',
    },
  ];
}

function titleCase(name: string): string {
  return name.charAt(0) + name.slice(1).toLowerCase();
}
