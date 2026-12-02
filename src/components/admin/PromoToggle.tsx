'use client';

import { useState, useTransition } from 'react';
import { setPromoActive } from '@/app/admin/actions';

export function PromoToggle({ id, isActive }: { id: string; isActive: boolean }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  return (
    <>
      <button
        type="button"
        className="text-xs underline underline-offset-4 disabled:opacity-40"
        disabled={pending}
        onClick={() =>
          start(async () => {
            const result = await setPromoActive(id, !isActive);
            if (!result.ok) setError(result.message);
          })
        }
      >
        {pending ? 'Working…' : isActive ? 'Disable' : 'Enable'}
      </button>
      {error ? <span className="block text-xs text-[#b42318]">{error}</span> : null}
    </>
  );
}
