import type { StaffRole } from '@prisma/client';

/**
 * The rules about who may change whose account.
 *
 * Pulled out of the server actions as a plain function so they can be tested
 * exhaustively without pretending to be a browser. The actions load the facts;
 * this decides.
 *
 * Everything here exists to prevent one of two outcomes: an administrator
 * locking themselves out by accident, or the system being left with nobody who
 * can administer it. The second is the serious one — there is no password-reset
 * email and no support desk, so an event platform with no working super
 * administrator at eleven o'clock on Christmas Eve stays that way.
 */

export type AccountChange =
  | { kind: 'deactivate' }
  | { kind: 'changeRole'; to: StaffRole }
  | { kind: 'delete'; hasBeenUsed: boolean };

export type AccountChangeContext = {
  actorId: string;
  targetId: string;
  targetRole: StaffRole;
  /** Active super administrators other than the target. */
  otherActiveSuperAdmins: number;
};

/** The reason this change is refused, or null if it is allowed. */
export function refuseAccountChange(
  context: AccountChangeContext,
  change: AccountChange,
): string | null {
  const isSelf = context.actorId === context.targetId;
  const lastSuperAdmin = context.targetRole === 'SUPER_ADMIN' && context.otherActiveSuperAdmins === 0;

  switch (change.kind) {
    case 'deactivate':
      if (isSelf) return 'You cannot deactivate your own account.';
      if (lastSuperAdmin) {
        return 'This is the last active super administrator. Promote someone else first.';
      }
      return null;

    case 'changeRole':
      // Self-promotion and self-demotion are both refused: the first is an
      // obvious hole, the second is how the last administrator demotes
      // themselves to door staff and cannot undo it.
      if (isSelf) return 'You cannot change your own role. Ask another administrator.';
      if (lastSuperAdmin && change.to !== 'SUPER_ADMIN') {
        return 'This is the last super administrator. Promote someone else first.';
      }
      return null;

    case 'delete':
      if (isSelf) return 'You cannot delete your own account.';
      if (change.hasBeenUsed) {
        return 'This account has been used, so it cannot be deleted — its name is attached to records that must keep making sense. Deactivate it instead.';
      }
      if (lastSuperAdmin) {
        return 'This is the last active super administrator. Promote someone else first.';
      }
      return null;
  }
}
