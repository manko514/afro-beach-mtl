/**
 * The release guard.
 *
 * The brief is explicit: do not invent commercial information. So the data
 * model carries an approval flag on everything commercial, the seed loads the
 * figures from the reference mock-up as PROVISIONAL, and this function refuses
 * to let the site take real money until a human has signed each one off.
 *
 * It returns blockers rather than throwing, because the admin dashboard shows
 * them as a checklist and the startup guard logs them. Only the switch to LIVE
 * sales is actually gated.
 */
import type { DbClient } from './db/client';

export type Blocker = {
  area: 'packages' | 'tickets' | 'booths' | 'policies' | 'faq' | 'media' | 'payments' | 'upgrades';
  label: string;
  detail: string;
  /// A blocker stops LIVE sales. A warning does not.
  severity: 'blocker' | 'warning';
};

export async function collectReleaseBlockers(db: DbClient, eventId: string): Promise<Blocker[]> {
  const blockers: Blocker[] = [];

  const [packages, tickets, booths, policies, faqs, assets, upgrades, instructions] = await Promise.all([
    db.boothPackage.findMany({ where: { eventId, isPublished: true } }),
    db.ticketCategory.findMany({ where: { eventId, isPublished: true } }),
    db.booth.findMany({ where: { eventId } }),
    db.policy.findMany({ where: { eventId } }),
    db.faqEntry.findMany({ where: { eventId, isPublished: true } }),
    db.mediaAsset.findMany({}),
    db.packageUpgrade.findMany({ where: { isActive: true, package: { eventId } } }),
    db.paymentInstruction.findMany({ where: { eventId, isActive: true } }),
  ]);

  for (const pkg of packages) {
    if (pkg.approval !== 'APPROVED') {
      blockers.push({
        area: 'packages',
        label: `${pkg.name} pricing is provisional`,
        detail:
          'Prices, guest capacity and bottle counts came from the reference mock-up, not from the signed package schedule. Confirm each field, then approve the package.',
        severity: 'blocker',
      });
    }
  }

  for (const ticket of tickets) {
    if (ticket.priceGhsMinor === null || ticket.priceUsdMinor === null) {
      blockers.push({
        area: 'tickets',
        label: `${ticket.name} has no price`,
        detail: 'The category is published but cannot be sold until an approved price is entered.',
        severity: 'blocker',
      });
    } else if (ticket.approval !== 'APPROVED') {
      blockers.push({
        area: 'tickets',
        label: `${ticket.name} pricing is provisional`,
        detail: 'Confirm the price against the approved schedule, then approve the category.',
        severity: 'blocker',
      });
    }
  }

  const provisionalBooths = booths.filter((booth) => booth.approval !== 'APPROVED').length;
  if (provisionalBooths > 0) {
    // The positions themselves came off the venue's own drawing and were checked
    // against it. What is unconfirmed is commercial: which package each one
    // belongs to, what it seats, and which are step-free.
    blockers.push({
      area: 'booths',
      label: `${provisionalBooths} of ${booths.length} positions are not yet allocated`,
      detail:
        'The positions match the venue’s floor plan. What is still unconfirmed is which package each one belongs to, how many guests it seats, and which are step-free. Confirm those, then approve them.',
      severity: 'blocker',
    });
  }

  const unaccessible = booths.length > 0 && booths.every((booth) => !booth.isAccessible);
  if (unaccessible) {
    blockers.push({
      area: 'booths',
      label: 'No position is marked as step-free',
      detail:
        'The plan shows a level change at the cabana deck. Mark the positions a wheelchair user can reach, so the seating map can say so.',
      severity: 'warning',
    });
  }

  for (const policy of policies) {
    if (policy.approval !== 'APPROVED') {
      blockers.push({
        area: 'policies',
        label: `${policy.title} is a draft`,
        detail: 'Published policies must be approved by the organisers before they bind a customer.',
        severity: 'blocker',
      });
    }
  }

  const provisionalFaqs = faqs.filter((faq) => faq.approval !== 'APPROVED').length;
  if (provisionalFaqs > 0) {
    blockers.push({
      area: 'faq',
      label: `${provisionalFaqs} FAQ answers are unapproved`,
      detail: 'FAQ answers state policy. Have the organisers confirm them.',
      severity: 'warning',
    });
  }

  const missingMedia = assets.filter((asset) => asset.status !== 'APPROVED');
  if (missingMedia.length > 0) {
    blockers.push({
      area: 'media',
      label: `${missingMedia.length} of ${assets.length} images are not cleared`,
      detail:
        'The site shows a labelled placeholder wherever a licensed photograph is missing. See the asset register for what is needed.',
      severity: 'warning',
    });
  }

  // Nothing matters more than this list being right. The site tells a customer
  // which number to send money to; if it is wrong, the money is gone and it was
  // this application that told them where to send it.
  for (const instruction of instructions) {
    if (instruction.approval !== 'APPROVED') {
      blockers.push({
        area: 'payments',
        label: `"${instruction.label}" instructions are unconfirmed`,
        detail:
          'The dial string, menu options, merchant number or payment link are placeholders. Check every digit against the organisers’ own account, then approve them.',
        severity: 'blocker',
      });
    } else if (instruction.steps.some((step) => /TO BE CONFIRMED/i.test(step))) {
      blockers.push({
        area: 'payments',
        label: `"${instruction.label}" still contains placeholder text`,
        detail: 'A step still reads "TO BE CONFIRMED". Replace it before anyone is asked to pay.',
        severity: 'blocker',
      });
    } else if (instruction.method === 'CARD' && !instruction.externalUrl) {
      blockers.push({
        area: 'payments',
        label: 'The card payment link is missing',
        detail: 'Customers are told to pay on VeeTickets but there is no link to send them to.',
        severity: 'blocker',
      });
    }
  }

  if (instructions.length === 0) {
    blockers.push({
      area: 'payments',
      label: 'No payment method is offered',
      detail: 'Customers can place an order but will not be told how to pay for it.',
      severity: 'blocker',
    });
  }

  for (const upgrade of upgrades) {
    if (upgrade.approval !== 'APPROVED') {
      blockers.push({
        area: 'upgrades',
        label: `Upgrade "${upgrade.name}" is provisional`,
        detail: 'Confirm the price before offering it at checkout.',
        severity: 'blocker',
      });
    }
  }

  return blockers;
}

/** True when the event may be switched to LIVE sales. */
export function mayGoLive(blockers: Blocker[]): boolean {
  return blockers.every((blocker) => blocker.severity !== 'blocker');
}
