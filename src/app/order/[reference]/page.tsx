import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getPrisma } from '@/lib/db/client';
import { verifyOrderAccessToken } from '@/lib/orders/reference';
import { credentialToken, qrDataUrl } from '@/lib/orders/credentials';
import { formatMoney } from '@/lib/money';
import { fill } from '@/lib/payments/offline';
import { providerByName } from '@/lib/payments';
import { settlePayment } from '@/lib/orders/settle';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Your order',
  // A confirmation carries a name and an email. It is never indexed.
  robots: { index: false, follow: false },
};

/**
 * The confirmation.
 *
 * Reachable by link, with no account, which is why the link carries a signed
 * token as well as the reference: six characters of reference alone would be
 * worth guessing at.
 *
 * If the order is still unpaid when this loads, it re-verifies with the
 * provider once. A customer who closes the tab at the wrong moment, or whose
 * webhook is late, then still sees the right thing on refresh.
 */
export default async function OrderPage({
  params,
  searchParams,
}: {
  params: Promise<{ reference: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { reference } = await params;
  const query = await searchParams;
  const token = (Array.isArray(query.t) ? query.t[0] : query.t) ?? '';

  if (!verifyOrderAccessToken(reference, token)) notFound();

  const db = getPrisma();
  let order = await db.order.findUnique({
    where: { reference },
    include: {
      customer: true,
      items: true,
      payments: { orderBy: { createdAt: 'desc' } },
      reservations: { include: { booth: true } },
      credentials: true,
      event: true,
    },
  });
  if (!order) notFound();

  if (order.status === 'PENDING_PAYMENT') {
    const pending = order.payments.find((p) => p.status === 'INITIATED' || p.status === 'PENDING');
    // There is nothing to ask an offline provider: mobile money and VeeTickets
    // are confirmed by a person in the admin, not by an API.
    if (pending && pending.provider !== 'BANK_TRANSFER' && pending.provider !== 'OFFLINE') {
      try {
        const provider = providerByName(pending.provider);
        const verified = await provider.verify(pending.providerReference);
        await settlePayment(provider, verified, order.reference);
        order = await db.order.findUnique({
          where: { reference },
          include: {
            customer: true,
            items: true,
            payments: { orderBy: { createdAt: 'desc' } },
            reservations: { include: { booth: true } },
            credentials: true,
            event: true,
          },
        });
      } catch (error) {
        console.error(`[order page] re-verify failed for ${reference}`, error);
      }
    }
  }
  if (!order) notFound();

  const paid = order.status === 'PAID';
  const expired = order.status === 'EXPIRED';

  // Show the same steps the customer saw at checkout. They leave the site to
  // pay — by USSD on their phone, or on VeeTickets — so this page has to be
  // able to tell them again.
  const chosenMethod = order.payments[0]?.method ?? null;
  const instruction =
    !paid && !expired && chosenMethod
      ? await db.paymentInstruction.findFirst({
          where: { eventId: order.eventId, method: chosenMethod, isActive: true },
        })
      : null;

  // The QR value is derived from the credential id and the application secret,
  // so it can be re-rendered here any number of times without the database ever
  // holding a working ticket.
  const credentials = paid
    ? await Promise.all(
        order.credentials.map(async (credential) => ({
          ...credential,
          qr: await qrDataUrl(credentialToken(credential.id)),
        })),
      )
    : [];

  return (
    <main className="shell max-w-3xl py-16">
      <a href="/" className="text-sm text-ink-muted underline underline-offset-4">
        Afro Beach MTL Africa
      </a>

      <div className="mt-8 border border-line">
        <div className={`px-6 py-4 ${paid ? 'bg-petrol text-white' : 'bg-surface'}`}>
          <p className="text-[11px] font-semibold uppercase tracking-[0.2em]">
            {paid ? 'Confirmed' : expired ? 'Expired' : 'Awaiting payment'}
          </p>
        </div>

        <div className="px-6 py-8">
          <h1 className="display text-3xl">Order {order.reference}</h1>
          <p className="mt-2 text-sm text-ink-muted">
            {order.customer.fullName} &middot; {order.customer.email}
          </p>

          {order.salesMode === 'SANDBOX' ? (
            <p className="mt-5 border border-ink px-4 py-3 text-xs">
              <span className="font-semibold">Test order.</span> Placed in sandbox mode. No money moved and
              this credential is not valid for entry.
            </p>
          ) : null}

          {expired ? (
            <p className="mt-6 border border-line bg-surface px-4 py-3 text-sm leading-relaxed text-ink-muted">
              This order expired before payment was completed, and any booth held against it has been
              released. Nothing was charged. You are welcome to start again.
            </p>
          ) : null}

          {!paid && !expired ? (
            <>
              <p className="mt-6 border border-ink px-4 py-3 text-sm leading-relaxed">
                <span className="font-semibold">Your booth is held, not yet reserved.</span> It becomes
                yours once the organisers confirm your payment.
                {order.expiresAt ? (
                  <>
                    {' '}
                    If they have not seen it by{' '}
                    <span className="font-semibold">
                      {order.expiresAt.toLocaleString('en-GB', {
                        dateStyle: 'medium',
                        timeStyle: 'short',
                        timeZone: 'UTC',
                      })}
                    </span>{' '}
                    the booth is released.
                  </>
                ) : null}
              </p>

              {instruction ? (
                <section className="mt-6 border border-line p-5">
                  <h2 className="text-base font-semibold">{instruction.heading}</h2>
                  <p className="mt-2 text-sm text-ink-muted">
                    Quote <span className="font-semibold text-ink">{order.reference}</span> when you pay.
                  </p>
                  <ol className="mt-4 space-y-3 text-sm">
                    {instruction.steps.map((step, index) => (
                      <li key={step} className="flex gap-4">
                        <span
                          aria-hidden
                          className="flex h-6 w-6 shrink-0 items-center justify-center border border-line text-[11px] font-semibold"
                        >
                          {index + 1}
                        </span>
                        <span className="leading-relaxed">
                          {fill(step, {
                            amount: formatMoney(order.totalMinor, order.currency),
                            reference: order.reference,
                            event: order.event.name,
                          })}
                        </span>
                      </li>
                    ))}
                  </ol>
                  {instruction.externalUrl ? (
                    <a
                      className="btn btn-primary mt-5"
                      href={instruction.externalUrl}
                      target="_blank"
                      rel="noreferrer noopener"
                    >
                      Open the payment page
                    </a>
                  ) : null}
                  {instruction.note ? (
                    <p className="mt-4 text-sm leading-relaxed text-ink-muted">
                      {fill(instruction.note, {
                        amount: formatMoney(order.totalMinor, order.currency),
                        reference: order.reference,
                        event: order.event.name,
                      })}
                    </p>
                  ) : null}
                </section>
              ) : null}
            </>
          ) : null}

          <dl className="mt-8 border-t border-line text-sm">
            {order.items.map((item) => (
              <div key={item.id} className="flex justify-between gap-6 border-b border-line py-3">
                <dt>
                  {item.description}
                  {item.quantity > 1 ? (
                    <span className="block text-xs text-ink-muted">Quantity {item.quantity}</span>
                  ) : null}
                </dt>
                <dd className="shrink-0 font-semibold">
                  {formatMoney(item.lineTotalMinor, item.currency)}
                </dd>
              </div>
            ))}
            {order.discountMinor > 0 ? (
              <div className="flex justify-between gap-6 border-b border-line py-3">
                <dt>Discount</dt>
                <dd className="shrink-0 font-semibold">
                  &minus;{formatMoney(order.discountMinor, order.currency)}
                </dd>
              </div>
            ) : null}
            <div className="flex justify-between gap-6 py-4 text-base">
              <dt className="font-semibold">Total</dt>
              <dd className="font-bold">{formatMoney(order.totalMinor, order.currency)}</dd>
            </div>
          </dl>

          <p className="mt-2 text-xs text-ink-muted">
            Charged in {order.currency}. No booking fee was added.
          </p>

          {order.reservations.length > 0 ? (
            <section className="mt-10">
              <h2 className="eyebrow">Your booth</h2>
              <ul className="mt-3 space-y-2 text-sm">
                {order.reservations.map((reservation) => (
                  <li key={reservation.id} className="flex justify-between border-b border-line py-3">
                    <span>
                      Booth {reservation.booth.code}
                      <span className="block text-xs text-ink-muted">{reservation.booth.section}</span>
                    </span>
                    <span className="text-xs uppercase tracking-[0.14em] text-ink-muted">
                      {reservation.status === 'CONFIRMED'
                        ? 'Reserved'
                        : reservation.status === 'HELD'
                          ? 'Held'
                          : 'Released'}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          {credentials.length > 0 ? (
            <section className="mt-10">
              <h2 className="eyebrow">Your credentials</h2>
              <p className="mt-3 text-sm leading-relaxed text-ink-muted">
                Show these at the door. If the camera will not read the code, the eight-character reference
                beneath it works just as well.
              </p>
              <ul className="mt-5 grid gap-5 sm:grid-cols-2">
                {credentials.map((credential) => (
                  <li key={credential.id} className="border border-line p-5 text-center">
                    {/* eslint-disable-next-line @next/next/no-img-element -- a data URL */}
                    <img
                      src={credential.qr}
                      alt={`QR code for ${credential.label}`}
                      width={180}
                      height={180}
                      className="mx-auto h-[180px] w-[180px]"
                    />
                    <p className="mt-4 text-sm font-semibold">{credential.label}</p>
                    <p className="mt-1 font-mono text-xs tracking-[0.2em] text-ink-muted">
                      {credential.shortCode}
                    </p>
                    <p className="mt-2 text-xs text-ink-muted">
                      Admits {credential.maxAdmissions}{' '}
                      {credential.maxAdmissions === 1 ? 'guest' : 'guests'}
                    </p>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          <p className="mt-10 text-xs leading-relaxed text-ink-muted">
            Keep this link. Questions: {order.event.supportEmail}, quoting {order.reference}.
          </p>
        </div>
      </div>
    </main>
  );
}
