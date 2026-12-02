'use client';

import { useState, useTransition } from 'react';
import { Notice, PersonAction } from './PeopleControls';
import {
  resetPartnerCredentials,
  setPartnerActive,
  updatePartnerDetails,
} from '@/app/admin/people/actions';
import type { ActionResult } from '@/app/admin/actions';

const ORG_NAME: Record<string, string> = {
  AFRO_BEACH_MTL: 'Afro Beach MTL',
  STEELBULL_SYNERGY: 'Steelbull Synergy Inc.',
};

export function PartnerRow({
  partner,
}: {
  partner: {
    id: string;
    fullName: string;
    email: string;
    organisation: string;
    isActive: boolean;
    lastLoginAt: string | null;
  };
}) {
  const [editing, setEditing] = useState(false);
  const [pending, start] = useTransition();
  const [result, setResult] = useState<ActionResult | null>(null);

  if (editing) {
    return (
      <tr className="border-b border-line align-top">
        <td colSpan={4} className="py-4">
          <form
            onSubmit={(event) => {
              event.preventDefault();
              const formData = new FormData(event.currentTarget);
              start(async () => {
                const outcome = await updatePartnerDetails(formData);
                setResult(outcome);
                if (outcome.ok) setEditing(false);
              });
            }}
          >
            <input type="hidden" name="id" value={partner.id} />
            <div className="grid gap-4 sm:grid-cols-3 lg:max-w-3xl">
              <div>
                <label className="field-label" htmlFor={`pname-${partner.id}`}>
                  Name
                </label>
                <input
                  id={`pname-${partner.id}`}
                  name="fullName"
                  className="field"
                  defaultValue={partner.fullName}
                  required
                  minLength={2}
                />
              </div>
              <div>
                <label className="field-label" htmlFor={`pemail-${partner.id}`}>
                  Email
                </label>
                <input
                  id={`pemail-${partner.id}`}
                  name="email"
                  type="email"
                  className="field"
                  defaultValue={partner.email}
                  required
                />
              </div>
              <div>
                <label className="field-label" htmlFor={`porg-${partner.id}`}>
                  Organisation
                </label>
                <select
                  id={`porg-${partner.id}`}
                  name="organisation"
                  className="field"
                  defaultValue={partner.organisation}
                >
                  <option value="AFRO_BEACH_MTL">Afro Beach MTL</option>
                  <option value="STEELBULL_SYNERGY">Steelbull Synergy Inc.</option>
                </select>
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
        {partner.fullName}
        <span className="block text-xs text-ink-muted">{partner.email}</span>
        {!partner.isActive ? (
          <span className="text-[10px] uppercase tracking-[0.12em] text-ink-muted">deactivated</span>
        ) : null}
        <button
          type="button"
          className="mt-1 block text-xs underline underline-offset-4"
          onClick={() => setEditing(true)}
        >
          Edit details
        </button>
        {result && !result.ok ? <Notice result={result} onDismissSecret={() => setResult(null)} /> : null}
      </td>
      <td className="py-3 text-ink-muted">{ORG_NAME[partner.organisation]}</td>
      <td className="py-3 text-xs text-ink-muted">
        {partner.lastLoginAt ? partner.lastLoginAt.slice(0, 10) : 'never'}
      </td>
      <td className="py-3 text-right">
        <div className="flex flex-col items-end gap-2">
          <PersonAction
            action={setPartnerActive.bind(null, partner.id, !partner.isActive)}
            label={partner.isActive ? 'Deactivate' : 'Reactivate'}
            confirm={
              partner.isActive
                ? `Deactivate ${partner.fullName}? They will be signed out immediately.`
                : undefined
            }
          />
          <PersonAction
            action={resetPartnerCredentials.bind(null, partner.id)}
            label="Reset password"
            confirm={`Issue a new password for ${partner.fullName} and clear their authenticator?`}
          />
        </div>
      </td>
    </tr>
  );
}
