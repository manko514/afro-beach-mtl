import { getPrisma } from '@/lib/db/client';
import { requireStaff } from '@/lib/auth/guard';
import { EVENT_SLUG } from '@/lib/content/public-event';
import { ActionForm, Check, Field } from '@/components/admin/ActionControls';
import { updatePackage } from '../actions';
import { formatMoney, minorToMajor } from '@/lib/money';

export const dynamic = 'force-dynamic';

export default async function AdminPackagesPage() {
  await requireStaff('packages.manage');
  const db = getPrisma();
  const event = await db.event.findUniqueOrThrow({ where: { slug: EVENT_SLUG } });
  const packages = await db.boothPackage.findMany({
    where: { eventId: event.id },
    orderBy: { sortOrder: 'asc' },
    include: {
      bottles: { include: { bottle: true }, orderBy: { sortOrder: 'asc' } },
      _count: { select: { booths: true } },
    },
  });

  return (
    <div>
      <p className="eyebrow">Catalogue</p>
      <h1 className="display mt-2 text-3xl">Booth packages</h1>
      <p className="mt-4 max-w-prose text-sm leading-relaxed text-ink-muted">
        Prices are entered as amounts — type {formatMoney(100_000, 'GHS')} as 1000, and pesewas or cents
        after a decimal point if you need them. They are stored as whole pesewas and cents, which is the
        only way to add money up without rounding errors, and the conversion happens on save. A package
        stays off live sale until it is marked as approved, which is the organisers&rsquo; sign-off that
        these figures match the signed schedule.
      </p>

      <div className="mt-10 space-y-10">
        {packages.map((pkg) => (
          <section key={pkg.id} className="border border-line p-6">
            <div className="flex flex-wrap items-baseline justify-between gap-4">
              <h2 className="text-xl font-bold">{pkg.name}</h2>
              <span
                className={`px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.14em] ${
                  pkg.approval === 'APPROVED' ? 'bg-ink text-white' : 'border border-line text-ink-muted'
                }`}
              >
                {pkg.approval === 'APPROVED' ? 'Approved' : 'Provisional'}
              </span>
            </div>
            <p className="mt-1 text-xs text-ink-muted">
              {pkg._count.booths} booths assigned &middot; currently{' '}
              {formatMoney(pkg.priceGhsMinor, 'GHS')} / {formatMoney(pkg.priceUsdMinor, 'USD')}
            </p>

            <ActionForm action={updatePackage} submitLabel="Save package" className="mt-6">
              <input type="hidden" name="id" value={pkg.id} />
              <div className="grid gap-5 sm:grid-cols-2">
                <Field name="name" label="Name" defaultValue={pkg.name} required />
                <Field name="subtitle" label="Subtitle" defaultValue={pkg.subtitle} required />
                <Field
                  name="priceGhs"
                  label="Price in Ghana cedis"
                  type="number"
                  min={0.01}
                  step="0.01"
                  defaultValue={minorToMajor(pkg.priceGhsMinor, 'GHS')}
                  hint={`currently ${formatMoney(pkg.priceGhsMinor, 'GHS')}, stored as ${pkg.priceGhsMinor.toLocaleString('en-US')} pesewas`}
                  required
                />
                <Field
                  name="priceUsd"
                  label="Price in US dollars"
                  type="number"
                  min={0.01}
                  step="0.01"
                  defaultValue={minorToMajor(pkg.priceUsdMinor, 'USD')}
                  hint={`currently ${formatMoney(pkg.priceUsdMinor, 'USD')}, stored as ${pkg.priceUsdMinor.toLocaleString('en-US')} cents`}
                  required
                />
                <Field name="minGuests" label="Minimum guests" type="number" min={1} defaultValue={pkg.minGuests} required />
                <Field name="maxGuests" label="Maximum guests" type="number" min={1} defaultValue={pkg.maxGuests} required />
                <Field name="bottleCount" label="Bottles included" type="number" min={0} defaultValue={pkg.bottleCount} required />
              </div>

              <div className="mt-5">
                <label className="field-label" htmlFor={`desc-${pkg.id}`}>
                  Description
                </label>
                <textarea
                  id={`desc-${pkg.id}`}
                  name="description"
                  rows={3}
                  defaultValue={pkg.description}
                  className="field h-auto py-3"
                  required
                />
              </div>

              <div className="mt-5">
                <Check
                  name="approve"
                  defaultChecked={pkg.approval === 'APPROVED'}
                  label="These figures match the organisers’ approved package schedule."
                />
              </div>
            </ActionForm>

            <div className="mt-6 border-t border-line pt-4">
              <p className="text-[11px] uppercase tracking-[0.14em] text-ink-muted">Bottle selection</p>
              {pkg.bottles.length > 0 ? (
                <ul className="mt-2 text-sm text-ink-muted">
                  {pkg.bottles.map((entry) => (
                    <li key={entry.id}>
                      {entry.quantity} &times; {entry.bottle.name}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-2 text-sm text-ink-muted">
                  None recorded. The site shows &ldquo;confirmed against the approved package
                  schedule&rdquo; rather than a guess.
                </p>
              )}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
