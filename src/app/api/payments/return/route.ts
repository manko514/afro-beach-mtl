import { NextResponse } from 'next/server';
import { getPrisma } from '@/lib/db/client';
import { providerByName } from '@/lib/payments';
import { settlePayment } from '@/lib/orders/settle';
import { orderAccessToken } from '@/lib/orders/reference';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Where the provider sends the customer back to.
 *
 * This verifies with the provider rather than believing the query string: a
 * return URL is user-controlled and "?status=success" means nothing. The
 * webhook may well have settled the order already, which is fine — settling is
 * idempotent, and whichever arrives first wins.
 *
 * It always redirects. A customer coming back from a bank page should land on
 * their confirmation, not on JSON.
 */
export async function GET(request: Request): Promise<NextResponse> {
  const url = new URL(request.url);
  const reference = url.searchParams.get('reference') ?? '';
  const home = new URL('/', url.origin);

  if (!reference) return NextResponse.redirect(home);

  const db = getPrisma();
  const order = await db.order.findUnique({
    where: { reference },
    include: { payments: { orderBy: { createdAt: 'desc' } } },
  });
  if (!order) return NextResponse.redirect(home);

  const destination = new URL(`/order/${encodeURIComponent(order.reference)}`, url.origin);
  destination.searchParams.set('t', orderAccessToken(order.reference));

  const payment = order.payments.find((row) => row.status === 'INITIATED' || row.status === 'PENDING');
  if (!payment) return NextResponse.redirect(destination);

  try {
    const provider = providerByName(payment.provider);
    const verified = await provider.verify(payment.providerReference);
    await settlePayment(provider, verified, order.reference);
  } catch (error) {
    // The confirmation page re-checks, and the webhook is still coming. A
    // provider being briefly unreachable must not strand the customer.
    console.error(`[payment return] ${order.reference}`, error);
  }

  return NextResponse.redirect(destination);
}
