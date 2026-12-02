'use client';

import { useState, useTransition } from 'react';
import { updateHoldWindow, type ActionResult } from '@/app/admin/actions';

export function HoldWindowForm({ eventId, hours }: { eventId: string; hours: number }) {
  const [value, setValue] = useState(String(hours));
  const [pending, start] = useTransition();
  const [result, setResult] = useState<ActionResult | null>(null);

  return (
    <div className="mt-4">
      <div className="flex flex-wrap items-end gap-3">
        <label className="block">
          <span className="field-label">Hours</span>
          <input
            className="field w-28"
            type="number"
            min={1}
            max={336}
            value={value}
            onChange={(event) => setValue(event.target.value)}
          />
        </label>
        <button
          type="button"
          className="btn btn-secondary"
          disabled={pending}
          onClick={() => start(async () => setResult(await updateHoldWindow(eventId, Number(value))))}
        >
          {pending ? 'Saving…' : 'Save'}
        </button>
      </div>
      {result ? (
        <p
          role="status"
          className={`mt-3 border px-3 py-2 text-xs ${
            result.ok ? 'border-line bg-surface' : 'border-[#b42318] text-[#b42318]'
          }`}
        >
          {result.message}
        </p>
      ) : null}
    </div>
  );
}
