'use client';

import { setHeroAsset } from '@/app/admin/actions';
import { ActionButton } from './ActionControls';

/**
 * Puts an asset at the top of the page.
 *
 * Only offered where it would work: the image has to be approved, and it has
 * to be the kind of thing a hero can be — a photograph of the venue, or the
 * event's key artwork.
 */
export function HeroPicker({
  eventId,
  assetId,
  assetKey,
  isHero,
  eligible,
  reason,
}: {
  eventId: string;
  assetId: string;
  assetKey: string;
  isHero: boolean;
  eligible: boolean;
  reason: string | null;
}) {
  if (isHero) {
    return (
      <p className="mt-3 border border-ink px-3 py-2 text-xs">
        <span className="font-semibold">At the top of the page.</span> This is what visitors see first.
      </p>
    );
  }

  if (!eligible) {
    return reason ? <p className="mt-3 text-xs text-ink-muted">{reason}</p> : null;
  }

  return (
    <div className="mt-3">
      <ActionButton
        action={setHeroAsset.bind(null, eventId, assetId)}
        label="Use at the top of the page"
        className="btn btn-quiet h-10 px-4 text-xs"
        confirm={`Put ${assetKey} at the top of the page?`}
      />
    </div>
  );
}
