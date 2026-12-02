import { getPrisma } from '@/lib/db/client';
import type { Currency } from '@/lib/money';

/**
 * The numbers.
 *
 * One module, used by both the admin dashboard and the partner dashboard, so
 * the organisers and their partners are looking at figures produced by the same
 * code. Two implementations of "total revenue" is how a partnership ends up in
 * a meeting arguing about a spreadsheet.
 *
 * Sandbox orders are excluded by default and counted separately. A test order
 * that lands in a revenue figure is worse than no figure at all.
 */

export type Money = { currency: Currency; minor: number };

export type Overview = {
  salesMode: 'SANDBOX' | 'LIVE';
  revenue: Money[];
  ticketRevenue: Money[];
  boothRevenue: Money[];
  processingFees: Money[];
  refunded: Money[];
  outstanding: Money[];
  ordersPaid: number;
  ordersAwaitingPayment: number;
  ticketsSold: number;
  boothsTotal: number;
  boothsReserved: number;
  boothsHeld: number;
  boothsAvailable: number;
  boothsOffSale: number;
  byPackage: { name: string; sold: number; available: number; revenue: Money[] }[];
  recent: {
    reference: string;
    customer: string;
    status: string;
    totalMinor: number;
    currency: Currency;
    createdAt: string;
    isTest: boolean;
  }[];
  testOrders: number;
};

function addMoney(into: Map<Currency, number>, currency: Currency, minor: number): void {
  into.set(currency, (into.get(currency) ?? 0) + minor);
}

function toList(map: Map<Currency, number>): Money[] {
  const entries = [...map.entries()].filter(([, minor]) => minor !== 0);
  if (entries.length === 0) return [{ currency: 'GHS', minor: 0 }];
  return entries.map(([currency, minor]) => ({ currency, minor }));
}

export async function buildOverview(
  eventId: string,
  options: { includeSandbox?: boolean } = {},
): Promise<Overview> {
  const db = getPrisma();
  const includeSandbox = options.includeSandbox ?? false;
  const modeFilter = includeSandbox ? {} : { salesMode: 'LIVE' as const };

  const [orders, booths, packages, event, testOrders] = await Promise.all([
    db.order.findMany({
      where: { eventId, ...modeFilter },
      include: { items: true, customer: { select: { fullName: true } } },
      orderBy: { createdAt: 'desc' },
    }),
    db.booth.findMany({
      where: { eventId },
      include: {
        package: { select: { name: true } },
        reservations: { where: { status: { in: ['HELD', 'CONFIRMED'] } }, select: { status: true, heldUntil: true } },
      },
    }),
    db.boothPackage.findMany({ where: { eventId }, orderBy: { sortOrder: 'asc' } }),
    db.event.findUnique({ where: { id: eventId }, select: { salesMode: true } }),
    db.order.count({ where: { eventId, salesMode: 'SANDBOX' } }),
  ]);

  const revenue = new Map<Currency, number>();
  const ticketRevenue = new Map<Currency, number>();
  const boothRevenue = new Map<Currency, number>();
  const fees = new Map<Currency, number>();
  const refunded = new Map<Currency, number>();
  const outstanding = new Map<Currency, number>();
  const perPackage = new Map<string, { sold: number; revenue: Map<Currency, number> }>();

  let ordersPaid = 0;
  let ordersAwaitingPayment = 0;
  let ticketsSold = 0;

  for (const order of orders) {
    const currency = order.currency;
    if (order.status === 'PAID' || order.status === 'REFUNDED') {
      ordersPaid += 1;
      // Revenue is what was received less what went back, which is the only
      // figure a partner can reconcile against a bank statement.
      addMoney(revenue, currency, order.amountPaidMinor - order.amountRefundedMinor);
      addMoney(fees, currency, order.feeMinor);
      addMoney(refunded, currency, order.amountRefundedMinor);

      for (const item of order.items) {
        if (item.kind === 'TICKET') {
          addMoney(ticketRevenue, currency, item.lineTotalMinor);
          ticketsSold += item.quantity;
        } else {
          addMoney(boothRevenue, currency, item.lineTotalMinor);
          if (item.packageId) {
            const entry = perPackage.get(item.packageId) ?? { sold: 0, revenue: new Map() };
            entry.sold += item.quantity;
            addMoney(entry.revenue, currency, item.lineTotalMinor);
            perPackage.set(item.packageId, entry);
          }
        }
      }
    } else if (order.status === 'PENDING_PAYMENT' || order.status === 'PARTIALLY_PAID') {
      ordersAwaitingPayment += 1;
      addMoney(outstanding, currency, order.totalMinor - order.amountPaidMinor);
    }
  }

  const now = new Date();
  let boothsReserved = 0;
  let boothsHeld = 0;
  let boothsAvailable = 0;
  let boothsOffSale = 0;
  const availablePerPackage = new Map<string, number>();

  for (const booth of booths) {
    if (!booth.isSellable) {
      boothsOffSale += 1;
      continue;
    }
    const confirmed = booth.reservations.some((r) => r.status === 'CONFIRMED');
    const held = booth.reservations.some((r) => r.status === 'HELD' && r.heldUntil > now);
    if (confirmed) boothsReserved += 1;
    else if (held) boothsHeld += 1;
    else {
      boothsAvailable += 1;
      if (booth.packageId) {
        availablePerPackage.set(booth.packageId, (availablePerPackage.get(booth.packageId) ?? 0) + 1);
      }
    }
  }

  return {
    salesMode: event?.salesMode ?? 'SANDBOX',
    revenue: toList(revenue),
    ticketRevenue: toList(ticketRevenue),
    boothRevenue: toList(boothRevenue),
    processingFees: toList(fees),
    refunded: toList(refunded),
    outstanding: toList(outstanding),
    ordersPaid,
    ordersAwaitingPayment,
    ticketsSold,
    boothsTotal: booths.length,
    boothsReserved,
    boothsHeld,
    boothsAvailable,
    boothsOffSale,
    byPackage: packages.map((pkg) => ({
      name: pkg.name,
      sold: perPackage.get(pkg.id)?.sold ?? 0,
      available: availablePerPackage.get(pkg.id) ?? 0,
      revenue: toList(perPackage.get(pkg.id)?.revenue ?? new Map()),
    })),
    recent: orders.slice(0, 15).map((order) => ({
      reference: order.reference,
      customer: order.customer.fullName,
      status: order.status,
      totalMinor: order.totalMinor,
      currency: order.currency,
      createdAt: order.createdAt.toISOString(),
      isTest: order.salesMode === 'SANDBOX',
    })),
    testOrders,
  };
}
