import type { PublicAsset } from '@/lib/content/public-event';

/**
 * The logo slot.
 *
 * The brief says to preserve the original Afro Beach logo and not to redesign
 * it. We have not been given the file, so this renders the official artwork the
 * moment it is uploaded and cleared (asset BRAND-LOGO-PRIMARY), and until then
 * sets the name in the site's own typeface. The fallback is deliberately a
 * plain wordmark — no invented mark, no colour, nothing anyone could mistake
 * for the real identity.
 */
export function Logo({
  asset,
  reversed = false,
  size = 'default',
  className = '',
}: {
  asset: PublicAsset | null;
  reversed?: boolean;
  /** `large` is a quarter bigger, for the header's dark bar. */
  size?: 'default' | 'large';
  className?: string;
}) {
  const large = size === 'large';
  if (asset?.status === 'APPROVED' && asset.url) {
    return (
      // eslint-disable-next-line @next/next/no-img-element -- the logo is a single
      // small asset of unknown intrinsic size; next/image buys nothing here.
      <img
        src={asset.url}
        alt="Afro Beach MTL Africa"
        className={`${large ? 'h-11' : 'h-9'} w-auto ${className}`}
        width={asset.width ?? undefined}
        height={asset.height ?? undefined}
      />
    );
  }

  return (
    <span
      className={`inline-flex flex-col leading-none ${reversed ? 'text-white' : 'text-ink'} ${className}`}
      aria-label="Afro Beach MTL Africa"
      title="Logo artwork pending — asset BRAND-LOGO-PRIMARY"
    >
      <span className={`${large ? 'text-[19px]' : 'text-[15px]'} font-bold uppercase tracking-[-0.01em]`}>
        Afro
      </span>
      <span className={`${large ? 'text-[19px]' : 'text-[15px]'} font-bold uppercase tracking-[-0.01em]`}>
        Beach
      </span>
      <span
        className={`mt-1 ${large ? 'text-[10px]' : 'text-[8px]'} font-semibold uppercase tracking-[0.22em] ${
          reversed ? 'text-white/60' : 'text-ink-muted'
        }`}
      >
        MTL Africa
      </span>
    </span>
  );
}
