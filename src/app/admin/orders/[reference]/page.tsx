import { notFound } from 'next/navigation';
import { getPrisma } from '@/lib/db/client';
import { requireStaff } from '@/lib/auth/guard';
import { can } from '@/lib/auth/rbac';
import { formatMoney } from '@/lib/money';
import { orderAccessToken } from '@/lib/orders/reference';
import { OrderActions } from '@/components/admin/OrderActions';

export const dynamic = 'force-dynamic';

export default async function AdminOrderPage({ params }: { params: Promise<{ reference: string }> }) {
  const { staff } = await requireStaff('orders.view');
  const { reference } = await params;

  const db = getPrisma();
  const order = await db.order.findUnique({
    where: { reference },
    include: {
      customer: true,
      items: true,
      payments: { orderBy: { createdAt: 'desc' } },
      refunds: { orderBy: { createdAt: 'desc' } },
      reservations: { include: { booth: true } },
      credentials: { include: { checkIns: true } },
      promoCode: true,
    },
  });
  if (!order) notFound();

  return (
    <div>
      <a className="text-sm underline underline-offset-4" href="/admin/orders">
        All orders
      </a>

      <div className="mt-6 flex flex-wrap items-baseline justify-between gap-4">
        <div>
          <p className="eyebrow">Order</p>
          <h1 className="display mt-2 text-3xl">{order.reference}</h1>
        </div>
        <div className="text-right text-sm">
          <p className="text-xs uppercase tracking-[0.14em] text-ink-muted">
            {order.status.replace('_', ' ').toLowerCase()}
            {order.salesMode === 'SANDBOX' ? ' · test order' : ''}
          </p>
          <a
            className="mt-1 inline-block text-xs underline underline-offset-4"
            href={`/order/${order.reference}?t=${orderAccessToken(order.reference)}`}
            target="_blank"
            rel="noreferrer noopener"
          >
            Open the customer&rsquo;s confirmation
          </a>
        </div>
      </div>

      <div className="mt-10 grid gap-10 lg:grid-cols-[1.4fr_1fr]">
        <div>
          <section>
            <h2 className="eyebrow">Items</h2>
            <table className="mt-3 w-full border-collapse text-sm">
              <tbody>
                {order.items.map((item) => (
                  <tr key={item.id} className="border-b border-line">
                    <td className="py-3">
                      {item.description}
                      {item.quantity > 1 ? (
                        <span className="block text-xs text-ink-muted">
                          {item.quantity} &times; {formatMoney(item.unitPriceMinor, item.currency)}
                        </span>
                      ) : null}
                    </td>
                    <td className="py-3 text-right tabular-nums">
                      {formatMoney(item.lineTotalMinor, item.currency)}
                    </td>
                  </tr>
                ))}
                {order.discountMinor > 0 ? (
                  <tr className="border-b border-line">
                    <td className="py-3">
                      Discount{order.promoCode ? ` (${order.promoCode.code})` : ''}
                    </td>
                    <td className="py-3 text-right tabular-nums">
                      &minus;{formatMoney(order.discountMinor, order.currency)}
                    </td>
                  </tr>
                ) : null}
                <tr>
                  <td className="py-3 font-semibold">Total</td>
                  <td className="py-3 text-right font-bold tabular-nums">
                    {formatMoney(order.totalMinor, order.currency)}
                  </td>
                </tr>
                <tr>
                  <td className="py-1 text-xs text-ink-muted">Paid</td>
                  <td className="py-1 text-right text-xs tabular-nums text-ink-muted">
                    {formatMoney(order.amountPaidMinor, order.currency)}
                  </td>
                </tr>
                <tr>
                  <td className="py-1 text-xs text-ink-muted">Refunded</td>
                  <td className="py-1 text-right text-xs tabular-nums text-ink-muted">
                    {formatMoney(order.amountRefundedMinor, order.currency)}
                  </td>
                </tr>
                <tr>
                  <td className="py-1 text-xs text-ink-muted">Processing fee</td>
                  <td className="py-1 text-right text-xs tabular-nums text-ink-muted">
                    {formatMoney(order.feeMinor, order.currency)}
                  </td>
                </tr>
              </tbody>
            </table>
          </section>

          <section className="mt-10">
            <h2 className="eyebrow">Payments</h2>
            <table className="mt-3 w-full border-collapse text-sm">
              <thead>
                <tr className="border-y border-line text-left text-[11px] uppercase tracking-[0.14em] text-ink-muted">
                  <th className="py-3 font-semibold">Provider</th>
                  <th className="py-3 font-semibold">Method</th>
                  <th className="py-3 font-semibold">Status</th>
                  <th className="py-3 font-semibold">Reference</th>
                  <th className="py-3 text-right font-semibold">Amount</th>
                </tr>
              </thead>
              <tbody>
                {order.payments.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-5 text-ink-muted">
                      No payment attempts.
                    </td>
                  </tr>
                ) : null}
                {order.payments.map((payment) => (
                  <tr key={payment.id} className="border-b border-line">
                    <td className="py-3">{payment.provider.toLowerCase()}</td>
                    <td className="py-3 text-ink-muted">{payment.method.replace('_', ' ').toLowerCase()}</td>
                    <td className="py-3 text-xs uppercase tracking-[0.1em] text-ink-muted">
                      {payment.status.toLowerCase()}
                      {payment.failureReason ? (
                        <span className="block normal-case tracking-normal">{payment.failureReason}</span>
                      ) : null}
                    </td>
                    <td className="py-3 font-mono text-xs">{payment.providerReference}</td>
                    <td className="py-3 text-right tabular-nums">
                      {formatMoney(payment.amountMinor, payment.currency)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>

          {order.refunds.length > 0 ? (
            <section className="mt-10">
              <h2 className="eyebrow">Refunds</h2>
              <ul className="mt-3 divide-y divide-line border-y border-line text-sm">
                {order.refunds.map((refund) => (
                  <li key={refund.id} className="flex justify-between gap-6 py-3">
                    <span>
                      {formatMoney(refund.amountMinor, refund.currency)}
                      <span className="block text-xs text-ink-muted">{refund.reason}</span>
                    </span>
                    <span className="text-xs uppercase tracking-[0.1em] text-ink-muted">
                      {refund.status.toLowerCase()}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          {order.credentials.length > 0 ? (
            <section className="mt-10">
              <h2 className="eyebrow">Credentials</h2>
              <ul className="mt-3 divide-y divide-line border-y border-line text-sm">
                {order.credentials.map((credential) => (
                  <li key={credential.id} className="flex justify-between gap-6 py-3">
                    <span>
                      {credential.label}
                      <span className="block font-mono text-xs text-ink-muted">{credential.shortCode}</span>
                    </span>
                    <span className="text-right text-xs text-ink-muted">
                      {credential.usedAdmissions} of {credential.maxAdmissions} admitted
                      {credential.revokedAt ? <span className="block">revoked</span> : null}
                      {credential.checkIns.length > 0 ? (
                        <span className="block">{credential.checkIns.length} scans</span>
                      ) : null}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
        </div>

        <div>
          <section className="border border-line p-5">
            <h2 className="eyebrow">Customer</h2>
            <dl className="mt-3 text-sm">
              <dt className="text-xs text-ink-muted">Name</dt>
              <dd className="mb-3">{order.customer.fullName}</dd>
              <dt className="text-xs text-ink-muted">Email</dt>
              <dd className="mb-3 break-all">{order.customer.email}</dd>
              <dt className="text-xs text-ink-muted">Phone</dt>
              <dd className="mb-3">{order.customer.phoneE164}</dd>
              <dt className="text-xs text-ink-muted">Placed</dt>
              <dd>{order.createdAt.toISOString().replace('T', ' ').slice(0, 19)}</dd>
            </dl>
          </section>

          {order.reservations.length > 0 ? (
            <section className="mt-6 border border-line p-5">
              <h2 className="eyebrow">Reservation</h2>
              <ul className="mt-3 text-sm">
                {order.reservations.map((reservation) => (
                  <li key={reservation.id} className="border-b border-line py-2 last:border-0">
                    Booth {reservation.booth.code} &middot; {reservation.booth.section}
                    <span className="block text-xs text-ink-muted">
                      {reservation.status.toLowerCase()} &middot; admits {reservation.guestAllowance}
                      {reservation.status === 'HELD'
                        ? ` · held until ${reservation.heldUntil.toISOString().slice(11, 16)}`
                        : ''}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          <OrderActions
            orderId={order.id}
            status={order.status}
            currency={order.currency}
            totalMajor={order.totalMinor / 100}
            refundableMajor={(order.amountPaidMinor - order.amountRefundedMinor) / 100}
            mayRecordPayment={can(staff.role, 'payments.record')}
            mayCancel={can(staff.role, 'orders.cancel')}
            mayRefund={can(staff.role, 'refunds.request')}
          />
        </div>
      </div>
    </div>
  );
}
