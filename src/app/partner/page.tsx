import type { Metadata } from 'next';
import { getPrisma } from '@/lib/db/client';
import { requirePartner } from '@/lib/auth/guard';
import { buildOverview } from '@/lib/reporting';
import { EVENT_SLUG } from '@/lib/content/public-event';
import { Stat, moneyText } from '@/components/admin/Stat';
import { SignOutButton } from '@/components/admin/SignOutButton';
import { formatMoney } from '@/lib/money';

export const metadata: Metadata = { title: 'Partner reporting', robots: { index: false, follow: false } };
export const dynamic = 'force-dynamic';

const ORG_NAME = {
  AFRO_BEACH_MTL: 'Afro Beach MTL',
  STEELBULL_SYNERGY: 'Steelbull Synergy Inc.',
} as const;

/**
 * Partner reporting.
 *
 * Read-only by construction: there is no action on this page and no partner
 * mutation anywhere in the codebase. Both partners see the same figures, from
 * the same module the organisers' own dashboard uses.
 *
 * It deliberately does not apply a revenue split. The brief says not to apply
 * profit-sharing formulas without approved contractual rules, and a number
 * invented here would be quoted in a meeting as though it meant something.
 */
export default async function PartnerDashboard() {
  const { partner } = await requirePartner();
  const db = getPrisma();
  const event = await db.event.findUniqueOrThrow({ where: { slug: EVENT_SLUG } });
  const overview = await buildOverview(event.id, { includeSandbox: false });

  const [payments, refunds] = await Promise.all([
    db.payment.findMany({
      where: { status: 'SUCCEEDED', salesMode: 'LIVE', order: { eventId: event.id } },
      orderBy: { createdAt: 'desc' },
      take: 50,
      include: { order: { select: { reference: true } } },
    }),
    db.refund.findMany({
      where: { order: { eventId: event.id, salesMode: 'LIVE' } },
      orderBy: { createdAt: 'desc' },
      take: 25,
      include: { order: { select: { reference: true } } },
    }),
  ]);

  return (
    <div className="min-h-screen bg-canvas">
      <header className="border-b border-line">
        <div className="shell flex h-16 items-center justify-between gap-6">
          <div className="flex items-baseline gap-4">
            <span className="text-sm font-bold uppercase tracking-tight">Afro Beach</span>
            <span className="text-[11px] uppercase tracking-[0.18em] text-ink-muted">
              Partner reporting
            </span>
          </div>
          <div className="flex items-center gap-4 text-sm">
            <span className="hidden text-ink-muted sm:inline">{ORG_NAME[partner.organisation]}</span>
            <SignOutButton />
          </div>
        </div>
      </header>

      <main className="shell py-10">
        <p className="eyebrow">{event.name}</p>
        <h1 className="display mt-2 text-3xl">Financial reporting</h1>
        <p className="mt-4 max-w-prose text-sm leading-relaxed text-ink-muted">
          Live sales only. Sandbox test orders are excluded, and the figures here are produced by the same
          code as the organisers&rsquo; own dashboard — there is one definition of revenue, not two.
        </p>

        <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Stat label="Total revenue" value={moneyText(overview.revenue)} note="Received less refunded" />
          <Stat label="Booth sales" value={moneyText(overview.boothRevenue)} />
          <Stat label="Ticket sales" value={moneyText(overview.ticketRevenue)} note={`${overview.ticketsSold} tickets`} />
          <Stat label="Processing fees" value={moneyText(overview.processingFees)} />
          <Stat label="Refunded" value={moneyText(overview.refunded)} />
          <Stat label="Outstanding" value={moneyText(overview.outstanding)} note={`${overview.ordersAwaitingPayment} orders awaiting payment`} />
          <Stat label="Booths reserved" value={`${overview.boothsReserved} / ${overview.boothsTotal}`} />
          <Stat label="Booths available" value={String(overview.boothsAvailable)} />
        </div>

        <section className="mt-12">
          <h2 className="eyebrow">Sales by package</h2>
          <table className="mt-4 w-full border-collapse text-sm">
            <thead>
              <tr className="border-y border-line text-left text-[11px] uppercase tracking-[0.14em] text-ink-muted">
                <th className="py-3 font-semibold">Package</th>
                <th className="py-3 text-right font-semibold">Sold</th>
                <th className="py-3 text-right font-semibold">Available</th>
                <th className="py-3 text-right font-semibold">Revenue</th>
              </tr>
            </thead>
            <tbody>
              {overview.byPackage.map((row) => (
                <tr key={row.name} className="border-b border-line">
                  <td className="py-3">{row.name}</td>
                  <td className="py-3 text-right tabular-nums">{row.sold}</td>
                  <td className="py-3 text-right tabular-nums">{row.available}</td>
                  <td className="py-3 text-right tabular-nums">{moneyText(row.revenue)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>

        <section className="mt-12">
          <h2 className="eyebrow">Settled payments</h2>
          <table className="mt-4 w-full border-collapse text-sm">
            <thead>
              <tr className="border-y border-line text-left text-[11px] uppercase tracking-[0.14em] text-ink-muted">
                <th className="py-3 font-semibold">Order</th>
                <th className="py-3 font-semibold">Provider</th>
                <th className="py-3 font-semibold">Method</th>
                <th className="py-3 text-right font-semibold">Amount</th>
                <th className="py-3 text-right font-semibold">Fee</th>
                <th className="py-3 text-right font-semibold">Date</th>
              </tr>
            </thead>
            <tbody>
              {payments.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-6 text-ink-muted">
                    No live payments yet.
                  </td>
                </tr>
              ) : null}
              {payments.map((payment) => (
                <tr key={payment.id} className="border-b border-line">
                  <td className="py-3 font-mono text-xs">{payment.order.reference}</td>
                  <td className="py-3 text-ink-muted">{payment.provider.toLowerCase()}</td>
                  <td className="py-3 text-ink-muted">{payment.method.replace('_', ' ').toLowerCase()}</td>
                  <td className="py-3 text-right tabular-nums">
                    {formatMoney(payment.amountMinor, payment.currency)}
                  </td>
                  <td className="py-3 text-right tabular-nums text-ink-muted">
                    {payment.feeMinor === null ? '—' : formatMoney(payment.feeMinor, payment.currency)}
                  </td>
                  <td className="py-3 text-right text-xs text-ink-muted">
                    {payment.createdAt.toISOString().slice(0, 10)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>

        {refunds.length > 0 ? (
          <section className="mt-12">
            <h2 className="eyebrow">Refunds</h2>
            <table className="mt-4 w-full border-collapse text-sm">
              <tbody>
                {refunds.map((refund) => (
                  <tr key={refund.id} className="border-b border-line">
                    <td className="py-3 font-mono text-xs">{refund.order.reference}</td>
                    <td className="py-3 text-ink-muted">{refund.reason}</td>
                    <td className="py-3 text-xs uppercase tracking-[0.1em] text-ink-muted">
                      {refund.status.toLowerCase()}
                    </td>
                    <td className="py-3 text-right tabular-nums">
                      {formatMoney(refund.amountMinor, refund.currency)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        ) : null}

        <p className="mt-12 max-w-prose border border-line bg-surface px-5 py-4 text-xs leading-relaxed text-ink-muted">
          No revenue split is applied to these figures. The partnership&rsquo;s settlement terms are a
          contractual matter; this dashboard reports gross receipts, provider fees and refunds so both
          parties can reconcile against the same source, and leaves the division to the agreement between
          them.
        </p>
      </main>
    </div>
  );
}
