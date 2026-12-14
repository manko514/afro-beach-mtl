# Production readiness

What is built and verified, and what stands between this and taking real money.

Date of assessment: 2 December 2026.

## Where it is

Deployed to **<https://afro-beach-mtl.vercel.app>** as a private staging site:
not indexed, and the payment instructions are still placeholders, so nobody can
be told where to send money. The organisers can sign in at `/admin` and start
clearing the list below.

## Verdict

**The application is complete and working. It is not ready to take real money,
and it will not let itself.** Every remaining blocker is a commercial fact the
organisers have to supply — prices, photographs, policies, a merchant account —
rather than code to write.

The admin dashboard enforces this: *Open live sales* is disabled while anything
commercial is unapproved, and the checkout refuses to sell a provisional item in
live mode. At the time of writing there are **12 blocking items and 2 to
review**.

## Verified working

Checked in a browser against a real Postgres, not merely implemented:

- **The purchase journey end to end.** Package → booth on the seating plan →
  details → review → payment → confirmation with QR credential. Order
  `ABM-Z607G4` was placed, paid in sandbox, and the webhook delivered twice on
  purpose: one webhook row, one credential, booth confirmed.
- **Double-booking is impossible.** Three simultaneous orders for the same
  booth: one succeeds, two are told the booth has gone, one live reservation in
  the database.
- **Overselling is impossible.** Four buyers, two tickets: two succeed, `sold`
  is exactly 2.
- **Underpayment is refused.** A provider reporting GH₵50 against a GH₵60,000
  booth does not mark the order paid, does not issue a credential, and logs
  loudly.
- **A declined card keeps the booth held**, so the customer can try another.
- **Expiry returns everything** — booth, ticket inventory, promo redemption —
  and never expires an order that has been paid in the meantime.
- **The door.** Partial admissions against an allowance, blocking beyond it,
  supervisor override with a recorded reason, offline replay that admits nobody
  twice, revoked and sandbox credentials refused, a token signed with the wrong
  secret refused.
- **Administration.** Sign-in with TOTP enrolment, the readiness checklist, live
  figures that correctly exclude the sandbox order.
- **Accounts.** Creating staff and partner logins on `/admin/people`, with the
  generated password shown exactly once; role changes, deactivation that ends
  sessions immediately, authenticator resets for a lost phone, and a
  self-service password change. The system cannot be left with no working
  super administrator — every destructive change to the last one is refused.
- **On production, not just locally.** A booth order placed against the deployed
  site held its booth atomically and refused a second buyer for the same booth —
  which is the test that matters, because Prisma's interactive transactions have
  to survive a transaction-mode connection pooler on a serverless runtime. Wrong
  passwords are refused, the order page demands its signed token, and the
  maintenance endpoint demands its bearer secret.

- **Photograph upload.** A file is identified by its own bytes rather than by
  what the browser claims: a shell script renamed `hero.png` is refused, an SVG
  is refused for a photograph, dimensions are read from the file, and an image
  that has been supplied but not approved is served only to signed-in staff.
  Verified over HTTP against the real routes — 19 checks, `scripts/dev/verify-upload.ts`.

103 automated tests, `tsc --noEmit` clean under `noUncheckedIndexedAccess`,
`next build` clean (35 routes).

## Blockers — the organisers must supply these

### 1. The approved package schedule

The three packages now follow the organisers' **booth booking system of
7 December 2026**, which supersedes both the reference mock-up and the
booths-packages flyer of 5 December. All three are still marked
**provisional**, so none can be sold.

| | The Hype (`akwaaba`) | Dimples After Dark (`dimples`) | BHIM Royalty (`bombele`) |
| --- | --- | --- | --- |
| Price | GH₵20,000 / US$1,667 | GH₵35,000 / US$2,917 | GH₵70,000 / US$5,833 |
| Seats | 3–6 | 5–8 | 8–12 |
| Bottles | 4 | 6 | 8 |
| Bottle selection | 1× Hennessy VSOP, 1× Casamigos Blanco, 2× Belaire Rosé | 1× Hennessy VSOP, 1× Casamigos Reposado, 2× Moët Nectar Rosé, 2× Belaire Rosé | 1× Ace of Spades Brut, 1× Clase Azul Reposado, 1× Casamigos Añejo, 1× Hennessy XO, 4× Moët Nectar Rosé |

Three things changed on 7 December and are worth stating plainly, because the
flyer in circulation disagrees with the document on two of them:

* **BHIM Royalty rose to GH₵70,000**, from 60,000, and **Casamigos Añejo
  replaced Don Julio 1942**. The flyer still prints the old figure and the old
  bottle; the document is the later word and says so itself — "Flyer to
  update". The flyer is the thing that has to change, not the database.
* **The Hype is US$1,667**, where the flyer rounded 20,000 ÷ 12 down to
  $1,666. The document's figure is used.
* The names on the cards come from `src/lib/content/package-copy.ts`, keyed on
  slug. The document still calls the first and third packages by their old
  names, No Days Off and Bombele; the flyer renamed them. The renames stand.

Until a corrected flyer arrives, the live homepage says both figures at once:
the package cards carry the document’s prices, while the alt text of the flyer
image describes what the artwork prints — GHC 60,000 and USD 1,666. That is not
a defect to patch. Alt text stands in for the picture, and writing the correct
prices there would describe an image that does not exist; a reader using a
screen reader would be told the flyer says something it does not. The fix is a
new flyer.

The implied rate is exactly 12.00 GH₵ to US$1 on all three, which is the rate
the document states. It is stored as derived, not quoted — confirm the rate the
organisers intend to display.

**Prices are rows, not code, and that is deliberate.** `src/lib/orders/create.ts`
computes every order total from the database row so the browser is never
believed about a price; a figure overridden in a file would show a guest one
number and record another. So the table above is what `scripts/seed.ts` writes
into a database built from scratch, and a database that already exists — which
includes production — is brought to it one of two ways:

* on `/admin/packages`, by hand, which is also where approval is ticked;
* with `node --import tsx scripts/dev/apply-booth-pricing.ts --apply`, pointed
  at the right `DIRECT_DATABASE_URL`. It prints a diff and writes nothing
  without `--apply`, it is safe to run twice, and it does **not** touch
  approval: granting a package the right to be sold stays a human decision; or
* in the **Supabase dashboard's SQL Editor**, which is the only one of the
  three that needs no stored secret at all — see DEPLOYMENT.md.

**Applied to production on 8 December 2026**, through the SQL Editor, and
verified by reading the three rows back. The live cards now print GH₵20,000,
GH₵35,000 and GH₵70,000. All three remain `PROVISIONAL`; approval was
deliberately left alone.

Worth recording, because it was not obvious: production was not merely one
price behind. It had **none** of the 5 December flyer — two packages carried no
bottle list at all and Bombele still held the original reference mock-up, with
2× Don Julio 1942 and a Moët & Chandon Brut that no flyer ever mentioned. The
seed had been correct since 5 December; nothing had ever carried it across.

### 2. Ticket prices

Early Bird, General Admission and VIP Admission exist and are visible. **None
has a price**, because the brief says not to invent them. They show "pricing to
be announced" and cannot be bought. Enter and approve them on `/admin/tickets`.

### 3. The floor plan — supplied, but the allocation is not

The venue's drawing arrived on 2 December 2026 and is loaded as `FLOORPLAN-01`.
The seating map is now the real plan with the **37 numbered positions** on it,
each one clickable. Every marker was checked against the drawing
programmatically: all 37 sit on their printed number, none more than 6px off
centre in a 1260px-wide image.

Three things about those positions are still guesses, and they are flagged
PROVISIONAL because they are commercial, not architectural:

| | Status |
| --- | --- |
| Seating **type** per position — cabana, daybed, lounger, poolside, table, banquette | Read off the drawing. Not a guess. |
| Which **package** each position belongs to | **Guessed by seating type.** Daybeds and banquettes → Bombele; cabanas and poolside → Dimples; loungers and garden tables → Akwaaba. |
| How many **guests** each seats | **Guessed** from the drawing. |
| Which are **step-free** | **Not set at all.** The drawing shows a level change at the cabana deck; nobody has told us which positions are accessible. |

**On the count.** The brief specified 84 booths. The organisers confirmed on
2 December 2026 that **37 is the real inventory for this area**, and that a
further set-up on the beach is planned but **not yet designed**. So 84 was
provisional, and the site should sell 37 until the beach layout exists.

That second area is a known, contained piece of future work rather than a
rewrite: a `FloorPlanArea` record carrying its own plan image, an `areaId` on
each position, and a tab or two above the seating map. Roughly an hour once
there is a drawing. It is deliberately **not** built in advance — designing a
layout model around a layout nobody has drawn is how you get the wrong model.

Until then, the site is correct at 37, and nothing needs changing when the
beach positions arrive beyond adding them.

### 4. Photography — 25 assets, none cleared

No real photograph of Alora Beach Resort, no artist portrait and no logo file
has been supplied, so the site renders a labelled placeholder naming the shot
required in each position. Nothing is generated, substituted or borrowed: the
brief forbids presenting an invented building as Alora or an unrelated person as
a booked artist, and an unlicensed photograph is a legal problem rather than a
design one.

**Three are in:** the floor plan, the event's own key artwork, and Ogee The MC
— the portrait cropped from that same artwork, because an artist card is a
portrait frame and the artwork is a landscape graphic with a telephone number
across it. Twenty-three to go.

The top of the page is a **slider of two**: first the photographic hero the
brief describes — the headline over a real photograph of Alora, with a labelled
placeholder standing in until one is supplied — and then the organisers' own
key artwork, with nothing printed over it and the buttons beneath.

**The artwork has a frame, and the frame is a target rather than a crop.**
Artwork drawn 16:9 fills the stage exactly as the photographic slide does.
Artwork of any other shape is shown whole and centred instead, because
cropping a flyer to a frame it was not drawn for is how a telephone number
ends up half off the page.

The stage is 16:9 — `aspect-[16/9]` in `HeroCarousel.tsx` — and its own pixel
size is **1672 × 941**, which is what the register now asks for. Measured on
13 December 2026: the stored `EVENT-KEY-ARTWORK-01` is 1672 × 941 WebP, 284 KB,
and it renders 977 × 550 at a 1440px window with nothing cropped.

This paragraph previously described a 3:1 frame of 2400 by 800, and the
register asked for the same — true of the 2000 by 667 artwork supplied on
2 December 2026, but not of the stage as it stands. The slider became a 16:9
deck of four artworks, and 1672 × 941 is the size the other three are drawn
to as well, the countdown plate included. The specs said 3:1 for ten days
after the stage stopped being 3:1; a designer handed the old figure would have
produced artwork a third as tall as the frame it had to fill.

The first version of that banner printed `AFROBEACGH.COM`, missing an H. A
corrected file reading `AFROBEACHGH.COM` was supplied the same day and
replaced it, which took an upload and no code change — the licence reference on
the register entry records which one is published. A 16:9 graphic and a 2.7:1 band are not the same shape,
so anything else either crops the artwork or surrounds it with letterbox bars;
the cap is carried by the image itself, so there is no box larger than the
picture inside it and nothing left over to show as dead colour. On a phone the
artwork runs edge to edge and the hero shrinks to fit it, because a landscape
flyer held to a phone-height band would be marooned in empty space.

It advances every eight seconds, stops for good the moment anybody touches a
control, and does not move at all for a visitor whose system asks for reduced
motion. The hidden slide is `inert`, so its buttons are out of the tab order
and invisible to a screen reader.

If an admin chooses the artwork itself as the hero asset on `/admin/content`,
there is nothing left to slide between and the page shows it alone, with no
controls.

Every asset now carries a **focal point**, so a photograph whose subject is off
to one side can be told where to stay in shot. The hero crops to a 2.7:1
letterbox on a desktop and a portrait on a phone, so this matters.

See `docs/ASSET-REGISTER.md` for the full list. The seven artist photographs
need written permission from each artist's management, not just the file.

Supplying them is now a matter of dragging each file onto its entry on
`/admin/content` — there is no object store to set up first. The upload tells
the organiser when a file is smaller than the register asks for, and nothing
becomes publicly visible until it is given a licence reference and approved.

**The logo is included in this.** The brief says not to redesign it, so the site
sets the name in its own typeface until the official artwork is uploaded as
`BRAND-LOGO-PRIMARY`. No replacement mark has been invented.

### The artist promotions

Two vertical banners stand either side of the page from 1440px up: the
headliner on the left, the international guest DJ on the right, both supplied
by the organisers and published exactly as supplied.

They are meant to read as **one composition with the page between them**, not
as three advertisements side by side. So:

- **They start at Y = 0 and run the full height of the window** (`100dvh`),
  flush against the browser's edges, square, with no gutter, margin, padding or
  border anywhere between them and the content. The navigation sits **inside
  the centre column** rather than across all three, which is what lets the
  artwork begin at the very top with nothing printed over it.
- **The row behind all three is dark, not white**, so a seam between two pieces
  of artwork can never show as a white line.
- **The whole banner is the button.** No name, no billing and no second *Get
  tickets* beneath it — the artwork already carries all three, and repeating
  them underneath is what made the rails read as advertisements. The accessible
  name comes from the artwork's alternative text, which the register requires
  before anything can be published.
- **The rail's width is a third of the window's height**, because the artwork
  is drawn 1:3: at 1920 by 1080 that is 360 by 1080 and **nothing is cropped at
  all**. It is clamped so the centre column keeps at least 56rem, so a narrower
  window gives the rail less and the difference is taken off the *sides* — the
  photograph is never stretched. At 1440 by 900 that is 272 wide and a 9% crop.
- **Below 1440px the rails go** and the same banners appear as promotional
  cards in the lineup — a snap-scrolling row a phone swipes through, a
  two-column grid from 640px up. A rail narrow enough to leave the page
  readable at 1280px would lose 28% off the sides and take the wording with it.

**What cannot be done in code.** The brief asks for the magenta, turquoise,
navy and sunset-orange to blend across the adjoining edges as one continuous
festival composition. The three files were drawn separately, so their colours
do not meet at the seams; blending them in the browser would mean smearing one
artwork into the next, which is both a distortion of the photographs and
unlikely to look deliberate. Everything structural is done — flush edges, no
white anywhere, aligned tops, one dark ground, consistent widths — but a
genuinely continuous composition needs the three pieces **drawn as one** by the
designer, against the measurements above. A reference image was named in the
brief but did not arrive, so nothing here was matched against it.

`src/lib/content/side-banners.ts` is the whole configuration — name, role,
artwork key, side, order, destination and rotation. Adding the rest of the
lineup is an entry there, a register entry in the seed, and an uploaded file;
no layout work.

**The rails fade up once**, the first time they come into view, and never again
— opacity and transform only, so nothing on the page moves. A visitor who has
asked their system for reduced motion is shown them outright, and so is anybody
whose browser has no `IntersectionObserver`. There is also a one-second
deadline: a browser does not always deliver intersections to a tab that is not
in front, and a banner invisible until an effect decides otherwise is worse than
no effect at all.

**Rotation is on at eight seconds.** A slot holding a single approved banner
never rotates and never sets a timer, so with the two banners supplied nothing
cycles yet; as the rest of the lineup's artwork arrives each rail begins
cycling on its own, crossfading rather than cutting. Tested by putting a second
banner in the left slot: it changed at eight seconds and came back at sixteen.

No glow, no shadow bloom, no hover animation: the brief rules those out and the
artwork carries itself.

`src/lib/content/side-banners.ts` is the whole configuration — name, role,
artwork key, side, order, destination and rotation. Adding the rest of the
lineup is an entry there, a register entry in the seed, and an uploaded file;
no layout work.

**One thing for the organisers.** The banners state Stonebwoy as the headline
live performance and DJ Dimple Nipple as international guest DJ. That is the
organisers' own claim, published as supplied, exactly as the key artwork is —
it is not a booking this site can vouch for. Kweku Smoke was billed as
headliner until 7 December 2026 and came off the site that day.

**Three images on the home page are not the organisers' own artwork**, and all
three say so where they are used. The lineup card's Stonebwoy poster is a
silhouette built from his rail banner; the festival slide was rebuilt around
that banner's wordmark after the supplied flyer turned out to headline Kweku
Smoke in type no edit could reach; and the key artwork slide is the Ogee The MC
banner described below. All three are placeholders for artwork their designer
has not sent yet, all three are reproducible from a script in `scripts/dev/`,
and all three should be replaced outright rather than touched up.

**The key artwork was redrawn on 13 December 2026.** What the organisers
uploaded was a neon pink and cyan banner naming Ogee The MC as host — the only
piece of the campaign in that palette, against the dark green and gold of the
Detty December Special Edition everywhere else. The owner saw it on the live
site, asked for it to be removed or redrawn in the approved design, and chose
redrawn.

`scripts/dev/make-ogee-banner.py` builds the replacement at 1672 x 941 from the
approved poster of 8 December 2026 and from nothing else, so every mark on it
is one the organisers have already signed off: the Afro Beach lockup, the DETTY
DECEMBER badge, the date and venue line, the dial bar, the reservations pill
and the sponsor row are lifted whole, and Ogee is cut from the same sheet.
Only HOSTED BY and OGEE THE MC are set, in Segoe UI Black Italic, because on
the poster they lie across his chest and cannot be lifted. **The arrangement is
ours and the parts are theirs** — which makes it a stand-in of the same kind as
the festival slide, not finished design.

It ships as a file, `src/lib/content/key-artwork.ts`, because the pink artwork
is a database row and a deploy cannot change a row. The row is still read, so
deleting that file returns the site to whatever the organisers have uploaded.
Two traps are recorded in the script for whoever rebuilds it: a Gaussian blur
does not destroy display type, so the ground is downsampled to 42px wide
instead; and the figure must be cut BETWEEN the poster's own type bands
(SPECIAL EDITION ends at y 331, HOSTED BY starts at 844) or they come along
and reappear as ghost lettering across the banner.

The lineup was seeded as *DJ Dimples Nipple* and was renamed to *DJ Dimple
Nipple* on 2 December 2026 to match the banner, on the organisers' instruction.
The rename moved the register entry with it, because the seed derives an
artist's photograph key from their name: `scripts/dev/rename-artist.ts` does
both in one transaction, and a rename done on the artist row alone would leave
the old entry behind and make the next seed create a second one.

### The package cards

The three booth packages are grid items, so they have always been the same
height. What differed was where their buttons landed: a package with a bottle
list spelled out pushed *Reserve booth* 76px lower than its neighbours, which
reads as one card being bigger than the others. Both actions are now pinned to
the foot of each card, so all three line up whatever the bottle list says.

**The “N of M booths available” line has been removed**, on the organisers'
instruction. Nothing is lost by it: a package with nothing left still says so,
because its button becomes *Fully reserved* and cannot be pressed, and the
seating plan shows every position's state individually. A printed count was
only ever right until the next person reserved.

### The venue photography

Alora Beach Resort's own website carries one photograph that matches anything
the register asks for: the bar, 2560 by 1707, which fits `ALORA-LOUNGE-01`
(“an actual hospitality space at Alora”). It has been loaded and
**approved on the organisers' confirmation that permission exists** (2 December
2026), which is what the register now records as its licence basis. It is the
resort's photograph rather than the organisers' own, so that confirmation is
the whole basis for publishing it: if it is ever withdrawn, set the asset back
to SUPPLIED on `/admin/content` and the page returns to a placeholder.

**A second venue photograph** — the pool deck with the beach behind it — was
supplied by the organisers on 2 December 2026 and approved on their
confirmation that it is Alora. It now leads the venue panel, with the bar
beside it as a thumbnail.

It is **678 by 452**, against the 1600px the register asks for, and the licence
reference on the entry says so. A full-size copy replaces it with one upload
and no code change, and should be asked for.

**The section is the photograph beside the details, aligned to the top.** It
used to be a half-page column that stretched to whatever height the detail
table needed — a portrait box, 593 by 866 at 1920 — so a landscape photograph
of a resort was enlarged 1.9 times and cropped to its middle, and under half
the picture survived. The frame is now 16:9, close enough to the shape a venue
photograph is taken in that almost nothing is cut, and `items-start` keeps the
picture at its own height rather than the table's.

**The frame is never wider than the photograph's own pixels**, so the picture
is never enlarged: 447 by 252 at a 1680px window, which is the file scaled
*down*. The day a full-size photograph is uploaded the frame fills the column
by itself, with no code change. The focal point (40/62) keeps the pool and the
sea in frame.

**The thumbnail strip has been removed** on the organisers' instruction, so
the venue section shows one photograph and no placeholders. The other venue
entries are still in the register and still owed; they simply do not advertise
their absence on the page any more.

It leads the venue panel. The half-page frame takes the first gallery entry
that is approved and has a file, rather than simply the first entry — one real
photograph in a 150px thumbnail beside a half-page placeholder was the wrong
way round, and this corrects itself as the rest arrive.

**The other four venue slots cannot be filled from that site.** There is no
beachfront, aerial or pool photograph on it at all: the rest of its imagery is
hotel rooms, a plated dish, and generic spa stock that is plainly not Alora.
`ALORA-HERO-01`, `ALORA-AERIAL-01`, `ALORA-BEACHFRONT-01` and `ALORA-POOL-01`
still need photographs from the venue itself.

### Ticket prices

The organisers set them on 2 December 2026: **Early Bird US$30, General
Admission US$45, VIP Admission US$75.** They are on both databases and on the
page.

**Only in dollars.** No cedi price has been given, and none has been
calculated: the FX rate on the event is a captured display figure, and most of
this audience pays in cedis through a USSD code, so a converted guess would be
the one number on the page that must not be ours. Each card therefore shows
the dollar price, says “cedi price to be confirmed”, and reads **Not yet on
sale** — a category needs both currencies before it can be bought, which the
checkout enforces rather than merely displays.

The three cards share their rows (CSS subgrid), so the name, the price, the
benefits and the button line up across all three however long a description
runs — VIP’s three-line description used to push its price a line below its
neighbours’. Every row is always rendered, empty where there is nothing in it,
because a card that skipped one would take the others out of step.

**Tickets are sold by VeeTickets, not by this site** (organisers, 2 December
2026). The page reads one field for it: the external address on the CARD
payment instruction, which is where the organisers record where card payments
happen. While that field is empty nothing on the page offers a ticket for
sale, because a button that goes nowhere is worse than one admitting sales
have not opened. The moment it holds an https address, every *Get tickets* on
the site — header, hero, artist rails and the ticket cards — opens it in a new
tab, and the cards read *Buy on VeeTickets*.

**It is set:** <https://veetickets.com/events/afrobeachmtl>, supplied by the
organisers on 2 December 2026. The page resolves and is the right event.
Verified on production: all three cards read *Buy on VeeTickets*, they and the
header button open that address, and booth reservation stays in this site's
own checkout — which is right, because booth inventory is held in this
database and VeeTickets cannot see it.

**Two things on the VeeTickets listing contradict this site, and they are the
organisers' to settle.**

- **The date.** Its EVENT DATE field reads *24 Dec 2026 12:00 PM to 25 Dec
  2026 05:00 AM*, while its own description, its page title, the event artwork
  and this site all say Friday 25 December. Somebody buying from the listing
  sees the 24th. This needs correcting on VeeTickets, not here.
- **Doors.** This site says 13:00; the listing says 12:00 PM in its title.

**The contact details are now real:** groupmanko@gmail.com and
+233 24 852 7464, taken from the VeeTickets listing on the organisers'
instruction, 2 December 2026. The WhatsApp number and the Instagram address
were still placeholders — and a placeholder behind a link is worse than one in
text, because `wa.me/233000000000` is a live address that goes somewhere — so
both links have been removed until real ones are supplied. The fields are
optional and the page simply drops them.

The listing spells the host “OG THE MC” where this site says “Ogee The MC”.

The prices are also still `PROVISIONAL`, so even with both currencies set they
would not sell in LIVE mode until approved on `/admin/tickets`.

### The coastal redesign (2 December 2026) — live

Built against the organisers' redesign brief, reviewed by them, and deployed
on their approval the same day. The project is now under version control — one
commit on `main`, 171 files, no remote yet — so the next large change has
something to come back to. `.env` is not tracked, and no connection string,
password or project reference appears in any committed file.

**The palette is one block.** `src/app/globals.css` holds every colour as a
role — `canvas`, `surface`, `aqua`, `teal`, `seafoam`, `petrol`, `ink`,
`line` — so the whole scheme changes there and nowhere else. The gold accent
is gone; the accent is now petrol. Dark surfaces are petrol rather than black,
including the footer.

Section rhythm: teal hero, white experience, **petrol** VIP packages, ivory
booths, white lineup, ivory venue, pale aqua tickets, white FAQ, petrol
footer.

**Headings are Manrope, body stays Inter** — two families, no more. The hero
is 44px on a phone and 80–92px on a desktop; section headings 32/48/56.

**Buttons** are one system: petrol primary, white secondary with a pale aqua
hover, petrol outline that fills on hover, and a teal inverted button for the
petrol sections. 52px minimum, 6px radius, 180ms colour transitions only —
nothing scales, nothing glows.

**The hero is now an editorial split**: the event in words on sea teal, the
Alora photograph beside it. It used to print the headline over the photograph
behind a dark gradient, which wasted the only real photograph of the venue we
have. The text column comes first in the markup, so the date, the venue and
the ticket button are the first things on a phone.

**A new purchase block** under the ticket categories gives the two ways to
buy: *Buy on VeeTickets*, and the mobile money dial code at 40px with a copy
button and a `tel:` link. Both are read from the approved payment
configuration — the card instruction's address and the mobile money
instruction's steps — so neither is a second copy that can drift.

**Checked:** 320, 390, 1024, 1440 and 1920px with no horizontal overflow; the
page gutter is 20px, 32px and 64px as the window grows; the booth reservation
drawer opens white with petrol headings and locks the page behind it; 103
tests pass; `next build` and `tsc` are clean.

**Where the brief and the site disagree** — these were not silently resolved:

- It lists the packages as *Dimples, No Days Off, Bombele*. The packages are
  **Akwaaba, Dimples and Bombele**; there is no "No Days Off". Nothing was
  renamed, since the brief also says to preserve existing package data.
- It asks the hero to say "AFRO BEACH FESTIVAL". The headline is still *From
  Montreal to the Motherland.*, which the organisers chose, and the brief also
  says not to change the event identity.
- It asks for "Purchase online — afrobeachgh.com". That address is in no
  approved configuration, and by the organisers' own account it is meant to be
  this site's domain, so the online route points at VeeTickets instead.
- The dial code `*714*11*90#` is now in the mobile money instruction, but its
  menu options and merchant number are still "TO BE CONFIRMED", so that
  instruction remains unapproved.

### The music

Stonebwoy and Davido’s *Activate* plays on the home page, looping at 45%
volume, with a permanent control to stop it. It replaced Kweku Smoke’s
*Bombele* on 7 December 2026. **It is published on the organisers’
confirmation that they hold the rights, given on 2 December 2026**, and that
confirmation is the whole basis for it. A commercial recording needs two
clearances — the recording itself and the composition — and the file supplied
was a 161kbps copy carrying an embedded video thumbnail, which is what a
download from a video site looks like. If the clearance is ever in doubt,
delete `public/media/bombele.mp3` and the control disappears with it.

It cannot be made to start before a visitor touches the page: every current
browser blocks that, and no code gets around it. What happens instead is an
attempt on arrival, which succeeds for a returning visitor the browser
already trusts, and otherwise the first press, tap or keystroke anywhere on
the page starts it. The file is preloaded — 2.3MB at 128kbps — so that press
starts the track rather than starting a download.

### 5. Policies

Terms, privacy, refunds, cancellation and reservation conditions are drafts and
say so on the page. They must be written and approved before sales open. The
privacy policy in particular must address Ghana's Data Protection Act, 2012
(Act 843) — lawful basis, retention, data-subject rights — and the organisers
will need to confirm their registration with the Data Protection Commission.

### 6. The payment instructions

No money is taken online. Ghanaian buyers dial a USSD code and pay by mobile
money; buyers abroad pay by card on VeeTickets. Both are confirmed by a person.

What is still missing is the content, and it is the highest-stakes content on
the site — it tells a customer where to send money:

- The **USSD dial string and menu options** for each network.
- The **merchant number**, and the account name that appears on the payer's
  phone so they can check it before confirming.
- The **VeeTickets event link**.
- Whether VeeTickets has a field where the buyer can enter `ABM-XXXXXX`. If not,
  payments have to be matched by name and email instead.

**The organisers' own key artwork already answers two of these, and the site
does not agree with it.** The artwork prints `*714*11*90#` and directs buyers
to `afrobeachgh.com`, while `/admin/payments` still reads "TO BE CONFIRMED"
and the card route sends buyers to VeeTickets — two different places to pay.
The artwork is now published on the page, so a visitor can read both,
and three things have to be settled before sales open, and they are the
organisers' to settle, not ours:

- Is `*714*11*90#` the code customers should dial for this event?
- Is `afrobeachgh.com` where card payments actually happen, instead of or as
  well as VeeTickets?
- Is `afrobeachgh.com` meant to *be* this site, once it has a domain?

Nothing here was copied off the artwork into the payment instructions: they
stay unapproved until a person confirms them.

Edit and approve them on `/admin/payments`. The form will not let anything be
approved while a step still reads "TO BE CONFIRMED".

VeeTickets takes payment only — confirmed by the organisers on 2 December 2026.
It must never be given booth inventory to sell: the guarantee that a booth
cannot be sold twice is a database index here, and it cannot see another
system's sales.

### 7. Contact details — mostly cleared, with one soft spot

The footer now carries real details, checked on live on 13 December 2026:
`groupmanko@gmail.com`, the Accra line `+233 24 852 7464`, the same number
linked for WhatsApp, and `+1 (514) 566 6486` labelled as the Canadian
reservation line. Both reservation numbers are on the flyer in circulation.

The two reservation numbers ship as files, in
`src/lib/content/contact-numbers.ts`. **The support email and support phone do
not** — they live only on the live Event row, replaced by hand at some point
after the seed. A `prisma db seed` against production would put
`tickets@example.invalid` and `+233 00 000 0000` straight back, and no deploy
would notice. That is the remaining risk in this section.

Because of it, the footer disclaimer is a test rather than a sentence:
`hasPlaceholderContact()` inspects the details actually being rendered, and
the stronger "contact details and policies are placeholders" wording returns
on its own if the stand-ins reappear. Otherwise the footer limits itself to
the policies, which genuinely are drafts — see section 5. Covered by
`tests/contact-numbers.test.ts`, which asserts each stand-in is caught
separately rather than only as a set.

No Instagram link renders at all: `instagramUrl` is null on live, so the bare
instagram.com link noted here previously is gone. A real profile URL would
render and pass the check; a bare one would still be caught.

### 8. The two-way booking model — specified, not built, not agreed

The booth booking system of 7 December 2026 is headed "Proposal for the
partners", and its section 6 is a list of terms still "TO CONFIRM WITH ALORA,
IN WRITING". Nothing from it is on the site beyond the figures in section 1
above, and nothing more should go on until the organisers say it is agreed.
What it asks for, so it is not lost:

**Option 2, deposit and balance.** The guest pays the production's share now,
non-refundable, and the balance — exactly Alora's bottle cost — before being
seated. Per package: GH₵9,100 / GH₵10,900 on The Hype, GH₵17,200 / GH₵17,800
on Dimples After Dark, GH₵27,200 / GH₵42,800 on BHIM Royalty.

The data model is already shaped for this: `Order.isDeposit` and
`balanceDueAt` exist and are unused. What does not exist is the split in
checkout, the arrival time the table is held against, the release of a held
table, or any of the figures above — the deposit amounts are a fourth and
fifth money column per package, and there is nowhere to put them. Building it
means a migration, not just a form.

**Rules the document wants printed** (its section 3). The deposit is lost if
plans change; the group confirms an arrival time and the table is held until
that time plus 45 minutes; the balance is paid before being seated and no
bottle is opened until the booth is paid in full; guests above the booth's
seats each buy a ticket. These are policy text, which on this site means rows
in `Policy` and the FAQ, both of which are already listed as unapproved above.

**The gate fee** (its section 5). The fee at the main gate of the area is not
the event, and every guest still needs an Afrobeach ticket or a booth booking,
checked at Alora's own entrance. The document says this "has to be clear on
the visuals and to the gate staff" — but its own section 6 asks Alora how much
the fee is and whether ticket holders pay it. Publishing a number nobody has
confirmed would be worse than publishing nothing, so the site says nothing
about it yet.

## To review, not blocking

- **Twelve FAQ answers** are unapproved. They state policy, so they should be
  read alongside the policies.
- **Typography.** The brief asks for Neue Montreal, which is a licensed retail
  typeface. The site ships Inter — which the brief names as an acceptable
  alternative — and is free to serve. Buy a webfont licence and swap one import
  in `src/app/layout.tsx` to use the real family.

## Not implemented, by decision

Each of these is a deliberate choice rather than an oversight.

- **Transactional email.** The confirmation page carries the QR credential and
  the link is shown at checkout, but no email is sent. Wiring a provider is
  perhaps an hour's work and needs the organisers' domain and sending reputation
  set up first. `EMAIL_FROM` and `RESEND_API_KEY` are in the environment
  template.
- **WhatsApp Business.** Needs an approved message template before anything can
  be sent. Environment variables are reserved.
- **Deposit payments.** The data model carries `isDeposit` and `balanceDueAt`;
  the checkout asks for the full amount only. No longer merely optional — the
  organisers specified it on 7 December 2026, with figures. It stays unbuilt
  because the terms it depends on are not agreed with the venue. See blocker 8.
- **The beach set-up.** A second seating area is planned and undesigned. See
  §3 — a contained addition when a drawing exists, not a redesign.
- **Chasing unpaid holds.** Nothing emails or texts a customer whose hold is
  about to expire. Somebody has to watch the queue on `/admin/payments`.
- **Card processing on this site.** Paystack, Hubtel and Flutterwave are
  implemented behind the payment seam but unused — VeeTickets takes the cards.
- **Automatic profit-sharing.** The partner dashboard reports gross receipts,
  provider fees and refunds and applies no split, because the brief says not to
  without approved contractual rules. A number invented here would be quoted in
  a meeting as though it meant something.
- **Error monitoring provider.** Errors are logged with a reference returned to
  the user; pointing that at Sentry is a deployment task.

## Performance and accessibility

- The landing page is server-rendered HTML. The only client JavaScript is the
  header, the seating plan, the three purchase buttons and the checkout drawer.
  There is no carousel library, no animation library, no form library, no
  QR-scanning library and no icon font — five runtime dependencies in total.
- Images use `next/image` with AVIF and WebP, responsive sizes, and lazy loading
  below the fold once real photographs replace the placeholders. **A Lighthouse
  score has not been measured**, because measuring it against placeholder
  rectangles would say nothing about the real page. Measure it once the
  photography is in.
- Accessibility: every booth on the seating plan is a real focusable button with
  a descriptive label rather than an SVG shape; the overlay traps focus,
  restores it and locks background scroll; the FAQ is a proper disclosure
  pattern; focus rings are visible on both light and dark surfaces;
  `prefers-reduced-motion` is honoured. Colour contrast follows the brief's own
  palette, where #666666 on #FFFFFF is 5.7:1 — AA for body text.
- An automated axe run and a screen-reader pass have **not** been done.

## Recommended order of work

1. Confirm the package schedule and approve the three packages.
2. Enter and approve the ticket prices.
3. Collect the photography and the logo; upload each file on `/admin/content`
   with its licence reference, then approve it.
4. Confirm the package mapping, capacity and step-free positions for the 37,
   then approve them. (The beach set-up is a later addition.)
5. Write and approve the policies; review the FAQ.
6. Enter the USSD steps, merchant number and VeeTickets link on
   `/admin/payments`, check every digit against the organisers' own account,
   and approve them.
7. Replace the contact details.
8. Take one real payment of a small amount through the live provider and refund
   it, to prove settlement end to end.
9. Place one real order end to end: dial the code, pay a small amount, confirm
   it in the admin, and check the QR credential scans at `/checkin`.
10. Measure Lighthouse; run axe.
11. Create the door-staff, supervisor and partner accounts on `/admin/people`,
    set `NEXT_PUBLIC_ALLOW_INDEXING=true`, then open live sales from `/admin`.
