'use client';

import { useState } from 'react';
import { changeOwnPassword } from '@/app/admin/people/actions';
import { PersonForm } from './PeopleControls';
import { Field } from './ActionControls';

export function ChangeOwnPassword() {
  const [open, setOpen] = useState(false);

  if (!open) {
    return (
      <button type="button" className="btn btn-quiet mt-5 h-10 px-4 text-xs" onClick={() => setOpen(true)}>
        Change your password
      </button>
    );
  }

  return (
    <div className="mt-5 border-t border-line pt-5">
      <h3 className="text-sm font-semibold">Change your password</h3>
      <p className="mt-1 text-xs leading-relaxed text-ink-muted">
        Your current password is required, so an unlocked laptop cannot be used to lock you out of your own
        account. Any other sessions you have open will end.
      </p>
      <PersonForm action={changeOwnPassword} submitLabel="Change password">
        <div className="mt-4 grid gap-4 sm:grid-cols-3">
          <Field name="currentPassword" label="Current password" type="password" required />
          <Field name="newPassword" label="New password" type="password" required hint="At least 12 characters." />
          <Field name="confirmPassword" label="Confirm new password" type="password" required />
        </div>
      </PersonForm>
    </div>
  );
}
