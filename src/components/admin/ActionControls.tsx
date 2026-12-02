'use client';

import { useState, useTransition } from 'react';
import type { ActionResult } from '@/app/admin/actions';

/**
 * The two controls every admin screen is built from.
 *
 * Both report what the server actually said, including when it said no. An
 * admin screen that swallows a refusal and shows a tick is worse than one with
 * no feedback at all — the operator walks away believing the price changed.
 */

function Notice({ result }: { result: ActionResult | null }) {
  if (!result) return null;
  return (
    <p
      role="status"
      className={`mt-3 border px-3 py-2 text-xs ${
        result.ok ? 'border-line bg-surface text-ink' : 'border-[#b42318] text-[#b42318]'
      }`}
    >
      {result.message}
    </p>
  );
}

export function ActionButton({
  action,
  label,
  busyLabel = 'Working…',
  className = 'btn btn-secondary',
  confirm,
  disabled = false,
}: {
  action: () => Promise<ActionResult>;
  label: string;
  busyLabel?: string;
  className?: string;
  /** Shown before anything irreversible happens. */
  confirm?: string;
  disabled?: boolean;
}) {
  const [pending, start] = useTransition();
  const [result, setResult] = useState<ActionResult | null>(null);

  return (
    <div>
      <button
        type="button"
        className={className}
        disabled={pending || disabled}
        onClick={() => {
          if (confirm && !window.confirm(confirm)) return;
          start(async () => setResult(await action()));
        }}
      >
        {pending ? busyLabel : label}
      </button>
      <Notice result={result} />
    </div>
  );
}

export function ActionForm({
  action,
  children,
  submitLabel,
  className = '',
}: {
  action: (formData: FormData) => Promise<ActionResult>;
  children: React.ReactNode;
  submitLabel: string;
  className?: string;
}) {
  const [pending, start] = useTransition();
  const [result, setResult] = useState<ActionResult | null>(null);

  return (
    <form
      className={className}
      onSubmit={(event) => {
        event.preventDefault();
        const formData = new FormData(event.currentTarget);
        start(async () => setResult(await action(formData)));
      }}
    >
      {children}
      <div className="mt-4">
        <button className="btn btn-primary" disabled={pending}>
          {pending ? 'Saving…' : submitLabel}
        </button>
      </div>
      <Notice result={result} />
    </form>
  );
}

/** A labelled input, so the admin forms stay consistent without a form library. */
export function Field({
  name,
  label,
  defaultValue,
  type = 'text',
  hint,
  required = false,
  min,
  step,
}: {
  name: string;
  label: string;
  defaultValue?: string | number | null;
  type?: string;
  hint?: string;
  required?: boolean;
  min?: number;
  step?: string;
}) {
  return (
    <div>
      <label className="field-label" htmlFor={`f-${name}`}>
        {label}
      </label>
      <input
        id={`f-${name}`}
        name={name}
        type={type}
        defaultValue={defaultValue ?? ''}
        required={required}
        min={min}
        step={step}
        className="field"
      />
      {hint ? <p className="mt-1 text-xs text-ink-muted">{hint}</p> : null}
    </div>
  );
}

export function Check({
  name,
  label,
  defaultChecked = false,
}: {
  name: string;
  label: string;
  defaultChecked?: boolean;
}) {
  return (
    <label className="flex items-start gap-3 text-sm">
      <input
        type="checkbox"
        name={name}
        defaultChecked={defaultChecked}
        className="mt-1 h-4 w-4 accent-[#111111]"
      />
      <span>{label}</span>
    </label>
  );
}
