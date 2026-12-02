'use client';

import { createContext, useCallback, useContext, useMemo, useState } from 'react';
import type { PublicEvent, PublicPackage } from '@/lib/content/public-event';
import { PackageDrawer } from './PackageDrawer';
import { CheckoutDrawer, type CheckoutIntent } from './CheckoutDrawer';

/**
 * One place that owns "what is the customer trying to buy".
 *
 * The page itself stays a server component — markup, photography and copy are
 * rendered on the server and shipped as HTML. Only this provider and the
 * handful of buttons that call into it are client code, which keeps the
 * JavaScript the customer downloads to the part that genuinely needs it.
 */

type PurchaseApi = {
  viewPackage: (packageId: string) => void;
  reserve: (packageId: string, boothId?: string) => void;
  buyTickets: () => void;
  close: () => void;
};

const PurchaseContext = createContext<PurchaseApi | null>(null);

export function usePurchase(): PurchaseApi {
  const api = useContext(PurchaseContext);
  if (!api) throw new Error('usePurchase was called outside PurchaseProvider.');
  return api;
}

export function PurchaseProvider({
  event,
  children,
}: {
  event: PublicEvent;
  children: React.ReactNode;
}) {
  const [viewing, setViewing] = useState<PublicPackage | null>(null);
  const [intent, setIntent] = useState<CheckoutIntent | null>(null);

  const api = useMemo<PurchaseApi>(
    () => ({
      viewPackage: (packageId) => {
        setViewing(event.packages.find((pkg) => pkg.id === packageId) ?? null);
      },
      reserve: (packageId, boothId) => {
        setViewing(null);
        setIntent({ kind: 'BOOTH', packageId, boothId: boothId ?? null });
      },
      buyTickets: () => {
        // Tickets are sold by the ticketing company, not here. Where the
        // organisers have recorded that address, every "Get tickets" on the
        // site hands the visitor over to it rather than opening a checkout
        // that cannot complete. Booths are unaffected: their inventory is
        // held in this database and reserved here.
        if (event.ticketsUrl) {
          window.open(event.ticketsUrl, '_blank', 'noopener,noreferrer');
          return;
        }
        setViewing(null);
        setIntent({ kind: 'TICKETS' });
      },
      close: () => {
        setViewing(null);
        setIntent(null);
      },
    }),
    [event.packages, event.ticketsUrl],
  );

  const onReserveFromDetails = useCallback(
    (packageId: string) => api.reserve(packageId),
    [api],
  );

  return (
    <PurchaseContext.Provider value={api}>
      {children}
      <PackageDrawer
        event={event}
        pkg={viewing}
        onClose={() => setViewing(null)}
        onReserve={onReserveFromDetails}
      />
      <CheckoutDrawer event={event} intent={intent} onClose={() => setIntent(null)} />
    </PurchaseContext.Provider>
  );
}
