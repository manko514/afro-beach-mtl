'use client';

import { useState, useTransition } from 'react';
import { Notice, PersonAction, RoleSelect } from './PeopleControls';
import {
  deleteUnusedStaffAccount,
  resetStaffMfa,
  resetStaffPassword,
  setStaffActive,
  setStaffRole,
  updateStaffDetails,
} from '@/app/admin/people/actions';
import type { ActionResult } from '@/app/admin/actions';
import type { StaffRole } from '@prisma/client';

export function StaffRow({
  person,
  roles,
}: {
  person: {
    id: string;
    fullName: string;
    email: string;
    role: string;
    isActive: boolean;
    enrolled: boolean;
    lastLoginAt: string | null;
    lockedUntil: string | null;
    isSelf: boolean;
    isLastSuperAdmin: boolean;
  };
  roles: readonly string[];
}) {
  const [editing, setEditing] = useState(false);
  const [pending, start] = useTransition();
  const [result, setResult] = useState<ActionResult | null>(null);
  const neverUsed = person.lastLoginAt === null;

  if (editing) {
    return (
      <tr className="border-b border-line align-top">
        <td colSpan={5} className="py-4">
          <form
            onSubmit={(event) => {
              event.preventDefault();
              const formData = new FormData(event.currentTarget);
              start(async () => {
                const outcome = await updateStaffDetails(formData);
                setResult(outcome);
                if (outcome.ok) setEditing(false);
              });
            }}
          >
            <input type="hidden" name="id" value={person.id} />
            <div className="grid gap-4 sm:grid-cols-2 lg:max-w-2xl">
              <div>
                <label className="field-label" htmlFor={`name-${person.id}`}>
                  Name
                </label>
                <input
                  id={`name-${person.id}`}
                  name="fullName"
                  className="field"
                  defaultValue={person.fullName}
                  required
                  minLength={2}
                />
              </div>
              <div>
                <label className="field-label" htmlFor={`email-${person.id}`}>
                  Email
                </label>
                <input
                  id={`email-${person.id}`}
                  name="email"
                  type="email"
                  className="field"
                  defaultValue={person.email}
                  required
                />
                <p className="mt-1 text-xs text-ink-muted">
                  This is what they type to sign in. Changing it is recorded.
                </p>
              </div>
            </div>
            <div className="mt-4 flex gap-2">
              <button className="btn btn-primary h-10 px-4 text-xs" disabled={pending}>
                {pending ? 'Saving…' : 'Save'}
              </button>
              <button
                type="button"
                className="btn btn-quiet h-10 px-4 text-xs"
                onClick={() => {
                  setEditing(false);
                  setResult(null);
                }}
              >
                Cancel
              </button>
            </div>
            <Notice result={result} onDismissSecret={() => setResult(null)} />
          </form>
        </td>
      </tr>
    );
  }

  return (
    <tr className="border-b border-line align-top">
      <td className="py-3">
        {person.fullName}
        {person.isSelf ? (
          <span className="ml-2 text-[10px] uppercase tracking-[0.12em] text-ink-muted">you</span>
        ) : null}
        <span className="block text-xs text-ink-muted">{person.email}</span>
        {!person.isActive ? (
          <span className="text-[10px] uppercase tracking-[0.12em] text-ink-muted">deactivated</span>
        ) : null}
        {person.lockedUntil ? (
          <span className="block text-[10px] uppercase tracking-[0.12em] text-ink-muted">
            locked after failed sign-ins
          </span>
        ) : null}
        <button
          type="button"
          className="mt-1 block text-xs underline underline-offset-4"
          onClick={() => setEditing(true)}
        >
          Edit name or email
        </button>
        {result && !result.ok ? <Notice result={result} onDismissSecret={() => setResult(null)} /> : null}
      </td>

      <td className="py-3">
        <RoleSelect
          current={person.role}
          roles={roles}
          disabled={person.isSelf || person.isLastSuperAdmin}
          disabledReason={
            person.isSelf
              ? `${person.role.replace('_', ' ').toLowerCase()} — ask another administrator`
              : `${person.role.replace('_', ' ').toLowerCase()} — last super admin`
          }
          onChange={(role) => setStaffRole(person.id, role as StaffRole)}
        />
      </td>

      <td className="py-3 text-xs text-ink-muted">
        {person.role === 'DOOR_STAFF'
          ? 'not required'
          : person.enrolled
            ? 'enrolled'
            : 'enrols on first sign-in'}
      </td>

      <td className="py-3 text-xs text-ink-muted">
        {person.lastLoginAt ? person.lastLoginAt.slice(0, 10) : 'never'}
      </td>

      <td className="py-3 text-right">
        <div className="flex flex-col items-end gap-2">
          {!person.isSelf ? (
            <PersonAction
              action={setStaffActive.bind(null, person.id, !person.isActive)}
              label={person.isActive ? 'Deactivate' : 'Reactivate'}
              confirm={
                person.isActive
                  ? `Deactivate ${person.fullName}? They will be signed out immediately.`
                  : undefined
              }
            />
          ) : null}

          <PersonAction
            action={resetStaffPassword.bind(null, person.id)}
            label="Reset password"
            confirm={`Issue a new password for ${person.fullName}? Their current sessions end and the new password is shown once.`}
          />

          {person.role !== 'DOOR_STAFF' && person.enrolled ? (
            <PersonAction
              action={resetStaffMfa.bind(null, person.id)}
              label="Reset authenticator"
              confirm={`Clear ${person.fullName}'s authenticator? Make sure it is really them asking — this is how an account gets taken over.`}
            />
          ) : null}

          {neverUsed && !person.isSelf ? (
            <PersonAction
              action={deleteUnusedStaffAccount.bind(null, person.id)}
              label="Delete"
              confirm={`Delete ${person.email}? Only possible because it has never been used.`}
            />
          ) : null}
        </div>
      </td>
    </tr>
  );
}
