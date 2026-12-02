/**
 * The VIP package wordmarks.
 *
 * Three collections under one brand, each art-directed rather than set in the
 * page's heading style: a fashion serif for Dimples, a condensed grotesque
 * for Akwaaba, and the heaviest weight the site already loads, oversized and
 * tightly tracked, for Bombele.
 *
 * They are **text, not pictures** — selectable, searchable, translatable, and
 * readable by a screen reader. Nothing is outlined, shadowed, glowed or
 * distorted; the character comes from the face, the size and the tracking.
 * Each one wraps rather than clipping, so a longer name that the organisers
 * approve later cannot run off the card.
 *
 * Everything else about a package — price, bottles, capacity, the buttons —
 * stays in the site's own typeface, because those are facts to read rather
 * than an identity to recognise.
 */

type Size = 'card' | 'drawer';

const SIZES: Record<Size, { serif: string; condensed: string; heavy: string }> = {
  card: {
    serif: 'text-[2.25rem] sm:text-[2.5rem]',
    condensed: 'text-[2rem] sm:text-[2.25rem]',
    heavy: 'text-[1.875rem] sm:text-[2.125rem]',
  },
  drawer: {
    serif: 'text-[2.5rem]',
    condensed: 'text-[2.25rem]',
    heavy: 'text-[2rem]',
  },
};

export function PackageName({
  slug,
  name,
  size = 'card',
  className = '',
}: {
  slug: string;
  name: string;
  size?: Size;
  className?: string;
}) {
  const scale = SIZES[size];
  const common = `block break-words leading-[0.95] text-petrol ${className}`;

  if (slug === 'dimples') {
    return (
      <span
        className={`${common} ${scale.serif} italic`}
        style={{ fontFamily: 'var(--font-serif-display)', fontWeight: 500 }}
      >
        {name}
      </span>
    );
  }

  if (slug === 'bombele') {
    return (
      <span
        className={`${common} ${scale.heavy} uppercase`}
        style={{
          fontFamily: 'var(--font-display)',
          fontWeight: 800,
          letterSpacing: '-0.02em',
        }}
      >
        {name}
      </span>
    );
  }

  // Akwaaba, and anything the organisers add later: condensed and upright.
  return (
    <span
      className={`${common} ${scale.condensed} uppercase`}
      style={{ fontFamily: 'var(--font-condensed)', letterSpacing: '0.01em' }}
    >
      {name}
    </span>
  );
}
