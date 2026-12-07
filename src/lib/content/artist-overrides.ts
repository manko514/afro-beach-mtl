/**
 * Artists whose row in the production database no longer matches the bill.
 *
 * The lineup is read from the database, and a deploy ships the application,
 * not the database — the same reason the posters, the rail banners and the
 * package photographs are static modules rather than rows. A change to who is
 * playing therefore cannot wait on a database this build has no access to.
 *
 * Keyed on the name as the row still spells it, so the row needs no edit for
 * the site to be right. When the organisers do rename the row in the admin,
 * the key stops matching and this falls away on its own — the poster in
 * artist-posters.ts is keyed on the name the page ends up showing, so it
 * keeps working either way. That is the whole reason this is a rename rather
 * than a second lineup written out here.
 *
 * This renames a booking. It is not a place to invent a performer: every
 * entry is the organisers' own instruction, dated in the comment.
 */
export type ArtistOverride = {
  /** The name the page shows in place of the row's. */
  name: string;
  /** Their billing, when that changes with them. */
  roleLabel?: string;
};

export const ARTIST_OVERRIDES: Record<string, ArtistOverride> = {
  // The organisers replaced Kweku Smoke with Stonebwoy on 7 December 2026.
  // The billing is left as the row has it: the slot is unchanged, only who
  // fills it.
  'Kweku Smoke': { name: 'Stonebwoy' },
};
