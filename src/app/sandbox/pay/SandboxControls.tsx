'use client';

import { useState } from 'react';
import type { Currency } from '@/lib/money';

export function SandboxControls({
  reference,
  amountMinor,
  currency,
  returnUrl,
}: {
  reference: string;
  amountMinor: number;
  currency: Currency;
  returnUrl: string;
}) {
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [duplicate, setDuplicate] = useState(false);

  async function complete(outcome: 'SUCCEEDED' | 'FAILED' | 'ABANDONED') {
    setBusy(outcome);
    setError(null);
    try {
      const response = await fetch('/api/sandbox/complete', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ reference, amountMinor, currency, outcome, duplicate }),
      });
      if (!response.ok) {
        const body = (await response.json().catch(() => null)) as { error?: string } | null;
        throw new Error(body?.error ?? `The sandbox returned ${response.status}.`);
      }
      window.location.href = returnUrl;
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'The sandbox could not complete.');
      setBusy(null);
    }
  }

  return (
    <div className="mt-8">
      <div className="grid gap-3">
        <button
          type="button"
          className="btn btn-primary w-full"
          onClick={() => complete('SUCCEEDED')}
          disabled={busy !== null}
        >
          {busy === 'SUCCEEDED' ? 'Delivering…' : 'Approve the payment'}
        </button>
        <button
          type="button"
          className="btn btn-secondary w-full"
          onClick={() => complete('FAILED')}
          disabled={busy !== null}
        >
          {busy === 'FAILED' ? 'Delivering…' : 'Decline the card'}
        </button>
        <button
          type="button"
          className="btn btn-quiet w-full"
          onClick={() => complete('ABANDONED')}
          disabled={busy !== null}
        >
          {busy === 'ABANDONED' ? 'Delivering…' : 'Abandon without paying'}
        </button>
      </div>

      <label className="mt-6 flex items-start gap-3 text-sm">
        <input
          type="checkbox"
          className="mt-1 h-4 w-4 accent-[#111111]"
          checked={duplicate}
          onChange={(event) => setDuplicate(event.target.checked)}
        />
        <span className="text-ink-muted">
          Deliver the webhook twice, to confirm a duplicate delivery changes nothing.
        </span>
      </label>

      {error ? (
        <p role="alert" className="mt-4 border border-[#b42318] px-3 py-2 text-sm text-[#b42318]">
          {error}
        </p>
      ) : null}
    </div>
  );
}
