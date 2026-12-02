import { getPrisma } from '@/lib/db/client';
import { requireStaff } from '@/lib/auth/guard';
import { EVENT_SLUG } from '@/lib/content/public-event';
import { ActionForm, Check, Field } from '@/components/admin/ActionControls';
import { PromoToggle } from '@/components/admin/PromoToggle';
import { createPromo } from '../actions';

export const dynamic = 'force-dynamic';

export default async function AdminPromosPage() {
  await requireStaff('promos.manage');
  const db = getPrisma();
  const event = await db.event.findUniqueOrThrow({ where: { slug: EVENT_SLUG } });
  const promos = await db.promoCode.findMany({
    where: { eventId: event.id },
    orderBy: { code: 'asc' },
  });

  return (
    <div>
      <p className="eyebrow">Marketing</p>
      <h1 className="display mt-2 text-3xl">Promotional codes</h1>
      <p className="mt-4 max-w-prose text-sm leading-relaxed text-ink-muted">
        A percentage discount is entered in basis points, so 10% is 1000 and 12.5% is 1250. That avoids
        storing a fraction and arguing about rounding later. A fixed discount is in minor units of the
        settlement currency.
      </p>
      <p className="mt-3 max-w-prose text-xs leading-relaxed text-ink-muted">
        Redemptions are claimed when an order is created, not when a code is checked, so a code with one
        use left can be validated by two people and only the one who completes an order will get it.
      </p>

      <section className="mt-10 border border-line p-6">
        <h2 className="text-sm font-semibold">New code</h2>
        <ActionForm action={createPromo} submitLabel="Create code" className="mt-5">
          <input type="hidden" name="eventId" value={event.id} />
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            <Field name="code" label="Code" required hint="Case insensitive; stored uppercase." />
            <div>
              <label className="field-label" htmlFor="promo-type">Type</label>
              <select id="promo-type" name="type" className="field" defaultValue="PERCENTAGE">
                <option value="PERCENTAGE">Percentage (basis points)</option>
                <option value="FIXED_AMOUNT">Fixed amount (minor units)</option>
              </select>
            </div>
            <Field name="value" label="Value" type="number" min={1} required hint="1000 = 10%, or 50000 = GH₵500" />
            <Field name="maxRedemptions" label="Maximum redemptions" type="number" min={1} hint="Blank = unlimited" />
            <Field name="referralOwner" label="Influencer or referral owner" hint="Optional, for attribution." />
          </div>
          <div className="mt-5 grid gap-3">
            <Check name="appliesToTickets" label="Applies to tickets" defaultChecked />
            <Check name="appliesToBooths" label="Applies to VIP booths" />
          </div>
        </ActionForm>
      </section>

      <section className="mt-12">
        <h2 className="eyebrow">Existing codes</h2>
        <table className="mt-4 w-full border-collapse text-sm">
          <thead>
            <tr className="border-y border-line text-left text-[11px] uppercase tracking-[0.14em] text-ink-muted">
              <th className="py-3 font-semibold">Code</th>
              <th className="py-3 font-semibold">Discount</th>
              <th className="py-3 font-semibold">Applies to</th>
              <th className="py-3 text-right font-semibold">Used</th>
              <th className="py-3 font-semibold">Owner</th>
              <th className="py-3 text-right font-semibold">State</th>
            </tr>
          </thead>
          <tbody>
            {promos.length === 0 ? (
              <tr><td colSpan={6} className="py-6 text-ink-muted">No codes yet.</td></tr>
            ) : null}
            {promos.map((promo) => (
              <tr key={promo.id} className="border-b border-line">
                <td className="py-3 font-mono">{promo.code}</td>
                <td className="py-3">
                  {promo.type === 'PERCENTAGE' ? `${promo.value / 100}%` : `${promo.value / 100} minor-unit fixed`}
                </td>
                <td className="py-3 text-ink-muted">
                  {[promo.appliesToTickets ? 'tickets' : null, promo.appliesToBooths ? 'booths' : null]
                    .filter(Boolean)
                    .join(', ')}
                </td>
                <td className="py-3 text-right tabular-nums">
                  {promo.redemptions}
                  {promo.maxRedemptions === null ? '' : ` / ${promo.maxRedemptions}`}
                </td>
                <td className="py-3 text-ink-muted">{promo.referralOwner ?? '—'}</td>
                <td className="py-3 text-right">
                  <PromoToggle id={promo.id} isActive={promo.isActive} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </div>
  );
}
