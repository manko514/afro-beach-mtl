import { getPrisma } from '@/lib/db/client';
import { requireStaff } from '@/lib/auth/guard';
import { EVENT_SLUG } from '@/lib/content/public-event';
import { ActionForm, Check, Field } from '@/components/admin/ActionControls';
import { updateTicket } from '../actions';

export const dynamic = 'force-dynamic';

export default async function AdminTicketsPage() {
  await requireStaff('tickets.manage');
  const db = getPrisma();
  const event = await db.event.findUniqueOrThrow({ where: { slug: EVENT_SLUG } });
  const tickets = await db.ticketCategory.findMany({
    where: { eventId: event.id },
    orderBy: { sortOrder: 'asc' },
  });

  return (
    <div>
      <p className="eyebrow">Catalogue</p>
      <h1 className="display mt-2 text-3xl">Ticket categories</h1>
      <p className="mt-4 max-w-prose text-sm leading-relaxed text-ink-muted">
        Prices here are entered in whole currency — 350 means GH&cent;350.00 — because unlike package
        prices these are typed from a printed schedule rather than copied from a database. A category with
        no price is shown on the site as &ldquo;pricing to be announced&rdquo; and cannot be bought. Leave
        inventory blank for unlimited.
      </p>

      <div className="mt-10 space-y-8">
        {tickets.map((ticket) => (
          <section key={ticket.id} className="border border-line p-6">
            <div className="flex flex-wrap items-baseline justify-between gap-4">
              <h2 className="text-lg font-bold">{ticket.name}</h2>
              <span className="text-xs text-ink-muted">
                {ticket.sold} sold
                {ticket.inventory === null ? '' : ` of ${ticket.inventory}`} &middot;{' '}
                {ticket.approval === 'APPROVED' ? 'approved' : 'provisional'}
              </span>
            </div>

            <ActionForm action={updateTicket} submitLabel="Save category" className="mt-6">
              <input type="hidden" name="id" value={ticket.id} />
              <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
                <Field
                  name="priceGhs"
                  label="Price, GHS"
                  type="number"
                  step="0.01"
                  min={0}
                  defaultValue={ticket.priceGhsMinor === null ? '' : ticket.priceGhsMinor / 100}
                  hint="Blank = not on sale"
                />
                <Field
                  name="priceUsd"
                  label="Price, USD"
                  type="number"
                  step="0.01"
                  min={0}
                  defaultValue={ticket.priceUsdMinor === null ? '' : ticket.priceUsdMinor / 100}
                  hint="Blank = not on sale"
                />
                <Field
                  name="inventory"
                  label="Inventory"
                  type="number"
                  min={0}
                  defaultValue={ticket.inventory ?? ''}
                  hint="Blank = unlimited"
                />
                <Field
                  name="maxPerOrder"
                  label="Maximum per order"
                  type="number"
                  min={1}
                  defaultValue={ticket.maxPerOrder}
                  required
                />
              </div>
              <div className="mt-5">
                <Check
                  name="approve"
                  defaultChecked={ticket.approval === 'APPROVED'}
                  label="This price is the organisers’ approved price."
                />
              </div>
            </ActionForm>
          </section>
        ))}
      </div>
    </div>
  );
}
