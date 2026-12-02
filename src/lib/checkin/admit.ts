import { Prisma, type StaffRole } from '@prisma/client';
import { getPrisma } from '@/lib/db/client';
import { can } from '@/lib/auth/rbac';
import { hashCredentialToken } from '@/lib/orders/credentials';

/**
 * The admission decision.
 *
 * Kept out of the route handler so it can be tested against a real database
 * without pretending to be a browser. The handler does authentication and rate
 * limiting; everything that decides whether someone gets in is here.
 */

export type AdmitInput = {
  token?: string;
  shortCode?: string;
  guests: number;
  deviceLabel?: string;
  scannedAt?: Date;
  clientEventId?: string;
  overrideReason?: string;
};

export type AdmitOutcome = {
  result: 'ADMITTED' | 'SUPERVISOR_OVERRIDE' | 'DUPLICATE_BLOCKED' | 'OVER_ALLOWANCE_BLOCKED' | 'INVALID';
  message: string;
  label?: string;
  boothCode?: string | null;
  guestsAdmitted?: number;
  remaining?: number;
  maxAdmissions?: number;
  orderReference?: string;
  canOverride?: boolean;
  replayed?: boolean;
};

export async function admit(
  staff: { id: string; role: StaffRole },
  input: AdmitInput,
  eventSlug: string,
): Promise<AdmitOutcome> {
  const db = getPrisma();
  const scannedAt = input.scannedAt ?? new Date();

  if (!input.token && !input.shortCode) {
    return { result: 'INVALID', message: 'Scan a code or type a short code.' };
  }

  // Replay of an already-synced scan: give back what we decided then. This is
  // what makes the offline queue safe to retry.
  if (input.clientEventId) {
    const existing = await db.checkIn.findUnique({
      where: { clientEventId: input.clientEventId },
      include: { credential: true },
    });
    if (existing) {
      return {
        result: existing.result,
        replayed: true,
        label: existing.credential.label,
        guestsAdmitted: existing.guestsAdmitted,
        message: 'Already recorded.',
      };
    }
  }

  const credential = input.token
    ? await db.credential.findUnique({
        where: { tokenHash: hashCredentialToken(input.token) },
        include: { order: { include: { event: true } } },
      })
    : await db.credential.findUnique({
        where: { shortCode: input.shortCode!.toUpperCase() },
        include: { order: { include: { event: true } } },
      });

  const record = async (result: AdmitOutcome['result'], guests: number, credentialId: string) => {
    await db.checkIn.create({
      data: {
        credentialId,
        result,
        guestsAdmitted: guests,
        staffId: staff.id,
        supervisorId: result === 'SUPERVISOR_OVERRIDE' ? staff.id : null,
        overrideReason: input.overrideReason ?? null,
        clientEventId: input.clientEventId ?? null,
        deviceLabel: input.deviceLabel ?? null,
        scannedAt,
      },
    });
  };

  if (!credential) {
    return {
      result: 'INVALID',
      message: 'This credential is not recognised. Check the code, or look the order up by reference.',
    };
  }

  const reject = async (message: string): Promise<AdmitOutcome> => {
    await record('INVALID', 0, credential.id);
    return { result: 'INVALID', label: credential.label, message };
  };

  if (credential.revokedAt) {
    return reject('This credential has been revoked — the order was refunded or cancelled.');
  }
  if (credential.order.status !== 'PAID') {
    return reject(
      `Order ${credential.order.reference} is ${credential.order.status.replace('_', ' ').toLowerCase()}, not paid.`,
    );
  }
  // A sandbox credential must never open a real door.
  if (credential.order.salesMode === 'SANDBOX' && credential.order.event.salesMode === 'LIVE') {
    return reject('This is a test credential and is not valid for entry.');
  }
  if (credential.order.event.slug !== eventSlug) {
    return reject('This credential is for another event.');
  }

  const remaining = credential.maxAdmissions - credential.usedAdmissions;
  const mayOverride = can(staff.role, 'checkin.override');
  const overriding = Boolean(input.overrideReason) && mayOverride;

  if (remaining <= 0 && !overriding) {
    await record('DUPLICATE_BLOCKED', 0, credential.id);
    return {
      result: 'DUPLICATE_BLOCKED',
      label: credential.label,
      message: `All ${credential.maxAdmissions} admissions on this credential have been used. A supervisor can override.`,
      canOverride: mayOverride,
      remaining: 0,
      maxAdmissions: credential.maxAdmissions,
    };
  }

  if (input.guests > remaining && !overriding) {
    await record('OVER_ALLOWANCE_BLOCKED', 0, credential.id);
    return {
      result: 'OVER_ALLOWANCE_BLOCKED',
      label: credential.label,
      message: `Only ${remaining} of ${credential.maxAdmissions} admissions are left on this credential.`,
      canOverride: mayOverride,
      remaining,
      maxAdmissions: credential.maxAdmissions,
    };
  }

  const beyondAllowance = input.guests > remaining;
  const admitted = input.guests;

  try {
    if (!beyondAllowance) {
      // The conditional update is what stops two doors admitting the same party
      // at the same moment; the CHECK constraint behind it stops the counter
      // going past the allowance however we got here.
      const claimed = await db.$executeRaw`
        UPDATE "Credential"
           SET "usedAdmissions" = "usedAdmissions" + ${admitted}
         WHERE "id" = ${credential.id}
           AND "usedAdmissions" + ${admitted} <= "maxAdmissions"`;
      if (claimed !== 1) {
        await record('OVER_ALLOWANCE_BLOCKED', 0, credential.id);
        return {
          result: 'OVER_ALLOWANCE_BLOCKED',
          label: credential.label,
          message: 'Another door admitted this party a moment ago. Check with your supervisor.',
          canOverride: mayOverride,
        };
      }
    }
    await record(beyondAllowance ? 'SUPERVISOR_OVERRIDE' : 'ADMITTED', admitted, credential.id);
  } catch (error) {
    // A replayed sync that raced itself lands here on the clientEventId unique
    // index; the party was admitted, so say so rather than failing.
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      return {
        result: 'ADMITTED',
        label: credential.label,
        replayed: true,
        guestsAdmitted: admitted,
        message: 'Already recorded.',
      };
    }
    throw error;
  }

  const used = beyondAllowance ? credential.usedAdmissions : credential.usedAdmissions + admitted;

  return {
    result: beyondAllowance ? 'SUPERVISOR_OVERRIDE' : 'ADMITTED',
    label: credential.label,
    boothCode: credential.boothCode,
    guestsAdmitted: admitted,
    remaining: Math.max(0, credential.maxAdmissions - used),
    maxAdmissions: credential.maxAdmissions,
    orderReference: credential.order.reference,
    message: beyondAllowance
      ? 'Admitted on a supervisor override. The reason has been recorded.'
      : `Admitted ${admitted}.`,
  };
}
