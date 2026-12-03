'use client';

import { useId, useState } from 'react';

/**
 * The numbered question list.
 *
 * Built on buttons and `aria-expanded` rather than `<details>`, because only
 * one panel is open at a time and `<details>` has no cross-browser way to
 * coordinate that without script anyway. Each panel is a labelled region, so
 * a screen reader announces what it has just opened.
 *
 * The rows are deliberately shallow: a 52px minimum, which is comfortably
 * above the 44px touch target a phone needs, and no more. A long question
 * wraps and takes the height it needs rather than being truncated.
 *
 * The numbers are decoration — they are read out of the DOM by nobody, since
 * the question itself is the label — so they are hidden from assistive
 * technology and the count is never announced as part of the question.
 */
export type AccordionItem = { id: string; question: string; answer: string; topic?: string };

export function Accordion({ items }: { items: AccordionItem[] }) {
  const [openId, setOpenId] = useState<string | null>(items[0]?.id ?? null);
  const baseId = useId();

  return (
    <div className="divide-y divide-line border-y border-line">
      {items.map((item, index) => {
        const open = openId === item.id;
        const panelId = `${baseId}-${item.id}-panel`;
        const buttonId = `${baseId}-${item.id}-button`;
        return (
          <div key={item.id} className={open ? 'bg-aqua' : 'transition-colors hover:bg-surface'}>
            <h3>
              <button
                type="button"
                id={buttonId}
                aria-expanded={open}
                aria-controls={panelId}
                onClick={() => setOpenId(open ? null : item.id)}
                className="flex min-h-[3.25rem] w-full items-center gap-4 px-4 py-2.5 text-left"
              >
                <span
                  aria-hidden
                  className="w-6 shrink-0 text-xs font-semibold tabular-nums text-petrol/60"
                >
                  {String(index + 1).padStart(2, '0')}
                </span>

                <span className="flex-1 text-base font-semibold leading-snug">{item.question}</span>

                <span
                  aria-hidden
                  className={`relative flex h-6 w-6 shrink-0 items-center justify-center rounded-full transition-colors ${
                    open ? 'bg-petrol text-white' : 'bg-teal text-petrol'
                  }`}
                >
                  <span className="absolute h-px w-2.5 bg-current" />
                  <span
                    className={`absolute h-2.5 w-px bg-current transition-transform duration-150 ${
                      open ? 'scale-y-0' : 'scale-y-100'
                    }`}
                  />
                </span>
              </button>
            </h3>

            <div
              id={panelId}
              role="region"
              aria-labelledby={buttonId}
              hidden={!open}
              className="px-4 pb-4 pl-14 pr-10"
            >
              <p className="max-w-[70ch] text-[0.9375rem] leading-relaxed text-ink">{item.answer}</p>
            </div>
          </div>
        );
      })}
    </div>
  );
}
