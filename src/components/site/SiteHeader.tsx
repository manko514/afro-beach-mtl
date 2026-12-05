'use client';

import { useEffect, useRef, useState } from 'react';
import { Logo } from './Logo';
import { Arrow } from './Arrow';
import { TicketsButton } from './Buttons';
import type { PublicAsset } from '@/lib/content/public-event';

const LINKS = [
  { href: '#home', label: 'Home' },
  { href: '#experience', label: 'Experience' },
  { href: '#packages', label: 'VIP Booths' },
  { href: '#lineup', label: 'Lineup' },
  { href: '#venue', label: 'Venue' },
  { href: '#faq', label: 'FAQ' },
];

/** Sticky navigation with section tracking and an expandable mobile menu. */
export function SiteHeader({ logo }: { logo: PublicAsset | null }) {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState('#home');
  const menuButton = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const sections = LINKS.map((link) => document.querySelector(link.href)).filter(
      (element): element is Element => element !== null,
    );
    if (sections.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
        if (visible?.target.id) setActive(`#${visible.target.id}`);
      },
      { rootMargin: '-45% 0px -45% 0px', threshold: [0, 0.25, 0.5, 1] },
    );
    sections.forEach((section) => observer.observe(section));
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const desktop = window.matchMedia('(min-width: 1024px)');
    const closeOnDesktop = () => {
      if (desktop.matches) setOpen(false);
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && open) {
        setOpen(false);
        menuButton.current?.focus();
      }
    };
    desktop.addEventListener('change', closeOnDesktop);
    document.addEventListener('keydown', closeOnEscape);
    return () => {
      desktop.removeEventListener('change', closeOnDesktop);
      document.removeEventListener('keydown', closeOnEscape);
    };
  }, [open]);

  return (
    <header className="on-dark sticky top-0 z-40 border-b border-seafoam/25 bg-petrol text-white shadow-[0_4px_24px_rgb(0_46_54/0.12)]">
      {/* No px-* here. `.shell` is in @layer components and Tailwind's
          padding utilities are in @layer utilities, so a px-* class on this
          element wins and pins the bar to a fixed inset while the rest of
          the page keeps --spacing-gutter, which grows to 4rem at 1280px.
          That put the logo 32px left of every section below it. */}
      <div className="@container shell flex h-20 items-center justify-between gap-3 lg:h-24 lg:gap-4">
        <a
          href="#home"
          className="shrink-0 py-2"
          aria-label="Afro Beach MTL Africa, home"
          onClick={() => {
            setActive('#home');
            setOpen(false);
          }}
        >
          <Logo asset={logo} reversed size="large" />
        </a>

        {/* The nav sizes off this row, not the viewport. Above 1440px the
            page grows two artwork rails and the centre column is pinned to
            56rem, which leaves the bar ~750px — but where that squeeze
            starts depends on window HEIGHT too (the rail is
            min(100dvh/3, (100vw-56rem)/2)), so no width breakpoint
            describes it. A container query asks the only question that
            matters: is there room on this row? */}
        <nav
          aria-label="Main"
          className="hidden rounded-[10px] border border-white/10 bg-petrol-hover/40 p-1.5 @min-[840px]:p-2 lg:block"
          style={{ fontFamily: 'var(--font-display)' }}
        >
          <ul className="flex items-center gap-0.5 @min-[840px]:gap-1">
            {LINKS.map((link) => (
              <li key={link.href}>
                <a
                  href={link.href}
                  aria-current={active === link.href ? 'location' : undefined}
                  onClick={() => setActive(link.href)}
                  className={`flex min-h-11 items-center gap-2 whitespace-nowrap rounded-button px-3 text-[13px] font-semibold transition-colors @min-[840px]:gap-2.5 @min-[840px]:px-4 @min-[840px]:text-[14px] ${
                    active === link.href
                      ? 'bg-seafoam/15 text-white'
                      : 'text-white/75 hover:bg-white/5 hover:text-white'
                  }`}
                >
                  {link.href === '#packages' ? (
                    <span aria-hidden="true" className="h-1.5 w-1.5 rotate-45 bg-champagne" />
                  ) : null}
                  {link.label}
                </a>
              </li>
            ))}
          </ul>
        </nav>

        <div className="flex shrink-0 items-center gap-2 lg:border-l lg:border-white/15 lg:pl-4">
          {/* px-3 under 640px: at 320px the logo, this button and the
              48px menu button together overran the gutter by 7px and the
              menu button all but touched the screen edge. */}
          <TicketsButton className="btn btn-inverted gap-3 px-3 text-sm sm:px-6">
            Get tickets
            <Arrow className="h-4 w-4" />
          </TicketsButton>
          <button
            ref={menuButton}
            type="button"
            className="flex h-12 w-12 items-center justify-center rounded-button border border-white/20 text-white transition-colors hover:bg-white/10 lg:hidden"
            aria-expanded={open}
            aria-controls="mobile-nav"
            aria-label={open ? 'Close menu' : 'Open menu'}
            onClick={() => setOpen((value) => !value)}
          >
            <svg
              viewBox="0 0 24 24"
              className="h-5 w-5"
              aria-hidden="true"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinecap="round"
            >
              {open ? <path d="m6 6 12 12M18 6 6 18" /> : <path d="M4 8h16M4 16h16" />}
            </svg>
          </button>
        </div>
      </div>

      <nav
        id="mobile-nav"
        aria-label="Main"
        hidden={!open}
        className="max-h-[calc(100dvh-5rem)] overflow-y-auto border-t border-white/10 bg-petrol lg:hidden"
        style={{ fontFamily: 'var(--font-display)' }}
      >
        <ul className="shell py-3">
          {LINKS.map((link, index) => (
            <li key={link.href} className="border-b border-white/10 last:border-0">
              <a
                href={link.href}
                aria-current={active === link.href ? 'location' : undefined}
                className={`my-1 flex min-h-14 items-center gap-4 rounded-button px-3 py-3 text-lg font-semibold transition-colors ${
                  active === link.href
                    ? 'bg-seafoam/15 text-white'
                    : 'text-white/75 hover:bg-white/5 hover:text-white'
                }`}
                onClick={() => {
                  setActive(link.href);
                  setOpen(false);
                }}
              >
                <span aria-hidden="true" className="text-[10px] font-medium tracking-widest text-seafoam">
                  {String(index + 1).padStart(2, '0')}
                </span>
                {link.label}
                {link.href === '#packages' ? (
                  <span aria-hidden="true" className="h-1.5 w-1.5 rotate-45 bg-champagne" />
                ) : null}
                <span aria-hidden="true" className="ml-auto text-seafoam">
                  <Arrow className="h-4 w-4" />
                </span>
              </a>
            </li>
          ))}
        </ul>
      </nav>
    </header>
  );
}
