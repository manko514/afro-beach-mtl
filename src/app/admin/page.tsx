import { getPrisma } from '@/lib/db/client';
import { requireStaff } from '@/lib/auth/guard';
import { buildOverview } from '@/lib/reporting';
import { collectReleaseBlockers, mayGoLive } from '@/lib/release-guard';
import { EVENT_SLUG } from '@/lib/content/public-event';
import { Stat, moneyText } from '@/components/admin/Stat';
import { formatMoney } from '@/lib/money';
import { SalesModeSwitch } from '@/components/admin/SalesModeSwitch';
import { can } from '@/lib/auth/rbac';

export const dynamic = 'force-dynamic';

export default async function AdminOverviewPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { staff } = await requireStaff('dashboard.view');
  const query = await searchParams;
  const denied = Array.isArray(query.denied) ? query.denied[0] : query.denied;
  const includeSandbox = query.sandbox === '1';

  const db = getPrisma();
  const event = await db.event.findUniqueOrThrow({ where: { slug: EVENT_SLUG } });
  const [overview, blockers] = await Promise.all([
    buildOverview(event.id, { includeSandbox }),
    collectReleaseBlockers(db, event.id),
  ]);

  const hardBlockers = blockers.filter((blocker) => blocker.severity === 'blocker');
  const warnings = blockers.filter((blocker) => blocker.severity === 'warning');

  return (
    <div>
      {denied ? (
        <p role="alert" className="mb-8 border border-[#b42318] px-4 py-3 text-sm text-[#b42318]">
          Your role may not {denied.replace('.', ' ')}.
        </p>
      ) : null}

      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow">Overview</p>
          <h1 className="display mt-2 text-3xl">{event.name}</h1>
        </div>
        <div className="flex items-center gap-3 text-sm">
          <span
            className={`px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] ${
              event.salesMode === 'LIVE' ? 'bg-ink text-white' : 'border border-line text-ink-muted'
            }`}
          >
            {event.salesMode === 'LIVE' ? 'Live sales' : 'Sandbox'}
          </span>
          <a
            className="underline underline-offset-4"
            href={includeSandbox ? '/admin' : '/admin?sandbox=1'}
          >
            {includeSandbox ? 'Exclude test orders' : 'Include test orders'}
          </a>
        </div>
      </div>

      {/* --------------------------------------------- readiness */}
      <section className="mt-10 border border-line">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-line bg-surface px-5 py-4">
          <div>
            <h2 className="text-sm font-semibold">Release readiness</h2>
            <p className="mt-1 text-xs text-ink-muted">
              {hardBlockers.length === 0
                ? 'Nothing is blocking live sales.'
                : `${hardBlockers.length} ${hardBlockers.length === 1 ? 'item blocks' : 'items block'} live sales.`}
              {warnings.length > 0 ? ` ${warnings.length} to review.` : ''}
            </p>
          </div>
          {can(staff.role, 'salesmode.manage') ? (
            <SalesModeSwitch
              eventId={event.id}
              current={event.salesMode}
              canGoLive={mayGoLive(blockers)}
            />
          ) : null}
        </div>
        <ul className="divide-y divide-line">
          {blockers.length === 0 ? (
            <li className="px-5 py-4 text-sm text-ink-muted">Everything is approved.</li>
          ) : null}
          {blockers.map((blocker) => (
            <li key={`${blocker.area}-${blocker.label}`} className="flex gap-4 px-5 py-4">
              <span
                className={`mt-0.5 h-2 w-2 shrink-0 ${
                  blocker.severity === 'blocker' ? 'bg-ink' : 'bg-accent'
                }`}
                aria-hidden
              />
              <div>
                <p className="text-sm font-medium">{blocker.label}</p>
                <p className="mt-1 max-w-prose text-xs leading-relaxed text-ink-muted">{blocker.detail}</p>
              </div>
              <span className="ml-auto shrink-0 text-[11px] uppercase tracking-[0.14em] text-ink-muted">
                {blocker.severity === 'blocker' ? 'Blocks sales' : 'Review'}
              </span>
            </li>
          ))}
        </ul>
      </section>

      {/* --------------------------------------------- figures */}
      <section className="mt-10">
        <h2 className="eyebrow">
          {includeSandbox ? 'Sales including test orders' : 'Live sales'}
        </h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Stat label="Total revenue" value={moneyText(overview.revenue)} note="Received less refunded" />
          <Stat label="Booth sales" value={moneyText(overview.boothRevenue)} />
          <Stat label="Ticket sales" value={moneyText(overview.ticketRevenue)} note={`${overview.ticketsSold} tickets`} />
          <Stat label="Processing fees" value={moneyText(overview.processingFees)} />
          <Stat label="Outstanding" value={moneyText(overview.outstanding)} note={`${overview.ordersAwaitingPayment} orders awaiting payment`} />
          <Stat label="Refunded" value={moneyText(overview.refunded)} />
          <Stat label="Booths reserved" value={`${overview.boothsReserved} / ${overview.boothsTotal}`} note={`${overview.boothsHeld} on hold`} />
          <Stat label="Booths available" value={String(overview.boothsAvailable)} note={`${overview.boothsOffSale} off sale`} />
        </div>
        {!includeSandbox && overview.testOrders > 0 ? (
          <p className="mt-4 text-xs text-ink-muted">
            {overview.testOrders} sandbox {overview.testOrders === 1 ? 'order is' : 'orders are'} excluded from
            these figures.
          </p>
        ) : null}
      </section>

      {/* --------------------------------------------- by package */}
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

      {/* --------------------------------------------- recent */}
      <section className="mt-12">
        <div className="flex items-end justify-between">
          <h2 className="eyebrow">Recent transactions</h2>
          <a className="text-sm underline underline-offset-4" href="/admin/orders">
            All orders
          </a>
        </div>
        <table className="mt-4 w-full border-collapse text-sm">
          <thead>
            <tr className="border-y border-line text-left text-[11px] uppercase tracking-[0.14em] text-ink-muted">
              <th className="py-3 font-semibold">Reference</th>
              <th className="py-3 font-semibold">Customer</th>
              <th className="py-3 font-semibold">Status</th>
              <th className="py-3 text-right font-semibold">Total</th>
            </tr>
          </thead>
          <tbody>
            {overview.recent.length === 0 ? (
              <tr>
                <td colSpan={4} className="py-6 text-ink-muted">
                  No orders yet.
                </td>
              </tr>
            ) : null}
            {overview.recent.map((order) => (
              <tr key={order.reference} className="border-b border-line">
                <td className="py-3">
                  <a className="underline underline-offset-4" href={`/admin/orders/${order.reference}`}>
                    {order.reference}
                  </a>
                  {order.isTest ? (
                    <span className="ml-2 text-[10px] uppercase tracking-[0.14em] text-ink-muted">test</span>
                  ) : null}
                </td>
                <td className="py-3">{order.customer}</td>
                <td className="py-3 text-xs uppercase tracking-[0.1em] text-ink-muted">
                  {order.status.replace('_', ' ').toLowerCase()}
                </td>
                <td className="py-3 text-right tabular-nums">
                  {formatMoney(order.totalMinor, order.currency)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </div>
  );
}
