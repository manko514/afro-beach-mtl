# Security checklist

What is implemented, where it lives, and what is deliberately left for the
organisers to arrange. Items marked **operational** cannot be done in code.

## Authentication and sessions

| Control | Where | Notes |
| --- | --- | --- |
| Password hashing | `src/lib/auth/password.ts` | scrypt, N=32768, r=8, 32-byte key, per-password salt. Cost parameters are stored in the hash so they can be raised later without invalidating old hashes. Node's own crypto — no native module to fail a build. |
| Multi-factor authentication | `src/lib/auth/totp.ts`, `/api/auth/mfa` | RFC 6238 TOTP, 6 digits, 30-second step, ±1 step drift. Required for every staff role except door staff, and for all partners. A password alone produces a session with `mfaSatisfied = false`, which every guard rejects. |
| Session storage | `src/lib/auth/session.ts` | Server-side rows. The cookie holds a random token; the database holds only its SHA-256. HttpOnly, SameSite=Lax, Secure in production. 8-hour absolute lifetime, 1-hour idle timeout, revocable. |
| Brute-force defence | `/api/auth/login` | Per-IP rate limit (8 attempts / 5 minutes) plus per-account lockout (8 failures → 15 minutes). Failures are indistinguishable, and a non-existent account still pays the cost of a hash verification so timing does not reveal it. |
| Session fixation | `createSession` | A new session row and token are issued on every sign-in. |

## Authorisation

| Control | Where | Notes |
| --- | --- | --- |
| Role-based access control | `src/lib/auth/rbac.ts` | Six roles, twenty-one permissions. |
| Server-side enforcement | `src/lib/auth/guard.ts` | Every admin page and every server action calls `requireStaff`/`requireStaffStrict` first. The navigation hides what a role cannot do, but that is decoration — typing the URL is refused. |
| Partner isolation | `/partner/*` | Read-only by construction: there is no partner mutation anywhere in the codebase. |
| Order confirmation links | `src/lib/orders/reference.ts` | Guest checkout means no account, so the link carries an HMAC of the reference as well. Six characters of reference alone would be worth guessing at. |

## Input and output

| Control | Where | Notes |
| --- | --- | --- |
| Input validation | `src/lib/validation/checkout.ts` | Zod parses — not checks — every request body, so what reaches a query has no extra keys. |
| SQL injection | Prisma + tagged templates | Every raw statement uses `$executeRaw` tagged templates, which parameterise. There is one `$executeRawUnsafe` in the codebase, in the test fixtures, with a constant string. |
| XSS | React | No `dangerouslySetInnerHTML` except the JSON-LD block on the landing page, which serialises our own objects. |
| CSRF | `src/lib/security/csrf.ts` | Origin check on every state-changing endpoint, plus a session-derived token where there is a session. Server actions reject cross-origin invocations themselves. |
| Content Security Policy | `src/lib/security/headers.ts` | `frame-ancestors 'none'`, `object-src 'none'`, no `unsafe-eval` in production. Payment and analytics hosts are added by environment variable rather than by widening the policy. |
| Other headers | same | HSTS with preload, nosniff, `X-Frame-Options: DENY`, strict referrer policy, Permissions-Policy allowing the camera only on our own origin for the door scanner. |

## Money and inventory

| Control | Where | Notes |
| --- | --- | --- |
| Server-side pricing | `src/lib/orders/create.ts` | The browser never sends a price and is never believed about one. |
| Double-booking | `prisma/migrations/0001_init/migration.sql` | A partial unique index on `BoothReservation(boothId) WHERE status IN ('HELD','CONFIRMED')`. Application code cannot prevent this on its own; two transactions cannot see each other's uncommitted rows. |
| Overselling | `create.ts` + CHECK constraint | Conditional `UPDATE … WHERE sold + n <= inventory`, with `ticket_sold_within_inventory` behind it. |
| Payment verification | `src/lib/orders/settle.ts` | Only a server-to-server verification moves an order to PAID. Amount and currency must match exactly. |
| Webhook signatures | each provider's `parseWebhook` | HMAC over the **raw** body. Unsigned deliveries are recorded and rejected with 401. |
| Webhook idempotency | `WebhookEvent (provider, externalId)` unique | A replayed delivery inserts nothing and does no work. |
| Duplicate payment | `Payment (provider, providerReference)` unique | |
| Refund bounds | `order_refund_within_paid` CHECK | A refund can never exceed what was received. |
| Audit trail | `src/lib/security/audit.ts` | Every administrative change with actor, IP, before and after. Nothing in the application deletes from it. |

## Uploaded files

| Control | Where | Notes |
| --- | --- | --- |
| Type decided by content, not by claim | `src/lib/media/inspect.ts` | The file's own magic bytes decide what it is. The name and the content type the browser reported are read only to be ignored, because both are attacker-controlled. A shell script named `hero.png` is refused. |
| Type allow-list by purpose | same | JPEG, PNG, WebP and AVIF anywhere; SVG only for a logo or partner mark; PDF only for the floor plan. |
| Size limit | same | 8 MB, checked before the bytes are read into a row. |
| Script-neutralising response | `next.config.ts`, `/media/[key]/[checksum]` | Every media response carries `default-src 'none'; sandbox` and `nosniff`. An SVG in an `<img>` cannot run script, but a direct navigation loads it as a document where it could — this closes that. |
| No path traversal, no filesystem | `MediaFile` | The bytes live in a database column. There is no upload directory, so there is nothing to escape from and nothing to execute. |
| Unapproved images are not public | `/media/[key]/[checksum]` | An image that has been supplied but not cleared is served only to signed-in staff, so a photograph the organisers have not approved cannot leak from a guessed URL. |
| Immutable URLs | same | The checksum is in the path, so a cache can never hold the wrong image under the right URL. A stale checksum is a 404, not a silent substitution. |
| Permission and audit | `/api/admin/media/[id]` | `media.manage` only, origin-checked, and every upload and removal is audited with the actor and the checksum. |

Malware scanning is **not** done. The files are images served as images with a
policy that permits nothing, from a route that cannot execute anything, so the
realistic risk is a stored XSS via SVG — which the policy above addresses. If
the organisers later accept uploads from outside their own staff, add a scanner.

## Rate limiting

Counted in Postgres (`src/lib/security/rate-limit.ts`), not in memory — an
in-memory counter is worthless the moment there is more than one instance, which
on most hosts is immediately. Limits cover checkout creation, payment
initiation, sign-in, MFA, promo validation, door scans and webhooks.

## Credentials at the door

The QR token is derived as `HMAC(SESSION_SECRET, credentialId)`; the database
stores only its SHA-256. A leaked database backup is therefore not a stack of
working tickets — the attacker would also need the application secret, which
never goes near the database. Rotating `SESSION_SECRET` invalidates every issued
QR code, which is noted in `.env.example`.

## Deliberately not done

- **No card data handling.** Hosted and tokenised checkout only. This is a
  control, not a gap.
- **No automatic profit-sharing.** The partner dashboard reports gross receipts,
  fees and refunds and applies no split, because the brief says not to without
  approved contractual rules.
- **Encryption at rest** is the database provider's (operational). Supabase,
  Neon and RDS all encrypt by default; confirm it is on.
- **Backups** are the database provider's (operational). Point-in-time recovery
  should be enabled before sales open — see the readiness report.
- **Error monitoring** has no provider wired. Errors are logged with a reference
  returned to the user; pointing that at Sentry or similar is a deployment task.
- **Bot protection** beyond rate limiting. A CAPTCHA on checkout would need the
  organisers' choice of provider, and would be added to the CSP by environment
  variable.
- **Dependency scanning** is a CI task (`npm audit`, Dependabot). The dependency
  list is deliberately short: 5 runtime dependencies, no crypto library, no
  QR-scanning library, no form library.

## Ghanaian data protection

The application collects only what the brief lists: name, email, phone, and the
order. Marketing consent is separate, opt-in, and never removed by a later order
that happened to leave the box unticked. The privacy policy is a draft that must
be written and approved before sales open — it needs to describe the lawful
basis, retention and data-subject rights under the Data Protection Act, 2012
(Act 843), and the organisers will need to confirm their registration with the
Data Protection Commission.

No customer data is sent to advertising platforms. Analytics are configured by
environment variable and default to off.
