import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { currentStaff } from '@/lib/auth/session';
import { can } from '@/lib/auth/rbac';
import { ScannerApp } from '@/components/checkin/ScannerApp';

export const metadata: Metadata = {
  title: 'Door check-in',
  robots: { index: false, follow: false },
};
export const dynamic = 'force-dynamic';

export default async function CheckInPage() {
  const principal = await currentStaff();
  if (!principal) redirect('/admin/login');
  if (!can(principal.staff.role, 'checkin.scan')) redirect('/admin');

  return (
    <ScannerApp
      staffName={principal.staff.fullName}
      canOverride={can(principal.staff.role, 'checkin.override')}
    />
  );
}
