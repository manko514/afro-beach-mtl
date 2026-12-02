import Image from 'next/image';

/**
 * A photograph, or an honest admission that we do not have one.
 *
 * The brief forbids generating venue architecture or artist portraits and
 * presenting them as real. So every image on this site is an asset-register
 * entry, and until a licensed file has been uploaded *and* cleared, this
 * renders a labelled placeholder carrying the register key and the shot that
 * is required. It is deliberately legible rather than invisible: a reviewer
 * should be able to walk the page and read off exactly what is still owed.
 */

export type PhotoAsset = {
  key: string;
  status: 'REQUIRED' | 'SUPPLIED' | 'APPROVED';
  requiredSpec: string;
  url: string | null;
  width: number | null;
  height: number | null;
  altText: string | null;
  credit: string | null;
  /** Where the subject is, as a percentage. 50/50 is the centre. */
  focalX?: number;
  focalY?: number;
};

type Props = {
  asset: PhotoAsset | null | undefined;
  /** Shown when no asset record exists at all. */
  fallbackSpec?: string;
  fallbackKey?: string;
  className?: string;
  sizes?: string;
  priority?: boolean;
  /** Object-fit cover needs a positioned parent; the caller owns the box. */
  fill?: boolean;
};

export function Photo({
  asset,
  fallbackSpec = 'Photograph required.',
  fallbackKey = 'UNREGISTERED',
  className = '',
  sizes = '100vw',
  priority = false,
  fill = true,
}: Props) {
  const publishable = asset?.status === 'APPROVED' && asset.url;

  if (publishable && asset) {
    const alt = asset.altText ?? '';
    // Every frame on the site crops to a different shape, so the asset says
    // where its subject is and the crop keeps that in view.
    const objectPosition = `${asset.focalX ?? 50}% ${asset.focalY ?? 50}%`;
    // Cover is the default, but a caller asking for object-contain must get it.
    // Emitting both leaves the outcome to stylesheet order rather than intent,
    // which would silently crop a hero that is not the shape we assumed.
    // A plain substring check rather than a regular expression: the escape
    // in the pattern that used to live here was mangled by the tooling that
    // writes this file, leaving a regex that silently never matched.
    const fit = className.includes('object-') ? '' : 'object-cover';
    return fill ? (
      <Image
        src={asset.url!}
        alt={alt}
        fill
        sizes={sizes}
        priority={priority}
        style={{ objectPosition }}
        className={`${fit} ${className}`.trim()}
      />
    ) : (
      <Image
        src={asset.url!}
        alt={alt}
        width={asset.width ?? 1600}
        height={asset.height ?? 1000}
        sizes={sizes}
        priority={priority}
        style={{ objectPosition }}
        className={className}
      />
    );
  }

  return (
    <PhotoPlaceholder
      assetKey={asset?.key ?? fallbackKey}
      spec={asset?.requiredSpec ?? fallbackSpec}
      supplied={asset?.status === 'SUPPLIED'}
      className={fill ? `absolute inset-0 ${className}` : className}
    />
  );
}

export function PhotoPlaceholder({
  assetKey,
  spec,
  supplied = false,
  className = '',
}: {
  assetKey: string;
  spec: string;
  supplied?: boolean;
  className?: string;
}) {
  return (
    <div
      role="img"
      aria-label={`Photography pending: ${spec}`}
      className={`flex h-full w-full flex-col justify-between overflow-hidden bg-surface p-4 ${className}`}
      style={{
        backgroundImage:
          'repeating-linear-gradient(135deg, rgba(17,17,17,0.035) 0 1px, transparent 1px 11px)',
      }}
    >
      <div className="flex items-start justify-between gap-3">
        <span className="bg-petrol px-2 py-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-white">
          {supplied ? 'Awaiting clearance' : 'Photography pending'}
        </span>
        <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-ink-muted">
          {assetKey}
        </span>
      </div>
      <p className="max-w-[46ch] text-[11px] leading-relaxed text-ink-muted">{spec}</p>
    </div>
  );
}
