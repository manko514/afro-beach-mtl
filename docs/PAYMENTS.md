# Payments

## How this event takes money

It doesn't — not on the website.

- **In Ghana:** the customer places the order here, and the site tells them to
  dial a USSD code and pay by mobile money (MTN MoMo, Telecel Cash, AT Money).
- **Abroad:** the customer places the order here, and the site sends them to the
  Afro Beach event page on **VeeTickets** to pay by card.

In both cases the money lands somewhere this application cannot see. A person
checks it arrived and records it in the admin, and only then is the booth
reserved and the QR credential issued.

That is a business decision, not a technical limitation, and the code follows it
honestly rather than pretending to be a payment gateway.

## What that means in the design

**A booth is held, not sold.** Placing an order holds the booth for a window
measured in hours — 24 by default, editable on `/admin/payments`. A card
payment confirms itself in seconds; a USSD payment confirmed by a human does
not, and a twenty-minute hold would release booths that people had already paid
for.

**Nothing automated can mark an order paid.** `OfflineProvider.verify()` returns
`PENDING` for ever, by design, and there is no webhook because there is nobody
to send one. The only thing that moves an order to PAID is
`recordOfflinePayment` in the admin, which writes an audit entry naming the
member of staff who said the money arrived. That name is the control.

**The instructions live in the database.** `PaymentInstruction` holds the dial
string, the menu steps, the merchant number and the VeeTickets link, editable by
the organisers on `/admin/payments` without a deployment. `{amount}`,
`{reference}` and `{event}` are substituted per order.

This is the highest-stakes content on the site: it tells a customer where to
send money. So the release guard blocks live sales while any method is
unapproved, while any step still reads "TO BE CONFIRMED", or while the card
method has no link — and the admin form refuses to approve placeholder text at
all.

**Reconciliation is by order reference.** The customer is told to quote
`ABM-XXXXXX` when they pay. `/admin/payments` lists every order holding a booth,
oldest first, with the booth, the amount and how long the hold has left.

## Risks worth naming

**VeeTickets takes payment only — confirmed by the organisers, 2 December
2026.** It does not allocate booths, and it must not start to.

This matters more than it sounds. The guarantee that a booth cannot be sold
twice is a partial unique index in Postgres: it covers rows in *this* database
and nothing else. The moment a booth is also listed for sale on VeeTickets,
two systems are selling the same eighty-four with no knowledge of each other,
and nothing on this side can prevent the collision — the first anyone would
learn of it is two parties arriving at the same table on Christmas Day.

So: VeeTickets carries a payment for an order that already exists here, quoting
its `ABM-XXXXXX` reference. It never carries booth inventory.

**Matching depends on the reference.** If VeeTickets has no field where a buyer
can enter `ABM-XXXXXX`, payments have to be matched by name and email, which is
slower and ambiguous when two people share a name. Worth checking before sales
open.

**Nobody is chased automatically.** No email or SMS is sent when a hold is about
to expire. Somebody has to watch the queue.

## If card payments are ever taken directly

Paystack, Hubtel and Flutterwave are implemented behind the same interface
(`src/lib/payments/types.ts`) and are selected with `PAYMENTS_PROVIDER`. They
are unused and untested against live keys. The comparison, if it is ever needed:

- **Paystack** — settles GHS to a Ghanaian merchant account, carries all three
  mobile-money networks and international cards on one integration. The default
  recommendation.
- **Hubtel** — strongest local mobile-money rails, GHS only, refunds raised in
  its portal rather than by API.
- **Flutterwave** — the only one that can charge in USD as well as GHS, which
  would matter for billing Montreal buyers in dollars.

All three are used in hosted or tokenised mode. No PAN or CVV would ever reach
this application, its logs or its database — a deliberate scope decision that
keeps the organisers out of PCI-DSS SAQ-D.

## Currency

Prices are shown in both USD and GHS; the amount owed is in the event's
settlement currency, currently GHS, and the checkout says so. The USD figure is
a conversion at a stored rate with a timestamp (`FxRate`), recorded as derived
rather than quoted, and the payable amount is frozen on the order when it is
created.
