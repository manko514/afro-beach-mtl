import { describe, expect, it } from 'vitest';
import { refuseAccountChange, type AccountChangeContext } from '@/lib/auth/account-rules';

/**
 * Who may change whose account.
 *
 * The case that matters most is the last super administrator: there is no
 * password-reset email and no support desk behind this application, so an
 * account change that leaves nobody able to administer the system is not a
 * mistake anyone can undo.
 */

const ME = 'staff-me';
const THEM = 'staff-them';

function context(overrides: Partial<AccountChangeContext> = {}): AccountChangeContext {
  return {
    actorId: ME,
    targetId: THEM,
    targetRole: 'ADMIN',
    otherActiveSuperAdmins: 2,
    ...overrides,
  };
}

describe('deactivating', () => {
  it('allows deactivating somebody else', () => {
    expect(refuseAccountChange(context(), { kind: 'deactivate' })).toBeNull();
  });

  it('refuses deactivating yourself', () => {
    expect(refuseAccountChange(context({ targetId: ME }), { kind: 'deactivate' })).toMatch(
      /your own account/i,
    );
  });

  it('refuses deactivating the last active super administrator', () => {
    const refusal = refuseAccountChange(
      context({ targetRole: 'SUPER_ADMIN', otherActiveSuperAdmins: 0 }),
      { kind: 'deactivate' },
    );
    expect(refusal).toMatch(/last active super administrator/i);
  });

  it('allows deactivating a super administrator while another remains', () => {
    expect(
      refuseAccountChange(context({ targetRole: 'SUPER_ADMIN', otherActiveSuperAdmins: 1 }), {
        kind: 'deactivate',
      }),
    ).toBeNull();
  });

  it('does not treat a sole non-super-admin as irreplaceable', () => {
    // Being the only person with a role is only dangerous for SUPER_ADMIN.
    expect(
      refuseAccountChange(context({ targetRole: 'FINANCE', otherActiveSuperAdmins: 0 }), {
        kind: 'deactivate',
      }),
    ).toBeNull();
  });
});

describe('changing a role', () => {
  it('allows changing somebody else’s role', () => {
    expect(refuseAccountChange(context(), { kind: 'changeRole', to: 'FINANCE' })).toBeNull();
  });

  it('refuses changing your own role, in either direction', () => {
    const self = context({ targetId: ME, targetRole: 'ADMIN' });
    expect(refuseAccountChange(self, { kind: 'changeRole', to: 'SUPER_ADMIN' })).toMatch(/your own role/i);
    expect(refuseAccountChange(self, { kind: 'changeRole', to: 'DOOR_STAFF' })).toMatch(/your own role/i);
  });

  it('refuses demoting the last super administrator', () => {
    expect(
      refuseAccountChange(context({ targetRole: 'SUPER_ADMIN', otherActiveSuperAdmins: 0 }), {
        kind: 'changeRole',
        to: 'ADMIN',
      }),
    ).toMatch(/last super administrator/i);
  });

  it('allows a no-op on the last super administrator', () => {
    // Setting the same role changes nothing and must not be refused as if it
    // were a demotion.
    expect(
      refuseAccountChange(context({ targetRole: 'SUPER_ADMIN', otherActiveSuperAdmins: 0 }), {
        kind: 'changeRole',
        to: 'SUPER_ADMIN',
      }),
    ).toBeNull();
  });
});

describe('deleting', () => {
  it('allows deleting an account that has never been used', () => {
    expect(refuseAccountChange(context(), { kind: 'delete', hasBeenUsed: false })).toBeNull();
  });

  it('refuses deleting an account that has been used', () => {
    expect(refuseAccountChange(context(), { kind: 'delete', hasBeenUsed: true })).toMatch(
      /Deactivate it instead/i,
    );
  });

  it('refuses deleting yourself', () => {
    expect(
      refuseAccountChange(context({ targetId: ME }), { kind: 'delete', hasBeenUsed: false }),
    ).toMatch(/your own account/i);
  });

  it('refuses deleting the last super administrator even if unused', () => {
    expect(
      refuseAccountChange(context({ targetRole: 'SUPER_ADMIN', otherActiveSuperAdmins: 0 }), {
        kind: 'delete',
        hasBeenUsed: false,
      }),
    ).toMatch(/last active super administrator/i);
  });
});

describe('the system can never be left unadministrable', () => {
  it('refuses every destructive change to the last super administrator', () => {
    const last = context({ targetRole: 'SUPER_ADMIN', otherActiveSuperAdmins: 0 });
    const changes = [
      { kind: 'deactivate' as const },
      { kind: 'changeRole' as const, to: 'DOOR_STAFF' as const },
      { kind: 'delete' as const, hasBeenUsed: false },
      { kind: 'delete' as const, hasBeenUsed: true },
    ];
    for (const change of changes) {
      expect(refuseAccountChange(last, change)).not.toBeNull();
    }
  });
});
