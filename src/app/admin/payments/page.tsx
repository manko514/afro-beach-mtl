import { getPrisma } from '@/lib/db/client';
import { requireStaff } from '@/lib/auth/guard';
import { can } from '@/lib/auth/rbac';
import { EVENT_SLUG } from '@/lib/content/public-event';
import { formatMoney } from '@/lib/money';
import { ActionForm, Check, Field } from '@/components/admin/ActionControls';
import { HoldWindowForm } from '@/components/admin/HoldWindowForm';
import { updatePaymentInstruction } from '../actions';

export const dynamic = 'force-dynamic';

const METHOD_LABEL: Record<string, string> = {
  MOBILE_MONEY: 'Mobile money (USSD)',
  CARD: 'Card',
  BANK_TRANSFER: 'Bank transfer',
};

export default async function AdminPaymentsPage() {
  const { staff } = await requireStaff('dashboard.view');
  const db = getPrisma();
  const event = await db.event.findUniqueOrThrow({ where: { slug: EVENT_SLUG } });

  const [instructions, awaiting] = await Promise.all([
    db.paymentInstruction.findMany({ where: { eventId: event.id }, orderBy: { sortOrder: 'asc' } }),
    db.order.findMany({
      where: { eventId: event.id, status: { in: ['PENDING_PAYMENT', 'PARTIALLY_PAID'] } },
      include: {
        customer: true,
        reservations: { include: { booth: true } },
        payments: { orderBy: { createdAt: 'desc' }, take: 1 },
      },
      orderBy: { createdAt: 'asc' },
    }),
  ]);

  const now = Date.now();

  return (
    <div>
      <p className="eyebrow">Money</p>
      <h1 className="display mt-2 text-3xl">Payments</h1>
      <p className="mt-4 max-w-prose text-sm leading-relaxed text-ink-muted">
        This event takes no money online. A buyer in Ghana dials a USSD code and pays by mobile money; a
        buyer abroad pays by card on VeeTickets. Nothing confirms itself — you check the money has arrived
        and record it, and only then is the booth reserved and the QR credential issued.
      </p>

      {/* ------------------------------------------------ awaiting payment */}
      <section className="mt-10">
        <h2 className="eyebrow">Awaiting payment</h2>
        <p className="mt-2 text-sm text-ink-muted">
          {awaiting.length === 0
            ? 'Nothing is waiting.'
            : `${awaiting.length} ${awaiting.length === 1 ? 'order is' : 'orders are'} holding a booth. Oldest first.`}
        </p>

        {awaiting.length > 0 ? (
          <table className="mt-4 w-full border-collapse text-sm">
            <thead>
              <tr className="border-y border-line text-left text-[11px] uppercase tracking-[0.14em] text-ink-muted">
                <th className="py-3 font-semibold">Reference</th>
                <th className="py-3 font-semibold">Customer</th>
                <th className="py-3 font-semibold">Booth</th>
                <th className="py-3 font-semibold">Paying by</th>
                <th className="py-3 text-right font-semibold">Amount</th>
                <th className="py-3 text-right font-semibold">Hold expires</th>
              </tr>
            </thead>
            <tbody>
              {awaiting.map((order) => {
                const expiresIn = order.expiresAt ? order.expiresAt.getTime() - now : null;
                const soon = expiresIn !== null && expiresIn < 2 * 60 * 60 * 1000;
                return (
                  <tr key={order.id} className="border-b border-line">
                    <td className="py-3">
                      <a className="underline underline-offset-4" href={`/admin/orders/${order.reference}`}>
                        {order.reference}
                      </a>
                      {order.salesMode === 'SANDBOX' ? (
                        <span className="ml-2 text-[10px] uppercase tracking-[0.12em] text-ink-muted">
                          test
                        </span>
                      ) : null}
                    </td>
                    <td className="py-3">
                      {order.customer.fullName}
                      <span className="block text-xs text-ink-muted">{order.customer.phoneE164}</span>
                    </td>
                    <td className="py-3 text-ink-muted">
                      {order.reservations.map((reservation) => reservation.booth.code).join(', ') || '—'}
                    </td>
                    <td className="py-3 text-ink-muted">
                      {order.payments[0] ? METHOD_LABEL[order.payments[0].method] : 'not chosen'}
                    </td>
                    <td className="py-3 text-right tabular-nums">
                      {formatMoney(order.totalMinor, order.currency)}
                    </td>
                    <td className={`py-3 text-right text-xs ${soon ? 'font-semibold text-ink' : 'text-ink-muted'}`}>
                      {order.expiresAt
                        ? expiresIn !== null && expiresIn < 0
                          ? 'overdue'
                          : `${Math.max(0, Math.round((expiresIn ?? 0) / 3_600_000))}h`
                        : '—'}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        ) : null}

        <p className="mt-4 max-w-prose text-xs leading-relaxed text-ink-muted">
          Open an order to record its payment. That confirms the booth, issues the credential, and records
          your name against the confirmation.
        </p>
      </section>

      {/* ------------------------------------------------ hold window */}
      <section className="mt-12 border border-line p-6">
        <h2 className="text-sm font-semibold">How long a booth is held</h2>
        <p className="mt-2 max-w-prose text-xs leading-relaxed text-ink-muted">
          Currently {Math.round(event.holdMinutes / 60)} hours. The customer has to leave the site, dial,
          pay, and then somebody here has to see the money — so this is measured in hours, not minutes. Too
          short and you release booths people have paid for; too long and a booth sits unavailable because
          someone changed their mind.
        </p>
        {can(staff.role, 'settings.manage') ? (
          <HoldWindowForm eventId={event.id} hours={Math.round(event.holdMinutes / 60)} />
        ) : null}
      </section>

      {/* ------------------------------------------------ instructions */}
      <section className="mt-12">
        <h2 className="eyebrow">What customers are told to do</h2>
        <p className="mt-2 max-w-prose border border-line bg-surface px-4 py-3 text-xs leading-relaxed text-ink-muted">
          <span className="font-semibold text-ink">Check every digit.</span> These steps tell a customer
          where to send money. If a merchant number is wrong, the money is gone and this site is what told
          them where to send it. Nothing can be approved while a step still reads &ldquo;TO BE
          CONFIRMED&rdquo;, and unapproved instructions block live sales.
        </p>

        <div className="mt-6 space-y-8">
          {instructions.map((instruction) => (
            <div key={instruction.id} className="border border-line p-6">
              <div className="flex flex-wrap items-baseline justify-between gap-3">
                <h3 className="text-lg font-bold">{METHOD_LABEL[instruction.method] ?? instruction.method}</h3>
                <span
                  className={`px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.14em] ${
                    instruction.approval === 'APPROVED'
                      ? 'bg-ink text-white'
                      : 'border border-line text-ink-muted'
                  }`}
                >
                  {instruction.approval === 'APPROVED' ? 'Approved' : 'Provisional'}
                  {instruction.isActive ? '' : ' · hidden'}
                </span>
              </div>

              <ActionForm action={updatePaymentInstruction} submitLabel="Save instructions" className="mt-5">
                <input type="hidden" name="id" value={instruction.id} />
                <div className="grid gap-5 sm:grid-cols-2">
                  <Field name="label" label="Option name at checkout" defaultValue={instruction.label} required />
                  <Field name="summary" label="One line beneath it" defaultValue={instruction.summary} />
                  <Field name="heading" label="Heading on the instruction screen" defaultValue={instruction.heading} required />
                  <Field
                    name="externalUrl"
                    label="Payment link (https)"
                    defaultValue={instruction.externalUrl}
                    hint="For the card route: the VeeTickets event page."
                  />
                </div>

                <div className="mt-5">
                  <label className="field-label" htmlFor={`steps-${instruction.id}`}>
                    Steps, one per line
                  </label>
                  <textarea
                    id={`steps-${instruction.id}`}
                    name="steps"
                    rows={8}
                    defaultValue={instruction.steps.join('\n')}
                    className="field h-auto py-3 font-mono text-xs"
                    required
                  />
                  <p className="mt-1.5 text-xs text-ink-muted">
                    <code>{'{amount}'}</code>, <code>{'{reference}'}</code> and{' '}
                    <code>{'{event}'}</code> are replaced with the order&rsquo;s own values.
                  </p>
                </div>

                <div className="mt-5">
                  <label className="field-label" htmlFor={`note-${instruction.id}`}>
                    Note after the steps
                  </label>
                  <textarea
                    id={`note-${instruction.id}`}
                    name="note"
                    rows={3}
                    defaultValue={instruction.note ?? ''}
                    className="field h-auto py-3"
                  />
                </div>

                <div className="mt-5 grid gap-3">
                  <Check name="isActive" label="Offer this method at checkout" defaultChecked={instruction.isActive} />
                  <Check
                    name="approve"
                    label="I have checked every digit against the organisers’ own account."
                    defaultChecked={instruction.approval === 'APPROVED'}
                  />
                </div>
              </ActionForm>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
