import { Prisma } from '@prisma/client';
import { getPrisma } from '@/lib/db/client';
import { applyDiscount, type Currency } from '@/lib/money';
import { newOrderReference } from './reference';
import type { CreateOrderInput } from '@/lib/validation/checkout';

/**
 * Creating an order.
 *
 * This is the one place inventory is committed, and it is one transaction from
 * end to end. The things that go wrong in a booking system all go wrong here:
 *
 *  - Two customers take the same booth. Prevented by the partial unique index
 *    on BoothReservation, not by a SELECT: the loser's INSERT raises 23505 and
 *    is turned into BoothTakenError.
 *  - A ticket oversells. Prevented by a conditional UPDATE that only increments
 *    when the inventory allows, plus the CHECK constraint behind it.
 *  - The price changes between the customer seeing it and paying. Prevented by
 *    computing the total here, from the database, and storing it. The browser
 *    never sends a price and is never believed about one.
 *  - A reference collides. Retried, three times, then given up on loudly.
 */

export class CheckoutError extends Error {
  readonly status = 400;
  constructor(
    message: string,
    readonly code: string,
  ) {
    super(message);
  }
}

export class BoothTakenError extends CheckoutError {
  constructor() {
    super('That booth has just been taken. Choose another and we will hold it for you.', 'BOOTH_TAKEN');
  }
}

export type CreatedOrder = {
  reference: string;
  totalMinor: number;
  currency: Currency;
  expiresAt: Date | null;
};

const UNIQUE_VIOLATION = 'P2002';

export async function createOrder(
  input: CreateOrderInput,
  context: { eventSlug: string; staffId?: string | null },
): Promise<CreatedOrder> {
  const db = getPrisma();

  const event = await db.event.findUnique({
    where: { slug: context.eventSlug },
    include: { fxRates: { where: { base: 'USD', quote: 'GHS' }, orderBy: { capturedAt: 'desc' }, take: 1 } },
  });
  if (!event) throw new CheckoutError('This event is not open for sale.', 'NO_EVENT');
  if (event.status !== 'PUBLISHED') {
    throw new CheckoutError('This event is not open for sale.', 'NOT_PUBLISHED');
  }

  const currency: Currency = event.settlementCurrency;
  const live = event.salesMode === 'LIVE';
  const holdUntil = new Date(Date.now() + event.holdMinutes * 60_000);

  for (let attempt = 0; attempt < 3; attempt += 1) {
    const reference = newOrderReference();
    try {
      return await db.$transaction(
        async (tx) => {
          const customer = await tx.customer.upsert({
            where: { email: input.customer.email },
            create: {
              email: input.customer.email,
              fullName: input.customer.fullName,
              phoneE164: input.customer.phoneE164,
              marketingOptIn: input.customer.marketingOptIn,
            },
            update: {
              fullName: input.customer.fullName,
              phoneE164: input.customer.phoneE164,
              // Consent is only ever added by the customer, never removed by a
              // later order that happened to leave the box unticked.
              ...(input.customer.marketingOptIn ? { marketingOptIn: true } : {}),
            },
          });

          const lines: {
            kind: 'BOOTH_PACKAGE' | 'TICKET' | 'UPGRADE';
            description: string;
            quantity: number;
            unitPriceMinor: number;
            packageId?: string;
            ticketId?: string;
            upgradeId?: string;
          }[] = [];

          let reservationBoothId: string | null = null;
          let guestAllowance = 0;
          let scope: 'BOOTH' | 'TICKETS';

          if (input.cart.kind === 'BOOTH') {
            scope = 'BOOTH';
            const pkg = await tx.boothPackage.findFirst({
              where: { id: input.cart.packageId, eventId: event.id, isPublished: true },
            });
            if (!pkg) throw new CheckoutError('That package is no longer available.', 'NO_PACKAGE');
            if (live && pkg.approval !== 'APPROVED') {
              throw new CheckoutError('This package is not yet released for sale.', 'NOT_APPROVED');
            }

            const booth = await tx.booth.findFirst({
              where: { id: input.cart.boothId, eventId: event.id, isSellable: true },
            });
            if (!booth) throw new CheckoutError('That booth is not available.', 'NO_BOOTH');
            if (booth.packageId !== pkg.id) {
              throw new CheckoutError('That booth belongs to a different package.', 'BOOTH_PACKAGE_MISMATCH');
            }
            if (input.cart.guestCount > pkg.maxGuests) {
              throw new CheckoutError(
                `The ${pkg.name} booth admits up to ${pkg.maxGuests} guests.`,
                'TOO_MANY_GUESTS',
              );
            }

            // An expired hold still occupies the unique index until it is
            // released, so release it here rather than waiting for the sweeper.
            await tx.boothReservation.updateMany({
              where: { boothId: booth.id, status: 'HELD', heldUntil: { lte: new Date() } },
              data: { status: 'RELEASED', releasedAt: new Date() },
            });

            reservationBoothId = booth.id;
            guestAllowance = pkg.maxGuests;

            lines.push({
              kind: 'BOOTH_PACKAGE',
              description: `${pkg.name} — ${pkg.subtitle} (booth ${booth.code})`,
              quantity: 1,
              unitPriceMinor: currency === 'GHS' ? pkg.priceGhsMinor : pkg.priceUsdMinor,
              packageId: pkg.id,
            });

            for (const line of input.cart.upgrades) {
              const upgrade = await tx.packageUpgrade.findFirst({
                where: { id: line.upgradeId, packageId: pkg.id, isActive: true, approval: 'APPROVED' },
              });
              if (!upgrade) {
                throw new CheckoutError('One of the chosen extras is no longer offered.', 'NO_UPGRADE');
              }
              if (line.quantity > upgrade.maxQuantity) {
                throw new CheckoutError(
                  `At most ${upgrade.maxQuantity} of "${upgrade.name}" may be added.`,
                  'UPGRADE_LIMIT',
                );
              }
              lines.push({
                kind: 'UPGRADE',
                description: upgrade.name,
                quantity: line.quantity,
                unitPriceMinor: currency === 'GHS' ? upgrade.priceGhsMinor : upgrade.priceUsdMinor,
                upgradeId: upgrade.id,
              });
            }
          } else {
            scope = 'TICKETS';
            for (const line of input.cart.lines) {
              const ticket = await tx.ticketCategory.findFirst({
                where: { id: line.ticketId, eventId: event.id, isPublished: true },
              });
              if (!ticket) throw new CheckoutError('That ticket is no longer available.', 'NO_TICKET');

              const price = currency === 'GHS' ? ticket.priceGhsMinor : ticket.priceUsdMinor;
              if (price === null) {
                throw new CheckoutError(
                  `${ticket.name} is not on sale yet — its price has not been published.`,
                  'TICKET_UNPRICED',
                );
              }
              if (live && ticket.approval !== 'APPROVED') {
                throw new CheckoutError(`${ticket.name} is not yet released for sale.`, 'NOT_APPROVED');
              }
              const now = new Date();
              if (ticket.salesStartAt && ticket.salesStartAt > now) {
                throw new CheckoutError(`${ticket.name} is not on sale yet.`, 'TICKET_NOT_OPEN');
              }
              if (ticket.salesEndAt && ticket.salesEndAt < now) {
                throw new CheckoutError(`Sales for ${ticket.name} have closed.`, 'TICKET_CLOSED');
              }
              if (line.quantity > ticket.maxPerOrder) {
                throw new CheckoutError(
                  `At most ${ticket.maxPerOrder} ${ticket.name} tickets per order.`,
                  'TICKET_LIMIT',
                );
              }

              // Conditional increment. Prisma cannot compare two columns in a
              // where clause, so this is raw — and it is the only correct way
              // to take the last ticket exactly once under load.
              const claimed = await tx.$executeRaw`
                UPDATE "TicketCategory"
                   SET "sold" = "sold" + ${line.quantity}
                 WHERE "id" = ${ticket.id}
                   AND ("inventory" IS NULL OR "sold" + ${line.quantity} <= "inventory")`;
              if (claimed !== 1) {
                throw new CheckoutError(
                  `There are no longer enough ${ticket.name} tickets left.`,
                  'TICKET_SOLD_OUT',
                );
              }

              lines.push({
                kind: 'TICKET',
                description: ticket.name,
                quantity: line.quantity,
                unitPriceMinor: price,
                ticketId: ticket.id,
              });
            }
          }

          const subtotalMinor = lines.reduce(
            (total, line) => total + line.unitPriceMinor * line.quantity,
            0,
          );

          // ---- promotional code
          let discountMinor = 0;
          let promoCodeId: string | null = null;
          if (input.promoCode) {
            const promo = await tx.promoCode.findUnique({
              where: { eventId_code: { eventId: event.id, code: input.promoCode.toUpperCase() } },
            });
            const now = new Date();
            const usable =
              promo &&
              promo.isActive &&
              (promo.startsAt === null || promo.startsAt <= now) &&
              (promo.endsAt === null || promo.endsAt >= now) &&
              (promo.maxRedemptions === null || promo.redemptions < promo.maxRedemptions) &&
              (scope === 'TICKETS' ? promo.appliesToTickets : promo.appliesToBooths);
            if (!usable) throw new CheckoutError('That promotional code cannot be used here.', 'BAD_PROMO');

            // Claim the redemption under the same conditional-update discipline
            // as ticket inventory, so a code with one use left is used once.
            const claimed = await tx.$executeRaw`
              UPDATE "PromoCode"
                 SET "redemptions" = "redemptions" + 1
               WHERE "id" = ${promo!.id}
                 AND ("maxRedemptions" IS NULL OR "redemptions" + 1 <= "maxRedemptions")`;
            if (claimed !== 1) {
              throw new CheckoutError('That promotional code has been fully redeemed.', 'PROMO_EXHAUSTED');
            }

            ({ discountMinor } = applyDiscount(
              subtotalMinor,
              promo!.type === 'PERCENTAGE'
                ? { type: 'PERCENTAGE', value: promo!.value }
                : { type: 'FIXED_AMOUNT', value: promo!.value },
            ));
            promoCodeId = promo!.id;
          }

          const totalMinor = subtotalMinor - discountMinor;

          const order = await tx.order.create({
            data: {
              reference,
              eventId: event.id,
              customerId: customer.id,
              status: 'PENDING_PAYMENT',
              currency,
              subtotalMinor,
              discountMinor,
              feeMinor: 0,
              totalMinor,
              salesMode: event.salesMode,
              promoCodeId,
              referralCode: input.referralCode ?? null,
              utmSource: input.utm?.source ?? null,
              utmMedium: input.utm?.medium ?? null,
              utmCampaign: input.utm?.campaign ?? null,
              createdByStaffId: context.staffId ?? null,
              expiresAt: holdUntil,
              fxRate: event.fxRates[0]?.rate ?? null,
              fxCapturedAt: event.fxRates[0]?.capturedAt ?? null,
              items: {
                create: lines.map((line) => ({
                  kind: line.kind,
                  description: line.description,
                  quantity: line.quantity,
                  unitPriceMinor: line.unitPriceMinor,
                  lineTotalMinor: line.unitPriceMinor * line.quantity,
                  currency,
                  packageId: line.packageId ?? null,
                  ticketId: line.ticketId ?? null,
                  upgradeId: line.upgradeId ?? null,
                })),
              },
            },
          });

          if (reservationBoothId) {
            // The insert that either holds the booth or loses the race.
            await tx.boothReservation.create({
              data: {
                boothId: reservationBoothId,
                orderId: order.id,
                status: 'HELD',
                guestAllowance,
                heldUntil: holdUntil,
              },
            });
          }

          return {
            reference: order.reference,
            totalMinor: order.totalMinor,
            currency,
            expiresAt: order.expiresAt,
          };
        },
        { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted, timeout: 15_000 },
      );
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === UNIQUE_VIOLATION) {
        const target = String(error.meta?.target ?? '');
        // The booth race. The index name is the one in the init migration.
        if (target.includes('booth_one_live_reservation') || target.includes('boothId')) {
          throw new BoothTakenError();
        }
        // A reference collision: six base-32 characters, so vanishingly rare,
        // but retried rather than shown to a customer.
        if (target.includes('reference')) continue;
      }
      throw error;
    }
  }

  throw new CheckoutError('Could not allocate an order reference. Please try again.', 'REFERENCE_COLLISION');
}
