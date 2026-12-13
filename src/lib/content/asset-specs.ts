/**
 * Corrections to asset-register specs, as files rather than database rows.
 *
 * `MediaAsset.requiredSpec` is the sentence a person reads before they upload:
 * `/admin/content` prints it under the asset key, and the upload route feeds it
 * to `dimensionWarning()` to decide whether to say the file is too small. Both
 * read the database row, so correcting `scripts/seed.ts` fixes only future
 * seeds — the live row keeps whatever it was seeded with, and a deploy ships
 * the application, not the database.
 *
 * Same reason as artist-posters.ts, package-photos.ts and contact-numbers.ts.
 *
 * Delete an entry once the live row has been corrected; until then this file
 * is what the organisers actually read.
 */
export const ASSET_SPEC_OVERRIDES: Record<string, string> = {
  /**
   * The register and the seed said "2400 by 800 (three times as wide as it is
   * tall)". That was true of the frame the 2 December 2026 artwork was drawn
   * for. The hero then became a 16:9 deck of four artworks — `aspect-[16/9]`
   * in HeroCarousel.tsx — and the stored artwork is 1672 x 941, so the spec
   * had been describing a frame that no longer existed. A designer handed the
   * old figure would have drawn something a third as tall as the stage.
   *
   * The wording keeps an "at least <w> x <h>" clause because
   * requiredDimensions() parses that sentence; see src/lib/media/inspect.ts.
   */
  'EVENT-KEY-ARTWORK-01':
    'The event\u2019s own key artwork, drawn 16:9 to fill the carousel stage exactly: ' +
    'at least 1672 \u00d7 941, which is the stage\u2019s own pixel size. Shown across the ' +
    'top of the page with nothing printed over it, so whatever it says is what ' +
    'visitors read. Artwork of any other shape is shown whole and centred instead ' +
    'of being cropped to fit.',
};

/** The spec to show and to check an upload against, correction applied. */
export function specFor(asset: { key: string; requiredSpec: string }): string {
  return ASSET_SPEC_OVERRIDES[asset.key] ?? asset.requiredSpec;
}
