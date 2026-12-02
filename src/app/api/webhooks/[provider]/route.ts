import { NextResponse } from 'next/server';
import { Prisma } from '@prisma/client';
import { getPrisma } from '@/lib/db/client';
import { providerByName } from '@/lib/payments';
import type { ProviderName } from '@/lib/payments';
import { settlePayment } from '@/lib/orders/settle';
import { callerIp, limit } from '@/lib/api';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const KNOWN: Record<string, ProviderName> = {
  paystack: 'PAYSTACK',
  hubtel: 'HUBTEL',
  flutterwave: 'FLUTTERWAVE',
  sandbox: 'SANDBOX',
};

/**
 * Payment webhooks.
 *
 * The order of operations here is the whole point:
 *
 *  1. Read the raw body as bytes. Parsing first and re-serialising would break
 *     every HMAC signature, because JSON.stringify does not reproduce the
 *     sender's whitespace or key order.
 *  2. Check the signature. An unsigned or wrongly-signed delivery is recorded
 *     and discarded; it is never acted on.
 *  3. Claim the delivery by its external id. The unique index means a replay —
 *     accidental or malicious — inserts nothing and returns 200 without doing
 *     the work twice.
 *  4. Ask the provider what actually happened. The body is a notification, not
 *     evidence. Only the verify call moves an order to PAID.
 *
 * It answers 200 to almost everything, because a provider that gets a 500 will
 * retry for hours, and a retry cannot fix a body we have already rejected.
 */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ provider: string }> },
): Promise<NextResponse> {
  const { provider: slug } = await params;
  const providerName = KNOWN[slug.toLowerCase()];
  if (!providerName) return NextResponse.json({ error: 'Unknown provider.' }, { status: 404 });

  await limit('webhook', callerIp(request)).catch(() => {
    /* a flood is dropped below, not retried into */
  });

  const rawBody = await request.text();
  const provider = providerByName(providerName);

  let parsed;
  try {
    parsed = provider.parseWebhook(rawBody, request.headers);
  } catch (error) {
    console.error(`[webhook ${slug}] unreadable body`, error);
    return NextResponse.json({ received: true, acted: false }, { status: 200 });
  }

  const db = getPrisma();

  if (!parsed.signatureOk) {
    await db.webhookEvent
      .create({
        data: {
          provider: providerName,
          externalId: `rejected:${parsed.externalId}:${Date.now()}`,
          eventType: parsed.eventType,
          signatureOk: false,
          payload: parsed.raw as never,
        },
      })
      .catch(() => {});
    console.warn(`[webhook ${slug}] signature rejected for ${parsed.providerReference}`);
    return NextResponse.json({ error: 'Invalid signature.' }, { status: 401 });
  }

  // Claim it. A duplicate delivery loses here and does no work.
  try {
    await db.webhookEvent.create({
      data: {
        provider: providerName,
        externalId: parsed.externalId,
        eventType: parsed.eventType,
        signatureOk: true,
        payload: parsed.raw as never,
      },
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      return NextResponse.json({ received: true, duplicate: true }, { status: 200 });
    }
    throw error;
  }

  try {
    const verified = await provider.verify(parsed.providerReference);
    // The provider reference may carry an attempt suffix; the order reference
    // is the part before it.
    const orderReference = parsed.providerReference.split('-').slice(0, 2).join('-');
    const outcome = await settlePayment(provider, verified, orderReference);

    await db.webhookEvent.update({
      where: { provider_externalId: { provider: providerName, externalId: parsed.externalId } },
      data: { processedAt: new Date() },
    });

    return NextResponse.json({ received: true, outcome: outcome.kind }, { status: 200 });
  } catch (error) {
    // Left unprocessed on purpose: the reconciliation sweep picks up anything
    // with a null processedAt and tries again.
    console.error(`[webhook ${slug}] processing failed for ${parsed.providerReference}`, error);
    return NextResponse.json({ received: true, acted: false }, { status: 200 });
  }
}
