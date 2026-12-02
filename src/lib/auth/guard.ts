import { redirect } from 'next/navigation';
import type { PartnerAccount, Session, StaffAccount } from '@prisma/client';
import { currentPartner, currentStaff } from './session';
import { can, type Permission } from './rbac';

/**
 * The server-side gate.
 *
 * Every admin page and every mutating action calls one of these first. The
 * navigation hides what a role cannot do, but that is a courtesy; this is the
 * control. A member of door staff who types /admin/orders into the address bar
 * is redirected, not shown the page with the buttons greyed out.
 */

export class ForbiddenError extends Error {
  readonly status = 403;
}

export async function requireStaff(permission?: Permission): Promise<{
  session: Session;
  staff: StaffAccount;
}> {
  const principal = await currentStaff();
  if (!principal) redirect('/admin/login');
  if (permission && !can(principal.staff.role, permission)) {
    redirect('/admin?denied=' + encodeURIComponent(permission));
  }
  return principal;
}

/** For server actions, where a redirect mid-mutation would be misleading. */
export async function requireStaffStrict(permission: Permission): Promise<{
  session: Session;
  staff: StaffAccount;
}> {
  const principal = await currentStaff();
  if (!principal) throw new ForbiddenError('You are not signed in.');
  if (!can(principal.staff.role, permission)) {
    throw new ForbiddenError(`Your role may not ${permission.replace('.', ' ')}.`);
  }
  return principal;
}

export async function requirePartner(): Promise<{ session: Session; partner: PartnerAccount }> {
  const principal = await currentPartner();
  if (!principal) redirect('/partner/login');
  return principal;
}
