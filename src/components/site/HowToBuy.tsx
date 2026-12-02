'use client';

import { useState } from 'react';
import { TicketsButton } from './Buttons';

/**
 * The two ways to buy a ticket, side by side.
 *
 * Both come from the approved payment configuration rather than being typed
 * into the page: the online address is the one recorded against the card
 * instruction, and the dial code is read out of the mobile money instruction.
 * A route the organisers have not configured does not appear at all, because
 * the worst thing this block could do is send somebody somewhere wrong.
 */
export function HowToBuy({
  ticketsUrl,
  ussdCode,
}: {
  ticketsUrl: string | null;
  ussdCode: string | null;
}) {
  if (!ticketsUrl && !ussdCode) return null;

  return (
    <div className="mx-auto mt-14 grid max-w-4xl gap-5 sm:grid-cols-2">
      {ticketsUrl ? (
        <div className="flex flex-col border border-line bg-canvas p-7">
          <p className="eyebrow">Buy online</p>
          <p className="mt-3 flex-1 text-sm leading-relaxed text-ink-muted">
            Card payment, handled by VeeTickets, who issue the ticket.
          </p>
          <TicketsButton className="btn btn-primary mt-6 w-full">Buy on VeeTickets</TicketsButton>
        </div>
      ) : null}

      {ussdCode ? (
        <div className="flex flex-col border border-line bg-canvas p-7">
          <p className="eyebrow">Pay by mobile money</p>
          <p className="mt-3 text-sm leading-relaxed text-ink-muted">
            Dial this on the phone your mobile money is registered to.
          </p>
          <DialCode code={ussdCode} />
        </div>
      ) : null}
    </div>
  );
}

/**
 * The dial string, set large because it is the thing a visitor has to carry
 * to their phone, with a copy button for the half of them reading on a
 * desktop.
 */
function DialCode({ code }: { code: string }) {
  const [copied, setCopied] = useState(false);

  return (
    <div className="mt-5 flex flex-1 flex-col justify-end gap-4">
      <p className="display break-all text-[2rem] text-petrol sm:text-[2.5rem]">
        <a className="hover:underline" href={`tel:${encodeURIComponent(code)}`}>
          {code}
        </a>
      </p>
      <button
        type="button"
        className="btn btn-secondary w-full"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(code);
            setCopied(true);
            window.setTimeout(() => setCopied(false), 2000);
          } catch {
            // A browser that refuses the clipboard is not an error worth
            // showing: the code is on the screen and the tel: link still works.
            setCopied(false);
          }
        }}
      >
        {copied ? 'Copied' : 'Copy the code'}
      </button>
      <span aria-live="polite" className="sr-only">
        {copied ? 'Dial code copied' : ''}
      </span>
    </div>
  );
}
