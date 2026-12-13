# Asset register

Every image the site needs, whether or not it exists yet.

This file is generated from the `MediaAsset` table — the register is the
database, not this document. Regenerate it with `npm run docs:assets`.

Wherever an asset is not `APPROVED`, the site renders a labelled placeholder
carrying the key and the shot required. Nothing is substituted, generated, or
borrowed from elsewhere: the brief forbids presenting an invented building or
an unrelated person as Alora or as a booked artist, and an unlicensed
photograph is a legal problem rather than a design one.

Files are uploaded on `/admin/content` by dropping them onto an entry. They
are stored in the database and served from `/media/{key}/{checksum}`, so
there is no object store to provision. An image hosted elsewhere can be used
instead by pasting its https URL into the entry.

An asset cannot be marked `APPROVED` without a file and a licence reference.
That is enforced by a database constraint, not only by the form.

## Status

| Outstanding | Supplied, not cleared | Approved | Total |
| --- | --- | --- | --- |
| 21 | 0 | 7 | 28 |


## Alora Beach Resort

| Key | Status | File | Required |
| --- | --- | --- | --- |
| `ALORA-HERO-01` | required | — | Alora Beach Resort, landscape, at least 2400x1350. Beachfront or terrace at golden hour, with room at the left for the headline. Must be a real photograph of Alora, supplied by the venue or licensed from its media library. |
| `ALORA-AERIAL-01` | required | — | Alora Beach Resort from the air, landscape, at least 2000px wide, showing the resort against the shoreline. |
| `ALORA-BEACHFRONT-01` | required | — | The beachfront at Alora at eye level, landscape, at least 1600px wide. |
| `ALORA-LOUNGE-01` | approved | uploaded | An actual hospitality space at Alora — terrace, lounge or restaurant — landscape, at least 1600px wide. |
| `ALORA-POOL-01` | approved | uploaded | The pool deck at Alora in the evening, landscape, at least 1600px wide. |

## Bottle service and products

| Key | Status | File | Required |
| --- | --- | --- | --- |
| `BOTTLE-ACE-OF-SPADES-BRUT` | required | — | Product photograph of Ace of Spades Brut on a plain background, at least 800x1200, licensed for use. |
| `BOTTLE-BELAIRE-ROS-` | required | — | Product photograph of Belaire Rosé on a plain background, at least 800x1200, licensed for use. |
| `BOTTLE-CLASE-AZUL-REPOSADO` | required | — | Product photograph of Clase Azul Reposado on a plain background, at least 800x1200, licensed for use. |
| `BOTTLE-DON-JULIO-1942` | required | — | Product photograph of Don Julio 1942 on a plain background, at least 800x1200, licensed for use. |
| `BOTTLE-MO-T-CHANDON-BRUT` | required | — | Product photograph of Moët & Chandon Brut on a plain background, at least 800x1200, licensed for use. |
| `PKG-AKWAABA-01` | required | — | Approved bottle-service photograph for The Hype booth (key kept from its former name, Akwaaba). Landscape, at least 1600px wide. A real table setting, not a stock image. |
| `PKG-BOMBELE-01` | required | — | Approved bottle-service photograph for the BHIM Royalty signature booth (key kept from its former name, Bombele). Landscape, at least 1600px wide. |
| `PKG-DIMPLES-01` | required | — | Approved bottle-service photograph for the Dimples After Dark booth. Landscape, at least 1600px wide. |

## Artists

| Key | Status | File | Required |
| --- | --- | --- | --- |
| `ARTIST-BANNER-DJ-DIMPLE-NIPPLE-01` | approved | uploaded | Vertical promotional banner for the international guest DJ. Drawn 1:3 — 600 by 1800 or larger — which is the shape of a full-height rail on a 1920 by 1080 screen. The rail runs the whole height of the window, so on a shorter or narrower window the artwork is cropped at the SIDES: keep the face and all wording inside the middle third, and let the background run to the edges. Never a white margin. |
| `ARTIST-BANNER-STONEBWOY-01` | approved | uploaded | Vertical promotional banner for the headline live performance. Drawn 1:3 — 600 by 1800 or larger — which is the shape of a full-height rail on a 1920 by 1080 screen. The rail runs the whole height of the window, so on a shorter or narrower window the artwork is cropped at the SIDES: keep the face and all wording inside the middle third, and let the background run to the edges. Never a white margin. |
| `ARTIST-STONEBWOY` | required | — | Official promotional photograph of Stonebwoy, supplied by the artist or their management. Portrait orientation, at least 1200x1500, with written permission to publish. Until it arrives the lineup card shows a silhouette built from the supplied rail banner by `scripts/dev/make-stonebwoy-silhouette.py`. |
| `ARTIST-OGEE-THE-MC` | approved | uploaded | Official promotional photograph of Ogee The MC, supplied by the artist or their management. Portrait orientation, at least 1200x1500, with written permission to publish. |
| `ARTIST-DJ-VYRUSKY` | required | — | Official promotional photograph of DJ Vyrusky, supplied by the artist or their management. Portrait orientation, at least 1200x1500, with written permission to publish. |
| `ARTIST-DJ-MOHTORIOUS` | required | — | Official promotional photograph of DJ Mohtorious, supplied by the artist or their management. Portrait orientation, at least 1200x1500, with written permission to publish. |
| `ARTIST-DJ-VIPER` | required | — | Official promotional photograph of DJ Viper, supplied by the artist or their management. Portrait orientation, at least 1200x1500, with written permission to publish. |
| `ARTIST-DJ-DIMPLE-NIPPLE` | required | — | Official promotional photograph of DJ Dimple Nipple, supplied by the artist or their management. Portrait orientation, at least 1200x1500, with written permission to publish. |
| `ARTIST-DJ-BELLA-WORLDWIDE` | required | — | Official promotional photograph of DJ Bella Worldwide, supplied by the artist or their management. Portrait orientation, at least 1200x1500, with written permission to publish. |

## Brand

| Key | Status | File | Required |
| --- | --- | --- | --- |
| `BRAND-LOGO-PRIMARY` | required | — | The original Afro Beach MTL Africa logo in its official colours. SVG preferred, otherwise transparent PNG at 1200px wide. Supplied by the organisers — this site must not redesign it. |
| `BRAND-LOGO-REVERSED` | required | — | The same logo in a single-colour reversed (white) form, for the dark footer. SVG preferred. |
| `EVENT-KEY-ARTWORK-01` | approved | uploaded | The event’s own key artwork, drawn 16:9 to fill the carousel stage exactly: at least 1672 × 941, which is the stage’s own pixel size. Shown across the top of the page with nothing printed over it, so whatever it says is what visitors read. Artwork of any other shape is shown whole and centred instead of being cropped to fit. |

## Partners

| Key | Status | File | Required |
| --- | --- | --- | --- |
| `SPONSOR-AFRO-BEACH-MTL` | required | — | Afro Beach MTL presenting-partner logo. SVG or transparent PNG, 600px wide minimum. |
| `SPONSOR-STEELBULL` | required | — | Steelbull Synergy Inc. presenting-partner logo. SVG or transparent PNG, 600px wide minimum. |

## Floor plan

| Key | Status | File | Required |
| --- | --- | --- | --- |
| `FLOORPLAN-01` | approved | uploaded | The approved Alora event floor plan showing stage, DJ booth, dance floor, entrances, exits and every numbered booth. PDF or PNG at 300dpi. |

## Typography

| Key | Status | File | Required |
| --- | --- | --- | --- |
| `BRAND-FONT-01` | substituted | — | Neue Montreal is the brief’s first choice but is a licensed retail typeface. The site ships Inter, which the brief names as an acceptable alternative and which is free to serve. Buy a webfont licence and swap the import in `src/app/layout.tsx` to use the real family. |
