'use client';

import { setSalesMode } from '@/app/admin/actions';
import { ActionButton } from './ActionControls';

/**
 * The switch between test and real money.
 *
 * Going live is blocked until nothing provisional is on sale, and the button
 * says why rather than simply being greyed out. Going back to sandbox is always
 * allowed — stopping sales is never the dangerous direction.
 */
export function SalesModeSwitch({
  eventId,
  current,
  canGoLive,
}: {
  eventId: string;
  current: 'SANDBOX' | 'LIVE';
  canGoLive: boolean;
}) {
  if (current === 'LIVE') {
    return (
      <ActionButton
        action={() => setSalesMode(eventId, 'SANDBOX')}
        label="Return to sandbox"
        className="btn btn-quiet"
        confirm="Return to sandbox? New orders will stop taking real money."
      />
    );
  }

  return (
    <div className="text-right">
      <ActionButton
        action={() => setSalesMode(eventId, 'LIVE')}
        label="Open live sales"
        className="btn btn-primary"
        disabled={!canGoLive}
        confirm="Open live sales? Customers will be charged real money from this moment."
      />
      {!canGoLive ? (
        <p className="mt-2 max-w-xs text-xs text-ink-muted">
          Clear the blocking items below first. Live sales charge real cards the amounts shown on the site.
        </p>
      ) : null}
    </div>
  );
}
