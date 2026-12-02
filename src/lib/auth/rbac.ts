import type { StaffRole } from '@prisma/client';

/**
 * What each role may do.
 *
 * Permissions are checked on the server, in the route handler, every time.
 * The admin UI hides what a role cannot do, but hiding a button is decoration,
 * not access control.
 */
export const PERMISSIONS = [
  'dashboard.view',
  'orders.view',
  'orders.create',
  'orders.cancel',
  'payments.record',
  'refunds.request',
  'refunds.approve',
  'packages.manage',
  'booths.manage',
  'tickets.manage',
  'promos.manage',
  'content.manage',
  'media.manage',
  'staff.manage',
  'partners.manage',
  'audit.view',
  'checkin.scan',
  'checkin.override',
  'settings.manage',
  'salesmode.manage',
] as const;

export type Permission = (typeof PERMISSIONS)[number];

const ROLE_PERMISSIONS: Record<StaffRole, Permission[]> = {
  SUPER_ADMIN: [...PERMISSIONS],
  ADMIN: [
    'dashboard.view', 'orders.view', 'orders.create', 'orders.cancel', 'payments.record',
    'refunds.request', 'packages.manage', 'booths.manage', 'tickets.manage', 'promos.manage',
    'content.manage', 'media.manage', 'audit.view', 'checkin.scan', 'checkin.override',
  ],
  FINANCE: [
    'dashboard.view', 'orders.view', 'payments.record', 'refunds.request', 'refunds.approve', 'audit.view',
  ],
  CONTENT_EDITOR: ['dashboard.view', 'content.manage', 'media.manage'],
  DOOR_SUPERVISOR: ['checkin.scan', 'checkin.override', 'orders.view'],
  DOOR_STAFF: ['checkin.scan'],
};

export function permissionsFor(role: StaffRole): readonly Permission[] {
  return ROLE_PERMISSIONS[role];
}

export function can(role: StaffRole, permission: Permission): boolean {
  return ROLE_PERMISSIONS[role].includes(permission);
}

/** Roles that must carry a second factor before they see anything. */
export function requiresMfa(role: StaffRole): boolean {
  return role !== 'DOOR_STAFF';
}
