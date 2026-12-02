# Afro Beach MTL Africa

The event site, booth reservation system, ticketing, checkout, administration,
partner reporting and door check-in for **Afro Beach MTL Africa**, 25 December
2026, Alora Beach Resort, Accra.

Presented by Afro Beach MTL and Steelbull Synergy Inc.

---

## Start here

```powershell
npm install
```

```powershell
npm run db:dev
```

```powershell
npm run db:seed
```

```powershell
npm run dev
```

<http://localhost:3065>. Full instructions, including production, are in
[docs/DEPLOYMENT.md](docs/DEPLOYMENT.md).

## What is here

| Surface | Path | For |
| --- | --- | --- |
| Event site and checkout | `/` | Customers. Single page, anchored navigation, drawer-based purchasing. |
| Order confirmation | `/order/{reference}?t=…` | Customers. QR credentials. |
| Administration | `/admin` | Organisers. Figures, orders, payments, catalogue, content, people, audit. |
| Partner reporting | `/partner` | Afro Beach MTL and Steelbull Synergy Inc. Read-only. |
| Door check-in | `/checkin` | Event staff. Offline-capable scanner. |
| Sandbox payment page | `/sandbox/pay` | Testing only. Absent from production builds. |

## Documentation

- [Production readiness](docs/PRODUCTION-READINESS.md) — **read this first.**
  What works, and the twelve things the organisers still have to supply.
- [Asset register](docs/ASSET-REGISTER.md) — every photograph the site needs.
- [Payments](docs/PAYMENTS.md) — Paystack vs Hubtel vs Flutterwave, and the
  commercial questions still open.
- [Security checklist](docs/SECURITY.md)
- [API reference](docs/API.md)
- [Deployment](docs/DEPLOYMENT.md)

## Three things worth knowing before reading the code

**No money is taken on the site.** Ghanaian buyers place the order here and pay
by mobile money over USSD; buyers abroad pay by card on VeeTickets. Both are
confirmed by a person in the admin, which is why a booth is *held* for hours
rather than sold in seconds, and why `verify()` on the offline provider returns
PENDING for ever. The instructions customers follow live in the database so the
organisers can correct a merchant number without a deployment.

**Nothing commercial is assumed approved.** Package prices, ticket prices, booth
positions, policies and FAQ answers all carry an approval flag, seeded as
provisional. The checkout refuses to sell a provisional item once the event is
in live mode, and the admin dashboard will not let anyone switch to live mode
while any remain. The brief said not to assume the reference mock-up was
commercially approved; this is what that looks like in a data model.

**No photograph is invented.** Every image is an asset-register row. Until a
licensed file is uploaded *and* cleared, the site renders a labelled placeholder
naming the shot required. There are no generated beaches and no borrowed artist
portraits, and an asset cannot be marked approved without a licence reference —
enforced by a database constraint. Photographs are uploaded on `/admin/content`
by dropping a file on the entry; there is no bucket to provision, and an upload
is identified by its own bytes rather than by what the browser calls it.

**The seating map is the venue's own drawing.** The 37 numbered positions on
the architect's plan are clickable markers placed over it, positioned as
percentages so they hold at any size. What each position costs and seats is
still being confirmed; where each one *is* was verified against the drawing
pixel by pixel. A second area on the beach is planned and not yet designed —
see the readiness report for what adding it involves.

**Correctness lives in the database, not in careful code.** A booth cannot be
sold twice because of a partial unique index, not because of a well-written
`if`. Two transactions cannot see each other's uncommitted rows, so application
checks lose that race by construction. The same goes for ticket inventory,
refund bounds and admission counts. The tests prove it by running three
simultaneous orders against a real Postgres.

## Stack

Next.js 16 (App Router) · TypeScript · Tailwind v4 · PostgreSQL · Prisma.

Five runtime dependencies. No crypto library (Node's own scrypt and HMAC), no
QR-scanning library (the browser's `BarcodeDetector`, with a typed short code
everywhere else), no form library, no icon font.

Development runs Postgres through PGlite behind a wire-protocol socket, so the
same migration — constraints and all — builds the development database, the test
database and production. There is no in-memory fake to accept rows Postgres
would reject.

## Commands

| | |
| --- | --- |
| `npm run dev` | Development server on 3065 |
| `npm run db:dev` | Local Postgres; `-- --reset` to start clean |
| `npm run db:seed` | Catalogue, asset register and development accounts |
| `npm test` | 103 tests against a real Postgres |
| `npm run typecheck` | `tsc --noEmit`, with unused and index checks |
| `npm run db:migration` | Rebuild the init migration after a schema change |
| `npm run docs:assets` | Regenerate the asset register from the database |
| `npm run build` | Production build |

## Layout

```
prisma/              schema and the single init migration
scripts/             dev database, seed, and development utilities
src/
  app/               routes: site, admin, partner, checkin, api
  components/
    site/            landing page, seating plan, header
    checkout/        purchase drawers
    admin/           admin controls
    checkin/         door scanner
    media/           the Photo component and its placeholder
    ui/              accordion, overlay panel
  lib/
    auth/            passwords, TOTP, sessions, RBAC, guards
    orders/          creation, settlement, expiry, credentials
    payments/        provider seam: offline (USSD/VeeTickets) + unused card providers
    security/        headers, CSRF, rate limiting, audit
    checkin/         the admission decision
    media/           upload inspection: magic bytes, size, dimensions
    content/         the public view model
    validation/      Zod schemas
tests/               unit, checkout, check-in
docs/
```
