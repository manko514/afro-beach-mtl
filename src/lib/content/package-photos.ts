import type { PublicAsset } from './public-event';

/**
 * Bottle-service photographs for the booth packages, keyed by package slug.
 *
 * These override whatever the database holds for the same package, for the
 * same reason the artist posters do: the files ship with the application, so
 * they reach the live site on a deploy. Loading them into the database would
 * mean holding production credentials to publish a photograph.
 *
 * The organisers supplied these on 4 December 2026 and asked for the
 * third-party brand names to be taken out before publication — see
 * scripts/dev/brand-regions for exactly what was removed from each one and
 * how to redo it if they are re-supplied.
 */
const LICENCE =
  'Organiser-supplied bottle-service photograph, 4 December 2026; third-party brand names removed before publication at the organisers’ instruction.';

export const PACKAGE_PHOTOS: Record<string, PublicAsset> = {
  akwaaba: {
    key: 'PKG-AKWAABA-01',
    category: 'BOTTLE_SERVICE',
    status: 'APPROVED',
    requiredSpec: LICENCE,
    url: '/media/booth-no-days-off-2026-12-04.webp',
    width: 1672,
    height: 941,
    altText:
      'A gold Afro Beach MTL Africa ice bucket holding three spirits on ice with mixers and water, set on a table with cut-glass tumblers.',
    credit: null,
    focalX: 50,
    focalY: 55,
  },
  dimples: {
    key: 'PKG-DIMPLES-01',
    category: 'BOTTLE_SERVICE',
    status: 'APPROVED',
    requiredSpec: LICENCE,
    url: '/media/booth-dimples-after-dark-2026-12-04.webp',
    width: 1672,
    height: 941,
    altText:
      'An Afro Beach MTL Africa ice bucket lit in pink, holding champagne, spirits and mixers on ice, set for a table of guests.',
    credit: null,
    focalX: 50,
    focalY: 55,
  },
  bombele: {
    key: 'PKG-BOMBELE-01',
    category: 'BOTTLE_SERVICE',
    status: 'APPROVED',
    requiredSpec: LICENCE,
    url: '/media/booth-bombele-2026-12-04.webp',
    width: 1672,
    height: 941,
    altText:
      'A gold Afro Beach MTL Africa ice bucket packed with champagne, spirits and mixers on ice, on a table beside the lounge seating.',
    credit: null,
    focalX: 50,
    focalY: 55,
  },
};
