'use client';

import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';

/**
 * The frame that arms the Destination panel's entrance.
 *
 * **It fails open.** Nothing in this panel is hidden by a stylesheet waiting
 * for JavaScript to let it out. The rules that set the starting state — the
 * clipped photograph, the date below its mask, the information a few pixels
 * low — all live under `.abm-motion`, and that class is only ever added from
 * here, in the browser. No JavaScript, a bundle that failed, a browser
 * without IntersectionObserver, or a visitor who has asked for reduced
 * motion: in each case the class never arrives and the panel renders in its
 * finished state immediately. The animation is an enhancement, never a gate
 * on reading the venue, the time or the address.
 *
 * **It does not arm a panel that is already on screen.** Hiding something a
 * visitor can already see, in order to show it again half a second later, is
 * a blink rather than an entrance. That only happens when someone arrives on
 * a link straight to this section; everybody else scrolls down to it, by
 * which time it is armed and waiting.
 *
 * There is also a deadline. A panel that stays hidden because an observer
 * never fired is far worse than one that arrives without its entrance, so
 * the reveal runs anyway after ten seconds. It is long on purpose: this
 * section sits near the foot of a long page, and a shorter deadline would
 * spend the entrance while nobody was looking at it.
 */
export function MotionPanel({
  className = '',
  children,
}: {
  className?: string;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [stage, setStage] = useState<'static' | 'armed' | 'revealed'>('static');

  useLayoutEffect(() => {
    const element = ref.current;
    if (!element) return;
    if (
      typeof IntersectionObserver === 'undefined' ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      return;
    }

    const box = element.getBoundingClientRect();
    if (box.top < window.innerHeight && box.bottom > 0) return;

    setStage('armed');
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          observer.disconnect();
          window.clearTimeout(deadline);
          setStage('revealed');
        }
      },
      { rootMargin: '0px 0px -12% 0px' },
    );
    observer.observe(element);
    const deadline = window.setTimeout(() => {
      observer.disconnect();
      setStage('revealed');
    }, 10000);

    return () => {
      observer.disconnect();
      window.clearTimeout(deadline);
    };
  }, []);

  const motion =
    stage === 'armed' ? ' abm-motion' : stage === 'revealed' ? ' abm-motion abm-in' : '';

  return (
    <div ref={ref} className={`${className}${motion}`}>
      {children}
    </div>
  );
}
