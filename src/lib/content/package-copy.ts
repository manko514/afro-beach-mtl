/**
 * Booth-package wording that has to change faster than the database can.
 *
 * Same reason as artist-overrides.ts: the packages are rows, a deploy ships
 * the application and not the database, and the organisers' own admin is the
 * only other way in. When a line of copy names a performer, it goes stale the
 * day the bill changes, and waiting for a row to be edited means the site is
 * wrong in the meantime.
 *
 * Keyed on the package slug, which is stable where the wording is not.
 *
 * Only copy belongs here. Prices, capacities and approval state are
 * deliberately absent: those are commercial facts the organisers approve in
 * the admin, and a figure that could be overridden from a file is a figure
 * nobody can trust.
 */
export type PackageCopyOverride = {
  name?: string;
  subtitle?: string;
};

/**
 * Renamed on the organisers' booth-packages flyer of 7 December 2026.
 *
 * The slug is untouched on purpose. It is what the booths, the orders and
 * the per-package typography in PackageName are keyed on, and a package that
 * changes its name has not become a different package. The admin still shows
 * each row under the name it holds, which is what an organiser editing it
 * needs to see.
 *
 * Dimples After Dark is absent because the flyer did not rename it.
 */
export const PACKAGE_COPY: Record<string, PackageCopyOverride> = {
  akwaaba: { name: 'The Hype' },
  // BHIM is Stonebwoy's own movement, which is why the subtitle set when he
  // replaced Kweku Smoke on this booth still reads true under the new name.
  bombele: { name: 'BHIM Royalty', subtitle: 'The Stonebwoy experience' },
};
