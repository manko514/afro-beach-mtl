'use client';

import { useState, type ReactNode } from 'react';

/** The campaign lighting can be paused without stopping the artwork carousel. */
export function CampaignTheme({ children }: { children: ReactNode }) {
  const [paused, setPaused] = useState(false);

  return (
    <div className="campaign-site" data-lighting={paused ? 'paused' : 'on'}>
      {children}
      <div className="shell flex justify-end pb-28 pt-4 sm:pb-6">
        <button
          type="button"
          aria-pressed={paused}
          onClick={() => setPaused((value) => !value)}
          className="campaign-lighting-toggle min-h-11 rounded-button border border-line px-4 text-sm text-ink-muted transition-colors hover:border-seafoam hover:text-ink"
        >
          {paused ? 'Resume lighting' : 'Pause lighting'}
        </button>
      </div>
    </div>
  );
}
