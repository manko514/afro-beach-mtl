import type { Metadata } from 'next';
import { currentStaff } from '@/lib/auth/session';
import { permissionsFor } from '@/lib/auth/rbac';
import { SignOutButton } from '@/components/admin/SignOutButton';

export const metadata: Metadata = { robots: { index: false, follow: false } };
export const dynamic = 'force-dynamic';

const NAV = [
  { href: '/admin', label: 'Overview', permission: 'dashboard.view' },
  { href: '/admin/orders', label: 'Orders', permission: 'orders.view' },
  { href: '/admin/payments', label: 'Payments', permission: 'dashboard.view' },
  { href: '/admin/packages', label: 'Packages', permission: 'packages.manage' },
  { href: '/admin/booths', label: 'Booths', permission: 'booths.manage' },
  { href: '/admin/tickets', label: 'Tickets', permission: 'tickets.manage' },
  { href: '/admin/promos', label: 'Promotions', permission: 'promos.manage' },
  { href: '/admin/content', label: 'Content & media', permission: 'content.manage' },
  { href: '/admin/countdown', label: 'Countdown', permission: 'content.manage' },
  { href: '/admin/people', label: 'People', permission: 'dashboard.view' },
  { href: '/admin/audit', label: 'Audit log', permission: 'audit.view' },
] as const;

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const principal = await currentStaff();

  // The sign-in page lives under /admin too, so an unauthenticated visitor is
  // simply given the bare shell; the page itself redirects where it must.
  if (!principal) return <>{children}</>;

  const allowed = permissionsFor(principal.staff.role);

  return (
    <div className="min-h-screen bg-canvas">
      <header className="border-b border-line">
        <div className="shell flex h-16 items-center justify-between gap-6">
          <div className="flex items-baseline gap-4">
            <span className="text-sm font-bold uppercase tracking-tight">Afro Beach</span>
            <span className="text-[11px] uppercase tracking-[0.18em] text-ink-muted">Administration</span>
          </div>
          <div className="flex items-center gap-4 text-sm">
            <span className="hidden text-ink-muted sm:inline">
              {principal.staff.fullName} &middot; {principal.staff.role.replace('_', ' ').toLowerCase()}
            </span>
            <SignOutButton />
          </div>
        </div>
      </header>

      <nav aria-label="Administration" className="border-b border-line bg-surface">
        <ul className="shell flex gap-6 overflow-x-auto py-0">
          {NAV.filter((item) => allowed.includes(item.permission)).map((item) => (
            <li key={item.href}>
              <a href={item.href} className="block whitespace-nowrap py-3 text-sm hover:underline">
                {item.label}
              </a>
            </li>
          ))}
          <li className="ml-auto">
            <a href="/checkin" className="block whitespace-nowrap py-3 text-sm hover:underline">
              Check-in
            </a>
          </li>
        </ul>
      </nav>

      <main className="shell py-10">{children}</main>
    </div>
  );
}
