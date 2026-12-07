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
  subtitle?: string;
};

export const PACKAGE_COPY: Record<string, PackageCopyOverride> = {
  // The row reads 'The Kweku Smoke experience'. He came off the bill on
  // 7 December 2026 and the organisers asked for Stonebwoy in his place
  // everywhere he appeared, this booth included.
  bombele: { subtitle: 'The Stonebwoy experience' },
};
