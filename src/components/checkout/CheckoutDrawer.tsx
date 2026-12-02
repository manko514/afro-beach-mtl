'use client';

import { useEffect, useMemo, useState } from 'react';
import { Panel } from '@/components/ui/Panel';
import { SeatingPlan } from '@/components/site/SeatingPlan';
import { formatMoney, type Currency } from '@/lib/money';
import type { PublicEvent } from '@/lib/content/public-event';

export type CheckoutIntent =
  | { kind: 'BOOTH'; packageId: string; boothId: string | null }
  | { kind: 'TICKETS' };

type Step = 'booth' | 'extras' | 'tickets' | 'details' | 'review' | 'instructions';

type Channel = 'CARD' | 'MOBILE_MONEY' | 'BANK_TRANSFER';

const DIAL_CODES = [
  { code: '+233', label: 'Ghana +233' },
  { code: '+1', label: 'Canada / US +1' },
  { code: '+44', label: 'United Kingdom +44' },
  { code: '+234', label: 'Nigeria +234' },
  { code: '+27', label: 'South Africa +27' },
  { code: '+225', label: "Côte d'Ivoire +225" },
  { code: '+49', label: 'Germany +49' },
  { code: '+33', label: 'France +33' },
];

/**
 * Checkout.
 *
 * One panel, no page transitions, in the order the brief sets out: choose,
 * pick a booth, add approved extras, give us your details, check the total,
 * choose how to pay.
 *
 * Two things it refuses to do. It never sends a price — the server prices the
 * order from its own rows and the summary re-renders from the response. And it
 * never claims a payment succeeded: that word only appears after the server has
 * verified with the provider, on the confirmation page.
 */
export function CheckoutDrawer({
  event,
  intent,
  onClose,
}: {
  event: PublicEvent;
  intent: CheckoutIntent | null;
  onClose: () => void;
}) {
  const pkg = useMemo(
    () => (intent?.kind === 'BOOTH' ? event.packages.find((p) => p.id === intent.packageId) ?? null : null),
    [event.packages, intent],
  );

  const [step, setStep] = useState<Step>('booth');
  const [boothId, setBoothId] = useState<string | null>(null);
  const [upgrades, setUpgrades] = useState<Record<string, number>>({});
  const [ticketQty, setTicketQty] = useState<Record<string, number>>({});
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [dial, setDial] = useState('+233');
  const [localNumber, setLocalNumber] = useState('');
  const [marketingOptIn, setMarketingOptIn] = useState(false);
  const [promoCode, setPromoCode] = useState('');
  const [channel, setChannel] = useState<Channel | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [instructions, setInstructions] = useState<{
    heading: string;
    lines: string[];
    note?: string;
    externalUrl?: string;
    reference: string;
    token: string;
  } | null>(null);

  // Reset whenever a new intent opens, so a previous attempt never leaks in.
  useEffect(() => {
    if (!intent) return;
    setStep(intent.kind === 'BOOTH' ? 'booth' : 'tickets');
    setBoothId(intent.kind === 'BOOTH' ? intent.boothId : null);
    setUpgrades({});
    setTicketQty({});
    setError(null);
    setInstructions(null);
    setBusy(false);
    setChannel(event.paymentMethods[0]?.channel ?? null);
  }, [intent, event.paymentMethods]);

  if (!intent) return null;

  const currency: Currency = event.settlementCurrency;
  const selectedBooth = event.booths.find((booth) => booth.id === boothId) ?? null;

  const lines: { label: string; detail?: string; quantity: number; unitMinor: number }[] = [];
  if (intent.kind === 'BOOTH' && pkg) {
    lines.push({
      label: `${pkg.name} — ${pkg.subtitle}`,
      detail: selectedBooth ? `Booth ${selectedBooth.code}, ${selectedBooth.section}` : undefined,
      quantity: 1,
      unitMinor: currency === 'GHS' ? pkg.priceGhsMinor : pkg.priceUsdMinor,
    });
    for (const upgrade of pkg.upgrades) {
      const quantity = upgrades[upgrade.id] ?? 0;
      if (quantity > 0) {
        lines.push({
          label: upgrade.name,
          quantity,
          unitMinor: currency === 'GHS' ? upgrade.priceGhsMinor : upgrade.priceUsdMinor,
        });
      }
    }
  } else {
    for (const ticket of event.tickets) {
      const quantity = ticketQty[ticket.id] ?? 0;
      const price = currency === 'GHS' ? ticket.priceGhsMinor : ticket.priceUsdMinor;
      if (quantity > 0 && price !== null) {
        lines.push({ label: ticket.name, quantity, unitMinor: price });
      }
    }
  }

  const subtotalMinor = lines.reduce((total, line) => total + line.unitMinor * line.quantity, 0);

  const hasUpgrades = Boolean(pkg && pkg.upgrades.length > 0);
  const phoneE164 = `${dial}${localNumber.replace(/\D/g, '').replace(/^0+/, '')}`;
  const detailsComplete =
    fullName.trim().length >= 2 && /.+@.+\..+/.test(email) && localNumber.replace(/\D/g, '').length >= 6;

  const anyTickets = Object.values(ticketQty).some((quantity) => quantity > 0);

  async function placeOrder() {
    setBusy(true);
    setError(null);
    try {
      const cart =
        intent!.kind === 'BOOTH'
          ? {
              kind: 'BOOTH' as const,
              packageId: intent!.packageId,
              boothId: boothId!,
              guestCount: pkg!.maxGuests,
              upgrades: Object.entries(upgrades)
                .filter(([, quantity]) => quantity > 0)
                .map(([upgradeId, quantity]) => ({ upgradeId, quantity })),
            }
          : {
              kind: 'TICKETS' as const,
              lines: Object.entries(ticketQty)
                .filter(([, quantity]) => quantity > 0)
                .map(([ticketId, quantity]) => ({ ticketId, quantity })),
            };

      const orderResponse = await fetch('/api/checkout/orders', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          customer: { fullName: fullName.trim(), email: email.trim(), phoneE164, marketingOptIn },
          cart,
          promoCode: promoCode.trim() || undefined,
        }),
      });
      const orderBody = (await orderResponse.json()) as
        | { reference: string; token: string; totalMinor: number; currency: Currency }
        | { error: string; code?: string };

      if (!orderResponse.ok) {
        throw new Error('error' in orderBody ? orderBody.error : 'The order could not be created.');
      }
      const order = orderBody as { reference: string; token: string };

      const payResponse = await fetch('/api/checkout/payments', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ reference: order.reference, channel }),
      });
      const payBody = (await payResponse.json()) as Record<string, unknown>;
      if (!payResponse.ok) {
        throw new Error((payBody.error as string) ?? 'The payment could not be started.');
      }

      if (payBody.kind === 'redirect') {
        window.location.href = payBody.authorizationUrl as string;
        return;
      }
      if (payBody.kind === 'instructions') {
        const detail = payBody.instructions as {
          heading: string;
          lines: string[];
          note?: string;
          externalUrl?: string;
        };
        setInstructions({ ...detail, reference: order.reference, token: order.token });
        setStep('instructions');
        setBusy(false);
        return;
      }
      window.location.href = `/order/${order.reference}?t=${order.token}`;
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Something went wrong. Please try again.');
      setBusy(false);
    }
  }

  const title = intent.kind === 'BOOTH' ? 'Reserve a VIP booth' : 'Get tickets';

  return (
    <Panel open onClose={onClose} title={title} wide footer={<Footer />}>
      <Steps step={step} kind={intent.kind} hasUpgrades={hasUpgrades} />

      {event.salesMode === 'SANDBOX' ? (
        <p className="mb-6 border border-ink px-4 py-3 text-xs leading-relaxed">
          <span className="font-semibold">Test mode.</span> This event is in sandbox. Orders placed here
          are test records and no money moves.
        </p>
      ) : null}

      {step === 'booth' && pkg ? (
        <div>
          <h3 className="display text-2xl text-petrol">Choose your booth</h3>
          <p className="mt-2 max-w-prose text-sm leading-relaxed text-ink-muted">
            {pkg.name} positions are highlighted; the rest of the plan is shown for context. Your booth is
            held for {Math.round(event.holdMinutes / 60)} hours once you place the order.
          </p>
          <div className="mt-6">
            <SeatingPlan
              booths={event.booths}
              zones={event.zones}
              selectedBoothId={boothId}
              onSelect={(booth) => setBoothId(booth.id)}
              restrictToPackageId={pkg.id}
              live
              provisional={event.booths.some((booth) => booth.provisional)}
              planImageUrl={event.floorPlanUrl}
              planAspectRatio={event.floorPlanAspect}
            />
          </div>
          <div className="mt-6 flex items-center justify-between gap-4">
            <p className="text-sm text-ink-muted">
              {selectedBooth ? (
                <>
                  Selected: <span className="font-semibold text-ink">Booth {selectedBooth.code}</span>,{' '}
                  {selectedBooth.section}
                </>
              ) : (
                'No booth selected yet.'
              )}
            </p>
            <button
              type="button"
              className="btn btn-primary"
              disabled={!boothId}
              onClick={() => setStep(hasUpgrades ? 'extras' : 'details')}
            >
              Continue
            </button>
          </div>
        </div>
      ) : null}

      {step === 'extras' && pkg ? (
        <div>
          <h3 className="display text-2xl text-petrol">Add extras</h3>
          <p className="mt-2 text-sm text-ink-muted">Optional, and entirely up to you.</p>
          <ul className="mt-6 space-y-3">
            {pkg.upgrades.map((upgrade) => (
              <li key={upgrade.id} className="flex items-center justify-between gap-4 border border-line p-4">
                <div className="min-w-0">
                  <p className="text-sm font-semibold">{upgrade.name}</p>
                  {upgrade.description ? (
                    <p className="mt-1 text-xs text-ink-muted">{upgrade.description}</p>
                  ) : null}
                  <p className="mt-1 text-xs font-semibold">
                    {formatMoney(currency === 'GHS' ? upgrade.priceGhsMinor : upgrade.priceUsdMinor, currency)}
                  </p>
                </div>
                <Stepper
                  value={upgrades[upgrade.id] ?? 0}
                  max={upgrade.maxQuantity}
                  onChange={(value) => setUpgrades((prev) => ({ ...prev, [upgrade.id]: value }))}
                  label={upgrade.name}
                />
              </li>
            ))}
          </ul>
          <Nav onBack={() => setStep('booth')} onNext={() => setStep('details')} nextLabel="Continue" />
        </div>
      ) : null}

      {step === 'tickets' ? (
        <div>
          <h3 className="display text-2xl text-petrol">Choose your tickets</h3>
          <ul className="mt-6 space-y-3">
            {event.tickets.map((ticket) => {
              const price = currency === 'GHS' ? ticket.priceGhsMinor : ticket.priceUsdMinor;
              return (
                <li key={ticket.id} className="flex items-center justify-between gap-4 border border-line p-4">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold">{ticket.name}</p>
                    {ticket.description ? (
                      <p className="mt-1 text-xs text-ink-muted">{ticket.description}</p>
                    ) : null}
                    <p className="mt-1 text-xs font-semibold">
                      {price !== null ? formatMoney(price, currency) : (ticket.unavailableReason ?? 'Not on sale')}
                    </p>
                  </div>
                  {ticket.onSale && price !== null ? (
                    <Stepper
                      value={ticketQty[ticket.id] ?? 0}
                      max={Math.min(ticket.maxPerOrder, ticket.remaining ?? ticket.maxPerOrder)}
                      onChange={(value) => setTicketQty((prev) => ({ ...prev, [ticket.id]: value }))}
                      label={ticket.name}
                    />
                  ) : (
                    <span className="shrink-0 text-xs uppercase tracking-[0.14em] text-ink-muted">
                      {ticket.unavailableReason}
                    </span>
                  )}
                </li>
              );
            })}
          </ul>
          {!event.tickets.some((ticket) => ticket.onSale) ? (
            <p className="mt-6 border border-line bg-surface px-4 py-3 text-sm leading-relaxed text-ink-muted">
              Ticket prices have not been published yet. The categories above are confirmed; their prices are
              set by the organisers and will appear here when they are released. Nothing is invented in the
              meantime.
            </p>
          ) : null}
          <Nav onNext={() => setStep('details')} nextLabel="Continue" nextDisabled={!anyTickets} />
        </div>
      ) : null}

      {step === 'details' ? (
        <div>
          <h3 className="display text-2xl text-petrol">Your details</h3>
          <p className="mt-2 text-sm text-ink-muted">
            No account needed. We use these to send your confirmation and QR credential.
          </p>
          <div className="mt-6 grid gap-5">
            <div>
              <label className="field-label" htmlFor="co-name">
                Full name <span className="text-ink-muted">*</span>
              </label>
              <input
                id="co-name"
                className="field"
                autoComplete="name"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Enter your full name"
                required
              />
            </div>
            <div>
              <label className="field-label" htmlFor="co-email">
                Email address <span className="text-ink-muted">*</span>
              </label>
              <input
                id="co-email"
                className="field"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Enter your email address"
                required
              />
            </div>
            <div>
              <label className="field-label" htmlFor="co-phone">
                Phone number <span className="text-ink-muted">*</span>
              </label>
              <div className="flex gap-2">
                <select
                  className="field w-[11.5rem] shrink-0"
                  value={dial}
                  onChange={(e) => setDial(e.target.value)}
                  aria-label="Country dialling code"
                >
                  {DIAL_CODES.map((entry) => (
                    <option key={entry.code} value={entry.code}>
                      {entry.label}
                    </option>
                  ))}
                </select>
                <input
                  id="co-phone"
                  className="field"
                  type="tel"
                  inputMode="tel"
                  autoComplete="tel-national"
                  value={localNumber}
                  onChange={(e) => setLocalNumber(e.target.value)}
                  placeholder="24 123 4567"
                  required
                />
              </div>
              <p className="mt-1.5 text-xs text-ink-muted">We will send it as {phoneE164}</p>
            </div>
            <label className="flex items-start gap-3 text-sm">
              <input
                type="checkbox"
                className="mt-1 h-4 w-4 accent-[#111111]"
                checked={marketingOptIn}
                onChange={(e) => setMarketingOptIn(e.target.checked)}
              />
              <span className="text-ink-muted">
                Tell me about future Afro Beach events. Optional, and not required to buy.
              </span>
            </label>
          </div>
          <Nav
            onBack={() => setStep(intent.kind === 'BOOTH' ? (hasUpgrades ? 'extras' : 'booth') : 'tickets')}
            onNext={() => setStep('review')}
            nextLabel="Review order"
            nextDisabled={!detailsComplete}
          />
        </div>
      ) : null}

      {step === 'review' ? (
        <div>
          <h3 className="display text-2xl text-petrol">Review and pay</h3>

          <dl className="mt-6 border-t border-line text-sm">
            {lines.map((line) => (
              <div key={line.label} className="flex items-start justify-between gap-6 border-b border-line py-3">
                <dt>
                  <span className="font-medium">{line.label}</span>
                  {line.detail ? <span className="block text-xs text-ink-muted">{line.detail}</span> : null}
                  {line.quantity > 1 ? (
                    <span className="block text-xs text-ink-muted">
                      {line.quantity} &times; {formatMoney(line.unitMinor, currency)}
                    </span>
                  ) : null}
                </dt>
                <dd className="shrink-0 font-semibold">
                  {formatMoney(line.unitMinor * line.quantity, currency)}
                </dd>
              </div>
            ))}
          </dl>

          <div className="mt-5">
            <label className="field-label" htmlFor="co-promo">
              Promotional code
            </label>
            <input
              id="co-promo"
              className="field"
              value={promoCode}
              onChange={(e) => setPromoCode(e.target.value.toUpperCase())}
              placeholder="Optional"
            />
            <p className="mt-1.5 text-xs text-ink-muted">
              Any discount is applied by the server when the order is placed and shown on your confirmation.
            </p>
          </div>

          <h4 className="eyebrow mt-8 mb-3">How you will pay</h4>
          {event.paymentMethods.length > 0 ? (
            <>
              <div className="grid gap-3 sm:grid-cols-2">
                {event.paymentMethods.map((method) => (
                  <Method
                    key={method.channel}
                    id={method.channel}
                    current={channel}
                    onChoose={setChannel}
                    label={method.label}
                    detail={method.summary}
                  />
                ))}
              </div>
              <p className="mt-3 text-xs leading-relaxed text-ink-muted">
                No payment is taken on this page. You place the order, we hold your booth, and the next
                screen tells you exactly how to pay.
              </p>
            </>
          ) : (
            <p className="border border-line bg-surface px-4 py-3 text-sm leading-relaxed text-ink-muted">
              The organisers have not published a payment method yet.
            </p>
          )}

          <div className="mt-8 border border-line bg-surface p-5">
            <div className="flex items-baseline justify-between">
              <span className="text-sm text-ink-muted">Total payable</span>
              <span className="text-xl font-bold">{formatMoney(subtotalMinor, currency)}</span>
            </div>
            {event.usdToGhs && currency === 'GHS' ? (
              <p className="mt-2 text-xs leading-relaxed text-ink-muted">
                Approximately {formatMoney(Math.round(subtotalMinor / event.usdToGhs), 'USD')} at the display
                rate of {event.usdToGhs.toFixed(2)} GH&cent; to US$1. You are charged in {currency}; the US
                dollar figure is for reference only.
              </p>
            ) : null}
            <p className="mt-2 text-xs text-ink-muted">
              No booking fee is added. The amount above is the amount to pay.
            </p>
          </div>

          {error ? (
            <p role="alert" className="mt-5 border border-[#b42318] px-4 py-3 text-sm text-[#b42318]">
              {error}
            </p>
          ) : null}

          <Nav
            onBack={() => setStep('details')}
            onNext={placeOrder}
            nextLabel={busy ? 'Placing your order…' : 'Place order and hold my booth'}
            nextDisabled={
              busy || subtotalMinor <= 0 || channel === null || (intent.kind === 'BOOTH' && !boothId)
            }
          />
        </div>
      ) : null}

      {step === 'instructions' && instructions ? (
        <div>
          <h3 className="display text-2xl text-petrol">{instructions.heading}</h3>
          <p className="mt-2 text-sm leading-relaxed text-ink-muted">
            Your order is placed and your booth is held. It is not reserved until the organisers confirm
            your payment.
          </p>
          <p className="mt-5 border border-ink px-4 py-3 text-sm">
            <span className="font-semibold">Your reference is {instructions.reference}.</span> Quote it when
            you pay — it is how the organisers match your payment to your booth.
          </p>

          <ol className="mt-6 space-y-3 border-t border-line pt-5 text-sm">
            {instructions.lines.map((line, index) => (
              <li key={line} className="flex gap-4">
                <span
                  aria-hidden
                  className="flex h-6 w-6 shrink-0 items-center justify-center border border-line text-[11px] font-semibold"
                >
                  {index + 1}
                </span>
                <span className="leading-relaxed">{line}</span>
              </li>
            ))}
          </ol>

          {instructions.externalUrl ? (
            <a
              className="btn btn-primary mt-6 w-full"
              href={instructions.externalUrl}
              target="_blank"
              rel="noreferrer noopener"
            >
              Open the payment page
            </a>
          ) : null}

          {instructions.note ? (
            <p className="mt-5 text-sm leading-relaxed text-ink-muted">{instructions.note}</p>
          ) : null}

          <div className="mt-8">
            <a
              className={`btn w-full ${instructions.externalUrl ? 'btn-secondary' : 'btn-primary'}`}
              href={`/order/${instructions.reference}?t=${instructions.token}`}
            >
              View your order and these steps again
            </a>
          </div>
        </div>
      ) : null}
    </Panel>
  );

  function Footer() {
    if (step === 'instructions') return null;
    return (
      <div className="flex items-center justify-between gap-4">
        <span className="text-[11px] uppercase tracking-[0.14em] text-ink-muted">Total</span>
        <span className="text-lg font-bold">{formatMoney(subtotalMinor, currency)}</span>
      </div>
    );
  }
}

function Steps({ step, kind, hasUpgrades }: { step: Step; kind: 'BOOTH' | 'TICKETS'; hasUpgrades: boolean }) {
  const order: Step[] =
    kind === 'BOOTH'
      ? hasUpgrades
        ? ['booth', 'extras', 'details', 'review']
        : ['booth', 'details', 'review']
      : ['tickets', 'details', 'review'];
  const names: Record<Step, string> = {
    booth: 'Booth',
    extras: 'Extras',
    tickets: 'Tickets',
    details: 'Details',
    review: 'Pay',
    instructions: 'Pay',
  };
  const current = order.indexOf(step);

  return (
    <ol className="mb-8 flex items-center gap-2 text-[11px] uppercase tracking-[0.14em]">
      {order.map((entry, index) => {
        const done = current > index;
        const active = current === index;
        return (
          <li key={entry} className="flex items-center gap-2">
            <span
              className={`flex h-6 w-6 items-center justify-center border text-[10px] font-semibold ${
                active || done ? 'border-petrol bg-petrol text-white' : 'border-line text-ink-muted'
              }`}
              aria-current={active ? 'step' : undefined}
            >
              {index + 1}
            </span>
            <span className={active ? 'font-semibold text-ink' : 'text-ink-muted'}>{names[entry]}</span>
            {index < order.length - 1 ? <span aria-hidden className="h-px w-5 bg-line" /> : null}
          </li>
        );
      })}
    </ol>
  );
}

function Nav({
  onBack,
  onNext,
  nextLabel,
  nextDisabled,
}: {
  onBack?: () => void;
  onNext: () => void;
  nextLabel: string;
  nextDisabled?: boolean;
}) {
  return (
    <div className="mt-8 flex items-center justify-between gap-4">
      {onBack ? (
        <button type="button" className="btn btn-quiet" onClick={onBack}>
          Back
        </button>
      ) : (
        <span />
      )}
      <button type="button" className="btn btn-primary" onClick={onNext} disabled={nextDisabled}>
        {nextLabel}
      </button>
    </div>
  );
}

function Stepper({
  value,
  max,
  onChange,
  label,
}: {
  value: number;
  max: number;
  onChange: (value: number) => void;
  label: string;
}) {
  return (
    <div className="flex shrink-0 items-center border border-line">
      <button
        type="button"
        className="flex h-10 w-10 items-center justify-center disabled:opacity-30"
        onClick={() => onChange(Math.max(0, value - 1))}
        disabled={value === 0}
        aria-label={`Remove one ${label}`}
      >
        &minus;
      </button>
      <span className="w-8 text-center text-sm font-semibold" aria-live="polite">
        {value}
      </span>
      <button
        type="button"
        className="flex h-10 w-10 items-center justify-center disabled:opacity-30"
        onClick={() => onChange(Math.min(max, value + 1))}
        disabled={value >= max}
        aria-label={`Add one ${label}`}
      >
        +
      </button>
    </div>
  );
}

function Method({
  id,
  current,
  onChoose,
  label,
  detail,
}: {
  id: Channel;
  current: Channel | null;
  onChoose: (channel: Channel) => void;
  label: string;
  detail: string;
}) {
  const selected = current === id;
  return (
    <label
      className={`flex cursor-pointer items-start gap-3 border p-4 ${
        selected ? 'border-ink bg-surface' : 'border-line'
      }`}
    >
      <input
        type="radio"
        name="payment-channel"
        className="mt-0.5 h-4 w-4 accent-[#111111]"
        checked={selected}
        onChange={() => onChoose(id)}
      />
      <span className="min-w-0">
        <span className="block text-sm font-semibold leading-tight">{label}</span>
        <span className="mt-0.5 block text-xs text-ink-muted">{detail}</span>
      </span>
    </label>
  );
}
