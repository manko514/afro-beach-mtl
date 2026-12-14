# Getting afrobeachgh.com into Google

Indexing was enabled on 14 December 2026. The site now says "come in" — but
nothing has told Google the site exists. These steps do, and they need a Google
account, so they are the owner's to run. Fifteen minutes, once.

## What is already true

Verified on the live site on 14 December 2026:

| | |
|---|---|
| `robots.txt` | `Allow: /`, with `/admin`, `/partner`, `/checkin`, `/order`, `/api`, `/sandbox` closed |
| `sitemap.xml` | one URL — `https://afrobeachgh.com` |
| Homepage | `index, follow`, canonical `https://afrobeachgh.com` |
| Legal pages | `noindex, nofollow` — deliberate, they are drafts |
| Share image | festival flyer, 1440×900, on Open Graph and Twitter |

## 1 · Add the property

<https://search.google.com/search-console> → **Add property** → **Domain** →
`afrobeachgh.com`.

Choose **Domain**, not URL prefix. A domain property covers
`afrobeachgh.com`, `www.afrobeachgh.com`, http and https in one place. A URL
prefix property would cover only the exact address typed, and the site answers
on several.

Google asks for a DNS TXT record. Add it wherever the domain's DNS is managed
— the same place the A records live — then press Verify. DNS can take up to an
hour; if it fails, wait and press Verify again rather than starting over.

## 2 · Submit the sitemap

Property → **Sitemaps** → enter `sitemap.xml` → Submit.

Expect **1 discovered URL**. That is correct: the homepage is the only public
page the site has. If it reports 0, the deploy is wrong, not the sitemap.

## 3 · Ask for the homepage to be crawled

**URL Inspection** → paste `https://afrobeachgh.com` → **Request indexing**.

This is the step that matters with eleven days to go. The sitemap tells Google
the page exists; this asks it to come now. It is rate-limited to a handful a
day, so spend it on the homepage.

## 4 · Check the structured data

<https://search.google.com/test/rich-results> → `https://afrobeachgh.com`.

It should find a **MusicEvent** with the date, Alora Beach Resort, and the
performers.

It will report **no offers**, and that is expected, not a fault: the page only
publishes an offer for a package the organisers have approved, and all three
are still `PROVISIONAL`. Google will not show ticket prices in results until
they are approved on `/admin/packages`. See finding H-2 of the audit.

## 5 · Bing, while you are at it

<https://www.bing.com/webmasters> → import from Search Console in one click.
Bing feeds ChatGPT's web results, which is worth ten minutes in 2026.

---

## What to expect, honestly

**Days, not hours.** Even with Request Indexing, a brand-new site typically
takes a few days to appear, and ranking for a competitive phrase takes far
longer than eleven days. Expect the site to be *findable* before 25 December —
by someone searching "Afro Beach MTL Africa" or "afrobeachgh" — and not to
outrank established Detty December listings this year.

**Watch for one error in particular.** If Coverage reports *"Submitted URL
marked noindex"*, something has regressed: the sitemap and the `noindex` on the
legal pages were deliberately separated so this cannot happen. See the note in
`src/app/sitemap.ts`.

**Traffic figures need one more switch.** Vercel Web Analytics is installed but
collection must be enabled in the Vercel dashboard — Project → Analytics →
Enable. Until then nothing is recorded.

## The thing to keep an eye on

Provisional prices are now publicly searchable. If a package price changes,
Google and the AI answer engines may keep quoting the old one for weeks. The
fastest correction is URL Inspection → Request indexing on the changed page,
but it is a request, not a command.

When the prices are approved on `/admin/packages`, the `MusicEvent` offers
appear automatically — no code change — and that is the moment to request
indexing again.
