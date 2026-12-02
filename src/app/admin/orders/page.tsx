import { getPrisma } from '@/lib/db/client';
import { requireStaff } from '@/lib/auth/guard';
import { EVENT_SLUG } from '@/lib/content/public-event';
import { formatMoney } from '@/lib/money';
import { ActionButton } from '@/components/admin/ActionControls';
import { can } from '@/lib/auth/rbac';
import { sweepExpired } from '../actions';

export const dynamic = 'force-dynamic';

const STATUSES = ['ALL', 'PENDING_PAYMENT', 'PAID', 'EXPIRED', 'CANCELLED', 'REFUNDED'] as const;

export default async function AdminOrdersPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { staff } = await requireStaff('orders.view');
  const query = await searchParams;
  const read = (key: string) => (Array.isArray(query[key]) ? query[key][0] : query[key]) ?? '';
  const status = read('status') || 'ALL';
  const search = read('q').trim();

  const db = getPrisma();
  const event = await db.event.findUniqueOrThrow({ where: { slug: EVENT_SLUG } });

  const orders = await db.order.findMany({
    where: {
      eventId: event.id,
      ...(status !== 'ALL' ? { status: status as 'PAID' } : {}),
      ...(search
        ? {
            OR: [
              { reference: { contains: search.toUpperCase() } },
              { customer: { email: { contains: search.toLowerCase() } } },
              { customer: { fullName: { contains: search, mode: 'insensitive' as const } } },
            ],
          }
        : {}),
    },
    include: { customer: true, reservations: { include: { booth: true } } },
    orderBy: { createdAt: 'desc' },
    take: 200,
  });

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow">Sales</p>
          <h1 className="display mt-2 text-3xl">Orders</h1>
        </div>
        {can(staff.role, 'orders.cancel') ? (
          <ActionButton
            action={sweepExpired}
            label="Release expired holds now"
            className="btn btn-quiet"
          />
        ) : null}
      </div>

      <form className="mt-8 flex flex-wrap items-end gap-4" action="/admin/orders">
        <div className="min-w-[14rem] flex-1">
          <label className="field-label" htmlFor="q">
            Search
          </label>
          <input id="q" name="q" defaultValue={search} className="field" placeholder="Reference, name or email" />
        </div>
        <div>
          <label className="field-label" htmlFor="status">
            Status
          </label>
          <select id="status" name="status" defaultValue={status} className="field">
            {STATUSES.map((entry) => (
              <option key={entry} value={entry}>
                {entry === 'ALL' ? 'All' : entry.replace('_', ' ').toLowerCase()}
              </option>
            ))}
          </select>
        </div>
        <button className="btn btn-secondary">Filter</button>
      </form>

      <table className="mt-8 w-full border-collapse text-sm">
        <thead>
          <tr className="border-y border-line text-left text-[11px] uppercase tracking-[0.14em] text-ink-muted">
            <th className="py-3 font-semibold">Reference</th>
            <th className="py-3 font-semibold">Customer</th>
            <th className="py-3 font-semibold">Booth</th>
            <th className="py-3 font-semibold">Status</th>
            <th className="py-3 text-right font-semibold">Total</th>
            <th className="py-3 text-right font-semibold">Placed</th>
          </tr>
        </thead>
        <tbody>
          {orders.length === 0 ? (
            <tr>
              <td colSpan={6} className="py-6 text-ink-muted">
                No orders match.
              </td>
            </tr>
          ) : null}
          {orders.map((order) => (
            <tr key={order.id} className="border-b border-line">
              <td className="py-3">
                <a className="underline underline-offset-4" href={`/admin/orders/${order.reference}`}>
                  {order.reference}
                </a>
                {order.salesMode === 'SANDBOX' ? (
                  <span className="ml-2 text-[10px] uppercase tracking-[0.12em] text-ink-muted">test</span>
                ) : null}
              </td>
              <td className="py-3">
                {order.customer.fullName}
                <span className="block text-xs text-ink-muted">{order.customer.email}</span>
              </td>
              <td className="py-3 text-ink-muted">
                {order.reservations.map((reservation) => reservation.booth.code).join(', ') || '—'}
              </td>
              <td className="py-3 text-xs uppercase tracking-[0.1em] text-ink-muted">
                {order.status.replace('_', ' ').toLowerCase()}
              </td>
              <td className="py-3 text-right tabular-nums">
                {formatMoney(order.totalMinor, order.currency)}
              </td>
              <td className="py-3 text-right text-xs text-ink-muted">
                {order.createdAt.toISOString().slice(0, 16).replace('T', ' ')}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
