# API

Every endpoint. Unless stated otherwise, bodies are JSON, errors are
`{ error, code }`, and state-changing endpoints require a same-origin request.

## Public — checkout

### `POST /api/checkout/orders`

Creates an order and takes the inventory. This is the commit point: the booth is
held and the price is frozen here.

```json
{
  "customer": { "fullName": "…", "email": "…", "phoneE164": "+233…", "marketingOptIn": false },
  "cart": {
    "kind": "BOOTH",
    "packageId": "…", "boothId": "…", "guestCount": 10,
    "upgrades": [{ "upgradeId": "…", "quantity": 1 }]
  },
  "promoCode": "MTL10",
  "referralCode": "…",
  "utm": { "source": "…", "medium": "…", "campaign": "…" }
}
```

`cart` may instead be `{ "kind": "TICKETS", "lines": [{ "ticketId": "…", "quantity": 2 }] }`.

**201** `{ reference, token, totalMinor, currency, expiresAt }`. The `token` is
required to open the confirmation page.

Notable failures: `409 BOOTH_TAKEN` (someone else got it — refresh the plan),
`400 TICKET_SOLD_OUT`, `400 TICKET_UNPRICED`, `400 NOT_APPROVED` (live sales,
provisional item), `400 BAD_PROMO`, `429 RATE_LIMITED`.

Rate limit: 10 per minute per IP.

### `POST /api/checkout/payments`

Begins a payment for an existing order. The amount comes from the order row; a
client that sends one is ignored.

```json
{ "reference": "ABM-7Q4K2D", "channel": "CARD" }
```

`channel` is `CARD`, `MOBILE_MONEY` or `BANK_TRANSFER`.

**200** either `{ kind: "redirect", authorizationUrl, salesMode }` or
`{ kind: "instructions", instructions: { heading, lines, note }, reference, token, salesMode }`.

Failures: `404 NO_ORDER`, `409 ORDER_NOT_PAYABLE`, `410 ORDER_EXPIRED`,
`503 PAYMENTS_UNAVAILABLE`.

### `POST /api/promo/validate`

```json
{ "code": "MTL10", "scope": "BOOTH", "subtotalMinor": 6000000 }
```

**200** `{ code, type, discountMinor, totalMinor }`. **404** for anything not
usable — one message for every failure, so the endpoint is not an oracle for
guessing codes. It does **not** reserve the redemption; only order creation
does.

### `GET /api/booths`

Live availability, polled by the seating plan.
**200** `{ at, booths: [{ id, state }] }` where state is `AVAILABLE | HELD | RESERVED | UNAVAILABLE`.
An expired hold reads as available here even before the sweeper has run.

### `GET /api/payments/return?reference=…`

Where the provider returns the customer. Verifies with the provider — the query
string is not believed — then redirects to the confirmation. Always redirects.

## Webhooks

### `POST /api/webhooks/{paystack|hubtel|flutterwave|sandbox}`

1. Raw body is read as bytes (parsing and re-serialising would break the HMAC).
2. Signature is checked. Unsigned → recorded and **401**.
3. The delivery is claimed by `(provider, externalId)`. A duplicate → **200**
   `{ received: true, duplicate: true }` and no work.
4. The provider is asked directly what happened; only that can mark an order
   paid.

Returns **200** to almost everything else, because a provider that gets a 500
retries for hours and a retry cannot fix a body we have already rejected.

## Door

### `POST /api/checkin/scan`

Requires a staff session with `checkin.scan`.

```json
{
  "token": "ABM1.…",
  "shortCode": "KRCAGC5J",
  "guests": 4,
  "clientEventId": "uuid",
  "deviceLabel": "Gate 2",
  "scannedAt": "2026-12-25T15:04:05.000Z",
  "overrideReason": "…"
}
```

Supply `token` **or** `shortCode`. `clientEventId` makes the call idempotent, so
the offline queue can replay safely.

**200** `{ result, message, label?, boothCode?, guestsAdmitted?, remaining?, maxAdmissions?, orderReference?, canOverride?, replayed? }`
where result is `ADMITTED | SUPERVISOR_OVERRIDE | DUPLICATE_BLOCKED | OVER_ALLOWANCE_BLOCKED | INVALID`.

A refusal is a 200 with a result, not an HTTP error: the scanner must show the
supervisor something useful, and an error would be treated by the offline queue
as a transport failure and retried for ever.

### `GET /api/checkin/stats`

**200** `{ expected, insideCount, scansAdmitted, scansBlocked, overrides }`.

## Authentication

### `POST /api/auth/login`

`{ email, password, scope }` where scope is `staff` (default) or `partner`.
**200** `{ next: "mfa" | "enrol" | "done", scope }`. A correct password alone
produces an unusable session.

### `GET /api/auth/mfa?scope=…`

Starts enrolment for an account with no second factor.
**200** `{ enrolled: false, secret, uri }` — shown once — or `{ enrolled: true }`.

### `POST /api/auth/mfa`

`{ code: "123456", scope }`. On success the session becomes usable.

### `POST /api/auth/logout`

Revokes the session row and clears the cookie.

## Media

### `POST /api/admin/media/{assetId}`

Uploads the file for an asset-register entry. Requires a staff session with
`media.manage`. `multipart/form-data` with one `file` field.

The file's own bytes decide what it is — the name and the content type the
browser sent are ignored. JPEG, PNG, WebP and AVIF are accepted for any asset;
SVG only for a logo or partner mark; PDF only for the floor plan. 8 MB limit.

**200** `{ key, contentType, byteSize, width, height, checksum, url, warning }`.
`warning` is a sentence when the file is smaller than the register's stated
minimum — it is stored anyway, but the organiser is told.

Failures: `401`, `403 FORBIDDEN`, `404 NO_ASSET`, `413 TOO_LARGE`,
`422 REJECTED` (not a file type we serve, or the wrong type for this asset).

An upload moves a `REQUIRED` asset to `SUPPLIED`. It does **not** publish it:
that still needs a licence reference and a human.

### `DELETE /api/admin/media/{assetId}`

Removes the uploaded file and returns the asset to awaiting a photograph.

### `GET /media/{key}/{checksum}`

Serves the file. Public for an approved asset, with
`Cache-Control: public, max-age=31536000, immutable` — the checksum in the path
is what makes that safe. An asset that has been supplied but not approved is
served only to signed-in staff, with `no-store`.

A checksum that does not match the current file is a **404**, so a cache can
never hold the wrong image under the right URL.

Every response carries `default-src 'none'; sandbox` and `nosniff`, which stops
an SVG doing anything if it is opened directly.

## Maintenance

### `POST /api/maintenance/expire`

`Authorization: Bearer $MAINTENANCE_SECRET`. Releases unpaid holds, returns
ticket inventory and promo redemptions, purges spent rate-limit windows.

**200** `{ ordersExpired, reservationsReleased, ticketsReturned, rateLimitRowsPurged }`.

Run it every five minutes. Nothing depends on it: availability reads already
treat an expired hold as free, and order creation releases a stale hold on the
booth it is taking. A missed run costs nothing but booths looking busier than
they are.

## Sandbox

### `POST /api/sandbox/complete`

Only when the sandbox is enabled. Records the chosen outcome and delivers a
genuine signed webhook to this application — optionally twice, to demonstrate
that a duplicate delivery changes nothing.
