'use client';

import { useState, useTransition } from 'react';
import { setBoothSellable } from '@/app/admin/actions';

export function BoothRow({
  booth,
}: {
  booth: {
    id: string;
    code: string;
    packageName: string;
    capacity: number;
    isSellable: boolean;
    isAccessible: boolean;
    provisional: boolean;
    state: string;
    orderReference: string | null;
    unavailableReason: string | null;
  };
}) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);

  return (
    <tr className="border-b border-line">
      <td className="py-3 font-medium">
        {booth.code}
        {booth.isAccessible ? (
          <span className="ml-2 text-[10px] uppercase tracking-[0.12em] text-ink-muted">step-free</span>
        ) : null}
        {booth.provisional ? (
          <span className="ml-2 text-[10px] uppercase tracking-[0.12em] text-ink-muted">provisional</span>
        ) : null}
        {error ? <span className="block text-xs text-[#b42318]">{error}</span> : null}
      </td>
      <td className="py-3 text-ink-muted">{booth.packageName}</td>
      <td className="py-3 text-right tabular-nums">{booth.capacity}</td>
      <td className="py-3 text-xs uppercase tracking-[0.1em] text-ink-muted">
        {booth.state}
        {booth.unavailableReason ? (
          <span className="block normal-case tracking-normal">{booth.unavailableReason}</span>
        ) : null}
      </td>
      <td className="py-3">
        {booth.orderReference ? (
          <a className="underline underline-offset-4" href={`/admin/orders/${booth.orderReference}`}>
            {booth.orderReference}
          </a>
        ) : (
          <span className="text-ink-muted">—</span>
        )}
      </td>
      <td className="py-3 text-right">
        <button
          type="button"
          className="text-xs underline underline-offset-4 disabled:opacity-40"
          disabled={pending}
          onClick={() => {
            const reason = booth.isSellable
              ? window.prompt('Why is this booth coming off sale?') ?? ''
              : '';
            if (booth.isSellable && reason.trim() === '') return;
            setError(null);
            start(async () => {
              const result = await setBoothSellable(booth.id, !booth.isSellable, reason);
              if (!result.ok) setError(result.message);
            });
          }}
        >
          {pending ? 'Working…' : booth.isSellable ? 'Take off sale' : 'Put back on sale'}
        </button>
      </td>
    </tr>
  );
}
