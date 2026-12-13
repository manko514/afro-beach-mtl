import { describe, expect, it } from 'vitest';

import { ASSET_SPEC_OVERRIDES, specFor } from '@/lib/content/asset-specs';
import { dimensionWarning, requiredDimensions } from '@/lib/media/inspect';

/** The key artwork's correction, asserted present so the tests below read plainly. */
function keyArtworkSpec(): string {
  const spec = ASSET_SPEC_OVERRIDES['EVENT-KEY-ARTWORK-01'];
  if (spec === undefined) throw new Error('EVENT-KEY-ARTWORK-01 has no spec correction');
  return spec;
}

/**
 * These specs are prose that a regex reads: requiredDimensions() pulls the
 * minimum size out of the sentence rather than out of a second field. That
 * coupling breaks silently — a reworded spec still displays perfectly while
 * every upload stops being checked. So the real override is imported here,
 * not a copy of it, and asserted to still parse.
 */
describe('asset spec overrides', () => {
  it('every override still yields a size the upload check can use', () => {
    const entries = Object.entries(ASSET_SPEC_OVERRIDES);
    expect(entries.length).toBeGreaterThan(0);

    for (const [key, spec] of entries) {
      const required = requiredDimensions(spec);
      expect(required, `${key} no longer states a parseable minimum size`).not.toBeNull();
      expect(required!.width, `${key} parsed an implausible width`).toBeGreaterThan(500);
    }
  });

  it('asks for the 16:9 stage size for the key artwork, not the retired 3:1 frame', () => {
    const spec = keyArtworkSpec();
    expect(requiredDimensions(spec)).toEqual({ width: 1672, height: 941 });
    expect(spec).not.toContain('2400');
  });

  it('passes the artwork actually stored and warns on the retired shape', () => {
    const spec = keyArtworkSpec();
    // 1672x941 is what EVENT-KEY-ARTWORK-01 holds, measured 13 December 2026.
    expect(dimensionWarning({ width: 1672, height: 941 }, spec)).toBeNull();
    // 2000x667 is the artwork supplied on 2 December 2026 for the old 3:1
    // frame. It no longer fills the stage, so it should now be flagged.
    expect(dimensionWarning({ width: 2000, height: 667 }, spec)).toContain('1672×941');
  });
});

describe('specFor', () => {
  it('prefers the correction over a stale database row', () => {
    const stale = { key: 'EVENT-KEY-ARTWORK-01', requiredSpec: 'at least 1600px wide, 2400 by 800.' };
    expect(specFor(stale)).toBe(keyArtworkSpec());
    expect(specFor(stale)).not.toContain('2400');
  });

  it('leaves an asset with no correction exactly as the database has it', () => {
    const row = { key: 'ALORA-HERO-01', requiredSpec: 'Landscape, at least 2400x1350.' };
    expect(specFor(row)).toBe('Landscape, at least 2400x1350.');
  });
});
