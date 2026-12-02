'use client';

import { useId, useState } from 'react';

/**
 * A disclosure list.
 *
 * Built on buttons and aria-expanded rather than <details>, because the brief
 * asks for a single open panel at a time and <details> has no cross-browser way
 * to animate or coordinate that without script anyway.
 */
export type AccordionItem = { id: string; question: string; answer: string; topic?: string };

export function Accordion({ items }: { items: AccordionItem[] }) {
  const [openId, setOpenId] = useState<string | null>(items[0]?.id ?? null);
  const baseId = useId();

  return (
    <div className="border-t border-line">
      {items.map((item) => {
        const open = openId === item.id;
        const panelId = `${baseId}-${item.id}-panel`;
        const buttonId = `${baseId}-${item.id}-button`;
        return (
          <div key={item.id} className="border-b border-line">
            <h3>
              <button
                type="button"
                id={buttonId}
                aria-expanded={open}
                aria-controls={panelId}
                onClick={() => setOpenId(open ? null : item.id)}
                className="flex w-full items-start justify-between gap-6 py-5 text-left"
              >
                <span className="text-base font-semibold leading-snug sm:text-lg">{item.question}</span>
                <span
                  aria-hidden
                  className="relative mt-1 h-3 w-3 shrink-0 text-ink"
                >
                  <span className="absolute left-0 top-1/2 h-px w-3 -translate-y-1/2 bg-current" />
                  <span
                    className={`absolute left-1/2 top-0 h-3 w-px -translate-x-1/2 bg-current transition-transform duration-150 ${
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
              className="pb-6 pr-10"
            >
              <p className="max-w-[70ch] text-sm leading-relaxed text-ink-muted">{item.answer}</p>
            </div>
          </div>
        );
      })}
    </div>
  );
}
