'use client';

import { useState, useTransition } from 'react';
import type { ActionResult } from '@/app/admin/actions';

/**
 * The controls for managing people.
 *
 * The one thing these do that the other admin controls do not is show a
 * credential. A generated password appears here once and is then gone — so it
 * is displayed deliberately: large, selectable, with a copy button and a plain
 * statement that it cannot be retrieved. Hiding it behind a toast that vanishes
 * after three seconds is how someone ends up locked out of an account they
 * created thirty seconds ago.
 */

function Secret({ value, onDismiss }: { value: string; onDismiss: () => void }) {
  const [copied, setCopied] = useState(false);

  return (
    <div className="mt-3 border border-ink p-4">
      <p className="text-[11px] font-semibold uppercase tracking-[0.14em]">
        Shown once — it cannot be retrieved
      </p>
      <p className="mt-3 break-all font-mono text-lg tracking-wide">{value}</p>
      <div className="mt-4 flex flex-wrap gap-2">
        <button
          type="button"
          className="btn btn-secondary h-10 px-4 text-xs"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(value);
              setCopied(true);
            } catch {
              // Clipboard access can be refused; the text is on screen anyway.
              setCopied(false);
            }
          }}
        >
          {copied ? 'Copied' : 'Copy'}
        </button>
        <button type="button" className="btn btn-quiet h-10 px-4 text-xs" onClick={onDismiss}>
          I have given it to them
        </button>
      </div>
    </div>
  );
}

export function Notice({ result, onDismissSecret }: { result: ActionResult | null; onDismissSecret: () => void }) {
  if (!result) return null;
  return (
    <>
      <p
        role="status"
        className={`mt-3 border px-3 py-2 text-xs leading-relaxed ${
          result.ok ? 'border-line bg-surface text-ink' : 'border-[#b42318] text-[#b42318]'
        }`}
      >
        {result.message}
      </p>
      {result.secret ? <Secret value={result.secret} onDismiss={onDismissSecret} /> : null}
    </>
  );
}

/** A form that may hand back a one-time credential. */
export function PersonForm({
  action,
  children,
  submitLabel,
}: {
  action: (formData: FormData) => Promise<ActionResult>;
  children: React.ReactNode;
  submitLabel: string;
}) {
  const [pending, start] = useTransition();
  const [result, setResult] = useState<ActionResult | null>(null);

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        const form = event.currentTarget;
        const formData = new FormData(form);
        start(async () => {
          const outcome = await action(formData);
          setResult(outcome);
          // Only clear the fields on success, so a rejected form does not make
          // the operator type everything again.
          if (outcome.ok) form.reset();
        });
      }}
    >
      {children}
      <div className="mt-4">
        <button className="btn btn-primary" disabled={pending}>
          {pending ? 'Working…' : submitLabel}
        </button>
      </div>
      <Notice result={result} onDismissSecret={() => setResult({ ...result!, secret: undefined })} />
    </form>
  );
}

/** A button beside a person's row. */
export function PersonAction({
  action,
  label,
  confirm,
  className = 'text-xs underline underline-offset-4 disabled:opacity-40',
}: {
  action: () => Promise<ActionResult>;
  label: string;
  confirm?: string;
  className?: string;
}) {
  const [pending, start] = useTransition();
  const [result, setResult] = useState<ActionResult | null>(null);

  return (
    <>
      <button
        type="button"
        className={className}
        disabled={pending}
        onClick={() => {
          if (confirm && !window.confirm(confirm)) return;
          start(async () => setResult(await action()));
        }}
      >
        {pending ? '…' : label}
      </button>
      {result ? (
        <div className="mt-2">
          <Notice result={result} onDismissSecret={() => setResult({ ...result, secret: undefined })} />
        </div>
      ) : null}
    </>
  );
}

/** Changing a role is a select rather than a button, so it needs its own control. */
export function RoleSelect({
  current,
  roles,
  onChange,
  disabled,
  disabledReason,
}: {
  current: string;
  roles: readonly string[];
  onChange: (role: string) => Promise<ActionResult>;
  disabled?: boolean;
  disabledReason?: string;
}) {
  const [pending, start] = useTransition();
  const [result, setResult] = useState<ActionResult | null>(null);

  if (disabled) {
    return <span className="text-xs text-ink-muted">{disabledReason ?? current.replace('_', ' ').toLowerCase()}</span>;
  }

  return (
    <>
      <select
        className="field h-9 w-full min-w-[9rem] px-2 text-xs"
        defaultValue={current}
        disabled={pending}
        onChange={(event) => {
          const role = event.target.value;
          if (role === current) return;
          start(async () => setResult(await onChange(role)));
        }}
        aria-label="Role"
      >
        {roles.map((role) => (
          <option key={role} value={role}>
            {role.replace('_', ' ').toLowerCase()}
          </option>
        ))}
      </select>
      {result ? (
        <Notice result={result} onDismissSecret={() => setResult({ ...result, secret: undefined })} />
      ) : null}
    </>
  );
}
