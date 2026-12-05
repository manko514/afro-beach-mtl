# Working in this repository

Two assistants share this checkout: **Claude** (the Claude Code desktop app) and
**Codex**. Neither can see the other's conversation, so the rules below are the
only coordination there is. They are the owner's instructions, not suggestions.


## Deploying is Claude's, as of 4 December 2026

**Codex must not run `vercel deploy`, `vercel --prod`, or promote a deployment.**
Claude owns production for this project. Commit your work and say so; Claude
deploys it.

This is not a preference. Vercel has no merge: the last deployment to be
promoted wins the aliases (`afro-beach-mtl.vercel.app`, `afrobeachgh.com`,
`www.afrobeachgh.com`) no matter whose work is newer. On 4 December two deploys
nine minutes apart each silently reverted the other's — the bottle-service
photographs on the VIP Packages cards disappeared from the live site twice, and
were only noticed because the owner asked. A deploy built from a tree that is
one commit behind takes the live site backwards with no error and no warning.

If a deploy is genuinely urgent and Claude is not available, say so to the owner
and let them decide. Do not deploy and tell them afterwards.


## Don't commit the other agent's working tree

Use explicit paths with `git add`. `git add -A` in a shared checkout sweeps up
whatever the other assistant has in progress and commits it under your message.
This has already happened once.


## Images that must appear in production ship as files, not database rows

The asset register (`MediaAsset` / `MediaFile`) lives in the database, and a
deploy ships the application, not the database — so a picture that exists only
as a row will never appear on the live site. Four deploys were lost to this.

The pattern that works is a static override module read at build time:

- `src/lib/content/artist-posters.ts`
- `src/lib/content/side-banners.ts`
- `src/lib/content/package-photos.ts`

each exporting `Record<string, PublicAsset>` whose `url` points at a file in
`public/media/`, consumed as `OVERRIDE[key] ?? toAsset(dbRow)`. No production
database access is needed to publish an image this way.
