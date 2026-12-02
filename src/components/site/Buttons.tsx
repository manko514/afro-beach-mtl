'use client';

import { usePurchase } from '@/components/checkout/PurchaseProvider';

/**
 * The client islands.
 *
 * Everything else on the landing page is server-rendered HTML. These three
 * buttons are the only parts that need to be interactive, so they are the only
 * parts shipped as components.
 */

export function TicketsButton({
  className = 'btn btn-primary',
  children = 'Get tickets',
}: {
  className?: string;
  children?: React.ReactNode;
}) {
  const { buyTickets } = usePurchase();
  return (
    <button type="button" className={className} onClick={buyTickets}>
      {children}
    </button>
  );
}

export function ReserveButton({
  packageId,
  className = 'btn btn-primary',
  children = 'Reserve booth',
  disabled = false,
}: {
  packageId?: string;
  className?: string;
  children?: React.ReactNode;
  disabled?: boolean;
}) {
  const { reserve } = usePurchase();
  return (
    <button
      type="button"
      className={className}
      disabled={disabled}
      onClick={() => {
        if (packageId) reserve(packageId);
        else document.getElementById('booths')?.scrollIntoView({ behavior: 'smooth' });
      }}
    >
      {children}
    </button>
  );
}

export function ViewPackageButton({
  packageId,
  className = 'btn btn-quiet w-full',
  children = 'View package',
}: {
  packageId: string;
  className?: string;
  children?: React.ReactNode;
}) {
  const { viewPackage } = usePurchase();
  return (
    <button type="button" className={className} onClick={() => viewPackage(packageId)}>
      {children}
    </button>
  );
}
