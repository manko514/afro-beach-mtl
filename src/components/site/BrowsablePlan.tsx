'use client';

import { SeatingPlan } from './SeatingPlan';
import { usePurchase } from '@/components/checkout/PurchaseProvider';
import type { PublicEvent } from '@/lib/content/public-event';

/**
 * The seating plan on the landing page.
 *
 * Exists to connect the plan to checkout: the page is a server component and
 * cannot hand a callback to a client one, so this thin wrapper reads the
 * purchase context and passes it down.
 *
 * Tapping a position opens its card; "Reserve now" carries the position
 * straight into checkout with it already chosen, so nobody has to find the same
 * marker twice.
 */
export function BrowsablePlan({ event }: { event: PublicEvent }) {
  const { reserve } = usePurchase();

  return (
    <SeatingPlan
      booths={event.booths}
      zones={event.zones}
      packages={event.packages}
      live
      provisional={event.booths.some((booth) => booth.provisional)}
      planImageUrl={event.floorPlanUrl}
      planAspectRatio={event.floorPlanAspect}
      onReserve={(booth, pkg) => reserve(pkg.id, booth.id)}
    />
  );
}
