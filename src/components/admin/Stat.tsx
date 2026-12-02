import { formatMoney } from '@/lib/money';
import type { Money } from '@/lib/reporting';

/** A single figure. Deliberately plain: a number, a label, a hairline. */
export function Stat({
  label,
  value,
  note,
}: {
  label: string;
  value: string;
  note?: string;
}) {
  return (
    <div className="border border-line p-5">
      <p className="text-[11px] uppercase tracking-[0.14em] text-ink-muted">{label}</p>
      <p className="mt-2 text-2xl font-bold tabular-nums">{value}</p>
      {note ? <p className="mt-1 text-xs text-ink-muted">{note}</p> : null}
    </div>
  );
}

/** Money is reported per currency and never summed across them. */
export function moneyText(amounts: Money[]): string {
  return amounts.map((amount) => formatMoney(amount.minor, amount.currency)).join('  ·  ');
}
