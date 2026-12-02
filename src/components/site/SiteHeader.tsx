'use client';

import { useEffect, useState } from 'react';
import { Logo } from './Logo';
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

/**
 * The navigation bar: a dark petrol band above a sea teal hero.
 *
 * It stays put while scrolling and keeps a hairline beneath it, so it reads
 * as a bar rather than as part of whatever happens to be under it.
 *
 * The section highlight uses IntersectionObserver rather than scroll maths:
 * one callback per crossing instead of a listener firing on every pixel,
 * which matters on a phone.
 */
export function SiteHeader({ logo }: { logo: PublicAsset | null }) {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState('#home');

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
    document.body.style.overflow = open ? 'hidden' : '';
    return () => {
      document.body.style.overflow = '';
    };
  }, [open]);

  return (
    <header className="on-dark sticky top-0 z-40 border-b border-white/15 bg-petrol text-white">
      <div className="shell flex h-[4.5rem] items-center justify-between gap-6 lg:h-[5.25rem]">
        <a href="#home" className="shrink-0" aria-label="Afro Beach MTL Africa, home">
          {/* The reversed artwork, a quarter larger than elsewhere: this bar is
              dark and the mark has to hold its own against the teal below. */}
          <Logo asset={logo} reversed size="large" />
        </a>

        {/* Manrope at 15px, the same family as the headings, so the bar
            belongs to the page rather than to the browser. */}
        <nav
          aria-label="Main"
          className="hidden lg:block"
          style={{ fontFamily: 'var(--font-display)' }}
        >
          <ul className="flex items-center gap-8">
            {LINKS.map((link) => (
              <li key={link.href}>
                <a
                  href={link.href}
                  aria-current={active === link.href ? 'true' : undefined}
                  className={`relative py-2 text-[15px] font-semibold transition-colors ${
                    active === link.href ? 'text-teal' : 'text-white hover:text-teal'
                  }`}
                >
                  {link.label}
                  {active === link.href ? (
                    <span aria-hidden className="absolute inset-x-0 -bottom-1 h-0.5 bg-teal" />
                  ) : null}
                </a>
              </li>
            ))}
          </ul>
        </nav>

        <div className="flex items-center gap-2">
          <TicketsButton className="btn btn-inverted h-11 px-5 text-xs hover:bg-surface sm:text-sm">
            Get tickets
          </TicketsButton>
          <button
            type="button"
            className="-mr-2 flex h-11 w-11 items-center justify-center text-white lg:hidden"
            aria-expanded={open}
            aria-controls="mobile-nav"
            aria-label={open ? 'Close menu' : 'Open menu'}
            onClick={() => setOpen((value) => !value)}
          >
            <svg
              viewBox="0 0 20 20"
              className="h-5 w-5"
              aria-hidden
              fill="none"
              stroke="currentColor"
              strokeWidth="1.6"
            >
              {open ? <path d="M4 4l12 12M16 4L4 16" /> : <path d="M3 6h14M3 10h14M3 14h14" />}
            </svg>
          </button>
        </div>
      </div>

      {open ? (
        <nav
          id="mobile-nav"
          aria-label="Main"
          className="border-t border-white/15 bg-petrol lg:hidden"
          style={{ fontFamily: 'var(--font-display)' }}
        >
          <ul className="shell py-2">
            {LINKS.map((link) => (
              <li key={link.href} className="border-b border-white/10 last:border-0">
                <a
                  href={link.href}
                  aria-current={active === link.href ? 'true' : undefined}
                  className={`block py-5 text-xl font-semibold ${
                    active === link.href ? 'text-teal' : 'text-white'
                  }`}
                  onClick={() => setOpen(false)}
                >
                  {link.label}
                </a>
              </li>
            ))}
          </ul>
        </nav>
      ) : null}
    </header>
  );
}
