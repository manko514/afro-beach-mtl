'use server';

import { randomBytes } from 'node:crypto';
import { revalidatePath } from 'next/cache';
import { headers } from 'next/headers';
import type { PartnerOrganisation, StaffRole } from '@prisma/client';
import { getPrisma } from '@/lib/db/client';
import { requireStaffStrict } from '@/lib/auth/guard';
import { currentStaff } from '@/lib/auth/session';
import { hashPassword, verifyPassword } from '@/lib/auth/password';
import { audit, clientIp } from '@/lib/security/audit';
import { refuseAccountChange } from '@/lib/auth/account-rules';
import type { ActionResult } from '../actions';

/**
 * Who can get in.
 *
 * Two rules run through everything here, and they are the reason this is not
 * just a form over a table:
 *
 *  1. **Nobody can lock everybody out.** You cannot deactivate yourself, change
 *     your own role, or remove the last active super administrator. An event
 *     platform whose only administrator account has been switched off at
 *     eleven o'clock on Christmas Eve is not a recoverable situation.
 *  2. **A password exists in plain text exactly once**, on the screen of the
 *     person who created it. It is never audited, never logged, never stored,
 *     and never retrievable — a reset issues a new one rather than revealing
 *     the old.
 */

const ROLES: StaffRole[] = [
  'SUPER_ADMIN',
  'ADMIN',
  'FINANCE',
  'CONTENT_EDITOR',
  'DOOR_SUPERVISOR',
  'DOOR_STAFF',
];

const ORGANISATIONS: PartnerOrganisation[] = ['AFRO_BEACH_MTL', 'STEELBULL_SYNERGY'];

/** 16 base64url characters — comfortably past the 12-character minimum. */
function newPassword(): string {
  return randomBytes(12).toString('base64url');
}

function failed(error: unknown): ActionResult {
  return { ok: false, message: error instanceof Error ? error.message : 'That did not work.' };
}

function readEmail(formData: FormData): string {
  return String(formData.get('email') ?? '').trim().toLowerCase();
}

/** How many active super administrators there are besides this one. */
async function otherActiveSuperAdmins(staffId: string): Promise<number> {
  const db = getPrisma();
  return db.staffAccount.count({
    where: { role: 'SUPER_ADMIN', isActive: true, id: { not: staffId } },
  });
}

// ------------------------------------------------------------------ staff

export async function createStaffAccount(formData: FormData): Promise<ActionResult> {
  try {
    const { staff } = await requireStaffStrict('staff.manage');
    const ip = clientIp(await headers());

    const email = readEmail(formData);
    const fullName = String(formData.get('fullName') ?? '').trim();
    const role = String(formData.get('role') ?? '') as StaffRole;

    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return { ok: false, message: 'Enter a valid email address.' };
    if (fullName.length < 2) return { ok: false, message: 'Enter the person’s name.' };
    if (!ROLES.includes(role)) return { ok: false, message: 'Choose a role.' };

    const db = getPrisma();
    if (await db.staffAccount.findUnique({ where: { email } })) {
      return { ok: false, message: 'There is already a staff account with that email address.' };
    }

    const password = newPassword();
    const created = await db.staffAccount.create({
      data: { email, fullName, role, passwordHash: await hashPassword(password) },
    });

    await audit(db, {
      action: 'staff.create',
      entity: 'StaffAccount',
      entityId: created.id,
      staffId: staff.id,
      actorLabel: staff.email,
      ipAddress: ip,
      // The password is deliberately absent.
      after: { email: created.email, fullName: created.fullName, role: created.role },
    });

    revalidatePath('/admin/people');
    return {
      ok: true,
      message: `${created.fullName} can now sign in as ${created.email}. Give them this password — it is shown once and cannot be retrieved. They will set up an authenticator on their first sign-in.`,
      secret: password,
    };
  } catch (error) {
    return failed(error);
  }
}

/**
 * Correcting a person's name or email address.
 *
 * The email is what they type to sign in, so changing it changes their
 * credentials — it is audited with the old value, and the new one has to be
 * free. The name is only ever displayed, but it appears beside their actions in
 * the audit log, so a wrong one makes the record harder to read later.
 *
 * Sessions are deliberately left alone: the session is keyed on a token, not an
 * address, and signing somebody out because a typo in their surname was fixed
 * would be a surprise with no benefit.
 */
export async function updateStaffDetails(formData: FormData): Promise<ActionResult> {
  try {
    const { staff } = await requireStaffStrict('staff.manage');
    const ip = clientIp(await headers());

    const staffId = String(formData.get('id') ?? '');
    const fullName = String(formData.get('fullName') ?? '').trim();
    const email = readEmail(formData);

    if (!staffId) return { ok: false, message: 'Missing account.' };
    if (fullName.length < 2) return { ok: false, message: 'Enter the person’s name.' };
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
      return { ok: false, message: 'Enter a valid email address.' };
    }

    const db = getPrisma();
    const target = await db.staffAccount.findUniqueOrThrow({ where: { id: staffId } });

    if (email !== target.email) {
      const clash = await db.staffAccount.findUnique({ where: { email } });
      if (clash) return { ok: false, message: 'Another staff account already uses that email address.' };
    }

    if (fullName === target.fullName && email === target.email) {
      return { ok: true, message: 'Nothing changed.' };
    }

    const after = await db.staffAccount.update({
      where: { id: staffId },
      data: { fullName, email },
    });

    await audit(db, {
      action: 'staff.details',
      entity: 'StaffAccount',
      entityId: staffId,
      staffId: staff.id,
      actorLabel: staff.email,
      ipAddress: ip,
      before: { fullName: target.fullName, email: target.email },
      after: { fullName: after.fullName, email: after.email },
    });

    revalidatePath('/admin/people');
    return {
      ok: true,
      message:
        email !== target.email
          ? `Saved. ${after.fullName} now signs in as ${after.email} — tell them.`
          : `Saved.`,
    };
  } catch (error) {
    return failed(error);
  }
}

export async function updatePartnerDetails(formData: FormData): Promise<ActionResult> {
  try {
    const { staff } = await requireStaffStrict('partners.manage');
    const ip = clientIp(await headers());

    const partnerId = String(formData.get('id') ?? '');
    const fullName = String(formData.get('fullName') ?? '').trim();
    const email = readEmail(formData);
    const organisation = String(formData.get('organisation') ?? '') as PartnerOrganisation;

    if (!partnerId) return { ok: false, message: 'Missing account.' };
    if (fullName.length < 2) return { ok: false, message: 'Enter the person’s name.' };
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
      return { ok: false, message: 'Enter a valid email address.' };
    }
    if (!ORGANISATIONS.includes(organisation)) return { ok: false, message: 'Choose an organisation.' };

    const db = getPrisma();
    const target = await db.partnerAccount.findUniqueOrThrow({ where: { id: partnerId } });

    if (email !== target.email) {
      const clash = await db.partnerAccount.findUnique({ where: { email } });
      if (clash) return { ok: false, message: 'Another partner account already uses that email address.' };
    }

    const after = await db.partnerAccount.update({
      where: { id: partnerId },
      data: { fullName, email, organisation },
    });

    await audit(db, {
      action: 'partner.details',
      entity: 'PartnerAccount',
      entityId: partnerId,
      staffId: staff.id,
      actorLabel: staff.email,
      ipAddress: ip,
      before: { fullName: target.fullName, email: target.email, organisation: target.organisation },
      after: { fullName: after.fullName, email: after.email, organisation: after.organisation },
    });

    revalidatePath('/admin/people');
    return {
      ok: true,
      message:
        email !== target.email
          ? `Saved. ${after.fullName} now signs in as ${after.email} — tell them.`
          : 'Saved.',
    };
  } catch (error) {
    return failed(error);
  }
}

export async function setStaffActive(staffId: string, isActive: boolean): Promise<ActionResult> {
  try {
    const { staff } = await requireStaffStrict('staff.manage');
    const ip = clientIp(await headers());

    const db = getPrisma();
    const target = await db.staffAccount.findUniqueOrThrow({ where: { id: staffId } });

    if (!isActive) {
      const refusal = refuseAccountChange(
        {
          actorId: staff.id,
          targetId: staffId,
          targetRole: target.role,
          otherActiveSuperAdmins: await otherActiveSuperAdmins(staffId),
        },
        { kind: 'deactivate' },
      );
      if (refusal) return { ok: false, message: refusal };
    }

    await db.staffAccount.update({ where: { id: staffId }, data: { isActive } });
    // Switching an account off has to end its sessions, or the person stays
    // signed in until the cookie expires — which is not what "off" means.
    if (!isActive) {
      await db.session.updateMany({ where: { staffId }, data: { revokedAt: new Date() } });
    }

    await audit(db, {
      action: 'staff.active',
      entity: 'StaffAccount',
      entityId: staffId,
      staffId: staff.id,
      actorLabel: staff.email,
      ipAddress: ip,
      before: { isActive: target.isActive },
      after: { isActive },
    });

    revalidatePath('/admin/people');
    return {
      ok: true,
      message: `${target.fullName} is ${isActive ? 'active again' : 'deactivated and signed out'}.`,
    };
  } catch (error) {
    return failed(error);
  }
}

export async function setStaffRole(staffId: string, role: StaffRole): Promise<ActionResult> {
  try {
    const { staff } = await requireStaffStrict('staff.manage');
    const ip = clientIp(await headers());

    if (!ROLES.includes(role)) return { ok: false, message: 'Unknown role.' };

    const db = getPrisma();
    const target = await db.staffAccount.findUniqueOrThrow({ where: { id: staffId } });

    const refusal = refuseAccountChange(
      {
        actorId: staff.id,
        targetId: staffId,
        targetRole: target.role,
        otherActiveSuperAdmins: await otherActiveSuperAdmins(staffId),
      },
      { kind: 'changeRole', to: role },
    );
    if (refusal) return { ok: false, message: refusal };

    await db.staffAccount.update({ where: { id: staffId }, data: { role } });
    // The new role takes effect on the next request, not the next sign-in.
    await db.session.updateMany({ where: { staffId }, data: { revokedAt: new Date() } });

    await audit(db, {
      action: 'staff.role',
      entity: 'StaffAccount',
      entityId: staffId,
      staffId: staff.id,
      actorLabel: staff.email,
      ipAddress: ip,
      before: { role: target.role },
      after: { role },
    });

    revalidatePath('/admin/people');
    return { ok: true, message: `${target.fullName} is now ${role.replace('_', ' ').toLowerCase()}.` };
  } catch (error) {
    return failed(error);
  }
}

export async function resetStaffPassword(staffId: string): Promise<ActionResult> {
  try {
    const { staff } = await requireStaffStrict('staff.manage');
    const ip = clientIp(await headers());

    const db = getPrisma();
    const target = await db.staffAccount.findUniqueOrThrow({ where: { id: staffId } });
    const password = newPassword();

    await db.staffAccount.update({
      where: { id: staffId },
      data: { passwordHash: await hashPassword(password), failedAttempts: 0, lockedUntil: null },
    });
    await db.session.updateMany({ where: { staffId }, data: { revokedAt: new Date() } });

    await audit(db, {
      action: 'staff.passwordReset',
      entity: 'StaffAccount',
      entityId: staffId,
      staffId: staff.id,
      actorLabel: staff.email,
      ipAddress: ip,
      after: { email: target.email },
    });

    revalidatePath('/admin/people');
    return {
      ok: true,
      message: `New password for ${target.fullName}. Shown once. Their existing sessions have been ended.`,
      secret: password,
    };
  } catch (error) {
    return failed(error);
  }
}

/** For the person who has lost the phone their authenticator was on. */
export async function resetStaffMfa(staffId: string): Promise<ActionResult> {
  try {
    const { staff } = await requireStaffStrict('staff.manage');
    const ip = clientIp(await headers());

    const db = getPrisma();
    const target = await db.staffAccount.findUniqueOrThrow({ where: { id: staffId } });

    await db.staffAccount.update({
      where: { id: staffId },
      data: { totpSecret: null, totpEnrolledAt: null },
    });
    await db.session.updateMany({ where: { staffId }, data: { revokedAt: new Date() } });

    await audit(db, {
      action: 'staff.mfaReset',
      entity: 'StaffAccount',
      entityId: staffId,
      staffId: staff.id,
      actorLabel: staff.email,
      ipAddress: ip,
      after: { email: target.email },
    });

    revalidatePath('/admin/people');
    return {
      ok: true,
      message: `${target.fullName} will enrol a new authenticator on their next sign-in. Make sure it is really them asking.`,
    };
  } catch (error) {
    return failed(error);
  }
}

/**
 * Removes an account that was created by mistake.
 *
 * Only an account that has never been used: once someone has signed in, their
 * name is attached to audit entries and door scans, and deleting them would
 * leave a record saying an action was taken by nobody. Those are deactivated
 * instead.
 */
export async function deleteUnusedStaffAccount(staffId: string): Promise<ActionResult> {
  try {
    const { staff } = await requireStaffStrict('staff.manage');
    const ip = clientIp(await headers());

    const db = getPrisma();
    const target = await db.staffAccount.findUniqueOrThrow({
      where: { id: staffId },
      include: { _count: { select: { auditLogs: true, checkIns: true, ordersCreated: true } } },
    });

    const refusal = refuseAccountChange(
      {
        actorId: staff.id,
        targetId: staffId,
        targetRole: target.role,
        otherActiveSuperAdmins: await otherActiveSuperAdmins(staffId),
      },
      {
        kind: 'delete',
        hasBeenUsed:
          target.lastLoginAt !== null ||
          target._count.auditLogs > 0 ||
          target._count.checkIns > 0 ||
          target._count.ordersCreated > 0,
      },
    );
    if (refusal) return { ok: false, message: refusal };

    await db.staffAccount.delete({ where: { id: staffId } });

    await audit(db, {
      action: 'staff.delete',
      entity: 'StaffAccount',
      entityId: staffId,
      staffId: staff.id,
      actorLabel: staff.email,
      ipAddress: ip,
      before: { email: target.email, role: target.role },
    });

    revalidatePath('/admin/people');
    return { ok: true, message: `${target.email} removed.` };
  } catch (error) {
    return failed(error);
  }
}

// ------------------------------------------------------------------ partners

export async function createPartnerAccount(formData: FormData): Promise<ActionResult> {
  try {
    const { staff } = await requireStaffStrict('partners.manage');
    const ip = clientIp(await headers());

    const email = readEmail(formData);
    const fullName = String(formData.get('fullName') ?? '').trim();
    const organisation = String(formData.get('organisation') ?? '') as PartnerOrganisation;

    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return { ok: false, message: 'Enter a valid email address.' };
    if (fullName.length < 2) return { ok: false, message: 'Enter the person’s name.' };
    if (!ORGANISATIONS.includes(organisation)) return { ok: false, message: 'Choose an organisation.' };

    const db = getPrisma();
    if (await db.partnerAccount.findUnique({ where: { email } })) {
      return { ok: false, message: 'There is already a partner account with that email address.' };
    }

    const password = newPassword();
    const created = await db.partnerAccount.create({
      data: { email, fullName, organisation, passwordHash: await hashPassword(password) },
    });

    await audit(db, {
      action: 'partner.create',
      entity: 'PartnerAccount',
      entityId: created.id,
      staffId: staff.id,
      actorLabel: staff.email,
      ipAddress: ip,
      after: { email: created.email, organisation: created.organisation },
    });

    revalidatePath('/admin/people');
    return {
      ok: true,
      message: `${created.fullName} can sign in at /partner. Give them this password — it is shown once. An authenticator is required on every partner sign-in.`,
      secret: password,
    };
  } catch (error) {
    return failed(error);
  }
}

export async function setPartnerActive(partnerId: string, isActive: boolean): Promise<ActionResult> {
  try {
    const { staff } = await requireStaffStrict('partners.manage');
    const ip = clientIp(await headers());

    const db = getPrisma();
    const target = await db.partnerAccount.findUniqueOrThrow({ where: { id: partnerId } });

    await db.partnerAccount.update({ where: { id: partnerId }, data: { isActive } });
    if (!isActive) {
      await db.session.updateMany({ where: { partnerId }, data: { revokedAt: new Date() } });
    }

    await audit(db, {
      action: 'partner.active',
      entity: 'PartnerAccount',
      entityId: partnerId,
      staffId: staff.id,
      actorLabel: staff.email,
      ipAddress: ip,
      before: { isActive: target.isActive },
      after: { isActive },
    });

    revalidatePath('/admin/people');
    return {
      ok: true,
      message: `${target.fullName} is ${isActive ? 'active again' : 'deactivated and signed out'}.`,
    };
  } catch (error) {
    return failed(error);
  }
}

export async function resetPartnerCredentials(partnerId: string): Promise<ActionResult> {
  try {
    const { staff } = await requireStaffStrict('partners.manage');
    const ip = clientIp(await headers());

    const db = getPrisma();
    const target = await db.partnerAccount.findUniqueOrThrow({ where: { id: partnerId } });
    const password = newPassword();

    await db.partnerAccount.update({
      where: { id: partnerId },
      data: {
        passwordHash: await hashPassword(password),
        totpSecret: null,
        totpEnrolledAt: null,
        failedAttempts: 0,
        lockedUntil: null,
      },
    });
    await db.session.updateMany({ where: { partnerId }, data: { revokedAt: new Date() } });

    await audit(db, {
      action: 'partner.passwordReset',
      entity: 'PartnerAccount',
      entityId: partnerId,
      staffId: staff.id,
      actorLabel: staff.email,
      ipAddress: ip,
      after: { email: target.email },
    });

    revalidatePath('/admin/people');
    return {
      ok: true,
      message: `New password for ${target.fullName}, and their authenticator is cleared. Shown once.`,
      secret: password,
    };
  } catch (error) {
    return failed(error);
  }
}

// ------------------------------------------------------------------ your own account

/**
 * Changing your own password.
 *
 * Needs the current one, so a borrowed unlocked laptop cannot be used to lock
 * the owner out of their own account. Deliberately available to every signed-in
 * member of staff rather than gated on a permission: being handed a generated
 * password and having no way to replace it is how generated passwords end up
 * written on the back of a lanyard.
 */
export async function changeOwnPassword(formData: FormData): Promise<ActionResult> {
  try {
    const principal = await currentStaff();
    if (!principal) return { ok: false, message: 'Sign in again.' };

    const current = String(formData.get('currentPassword') ?? '');
    const next = String(formData.get('newPassword') ?? '');
    const confirm = String(formData.get('confirmPassword') ?? '');

    if (next !== confirm) return { ok: false, message: 'The two new passwords do not match.' };
    if (next.length < 12) return { ok: false, message: 'A password must be at least 12 characters long.' };
    if (next === current) return { ok: false, message: 'The new password is the same as the old one.' };

    if (!(await verifyPassword(current, principal.staff.passwordHash))) {
      return { ok: false, message: 'Your current password is not correct.' };
    }

    const db = getPrisma();
    await db.staffAccount.update({
      where: { id: principal.staff.id },
      data: { passwordHash: await hashPassword(next) },
    });
    // Every other session ends; this one continues.
    await db.session.updateMany({
      where: { staffId: principal.staff.id, id: { not: principal.session.id } },
      data: { revokedAt: new Date() },
    });

    await audit(db, {
      action: 'staff.passwordChanged',
      entity: 'StaffAccount',
      entityId: principal.staff.id,
      staffId: principal.staff.id,
      actorLabel: principal.staff.email,
      ipAddress: clientIp(await headers()),
    });

    return { ok: true, message: 'Password changed. Any other sessions you had open have been signed out.' };
  } catch (error) {
    return failed(error);
  }
}
