'use client';

import { useEffect, useMemo, useState } from 'react';
import type { PublicBooth, PublicPackage, PublicZone } from '@/lib/content/public-event';
import { formatMoney } from '@/lib/money';

/**
 * The seating plan.
 *
 * Built from absolutely-positioned HTML buttons rather than an SVG, for two
 * reasons: every booth is then a real focusable control with a real label, so
 * the plan is usable from a keyboard and a screen reader; and the text stays
 * upright and legible when the plan is stretched to fit a phone.
 *
 * The layout itself is data — percentages held per booth — so uploading the
 * approved Alora plan and moving the booths onto it is an admin task, not a
 * code change. Nothing here assumes the current grid is real, and the banner
 * says so while it is not.
 */

export type BoothState = PublicBooth['state'];

const STATE_STYLE: Record<BoothState, string> = {
  AVAILABLE: 'border-petrol bg-canvas text-petrol hover:bg-petrol hover:text-white',
  HELD: 'border-line bg-surface text-ink-muted',
  RESERVED: 'border-transparent bg-petrol text-white',
  UNAVAILABLE: 'border-line bg-surface text-ink-muted opacity-50',
};

const ZONE_STYLE: Record<string, string> = {
  STAGE: 'bg-petrol text-white',
  DJ_BOOTH: 'bg-petrol/80 text-white',
  DANCE_FLOOR: 'border border-dashed border-line text-ink-muted',
  BAR: 'bg-surface text-ink-muted border border-line',
  ENTRANCE: 'border border-accent text-ink',
  EXIT: 'border border-line text-ink-muted',
  FACILITY: 'border border-line text-ink-muted',
};

export function SeatingPlan({
  booths,
  zones,
  selectedBoothId,
  onSelect,
  restrictToPackageId,
  live = false,
  provisional = false,
  planImageUrl = null,
  planAspectRatio = null,
  packages = [],
  onReserve,
}: {
  booths: PublicBooth[];
  zones: PublicZone[];
  selectedBoothId?: string | null;
  onSelect?: (booth: PublicBooth) => void;
  /** When set, booths of other packages are shown but cannot be chosen. */
  restrictToPackageId?: string | null;
  /** Polls availability while mounted. */
  live?: boolean;
  provisional?: boolean;
  /** The venue's own drawing. When present, markers sit on top of it. */
  planImageUrl?: string | null;
  /** Width / height of that drawing, so the container matches it exactly. */
  planAspectRatio?: number | null;
  /** Needed to describe a position when it is tapped. */
  packages?: PublicPackage[];
  /**
   * Browse mode: tapping a position opens a card describing it, with a way
   * through to checkout. Without this, the plan is read-only or — with
   * onSelect — a picker inside checkout.
   */
  onReserve?: (booth: PublicBooth, pkg: PublicPackage) => void;
}) {
  const [states, setStates] = useState<Record<string, BoothState>>({});
  const [detailId, setDetailId] = useState<string | null>(null);

  useEffect(() => {
    if (!live) return;
    let cancelled = false;

    const poll = async () => {
      try {
        const response = await fetch('/api/booths', { cache: 'no-store' });
        if (!response.ok) return;
        const body = (await response.json()) as { booths: { id: string; state: BoothState }[] };
        if (cancelled) return;
        setStates(Object.fromEntries(body.booths.map((booth) => [booth.id, booth.state])));
      } catch {
        // A failed poll leaves the last known states in place; the order
        // transaction is what actually decides, so stale paint is harmless.
      }
    };

    void poll();
    const timer = setInterval(poll, 15_000);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [live]);

  useEffect(() => {
    if (!detailId) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setDetailId(null);
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [detailId]);

  const resolved = useMemo(
    () => booths.map((booth) => ({ ...booth, state: states[booth.id] ?? booth.state })),
    [booths, states],
  );

  const detail = detailId ? (resolved.find((booth) => booth.id === detailId) ?? null) : null;
  const detailPackage = detail?.packageId
    ? (packages.find((pkg) => pkg.id === detail.packageId) ?? null)
    : null;

  const counts = useMemo(() => {
    const scope = restrictToPackageId
      ? resolved.filter((booth) => booth.packageId === restrictToPackageId)
      : resolved;
    return {
      available: scope.filter((booth) => booth.state === 'AVAILABLE').length,
      total: scope.length,
    };
  }, [resolved, restrictToPackageId]);

  return (
    <div>
      {provisional ? (
        <p className="mb-4 border border-line bg-surface px-4 py-3 text-xs leading-relaxed text-ink-muted">
          <span className="font-semibold text-ink">Positions are not yet confirmed.</span>{' '}
          {planImageUrl
            ? 'The plan is the venue’s own drawing. Which package each position belongs to, and how many guests it seats, are being confirmed with the organisers.'
            : 'This is a placeholder arrangement. The venue’s own floor plan replaces it once supplied.'}
        </p>
      ) : null}

      <div
        className="relative w-full border border-line bg-canvas"
        style={{ aspectRatio: planAspectRatio ?? 10 / 9 }}
        onClick={(event) => {
          // A tap on the drawing itself, rather than on a marker, dismisses.
          if (event.target === event.currentTarget) setDetailId(null);
        }}
      >
        {planImageUrl ? (
          /* eslint-disable-next-line @next/next/no-img-element -- the drawing is
             served from our own origin at a known size; the optimiser would
             only soften the line work. */
          <img
            src={planImageUrl}
            alt="Floor plan of the venue showing the numbered seating positions"
            className="absolute inset-0 h-full w-full object-contain"
          />
        ) : null}

        {/* The real drawing has its own stage, bar and pool; the synthetic
            zones are only for the placeholder layout. */}
        {(planImageUrl ? [] : zones).map((zone) => (
          <div
            key={zone.id}
            className={`absolute flex items-center justify-center text-[9px] font-semibold uppercase tracking-[0.14em] sm:text-[10px] ${
              ZONE_STYLE[zone.kind] ?? ZONE_STYLE.FACILITY
            }`}
            style={{
              left: `${zone.x}%`,
              top: `${zone.y}%`,
              width: `${zone.width}%`,
              height: `${zone.height}%`,
            }}
          >
            {zone.label}
          </div>
        ))}

        {resolved.map((booth) => {
          const wrongPackage = Boolean(restrictToPackageId && booth.packageId !== restrictToPackageId);
          const pickable = booth.state === 'AVAILABLE' && !wrongPackage && Boolean(onSelect);
          // In browse mode every position is tappable, including the ones that
          // have gone: being told "reserved" is more use than a dead marker.
          const browsable = Boolean(onReserve) && !wrongPackage;
          const selectable = pickable || browsable;
          const selected = selectedBoothId === booth.id || detailId === booth.id;

          return (
            <button
              key={booth.id}
              type="button"
              disabled={!selectable}
              onClick={() => {
                if (pickable) {
                  onSelect?.(booth);
                  return;
                }
                if (browsable) setDetailId(detailId === booth.id ? null : booth.id);
              }}
              aria-expanded={browsable ? detailId === booth.id : undefined}
              aria-pressed={selected}
              aria-label={`Booth ${booth.code}, ${booth.section}, ${booth.packageName ?? 'unassigned'}, ${
                booth.isAccessible ? 'step-free access, ' : ''
              }${describe(booth.state, wrongPackage)}`}
              title={`${booth.code} · ${booth.packageName ?? ''}`}
              className={`absolute flex items-center justify-center border text-[8px] font-semibold leading-none transition-colors sm:text-[9px] ${
                planImageUrl ? 'rounded-full shadow-[0_0_0_2px_rgba(255,255,255,0.9)]' : ''
              } ${selected ? 'border-accent bg-accent text-ink' : STATE_STYLE[booth.state]} ${
                wrongPackage ? 'opacity-30' : ''
              } ${selectable ? 'cursor-pointer' : 'cursor-default'}`}
              style={{
                left: `${booth.x}%`,
                top: `${booth.y}%`,
                width: `${booth.width}%`,
                height: `${booth.height}%`,
                // On the real drawing a position is a point, so the marker is
                // centred on it. On the placeholder grid it is a rectangle, and
                // the coordinate is its corner.
                ...(planImageUrl ? { transform: 'translate(-50%, -50%)' } : {}),
              }}
            >
              {booth.code}
              {booth.isAccessible ? <span className="ml-0.5 text-[7px]">&#9679;</span> : null}
            </button>
          );
        })}

        {detail && detailPackage ? (
          <BoothCard
            booth={detail}
            pkg={detailPackage}
            onClose={() => setDetailId(null)}
            onReserve={() => {
              setDetailId(null);
              onReserve?.(detail, detailPackage);
            }}
          />
        ) : null}
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-2 text-[11px] text-ink-muted">
        <Key className="border border-petrol bg-canvas" label="Available" />
        <Key className="border border-line bg-surface" label="On hold" />
        <Key className="bg-petrol" label="Reserved" />
        <Key className="border border-line bg-surface opacity-50" label="Not for sale" />
        <span className="flex items-center gap-1.5">
          <span aria-hidden className="text-ink">
            &#9679;
          </span>
          Step-free access
        </span>
        <span className="ml-auto font-semibold text-ink">
          {counts.available} of {counts.total} available
        </span>
      </div>
    </div>
  );
}

function describe(state: BoothState, wrongPackage: boolean): string {
  if (wrongPackage) return 'belongs to a different package';
  switch (state) {
    case 'AVAILABLE':
      return 'available';
    case 'HELD':
      return 'currently held by another guest';
    case 'RESERVED':
      return 'reserved';
    case 'UNAVAILABLE':
      return 'not for sale';
  }
}

function Key({ className, label }: { className: string; label: string }) {
  return (
    <span className="flex items-center gap-1.5">
      <span aria-hidden className={`inline-block h-3 w-5 ${className}`} />
      {label}
    </span>
  );
}

/**
 * The card that opens when a position is tapped.
 *
 * Anchored to the marker and nudged so it never runs off the drawing: it opens
 * downwards from a position in the top half and upwards from one in the bottom,
 * and aligns its left edge, centre or right edge depending on how close to a
 * side the marker is. The plan is only a few hundred pixels wide on a phone,
 * and a card hanging off the edge is worse than no card.
 */
function BoothCard({
  booth,
  pkg,
  onClose,
  onReserve,
}: {
  booth: PublicBooth;
  pkg: PublicPackage;
  onClose: () => void;
  onReserve: () => void;
}) {
  const available = booth.state === 'AVAILABLE';
  const below = booth.y < 50;
  const translateX = booth.x < 28 ? '-10%' : booth.x > 72 ? '-90%' : '-50%';
  const translateY = below ? 'calc(0.9rem)' : 'calc(-100% - 0.9rem)';

  return (
    <div
      role="dialog"
      aria-label={`Position ${booth.code}`}
      className="absolute z-30 w-60 border border-ink bg-canvas p-4 text-left sm:w-64"
      style={{ left: `${booth.x}%`, top: `${booth.y}%`, transform: `translate(${translateX}, ${translateY})` }}
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-[10px] uppercase tracking-[0.14em] text-ink-muted">Position {booth.code}</p>
          <p className="mt-1 text-base font-bold leading-tight">{pkg.name}</p>
          <p className="text-[11px] text-ink-muted">{booth.section}</p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="-mr-1 -mt-1 flex h-7 w-7 shrink-0 items-center justify-center text-ink"
        >
          <svg viewBox="0 0 20 20" className="h-3 w-3" aria-hidden fill="none" stroke="currentColor" strokeWidth="1.8">
            <path d="M4 4l12 12M16 4L4 16" />
          </svg>
        </button>
      </div>

      <div className="mt-3 flex items-baseline gap-2 border-y border-line py-2">
        <span className="text-sm font-bold">{formatMoney(pkg.priceGhsMinor, 'GHS')}</span>
        <span className="text-[11px] text-ink-muted">{formatMoney(pkg.priceUsdMinor, 'USD')}</span>
      </div>

      <p className="mt-2 text-[11px] text-ink-muted">
        Up to {pkg.maxGuests} guests &middot; {pkg.bottleCount} bottles
        {booth.isAccessible ? ' · step-free' : ''}
      </p>

      {pkg.bottles.length > 0 ? (
        <ul className="mt-2 max-h-28 space-y-0.5 overflow-y-auto text-[11px] leading-relaxed text-ink-muted">
          {pkg.bottles.map((bottle) => (
            <li key={bottle.name}>
              {bottle.quantity} &times; {bottle.name}
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-2 text-[11px] leading-relaxed text-ink-muted">
          Bottle selection confirmed against the approved package schedule.
        </p>
      )}

      <div className="mt-3">
        {available ? (
          <button type="button" className="btn btn-primary h-10 w-full text-xs" onClick={onReserve}>
            Reserve now
          </button>
        ) : (
          <p className="border border-line bg-surface px-3 py-2 text-center text-[11px] uppercase tracking-[0.12em] text-ink-muted">
            {booth.state === 'RESERVED'
              ? 'Already reserved'
              : booth.state === 'HELD'
                ? 'Held by another guest'
                : 'Not for sale'}
          </p>
        )}
      </div>
    </div>
  );
}
