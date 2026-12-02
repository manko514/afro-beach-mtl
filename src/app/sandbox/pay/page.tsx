import { notFound } from 'next/navigation';
import { sandboxEnabled } from '@/lib/payments/sandbox';
import { formatMoney, type Currency } from '@/lib/money';
import { SandboxControls } from './SandboxControls';

export const dynamic = 'force-dynamic';

/**
 * The sandbox payment page.
 *
 * This stands in for a provider's hosted card page. It is loudly labelled, it
 * cannot exist in production unless someone deliberately enables it, and it
 * takes no card details — there is nothing here to mistake for a real payment
 * screen.
 */
export default async function SandboxPayPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  if (!sandboxEnabled()) notFound();

  const params = await searchParams;
  const read = (key: string) => (Array.isArray(params[key]) ? params[key][0] : params[key]) ?? '';

  const reference = read('reference');
  const amountMinor = Number.parseInt(read('amount'), 10);
  const currency = (read('currency') || 'GHS') as Currency;
  const returnUrl = read('return');

  if (!reference || !Number.isFinite(amountMinor) || !returnUrl) notFound();

  return (
    <main className="mx-auto flex min-h-screen max-w-xl flex-col justify-center px-6 py-16">
      <div className="border border-line">
        <div className="bg-ink px-6 py-3">
          <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-white">
            Sandbox — no money moves here
          </p>
        </div>
        <div className="px-6 py-8">
          <h1 className="display text-3xl">Test payment</h1>
          <p className="mt-3 max-w-prose text-sm leading-relaxed text-ink-muted">
            This page stands in for the payment provider&rsquo;s hosted checkout. Choose what the bank
            should say. The outcome is delivered to this application as a signed webhook, through the
            same path a live payment would take.
          </p>

          <dl className="mt-8 border-t border-line text-sm">
            <div className="flex justify-between border-b border-line py-3">
              <dt className="text-ink-muted">Order</dt>
              <dd className="font-semibold">{reference}</dd>
            </div>
            <div className="flex justify-between border-b border-line py-3">
              <dt className="text-ink-muted">Amount</dt>
              <dd className="font-semibold">{formatMoney(amountMinor, currency)}</dd>
            </div>
          </dl>

          <SandboxControls
            reference={reference}
            amountMinor={amountMinor}
            currency={currency}
            returnUrl={returnUrl}
          />
        </div>
      </div>
    </main>
  );
}
