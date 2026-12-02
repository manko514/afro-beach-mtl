import { getPrisma } from '@/lib/db/client';
import { requireStaff } from '@/lib/auth/guard';
import { can, permissionsFor } from '@/lib/auth/rbac';
import { Field } from '@/components/admin/ActionControls';
import { PersonForm } from '@/components/admin/PeopleControls';
import { ChangeOwnPassword } from '@/components/admin/ChangeOwnPassword';
import { StaffRow } from '@/components/admin/StaffRow';
import { PartnerRow } from '@/components/admin/PartnerRow';
import { createPartnerAccount, createStaffAccount } from './actions';

export const dynamic = 'force-dynamic';

const ROLES = [
  'SUPER_ADMIN',
  'ADMIN',
  'FINANCE',
  'CONTENT_EDITOR',
  'DOOR_SUPERVISOR',
  'DOOR_STAFF',
] as const;

const ROLE_NOTE: Record<string, string> = {
  SUPER_ADMIN: 'Everything, including people and the switch to live sales.',
  ADMIN: 'Orders, catalogue, content and the door. Not accounts or live sales.',
  FINANCE: 'Orders, payments and refunds. Read-only on everything else.',
  CONTENT_EDITOR: 'Photography, policies and FAQ only.',
  DOOR_SUPERVISOR: 'Scanning, plus authorising over-allowance admissions.',
  DOOR_STAFF: 'Scanning only. The one role that does not need an authenticator.',
};


export default async function AdminPeoplePage() {
  const { staff: me } = await requireStaff('dashboard.view');
  const mayManageStaff = can(me.role, 'staff.manage');
  const mayManagePartners = can(me.role, 'partners.manage');

  const db = getPrisma();
  const [staff, partners] = await Promise.all([
    db.staffAccount.findMany({ orderBy: [{ isActive: 'desc' }, { fullName: 'asc' }] }),
    db.partnerAccount.findMany({ orderBy: [{ isActive: 'desc' }, { fullName: 'asc' }] }),
  ]);

  const activeSuperAdmins = staff.filter((person) => person.isActive && person.role === 'SUPER_ADMIN').length;

  return (
    <div>
      <p className="eyebrow">Access</p>
      <h1 className="display mt-2 text-3xl">People</h1>

      {/* --------------------------------------------- your own account */}
      <section className="mt-8 border border-line p-6">
        <h2 className="text-sm font-semibold">Your account</h2>
        <p className="mt-2 text-sm text-ink-muted">
          {me.fullName} &middot; {me.email} &middot; {me.role.replace('_', ' ').toLowerCase()}
        </p>
        <p className="mt-1 text-xs text-ink-muted">
          {permissionsFor(me.role).length} permissions. Second factor{' '}
          {me.totpEnrolledAt ? 'enrolled' : 'not yet enrolled'}.
        </p>
        <ChangeOwnPassword />
      </section>

      {!mayManageStaff && !mayManagePartners ? (
        <p className="mt-10 border border-line bg-surface px-5 py-4 text-sm text-ink-muted">
          Your role cannot manage other people&rsquo;s accounts.
        </p>
      ) : null}

      {/* --------------------------------------------- staff */}
      {mayManageStaff ? (
        <>
          <section className="mt-12">
            <h2 className="eyebrow">Staff</h2>
            <p className="mt-2 max-w-prose text-sm leading-relaxed text-ink-muted">
              {staff.length} {staff.length === 1 ? 'account' : 'accounts'}, {activeSuperAdmins} active super{' '}
              {activeSuperAdmins === 1 ? 'administrator' : 'administrators'}. Deactivating an account ends
              its sessions immediately rather than waiting for the cookie to expire — and the last active
              super administrator cannot be switched off or demoted, because an event platform nobody can
              get into on Christmas Eve is not a recoverable situation.
            </p>

            <table className="mt-5 w-full border-collapse text-sm">
              <thead>
                <tr className="border-y border-line text-left text-[11px] uppercase tracking-[0.14em] text-ink-muted">
                  <th className="py-3 font-semibold">Name</th>
                  <th className="py-3 font-semibold">Role</th>
                  <th className="py-3 font-semibold">Second factor</th>
                  <th className="py-3 font-semibold">Last signed in</th>
                  <th className="py-3 text-right font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody>
                {staff.map((person) => (
                  <StaffRow
                    key={person.id}
                    person={{
                      id: person.id,
                      fullName: person.fullName,
                      email: person.email,
                      role: person.role,
                      isActive: person.isActive,
                      enrolled: person.totpEnrolledAt !== null,
                      lastLoginAt: person.lastLoginAt?.toISOString() ?? null,
                      lockedUntil:
                        person.lockedUntil && person.lockedUntil > new Date()
                          ? person.lockedUntil.toISOString()
                          : null,
                      isSelf: person.id === me.id,
                      isLastSuperAdmin: person.role === 'SUPER_ADMIN' && activeSuperAdmins <= 1,
                    }}
                    roles={ROLES}
                  />
                ))}
              </tbody>
            </table>
          </section>

          <section className="mt-10 border border-line p-6">
            <h2 className="text-sm font-semibold">Add a member of staff</h2>
            <p className="mt-2 text-xs leading-relaxed text-ink-muted">
              A password is generated and shown to you once. Give it to them directly — it is not emailed,
              because no email is configured, and it cannot be retrieved afterwards.
            </p>
            <PersonForm action={createStaffAccount} submitLabel="Create account">
              <div className="mt-5 grid gap-5 sm:grid-cols-3">
                <Field name="fullName" label="Name" required />
                <Field name="email" label="Email" type="email" required />
                <div>
                  <label className="field-label" htmlFor="new-staff-role">
                    Role
                  </label>
                  <select id="new-staff-role" name="role" className="field" defaultValue="DOOR_STAFF">
                    {ROLES.map((role) => (
                      <option key={role} value={role}>
                        {role.replace('_', ' ').toLowerCase()}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </PersonForm>

            <dl className="mt-8 border-t border-line pt-4 text-xs">
              {ROLES.map((role) => (
                <div key={role} className="flex gap-4 border-b border-line py-2">
                  <dt className="w-40 shrink-0 font-semibold">{role.replace('_', ' ').toLowerCase()}</dt>
                  <dd className="text-ink-muted">{ROLE_NOTE[role]}</dd>
                </div>
              ))}
            </dl>
          </section>
        </>
      ) : null}

      {/* --------------------------------------------- partners */}
      {mayManagePartners ? (
        <>
          <section className="mt-14">
            <h2 className="eyebrow">Partners</h2>
            <p className="mt-2 max-w-prose text-sm leading-relaxed text-ink-muted">
              Read-only access to the financial reporting at <code>/partner</code>, for Afro Beach MTL and
              Steelbull Synergy Inc. There is no partner action anywhere in the application — the access is
              read-only by construction, not by permission check. An authenticator is required on every
              partner sign-in.
            </p>

            <table className="mt-5 w-full border-collapse text-sm">
              <thead>
                <tr className="border-y border-line text-left text-[11px] uppercase tracking-[0.14em] text-ink-muted">
                  <th className="py-3 font-semibold">Name</th>
                  <th className="py-3 font-semibold">Organisation</th>
                  <th className="py-3 font-semibold">Last signed in</th>
                  <th className="py-3 text-right font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody>
                {partners.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="py-6 text-ink-muted">
                      No partner accounts yet.
                    </td>
                  </tr>
                ) : null}
                {partners.map((partner) => (
                  <PartnerRow
                    key={partner.id}
                    partner={{
                      id: partner.id,
                      fullName: partner.fullName,
                      email: partner.email,
                      organisation: partner.organisation,
                      isActive: partner.isActive,
                      lastLoginAt: partner.lastLoginAt?.toISOString() ?? null,
                    }}
                  />
                ))}
              </tbody>
            </table>
          </section>

          <section className="mt-10 border border-line p-6">
            <h2 className="text-sm font-semibold">Add a partner</h2>
            <PersonForm action={createPartnerAccount} submitLabel="Create partner account">
              <div className="mt-5 grid gap-5 sm:grid-cols-3">
                <Field name="fullName" label="Name" required />
                <Field name="email" label="Email" type="email" required />
                <div>
                  <label className="field-label" htmlFor="new-partner-org">
                    Organisation
                  </label>
                  <select
                    id="new-partner-org"
                    name="organisation"
                    className="field"
                    defaultValue="AFRO_BEACH_MTL"
                  >
                    <option value="AFRO_BEACH_MTL">Afro Beach MTL</option>
                    <option value="STEELBULL_SYNERGY">Steelbull Synergy Inc.</option>
                  </select>
                </div>
              </div>
            </PersonForm>
          </section>
        </>
      ) : null}
    </div>
  );
}
