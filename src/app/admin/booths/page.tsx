import { getPrisma } from '@/lib/db/client';
import { requireStaff } from '@/lib/auth/guard';
import { EVENT_SLUG } from '@/lib/content/public-event';
import { ActionButton } from '@/components/admin/ActionControls';
import { BoothRow } from '@/components/admin/BoothRow';
import { approveAllBooths } from '../actions';

export const dynamic = 'force-dynamic';

export default async function AdminBoothsPage() {
  await requireStaff('booths.manage');
  const db = getPrisma();
  const event = await db.event.findUniqueOrThrow({
    where: { slug: EVENT_SLUG },
    include: { floorPlanAsset: true },
  });
  const now = new Date();

  const booths = await db.booth.findMany({
    where: { eventId: event.id },
    orderBy: [{ section: 'asc' }, { code: 'asc' }],
    include: {
      package: { select: { name: true } },
      reservations: {
        where: { status: { in: ['HELD', 'CONFIRMED'] } },
        include: { order: { select: { reference: true } } },
      },
    },
  });

  const provisional = booths.filter((booth) => booth.approval !== 'APPROVED').length;
  const bySection = new Map<string, typeof booths>();
  for (const booth of booths) {
    const list = bySection.get(booth.section) ?? [];
    list.push(booth);
    bySection.set(booth.section, list);
  }

  return (
    <div>
      <p className="eyebrow">Inventory</p>
      <h1 className="display mt-2 text-3xl">Booths</h1>

      <div className="mt-6 border border-line bg-surface p-5">
        <h2 className="text-sm font-semibold">Floor plan</h2>
        <p className="mt-2 max-w-prose text-sm leading-relaxed text-ink-muted">
          The approved Alora floor plan is asset{' '}
          <span className="font-mono text-xs">{event.floorPlanAsset?.key ?? 'FLOORPLAN-01'}</span>, currently{' '}
          {event.floorPlanAsset?.status.toLowerCase() ?? 'required'}. Upload it on the{' '}
          <a className="underline underline-offset-4" href="/admin/content">
            content and media
          </a>{' '}
          screen. Until it is approved, the positions below are a placeholder grid and every booth is marked
          provisional.
        </p>
        {provisional > 0 ? (
          <div className="mt-4">
            <ActionButton
              // Bound rather than wrapped: an inline closure defined here is
              // not a server action and cannot cross into a client component.
              action={approveAllBooths.bind(null, event.id)}
              label={`Approve all ${provisional} provisional booths`}
              className="btn btn-secondary"
              confirm="Confirm that every booth number, section and position matches the approved floor plan?"
            />
          </div>
        ) : (
          <p className="mt-4 text-sm font-semibold">All {booths.length} booths are approved.</p>
        )}
      </div>

      {[...bySection.entries()].map(([section, list]) => (
        <section key={section} className="mt-10">
          <h2 className="eyebrow">{section}</h2>
          <table className="mt-3 w-full border-collapse text-sm">
            <thead>
              <tr className="border-y border-line text-left text-[11px] uppercase tracking-[0.14em] text-ink-muted">
                <th className="py-3 font-semibold">Booth</th>
                <th className="py-3 font-semibold">Package</th>
                <th className="py-3 text-right font-semibold">Capacity</th>
                <th className="py-3 font-semibold">State</th>
                <th className="py-3 font-semibold">Order</th>
                <th className="py-3 text-right font-semibold">On sale</th>
              </tr>
            </thead>
            <tbody>
              {list.map((booth) => {
                const confirmed = booth.reservations.find((r) => r.status === 'CONFIRMED');
                const held = booth.reservations.find((r) => r.status === 'HELD' && r.heldUntil > now);
                return (
                  <BoothRow
                    key={booth.id}
                    booth={{
                      id: booth.id,
                      code: booth.code,
                      packageName: booth.package?.name ?? '—',
                      capacity: booth.capacity,
                      isSellable: booth.isSellable,
                      isAccessible: booth.isAccessible,
                      provisional: booth.approval !== 'APPROVED',
                      state: !booth.isSellable
                        ? 'Off sale'
                        : confirmed
                          ? 'Reserved'
                          : held
                            ? 'On hold'
                            : 'Available',
                      orderReference: confirmed?.order.reference ?? held?.order.reference ?? null,
                      unavailableReason: booth.unavailableReason,
                    }}
                  />
                );
              })}
            </tbody>
          </table>
        </section>
      ))}
    </div>
  );
}
