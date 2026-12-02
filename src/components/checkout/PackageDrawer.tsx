'use client';
import { PackageName } from '@/components/site/PackageName';

import { Panel } from '@/components/ui/Panel';
import { Photo } from '@/components/media/Photo';
import { formatMoney } from '@/lib/money';
import type { PublicEvent, PublicPackage } from '@/lib/content/public-event';

/**
 * Package detail: a drawer on desktop, a full-screen sheet on mobile, as the
 * brief asks. Everything shown here comes from the database, so an
 * administrator changing a bottle list changes this panel.
 */
export function PackageDrawer({
  event,
  pkg,
  onClose,
  onReserve,
}: {
  event: PublicEvent;
  pkg: PublicPackage | null;
  onClose: () => void;
  onReserve: (packageId: string) => void;
}) {
  if (!pkg) return null;

  const cancellation = event.policies.find((policy) => policy.slug === 'cancellation');
  const conditions = event.policies.find((policy) => policy.slug === 'reservation-conditions');

  return (
    <Panel
      open
      onClose={onClose}
      title={pkg.name}
      wide
      footer={
        <div className="flex items-center justify-between gap-4">
          <div>
            <p className="text-[11px] uppercase tracking-[0.14em] text-ink-muted">Total</p>
            <p className="text-lg font-bold">
              {formatMoney(pkg.priceGhsMinor, 'GHS')}
              <span className="ml-2 text-sm font-normal text-ink-muted">
                {formatMoney(pkg.priceUsdMinor, 'USD')}
              </span>
            </p>
          </div>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => onReserve(pkg.id)}
            disabled={pkg.availableBooths === 0}
          >
            {pkg.availableBooths === 0 ? 'Fully reserved' : 'Reserve now'}
          </button>
        </div>
      }
    >
      <div className="relative aspect-[16/10] w-full overflow-hidden border border-line">
        <Photo asset={pkg.photo} sizes="(max-width: 640px) 100vw, 42rem" />
      </div>

      <h3 className="mt-6 text-petrol">
        <PackageName slug={pkg.slug} name={pkg.name} size="drawer" />
      </h3>
      <p className="mt-1 text-sm text-ink-muted">{pkg.subtitle}</p>

      <div className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-2 border-y border-line py-4 text-sm">
        <span className="font-semibold">{formatMoney(pkg.priceGhsMinor, 'GHS')}</span>
        <span className="text-ink-muted">{formatMoney(pkg.priceUsdMinor, 'USD')}</span>
        <span className="text-ink-muted">
          {pkg.minGuests}&ndash;{pkg.maxGuests} guests
        </span>
        <span className="text-ink-muted">{pkg.bottleCount} bottles</span>
      </div>

      <p className="mt-5 max-w-prose text-sm leading-relaxed text-ink-muted">{pkg.description}</p>

      <Section title="Bottle selection">
        {pkg.bottles.length > 0 ? (
          <ul className="grid gap-4 sm:grid-cols-2">
            {pkg.bottles.map((bottle) => (
              <li key={bottle.name} className="flex items-center gap-3 border border-line p-3">
                <span className="relative block h-16 w-12 shrink-0 overflow-hidden">
                  <Photo asset={bottle.photo} sizes="48px" />
                </span>
                <span className="min-w-0">
                  <span className="block text-sm font-semibold leading-snug">{bottle.name}</span>
                  <span className="block text-xs text-ink-muted">
                    {bottle.category} &middot; {bottle.quantity} &times;
                  </span>
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="border border-line bg-surface px-4 py-3 text-sm leading-relaxed text-ink-muted">
            The {pkg.bottleCount}-bottle selection for this package is confirmed against the
            organisers&rsquo; approved package schedule and will be listed here. It is not guessed at in
            the meantime.
          </p>
        )}
      </Section>

      <Section title="Included">
        <ul className="space-y-2 text-sm">
          {pkg.inclusions.map((inclusion) => (
            <li key={inclusion.label} className="flex gap-3">
              <svg viewBox="0 0 16 16" className="mt-1 h-3 w-3 shrink-0 text-ink" aria-hidden fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M2 8.5l4 4 8-9" />
              </svg>
              <span>{inclusion.label}</span>
            </li>
          ))}
        </ul>
      </Section>

      {pkg.upgrades.length > 0 ? (
        <Section title="Available upgrades">
          <ul className="space-y-2 text-sm">
            {pkg.upgrades.map((upgrade) => (
              <li key={upgrade.id} className="flex justify-between gap-4 border-b border-line pb-2">
                <span>{upgrade.name}</span>
                <span className="font-semibold">{formatMoney(upgrade.priceGhsMinor, 'GHS')}</span>
              </li>
            ))}
          </ul>
        </Section>
      ) : (
        <Section title="Available upgrades">
          <p className="text-sm text-ink-muted">
            Additional bottles and guest passes are offered once the organisers have priced and approved
            them.
          </p>
        </Section>
      )}

      <Section title="Seating">
        <p className="text-sm leading-relaxed text-ink-muted">{pkg.seatingNote}</p>
        <p className="mt-2 text-sm text-ink-muted">
          {pkg.availableBooths} of {pkg.totalBooths} {pkg.name} booths are currently available.
        </p>
      </Section>

      <Section title="Admission">
        <p className="text-sm leading-relaxed text-ink-muted">{pkg.admissionNote}</p>
      </Section>

      <Section title="Reservation conditions">
        <p className="text-sm leading-relaxed text-ink-muted">
          Your booth is held for {event.holdMinutes} minutes while you pay. If payment is not completed in
          that time the booth is released and becomes available to other guests.
        </p>
        {conditions ? (
          <p className="mt-2 text-sm">
            <a className="underline underline-offset-4" href={`/legal/${conditions.slug}`}>
              Full reservation conditions
            </a>
          </p>
        ) : null}
      </Section>

      <Section title="Cancellation">
        <p className="text-sm leading-relaxed text-ink-muted">
          Cancellation terms are set by the organisers.
        </p>
        {cancellation ? (
          <p className="mt-2 text-sm">
            <a className="underline underline-offset-4" href={`/legal/${cancellation.slug}`}>
              Read the cancellation policy
            </a>
          </p>
        ) : null}
      </Section>

      {pkg.provisional ? (
        <p className="mt-8 border border-line bg-surface px-4 py-3 text-xs leading-relaxed text-ink-muted">
          <span className="font-semibold text-ink">Pricing shown is provisional.</span> It is confirmed
          against the organisers&rsquo; approved package schedule before sales open.
        </p>
      ) : null}
    </Panel>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mt-8">
      <h4 className="eyebrow mb-3">{title}</h4>
      {children}
    </section>
  );
}
