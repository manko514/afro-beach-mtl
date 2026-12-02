'use client';

import { useState, useTransition } from 'react';
import { cancelOrder, recordOfflinePayment, refundOrder, type ActionResult } from '@/app/admin/actions';

/**
 * The three things an operator can do to an order.
 *
 * Each one asks for the thing a later auditor will want: how much, and why.
 * The refund reason and the offline-payment note are not optional politeness —
 * they are what the audit entry records.
 */
export function OrderActions({
  orderId,
  status,
  currency,
  totalMajor,
  refundableMajor,
  mayRecordPayment,
  mayCancel,
  mayRefund,
}: {
  orderId: string;
  status: string;
  currency: string;
  totalMajor: number;
  refundableMajor: number;
  mayRecordPayment: boolean;
  mayCancel: boolean;
  mayRefund: boolean;
}) {
  const [pending, start] = useTransition();
  const [result, setResult] = useState<ActionResult | null>(null);

  const [offlineAmount, setOfflineAmount] = useState(String(totalMajor));
  const [offlineNote, setOfflineNote] = useState('');
  const [refundAmount, setRefundAmount] = useState(String(refundableMajor));
  const [refundReason, setRefundReason] = useState('');
  const [cancelReason, setCancelReason] = useState('');

  const unpaid = status === 'PENDING_PAYMENT' || status === 'PARTIALLY_PAID';
  const paid = status === 'PAID';

  const nothingToDo =
    (!unpaid || (!mayRecordPayment && !mayCancel)) && (!paid || !mayRefund);

  if (nothingToDo) {
    return (
      <section className="mt-6 border border-line p-5">
        <h2 className="eyebrow">Actions</h2>
        <p className="mt-3 text-sm text-ink-muted">
          There is nothing to do to an order in this state with your permissions.
        </p>
      </section>
    );
  }

  return (
    <section className="mt-6 border border-line p-5">
      <h2 className="eyebrow">Actions</h2>

      {unpaid && mayRecordPayment ? (
        <div className="mt-5">
          <h3 className="text-sm font-semibold">Record a payment received offline</h3>
          <p className="mt-1 text-xs leading-relaxed text-ink-muted">
            For a bank transfer or cash taken by the organisers. This confirms the booth and issues the
            credentials, and records your name against it.
          </p>
          <div className="mt-3 grid gap-3">
            <label className="block">
              <span className="field-label">Amount received ({currency})</span>
              <input
                className="field"
                type="number"
                step="0.01"
                value={offlineAmount}
                onChange={(event) => setOfflineAmount(event.target.value)}
              />
            </label>
            <label className="block">
              <span className="field-label">Note</span>
              <input
                className="field"
                value={offlineNote}
                onChange={(event) => setOfflineNote(event.target.value)}
                placeholder="Bank reference or who handed it over"
              />
            </label>
            <button
              type="button"
              className="btn btn-primary"
              disabled={pending}
              onClick={() => {
                if (!window.confirm(`Record ${offlineAmount} ${currency} as received?`)) return;
                start(async () =>
                  setResult(await recordOfflinePayment(orderId, Number(offlineAmount), offlineNote)),
                );
              }}
            >
              {pending ? 'Working…' : 'Record payment'}
            </button>
          </div>
        </div>
      ) : null}

      {unpaid && mayCancel ? (
        <div className="mt-8 border-t border-line pt-5">
          <h3 className="text-sm font-semibold">Cancel and release the booth</h3>
          <div className="mt-3 grid gap-3">
            <label className="block">
              <span className="field-label">Reason</span>
              <input
                className="field"
                value={cancelReason}
                onChange={(event) => setCancelReason(event.target.value)}
                placeholder="Why this order is being cancelled"
              />
            </label>
            <button
              type="button"
              className="btn btn-secondary"
              disabled={pending || cancelReason.trim() === ''}
              onClick={() => {
                if (!window.confirm('Cancel this order and release its booth?')) return;
                start(async () => setResult(await cancelOrder(orderId, cancelReason)));
              }}
            >
              {pending ? 'Working…' : 'Cancel order'}
            </button>
          </div>
        </div>
      ) : null}

      {paid && mayRefund ? (
        <div className="mt-5">
          <h3 className="text-sm font-semibold">Refund</h3>
          <p className="mt-1 text-xs leading-relaxed text-ink-muted">
            Up to {refundableMajor} {currency}. A refund that completes releases the booth and revokes the
            credentials.
          </p>
          <div className="mt-3 grid gap-3">
            <label className="block">
              <span className="field-label">Amount ({currency})</span>
              <input
                className="field"
                type="number"
                step="0.01"
                value={refundAmount}
                onChange={(event) => setRefundAmount(event.target.value)}
              />
            </label>
            <label className="block">
              <span className="field-label">Reason</span>
              <input
                className="field"
                value={refundReason}
                onChange={(event) => setRefundReason(event.target.value)}
                placeholder="Recorded in the audit log"
              />
            </label>
            <button
              type="button"
              className="btn btn-secondary"
              disabled={pending || refundReason.trim() === ''}
              onClick={() => {
                if (!window.confirm(`Refund ${refundAmount} ${currency}? This cannot be undone here.`)) return;
                start(async () => setResult(await refundOrder(orderId, Number(refundAmount), refundReason)));
              }}
            >
              {pending ? 'Working…' : 'Refund'}
            </button>
          </div>
        </div>
      ) : null}

      {result ? (
        <p
          role="status"
          className={`mt-5 border px-3 py-2 text-xs ${
            result.ok ? 'border-line bg-surface' : 'border-[#b42318] text-[#b42318]'
          }`}
        >
          {result.message}
        </p>
      ) : null}
    </section>
  );
}
