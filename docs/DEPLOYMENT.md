# Deployment

> **Who deploys:** Claude, and only Claude. Codex must not run `vercel deploy`
> or promote a deployment — see `AGENTS.md`. Vercel has no merge, so the last
> promotion wins the aliases regardless of whose tree is newer, and on
> 4 December 2026 two deploys nine minutes apart each reverted the other.

## Where it is now

**Staging: <https://afro-beach-mtl.vercel.app>** — deployed 2 December 2026.

- Vercel project `gardienintel/afro-beach-mtl`.
- Supabase Postgres in `eu-west-1`, reached through the **Supavisor transaction
  pooler** (`aws-1-eu-west-1.pooler.supabase.com:6543`), not the direct
  endpoint. The direct endpoint `db.<ref>.supabase.co` is **IPv6-only** on new
  Supabase projects and Vercel's functions cannot reach it at all — if you ever
  see "Can't reach database server", that is almost certainly why.
  `DIRECT_DATABASE_URL` holds the session-pooler form (port 5432) for
  migrations, which transaction mode cannot run.
- Row-level security is on for all 33 tables and the `anon` and `authenticated`
  roles hold no grants — see `prisma/rls.sql`.
- `PAYMENTS_PROVIDER=offline`: no money is taken on the site. The sandbox
  payment page does not exist in this build. Indexing is off, and the payment
  instructions are still placeholders, so nobody can yet be told where to send
  money.
- The admin account is `admin@gisprotection.com`; its password is in the Vercel
  project's `ADMIN_INITIAL_PASSWORD` environment variable. The first sign-in
  enrols a second factor and shows the key once. It is the only account so far;
  create the rest on `/admin/people`.
- If every super administrator is ever locked out, `scripts/dev/reset-staff-password.ts`
  resets one from the command line, clearing its second factor and revoking its
  sessions. That is the only way back in — there is no password-reset email.


## Running it locally

```powershell
npm install
```

Start the development database and leave it running. It is Postgres — PGlite
behind a wire-protocol socket — so there is no Docker and no psql to install,
and Prisma cannot tell the difference:

```powershell
npm run db:dev
```

In a second terminal:

```powershell
npm run db:seed
```

```powershell
npm run dev
```

The site is at <http://localhost:3065>. Sign in to the admin at `/admin/login`
with the credentials in `.env.example`; the first sign-in enrols a second
factor and shows the key once.

To start again from a clean database:

```powershell
npm run db:dev -- --reset
```

## Tests

```powershell
npm test
```

59 tests. They run against a fresh in-memory Postgres built from the same
migration file as production, which is the only way the double-booking and
oversell tests mean anything.

## Production

### 1. Database

> **The database URL was lost once, on 8 December 2026.** Both
> `DATABASE_URL` and `DIRECT_DATABASE_URL` had been marked **Sensitive** in
> Vercel, which makes a variable write-only: `vercel env pull` returns the
> string `[SENSITIVE]` to the owner as much as to anyone else, and Supabase
> does not show a database password after creation. So the project held a
> connection string nobody could read and nobody could reconstruct.
>
> The live site kept working regardless, because Vercel resolves environment
> variables when a deployment is **built**, and the running deployment had been
> built while a readable value still existed. A bottle with the cork in. The
> next production deploy took the site down with
> `PrismaClientInitializationError` on every page and had to be rolled back by
> promoting the previous build.
>
> The repair was to reset the Supabase password — which breaks the running
> deployment the moment it happens — and add both variables again, this time
> **not** marked Sensitive. Expect several minutes of downtime and do not start
> it without the time to finish.
>
> Two lessons worth keeping:
>
> - **Do not mark a variable Sensitive unless the value is stored somewhere you
>   can still get at it.** That flag is what turned a configuration change into
>   a password reset and an outage.
> - **`DATABASE_URL` on port 6543 needs `?pgbouncer=true&connection_limit=1`.**
>   The value added during the repair omitted it, every query failed with
>   `42P05: prepared statement "s0" already exists`, and the site returned 500
>   on every page a second time — an error that reads like an application bug
>   and is not one. `src/lib/db/client.ts` now adds both parameters itself when
>   they are missing, so this particular mistake can no longer take the site
>   down; the note is here because the pooler's behaviour is worth knowing
>   before the next person writes a connection string by hand.

> **Reaching the production database when you have no password.** Both
> `DIRECT_DATABASE_URL` and `ADMIN_INITIAL_PASSWORD` were marked **Sensitive**
> in Vercel, which makes them write-only: `vercel env pull` returns the string
> `[SENSITIVE]` for them, to the owner as much as to anyone else. Supabase
> separately states that the database password is not viewable after creation.
> So on 8 December 2026 there was no way in through either the database or the
> admin, and resetting the Supabase password would have broken the running
> site until a new value was in Vercel and redeployed.
>
> The way through is the **Supabase dashboard's SQL Editor**, which
> authenticates with the dashboard session and needs no stored credential.
> Project `afro-beach-mtl`, ref `qcpzxywgzrqnvcfqoprp`, region `eu-west-1`.
>
> Two traps when driving it: the tables are Prisma's, so every identifier is
> quoted and case-sensitive (`"BoothPackage"`, `"priceGhsMinor"`), and `id` and
> `updatedAt` have no database default because Prisma supplies them — raw SQL
> must pass `gen_random_uuid()::text` and `now()` itself. Write accented names
> as unicode escapes (`U&'Belaire Ros\00E9'`) rather than typing the character,
> so nothing depends on how the text reached the editor.

Any managed Postgres — Supabase, Neon, RDS. Apply the schema:

```powershell
npx prisma migrate deploy
```

Then seed the catalogue once. Set `ADMIN_SEED_PASSWORD` to something you have
generated, not the development default:

```powershell
npm run db:seed
```

Enable point-in-time recovery before sales open.

> **If the database is Supabase:** the tables are created by Prisma, so row
> level security is **off** on every one of them. That is harmless while
> nothing but this server connects, and a serious hole the moment anyone enables
> the PostgREST data API with the public anon key — it would expose customer
> emails, phone numbers and session hashes to anyone with the URL. Either leave
> the data API disabled, or enable RLS with no permissive policies on every
> table in the public schema.

### 2. Environment

Copy `.env.example` and fill it in. The ones that matter most:

- `SESSION_SECRET` — 32+ random bytes. **Rotating it invalidates every issued QR
  credential**, because the credential token is derived from it. Set it once,
  before any credential exists.
- `PAYMENTS_PROVIDER` — must name a licensed provider in production. The
  application refuses to start a payment otherwise.
- `ALLOW_SANDBOX_PAYMENTS` — leave unset. Only ever `true` on a staging
  deployment.
- `NEXT_PUBLIC_ALLOW_INDEXING` — leave `false` until the organisers have
  approved the content. Until then robots.txt disallows everything and pages
  carry noindex.
- `NEXT_PUBLIC_PAYMENT_SCRIPT_HOSTS` — the provider's script hosts, added to the
  CSP. For Paystack: `https://js.paystack.co,https://checkout.paystack.com`.
- `MAINTENANCE_SECRET` — bearer token for the sweep endpoint.

### 3. Build and run

```powershell
npm run build
```

```powershell
npm start
```

On Vercel the defaults work; set the environment variables in the project and
the Postgres integration will supply `POSTGRES_PRISMA_URL`, which the client
reads.

### 4. Webhooks

Register the webhook URL with the provider:

```
https://YOUR-DOMAIN/api/webhooks/paystack
```

Then send a test delivery and confirm a `WebhookEvent` row appears with
`signatureOk = true`. A row with `signatureOk = false` means the secret does not
match — fix that before taking a real payment, because an unverified webhook
does nothing at all.

### 5. Scheduled sweep

Every five minutes:

```
POST https://YOUR-DOMAIN/api/maintenance/expire
Authorization: Bearer $MAINTENANCE_SECRET
```

On Vercel, `vercel.json`:

```json
{ "crons": [{ "path": "/api/maintenance/expire", "schedule": "*/5 * * * *" }] }
```

Vercel's cron sends GET, so either add a GET handler guarded the same way or use
an external scheduler. Nothing breaks if this never runs; booths simply look
busier than they are until someone tries to book one.

### 6. Before taking real money

Open `/admin`. The readiness panel lists every blocker, and **Open live sales**
stays disabled until none remain. That is the switch between sandbox and real
money, and it is deliberately the only one.

Work through `docs/PRODUCTION-READINESS.md` first.

## Photography

Images are uploaded in the admin, on `/admin/content`: drag a file onto an
asset-register entry, or press **Choose a file**. There is no bucket to
provision and no second set of credentials.

The bytes are stored in Postgres and served from `/media/{key}/{checksum}`.
Because the checksum is in the path, every response is immutable and is cached
for a year by the browser and by any CDN in front of the site; replacing a
photograph produces a different URL rather than a stale cache.

For thirty photographs on a one-off event site this is the right trade. It
would be the wrong one for user-generated uploads at any volume — if this
platform is reused for several events a year with hundreds of images, move the
bytes to object storage and keep the `MediaAsset` table as the register.

Uploads are limited to **8 MB** and are identified by their own bytes, not by
the name or content type the browser reports. JPEG, PNG, WebP and AVIF are
accepted everywhere; SVG only for a logo or partner mark; PDF only for the
floor plan.

> **On a serverless host**, the platform's own request-body limit applies before
> ours does — on Vercel that is 4.5 MB. A press JPEG at 2400px is usually well
> under that, but tell the organisers to export at a sensible quality rather
> than sending a 20 MB original.

An image hosted elsewhere can still be used instead: paste its https URL into
the asset and set `NEXT_PUBLIC_MEDIA_HOST` to the hostname, which is both the
image optimiser's allow-list and a CSP entry. An uploaded file takes precedence
over a pasted URL.

Either way, an asset cannot be marked approved without a licence or permission
reference. The database enforces it.

## Changing the schema

While nothing is deployed, the initial migration is regenerated rather than
amended:

```powershell
npm run db:migration
```

That rebuilds `prisma/migrations/0001_init/migration.sql` from the schema plus
`prisma/constraints.sql` — the partial unique indexes and CHECK constraints
Prisma's schema language cannot express. Keeping them in their own file means
regenerating can never silently drop the index that stops a booth being sold
twice. Then reset the development database and re-seed.

After the first production deployment, add a numbered migration instead.

## Known environment traps on this machine

- Dev servers on this workstation share a `launch.json`; this project uses port
  **3065** and its development database uses **5461**.
- `npm run db:dev` refuses to start on a data directory built from a different
  schema rather than half-migrating it. Use `--reset`.
- **Do not run `npm run build` while `npm run dev` is running.** They share
  `.next`, and the production build overwrites the manifests the dev server is
  holding open. The symptom is every page suddenly returning 500 with *"Could
  not find the module … global-error.js#default in the React Client Manifest"*,
  which looks like an application bug and is not one. Stop the dev server,
  delete `.next`, start it again.
