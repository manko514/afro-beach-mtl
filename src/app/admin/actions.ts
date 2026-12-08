'use server';

import { revalidatePath } from 'next/cache';
import { headers } from 'next/headers';
import { z } from 'zod';
import { getPrisma } from '@/lib/db/client';
import { requireStaffStrict } from '@/lib/auth/guard';
import { audit, clientIp } from '@/lib/security/audit';
import { collectReleaseBlockers, mayGoLive } from '@/lib/release-guard';
import { releaseExpired } from '@/lib/orders/expire';
import { providerByName } from '@/lib/payments';
import { issueCredentials } from '@/lib/orders/credentials';
import { majorToMinor } from '@/lib/money';
import type { Permission } from '@/lib/auth/rbac';

/**
 * A price as an operator types it: 20000, or 20000.50.
 *
 * Checked as text rather than coerced to a number, because coercion accepts
 * things nobody meant. "20000.555" would round to a price that was never
 * entered, "2e4" would be read as 20000, and an empty field would become
 * zero. A price is worth refusing outright instead of guessing at.
 */
const money = (label: string) =>
  z
    .string()
    .trim()
    .regex(/^\d{1,9}(\.\d{1,2})?$/, `${label} must be an amount like 20000 or 20000.50.`)
    .transform(Number)
    .refine((n) => n > 0, `${label} must be more than zero.`);

/**
 * Admin mutations.
 *
 * Every one of these starts with a permission check and ends with an audit
 * entry carrying the before and the after. That pairing is the point: an
 * operator can change a price or confirm a payment, and there is always a row
 * saying who did it, when, and what it was before.
 *
 * Next's server actions already reject cross-origin invocations, so there is no
 * separate CSRF token here; the authorisation check is what matters and it is
 * never skipped.
 */

export type ActionResult = {
  ok: boolean;
  message: string;
  /**
   * A credential to show the operator exactly once — a generated password, or
   * an authenticator key. Never audited, never stored in plain text, and never
   * retrievable again.
   */
  secret?: string;
};

async function withAudit<T>(
  permission: Permission,
  run: (context: { staffId: string; actorLabel: string; ip: string }) => Promise<T>,
): Promise<T> {
  const { staff } = await requireStaffStrict(permission);
  const ip = clientIp(await headers());
  return run({ staffId: staff.id, actorLabel: staff.email, ip });
}

function failed(error: unknown): ActionResult {
  return { ok: false, message: error instanceof Error ? error.message : 'That did not work.' };
}

// ------------------------------------------------------------------ sales mode

export async function setSalesMode(eventId: string, mode: 'SANDBOX' | 'LIVE'): Promise<ActionResult> {
  try {
    return await withAudit('salesmode.manage', async (context) => {
      const db = getPrisma();
      const before = await db.event.findUniqueOrThrow({ where: { id: eventId } });

      if (mode === 'LIVE') {
        // The one hard gate in the application. Going live with provisional
        // prices means charging a real card an unapproved amount.
        const blockers = await collectReleaseBlockers(db, eventId);
        if (!mayGoLive(blockers)) {
          const count = blockers.filter((blocker) => blocker.severity === 'blocker').length;
          return { ok: false, message: `${count} items still block live sales.` };
        }
      }

      await db.event.update({ where: { id: eventId }, data: { salesMode: mode } });
      await audit(db, {
        action: 'event.salesMode',
        entity: 'Event',
        entityId: eventId,
        staffId: context.staffId,
        actorLabel: context.actorLabel,
        ipAddress: context.ip,
        before: { salesMode: before.salesMode },
        after: { salesMode: mode },
      });
      revalidatePath('/admin');
      revalidatePath('/');
      return { ok: true, message: `Sales mode is now ${mode.toLowerCase()}.` };
    });
  } catch (error) {
    return failed(error);
  }
}

// ------------------------------------------------------------------ packages

export async function updatePackage(formData: FormData): Promise<ActionResult> {
  try {
    return await withAudit('packages.manage', async (context) => {
      const input = z
        .object({
          id: z.string().min(1),
          name: z.string().trim().min(1).max(80),
          subtitle: z.string().trim().min(1).max(120),
          description: z.string().trim().min(1).max(2000),
          // Amounts, not minor units: the form asks for 20000, not 2000000.
          // Validated as text so "20000.555" is refused outright rather than
          // silently rounded into a price nobody typed.
          priceUsd: money('The dollar price'),
          priceGhs: money('The cedi price'),
          minGuests: z.coerce.number().int().min(1).max(50),
          maxGuests: z.coerce.number().int().min(1).max(50),
          bottleCount: z.coerce.number().int().min(0).max(50),
        })
        .parse({
          id: formData.get('id'),
          name: formData.get('name'),
          subtitle: formData.get('subtitle'),
          description: formData.get('description'),
          priceUsd: formData.get('priceUsd'),
          priceGhs: formData.get('priceGhs'),
          minGuests: formData.get('minGuests'),
          maxGuests: formData.get('maxGuests'),
          bottleCount: formData.get('bottleCount'),
        });
      const approve = formData.get('approve') === 'on';

      if (input.maxGuests < input.minGuests) {
        return { ok: false, message: 'Maximum guests cannot be below the minimum.' };
      }

      const db = getPrisma();
      const before = await db.boothPackage.findUniqueOrThrow({ where: { id: input.id } });
      const { id, priceGhs, priceUsd, ...rest } = input;

      const after = await db.boothPackage.update({
        where: { id },
        data: {
          ...rest,
          priceGhsMinor: majorToMinor(priceGhs, 'GHS'),
          priceUsdMinor: majorToMinor(priceUsd, 'USD'),
          approval: approve ? 'APPROVED' : 'PROVISIONAL',
        },
      });

      await audit(db, {
        action: 'package.update',
        entity: 'BoothPackage',
        entityId: id,
        staffId: context.staffId,
        actorLabel: context.actorLabel,
        ipAddress: context.ip,
        before: {
          name: before.name,
          priceGhsMinor: before.priceGhsMinor,
          priceUsdMinor: before.priceUsdMinor,
          maxGuests: before.maxGuests,
          bottleCount: before.bottleCount,
          approval: before.approval,
        },
        after: {
          name: after.name,
          priceGhsMinor: after.priceGhsMinor,
          priceUsdMinor: after.priceUsdMinor,
          maxGuests: after.maxGuests,
          bottleCount: after.bottleCount,
          approval: after.approval,
        },
      });

      revalidatePath('/admin/packages');
      revalidatePath('/');
      return { ok: true, message: `${after.name} saved.` };
    });
  } catch (error) {
    return failed(error);
  }
}

// ------------------------------------------------------------------ tickets

export async function updateTicket(formData: FormData): Promise<ActionResult> {
  try {
    return await withAudit('tickets.manage', async (context) => {
      const id = String(formData.get('id') ?? '');
      const approve = formData.get('approve') === 'on';
      const maxPerOrder = Number(formData.get('maxPerOrder') ?? 10);
      if (!id) return { ok: false, message: 'Missing ticket category.' };
      if (!Number.isInteger(maxPerOrder) || maxPerOrder < 1 || maxPerOrder > 50) {
        return { ok: false, message: 'Purchase limit must be between 1 and 50.' };
      }

      const toMinorOrNull = (value: string): number | null => {
        const trimmed = value.trim();
        if (trimmed === '') return null;
        const number = Number(trimmed);
        if (!Number.isFinite(number) || number <= 0) {
          throw new Error('A price must be a positive number, or blank for not on sale.');
        }
        return Math.round(number * 100);
      };

      const priceUsdMinor = toMinorOrNull(String(formData.get('priceUsd') ?? ''));
      const priceGhsMinor = toMinorOrNull(String(formData.get('priceGhs') ?? ''));
      const inventoryRaw = String(formData.get('inventory') ?? '').trim();
      const inventory = inventoryRaw === '' ? null : Number(inventoryRaw);

      if (inventory !== null && (!Number.isInteger(inventory) || inventory < 0)) {
        return { ok: false, message: 'Inventory must be a whole number, or blank for unlimited.' };
      }
      if (approve && (priceUsdMinor === null || priceGhsMinor === null)) {
        return { ok: false, message: 'A category cannot be approved without both prices.' };
      }

      const db = getPrisma();
      const before = await db.ticketCategory.findUniqueOrThrow({ where: { id } });
      if (inventory !== null && inventory < before.sold) {
        return { ok: false, message: `Inventory cannot be set below the ${before.sold} already sold.` };
      }

      const after = await db.ticketCategory.update({
        where: { id },
        data: {
          priceUsdMinor,
          priceGhsMinor,
          inventory,
          maxPerOrder,
          approval: approve ? 'APPROVED' : 'PROVISIONAL',
        },
      });

      await audit(db, {
        action: 'ticket.update',
        entity: 'TicketCategory',
        entityId: id,
        staffId: context.staffId,
        actorLabel: context.actorLabel,
        ipAddress: context.ip,
        before: {
          priceGhsMinor: before.priceGhsMinor,
          priceUsdMinor: before.priceUsdMinor,
          inventory: before.inventory,
          approval: before.approval,
        },
        after: {
          priceGhsMinor: after.priceGhsMinor,
          priceUsdMinor: after.priceUsdMinor,
          inventory: after.inventory,
          approval: after.approval,
        },
      });

      revalidatePath('/admin/tickets');
      revalidatePath('/');
      return { ok: true, message: `${after.name} saved.` };
    });
  } catch (error) {
    return failed(error);
  }
}

// ------------------------------------------------------------------ booths

export async function approveAllBooths(eventId: string): Promise<ActionResult> {
  try {
    return await withAudit('booths.manage', async (context) => {
      const db = getPrisma();
      const { count } = await db.booth.updateMany({
        where: { eventId, approval: 'PROVISIONAL' },
        data: { approval: 'APPROVED' },
      });
      await audit(db, {
        action: 'booth.approveAll',
        entity: 'Event',
        entityId: eventId,
        staffId: context.staffId,
        actorLabel: context.actorLabel,
        ipAddress: context.ip,
        after: { approved: count },
      });
      revalidatePath('/admin/booths');
      revalidatePath('/');
      return { ok: true, message: `${count} booths marked as approved.` };
    });
  } catch (error) {
    return failed(error);
  }
}

export async function setBoothSellable(
  boothId: string,
  isSellable: boolean,
  reason: string,
): Promise<ActionResult> {
  try {
    return await withAudit('booths.manage', async (context) => {
      const db = getPrisma();
      const before = await db.booth.findUniqueOrThrow({ where: { id: boothId } });
      const after = await db.booth.update({
        where: { id: boothId },
        data: { isSellable, unavailableReason: isSellable ? null : reason.slice(0, 200) || 'Withdrawn' },
      });
      await audit(db, {
        action: 'booth.sellable',
        entity: 'Booth',
        entityId: boothId,
        staffId: context.staffId,
        actorLabel: context.actorLabel,
        ipAddress: context.ip,
        before: { isSellable: before.isSellable },
        after: { isSellable: after.isSellable, reason: after.unavailableReason },
      });
      revalidatePath('/admin/booths');
      revalidatePath('/');
      return { ok: true, message: `Booth ${after.code} is ${isSellable ? 'back on sale' : 'off sale'}.` };
    });
  } catch (error) {
    return failed(error);
  }
}

// ------------------------------------------------------------------ media & content

export async function updateAsset(formData: FormData): Promise<ActionResult> {
  try {
    return await withAudit('media.manage', async (context) => {
      const id = String(formData.get('id') ?? '');
      const url = String(formData.get('url') ?? '').trim();
      const altText = String(formData.get('altText') ?? '').trim();
      const credit = String(formData.get('credit') ?? '').trim();
      const licenceRef = String(formData.get('licenceRef') ?? '').trim();
      const status = String(formData.get('status') ?? 'REQUIRED');
      const focalX = Number(formData.get('focalX') ?? 50);
      const focalY = Number(formData.get('focalY') ?? 50);

      if (!id) return { ok: false, message: 'Missing asset.' };
      if (!['REQUIRED', 'SUPPLIED', 'APPROVED'].includes(status)) {
        return { ok: false, message: 'Unknown status.' };
      }
      if (url && !/^https:\/\//i.test(url)) {
        return { ok: false, message: 'The image URL must be https.' };
      }
      if (![focalX, focalY].every((n) => Number.isInteger(n) && n >= 0 && n <= 100)) {
        return { ok: false, message: 'The focal point is a percentage: 0 to 100.' };
      }

      const db = getPrisma();
      const before = await db.mediaAsset.findUniqueOrThrow({ where: { id } });

      // The database enforces this too; saying it here gives a usable message
      // instead of a constraint violation. The file may be one uploaded here
      // or one hosted elsewhere — either satisfies it, a licence never stops
      // being required.
      if (status === 'APPROVED' && !url && !before.fileId) {
        return {
          ok: false,
          message: 'Upload a file, or give an https URL, before approving this image.',
        };
      }
      if (status === 'APPROVED' && !licenceRef) {
        return {
          ok: false,
          message: 'An image cannot be approved without a licence or permission reference.',
        };
      }
      const after = await db.mediaAsset.update({
        where: { id },
        data: {
          url: url || null,
          altText: altText || null,
          credit: credit || null,
          licenceRef: licenceRef || null,
          status: status as 'REQUIRED' | 'SUPPLIED' | 'APPROVED',
          focalX,
          focalY,
        },
      });

      await audit(db, {
        action: 'media.update',
        entity: 'MediaAsset',
        entityId: id,
        staffId: context.staffId,
        actorLabel: context.actorLabel,
        ipAddress: context.ip,
        before: { status: before.status, url: before.url },
        after: { status: after.status, url: after.url },
      });

      revalidatePath('/admin/content');
      revalidatePath('/');
      return { ok: true, message: `${after.key} saved.` };
    });
  } catch (error) {
    return failed(error);
  }
}

/**
 * Chooses which asset fills the top of the page.
 *
 * Two kinds work, and they render differently: a venue photograph becomes a
 * backdrop with the headline printed over it, and key artwork is shown whole
 * with nothing on top, because a flyer already carries its own headline. The
 * asset's category decides which, so this only has to pick the asset.
 */
export async function setHeroAsset(eventId: string, assetId: string): Promise<ActionResult> {
  try {
    return await withAudit('content.manage', async (context) => {
      const db = getPrisma();
      const asset = await db.mediaAsset.findUniqueOrThrow({
        where: { id: assetId },
        include: { file: { select: { checksum: true } } },
      });

      if (asset.status !== 'APPROVED') {
        return { ok: false, message: 'Approve the image before putting it at the top of the page.' };
      }
      if (!asset.file && !asset.url) {
        return { ok: false, message: 'That asset has no file yet.' };
      }

      const before = await db.event.findUniqueOrThrow({ where: { id: eventId } });
      await db.event.update({ where: { id: eventId }, data: { heroAssetId: assetId } });

      await audit(db, {
        action: 'event.hero',
        entity: 'Event',
        entityId: eventId,
        staffId: context.staffId,
        actorLabel: context.actorLabel,
        ipAddress: context.ip,
        before: { heroAssetId: before.heroAssetId },
        after: { heroAssetId: assetId, key: asset.key },
      });

      revalidatePath('/admin/content');
      revalidatePath('/');
      return {
        ok: true,
        message:
          asset.category === 'VENUE'
            ? `${asset.key} is now the hero, with the headline printed over it.`
            : `${asset.key} is now the hero, shown whole with nothing over it.`,
      };
    });
  } catch (error) {
    return failed(error);
  }
}

export async function approveFaqs(eventId: string): Promise<ActionResult> {
  try {
    return await withAudit('content.manage', async (context) => {
      const db = getPrisma();
      const { count } = await db.faqEntry.updateMany({
        where: { eventId, approval: 'PROVISIONAL' },
        data: { approval: 'APPROVED' },
      });
      await audit(db, {
        action: 'faq.approveAll',
        entity: 'Event',
        entityId: eventId,
        staffId: context.staffId,
        actorLabel: context.actorLabel,
        ipAddress: context.ip,
        after: { approved: count },
      });
      revalidatePath('/admin/content');
      return { ok: true, message: `${count} answers approved.` };
    });
  } catch (error) {
    return failed(error);
  }
}

export async function updatePolicy(formData: FormData): Promise<ActionResult> {
  try {
    return await withAudit('content.manage', async (context) => {
      const id = String(formData.get('id') ?? '');
      const title = String(formData.get('title') ?? '').trim();
      const body = String(formData.get('body') ?? '').trim();
      const approve = formData.get('approve') === 'on';
      if (!id || !title || !body) return { ok: false, message: 'A policy needs a title and a body.' };

      const db = getPrisma();
      const before = await db.policy.findUniqueOrThrow({ where: { id } });
      const after = await db.policy.update({
        where: { id },
        data: { title, body, approval: approve ? 'APPROVED' : 'PROVISIONAL' },
      });
      await audit(db, {
        action: 'policy.update',
        entity: 'Policy',
        entityId: id,
        staffId: context.staffId,
        actorLabel: context.actorLabel,
        ipAddress: context.ip,
        before: { approval: before.approval, length: before.body.length },
        after: { approval: after.approval, length: after.body.length },
      });
      revalidatePath('/admin/content');
      revalidatePath(`/legal/${after.slug}`);
      return { ok: true, message: `${after.title} saved.` };
    });
  } catch (error) {
    return failed(error);
  }
}

// ------------------------------------------------------------------ payment instructions

/**
 * The most dangerous form on this site.
 *
 * It tells customers which number to send money to. A wrong digit is money
 * sent to a stranger, and it was this application that told them where to send
 * it — so the form refuses to approve anything that still carries placeholder
 * text, and every change is audited with the old and new steps.
 */
export async function updatePaymentInstruction(formData: FormData): Promise<ActionResult> {
  try {
    return await withAudit('content.manage', async (context) => {
      const id = String(formData.get('id') ?? '');
      const label = String(formData.get('label') ?? '').trim();
      const summary = String(formData.get('summary') ?? '').trim();
      const heading = String(formData.get('heading') ?? '').trim();
      const note = String(formData.get('note') ?? '').trim();
      const externalUrl = String(formData.get('externalUrl') ?? '').trim();
      const isActive = formData.get('isActive') === 'on';
      const approve = formData.get('approve') === 'on';

      // One step per line: the way a person would type them.
      const steps = String(formData.get('steps') ?? '')
        .split(/\r?\n/)
        .map((step) => step.trim())
        .filter((step) => step.length > 0);

      if (!id || !label || !heading) return { ok: false, message: 'A method needs a label and a heading.' };
      if (steps.length === 0) return { ok: false, message: 'Give at least one step.' };
      if (externalUrl && !/^https:\/\//i.test(externalUrl)) {
        return { ok: false, message: 'The payment link must be an https URL.' };
      }

      const placeholder = steps.find((step) => /TO BE CONFIRMED/i.test(step));
      if (approve && placeholder) {
        return {
          ok: false,
          message: `This cannot be approved while a step still reads "TO BE CONFIRMED": ${placeholder.slice(0, 60)}…`,
        };
      }

      const db = getPrisma();
      const before = await db.paymentInstruction.findUniqueOrThrow({ where: { id } });

      if (approve && before.method === 'CARD' && !externalUrl) {
        return { ok: false, message: 'A card payment needs the link customers are sent to.' };
      }

      const after = await db.paymentInstruction.update({
        where: { id },
        data: {
          label,
          summary,
          heading,
          steps,
          note: note || null,
          externalUrl: externalUrl || null,
          isActive,
          approval: approve ? 'APPROVED' : 'PROVISIONAL',
        },
      });

      await audit(db, {
        action: 'payment.instruction.update',
        entity: 'PaymentInstruction',
        entityId: id,
        staffId: context.staffId,
        actorLabel: context.actorLabel,
        ipAddress: context.ip,
        before: { steps: before.steps, externalUrl: before.externalUrl, approval: before.approval, isActive: before.isActive },
        after: { steps: after.steps, externalUrl: after.externalUrl, approval: after.approval, isActive: after.isActive },
      });

      revalidatePath('/admin/payments');
      revalidatePath('/admin');
      revalidatePath('/');
      return { ok: true, message: `${after.label} saved.` };
    });
  } catch (error) {
    return failed(error);
  }
}

/** How long a booth is held while the customer goes away to pay. */
export async function updateHoldWindow(eventId: string, hours: number): Promise<ActionResult> {
  try {
    return await withAudit('settings.manage', async (context) => {
      if (!Number.isFinite(hours) || hours < 1 || hours > 336) {
        return { ok: false, message: 'Choose between 1 and 336 hours.' };
      }
      const db = getPrisma();
      const before = await db.event.findUniqueOrThrow({ where: { id: eventId } });
      const minutes = Math.round(hours * 60);
      await db.event.update({ where: { id: eventId }, data: { holdMinutes: minutes } });
      await audit(db, {
        action: 'event.holdWindow',
        entity: 'Event',
        entityId: eventId,
        staffId: context.staffId,
        actorLabel: context.actorLabel,
        ipAddress: context.ip,
        before: { holdMinutes: before.holdMinutes },
        after: { holdMinutes: minutes },
      });
      revalidatePath('/admin/payments');
      revalidatePath('/');
      return { ok: true, message: `Booths are now held for ${hours} hours.` };
    });
  } catch (error) {
    return failed(error);
  }
}

// ------------------------------------------------------------------ promotions

export async function createPromo(formData: FormData): Promise<ActionResult> {
  try {
    return await withAudit('promos.manage', async (context) => {
      const eventId = String(formData.get('eventId') ?? '');
      const code = String(formData.get('code') ?? '').trim().toUpperCase();
      const type = String(formData.get('type') ?? 'PERCENTAGE');
      const value = Number(formData.get('value') ?? 0);
      const maxRaw = String(formData.get('maxRedemptions') ?? '').trim();
      const appliesToTickets = formData.get('appliesToTickets') === 'on';
      const appliesToBooths = formData.get('appliesToBooths') === 'on';
      const referralOwner = String(formData.get('referralOwner') ?? '').trim();

      if (code.length < 3) return { ok: false, message: 'A code needs at least three characters.' };
      if (!Number.isInteger(value) || value <= 0) {
        return { ok: false, message: 'The value must be a positive whole number.' };
      }
      if (!appliesToTickets && !appliesToBooths) {
        return { ok: false, message: 'A code has to apply to tickets, booths, or both.' };
      }
      if (type === 'PERCENTAGE' && value > 10_000) {
        return { ok: false, message: 'A percentage discount is in basis points; 10 000 is 100%.' };
      }

      const db = getPrisma();
      const promo = await db.promoCode.create({
        data: {
          eventId,
          code,
          type: type as 'PERCENTAGE' | 'FIXED_AMOUNT',
          value,
          maxRedemptions: maxRaw === '' ? null : Number(maxRaw),
          appliesToTickets,
          appliesToBooths,
          referralOwner: referralOwner || null,
        },
      });
      await audit(db, {
        action: 'promo.create',
        entity: 'PromoCode',
        entityId: promo.id,
        staffId: context.staffId,
        actorLabel: context.actorLabel,
        ipAddress: context.ip,
        after: { code: promo.code, type: promo.type, value: promo.value },
      });
      revalidatePath('/admin/promos');
      return { ok: true, message: `${promo.code} created.` };
    });
  } catch (error) {
    return failed(error);
  }
}

export async function setPromoActive(promoId: string, isActive: boolean): Promise<ActionResult> {
  try {
    return await withAudit('promos.manage', async (context) => {
      const db = getPrisma();
      const promo = await db.promoCode.update({ where: { id: promoId }, data: { isActive } });
      await audit(db, {
        action: 'promo.active',
        entity: 'PromoCode',
        entityId: promoId,
        staffId: context.staffId,
        actorLabel: context.actorLabel,
        ipAddress: context.ip,
        after: { isActive },
      });
      revalidatePath('/admin/promos');
      return { ok: true, message: `${promo.code} ${isActive ? 'enabled' : 'disabled'}.` };
    });
  } catch (error) {
    return failed(error);
  }
}

// ------------------------------------------------------------------ orders

/**
 * Records a payment that arrived outside the payment provider — a bank
 * transfer, or cash taken by the organisers.
 *
 * It confirms the reservation and issues credentials exactly as a verified card
 * payment would, and writes an audit entry naming the person who said the money
 * arrived. That name is the whole control: nothing automated can assert an
 * offline payment.
 */
export async function recordOfflinePayment(
  orderId: string,
  amountMajor: number,
  note: string,
): Promise<ActionResult> {
  try {
    return await withAudit('payments.record', async (context) => {
      const db = getPrisma();
      const order = await db.order.findUniqueOrThrow({ where: { id: orderId } });
      if (order.status === 'PAID') return { ok: false, message: 'That order is already paid.' };

      const amountMinor = Math.round(amountMajor * 100);
      if (!Number.isFinite(amountMinor) || amountMinor <= 0) {
        return { ok: false, message: 'Enter the amount received.' };
      }
      if (amountMinor !== order.totalMinor) {
        return {
          ok: false,
          message: `The order total is ${order.totalMinor / 100} ${order.currency}. Part payments are not recorded here.`,
        };
      }

      await db.$transaction(async (tx) => {
        await tx.payment.create({
          data: {
            orderId: order.id,
            provider: 'BANK_TRANSFER',
            method: 'BANK_TRANSFER',
            status: 'SUCCEEDED',
            currency: order.currency,
            amountMinor,
            providerReference: `offline-${order.reference}-${Date.now()}`,
            verifiedAt: new Date(),
            providerPayload: { recordedBy: context.actorLabel, note } as never,
            salesMode: order.salesMode,
          },
        });
        await tx.order.update({
          where: { id: order.id },
          data: { status: 'PAID', amountPaidMinor: amountMinor, paidAt: new Date(), expiresAt: null },
        });
        await tx.boothReservation.updateMany({
          where: { orderId: order.id, status: 'HELD' },
          data: { status: 'CONFIRMED', confirmedAt: new Date() },
        });
        await issueCredentials(tx, order.id);
      });

      await audit(db, {
        action: 'payment.offline',
        entity: 'Order',
        entityId: order.id,
        staffId: context.staffId,
        actorLabel: context.actorLabel,
        ipAddress: context.ip,
        before: { status: order.status },
        after: { status: 'PAID', amountMinor, note },
      });

      revalidatePath(`/admin/orders/${order.reference}`);
      revalidatePath('/admin');
      return { ok: true, message: `Payment recorded for ${order.reference}.` };
    });
  } catch (error) {
    return failed(error);
  }
}

export async function cancelOrder(orderId: string, reason: string): Promise<ActionResult> {
  try {
    return await withAudit('orders.cancel', async (context) => {
      const db = getPrisma();
      const order = await db.order.findUniqueOrThrow({ where: { id: orderId }, include: { items: true } });
      if (order.status === 'PAID') {
        return {
          ok: false,
          message: 'Refund a paid order rather than cancelling it, so the money is accounted for.',
        };
      }

      await db.$transaction(async (tx) => {
        await tx.boothReservation.updateMany({
          where: { orderId: order.id, status: { in: ['HELD', 'CONFIRMED'] } },
          data: { status: 'CANCELLED', releasedAt: new Date() },
        });
        for (const item of order.items) {
          if (item.kind === 'TICKET' && item.ticketId) {
            await tx.$executeRaw`
              UPDATE "TicketCategory" SET "sold" = GREATEST(0, "sold" - ${item.quantity})
               WHERE "id" = ${item.ticketId}`;
          }
        }
        await tx.order.update({
          where: { id: order.id },
          data: {
            status: 'CANCELLED',
            cancelledAt: new Date(),
            expiresAt: null,
            notes: reason.slice(0, 500),
          },
        });
      });

      await audit(db, {
        action: 'order.cancel',
        entity: 'Order',
        entityId: order.id,
        staffId: context.staffId,
        actorLabel: context.actorLabel,
        ipAddress: context.ip,
        before: { status: order.status },
        after: { status: 'CANCELLED', reason },
      });

      revalidatePath(`/admin/orders/${order.reference}`);
      revalidatePath('/admin');
      return { ok: true, message: `${order.reference} cancelled and its booth released.` };
    });
  } catch (error) {
    return failed(error);
  }
}

/**
 * Raises a refund.
 *
 * The provider is asked to do it; what comes back is recorded truthfully,
 * including "we could not". Hubtel and bank transfers return FAILED with an
 * explanation, because those refunds are made elsewhere, and pretending
 * otherwise would leave the organisers thinking money had gone back when it
 * had not.
 */
export async function refundOrder(
  orderId: string,
  amountMajor: number,
  reason: string,
): Promise<ActionResult> {
  try {
    return await withAudit('refunds.request', async (context) => {
      const db = getPrisma();
      const order = await db.order.findUniqueOrThrow({
        where: { id: orderId },
        include: { payments: { where: { status: 'SUCCEEDED' }, orderBy: { createdAt: 'desc' } } },
      });
      if (order.status !== 'PAID') return { ok: false, message: 'Only a paid order can be refunded.' };

      const amountMinor = Math.round(amountMajor * 100);
      const refundable = order.amountPaidMinor - order.amountRefundedMinor;
      if (amountMinor <= 0 || amountMinor > refundable) {
        return { ok: false, message: `The refundable amount is ${refundable / 100} ${order.currency}.` };
      }

      const payment = order.payments[0];
      if (!payment) return { ok: false, message: 'This order has no successful payment to refund.' };

      const refund = await db.refund.create({
        data: {
          orderId: order.id,
          paymentId: payment.id,
          status: 'REQUESTED',
          currency: order.currency,
          amountMinor,
          reason: reason.slice(0, 500) || 'Not given',
          requestedByStaffId: context.staffId,
        },
      });

      const provider = providerByName(payment.provider);
      const result = await provider
        .refund({
          providerReference: payment.providerReference,
          amountMinor,
          currency: order.currency,
          reason,
        })
        .catch((error: unknown) => ({
          providerReference: null,
          status: 'FAILED' as const,
          failureReason: error instanceof Error ? error.message : 'The provider could not be reached.',
        }));

      await db.refund.update({
        where: { id: refund.id },
        data: {
          status: result.status,
          providerReference: result.providerReference,
          completedAt: result.status === 'COMPLETED' ? new Date() : null,
        },
      });

      if (result.status === 'COMPLETED') {
        const totalRefunded = order.amountRefundedMinor + amountMinor;
        await db.order.update({
          where: { id: order.id },
          data: {
            amountRefundedMinor: totalRefunded,
            status: totalRefunded >= order.amountPaidMinor ? 'REFUNDED' : 'PAID',
          },
        });
        // A refunded booth goes back on sale and its credentials stop working.
        await db.boothReservation.updateMany({
          where: { orderId: order.id, status: 'CONFIRMED' },
          data: { status: 'CANCELLED', releasedAt: new Date() },
        });
        await db.credential.updateMany({ where: { orderId: order.id }, data: { revokedAt: new Date() } });
      }

      await audit(db, {
        action: 'order.refund',
        entity: 'Order',
        entityId: order.id,
        staffId: context.staffId,
        actorLabel: context.actorLabel,
        ipAddress: context.ip,
        after: { amountMinor, status: result.status, reason },
      });

      revalidatePath(`/admin/orders/${order.reference}`);
      revalidatePath('/admin');

      if (result.status === 'FAILED') {
        return { ok: false, message: result.failureReason ?? 'The refund could not be completed.' };
      }
      return {
        ok: true,
        message:
          result.status === 'COMPLETED'
            ? 'Refund completed. The booth is released and the credentials are revoked.'
            : 'Refund requested with the provider.',
      };
    });
  } catch (error) {
    return failed(error);
  }
}

export async function sweepExpired(): Promise<ActionResult> {
  try {
    return await withAudit('orders.cancel', async (context) => {
      const result = await releaseExpired();
      const db = getPrisma();
      await audit(db, {
        action: 'orders.sweep',
        entity: 'Order',
        staffId: context.staffId,
        actorLabel: context.actorLabel,
        ipAddress: context.ip,
        after: result,
      });
      revalidatePath('/admin/orders');
      revalidatePath('/admin');
      return {
        ok: true,
        message: `${result.ordersExpired} orders expired, ${result.reservationsReleased} holds released.`,
      };
    });
  } catch (error) {
    return failed(error);
  }
}
