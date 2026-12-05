# Blurred regions on the bottle-service photographs

The three package photographs the organisers supplied on 4 December 2026 show
real third-party brand marks — Hennessy, Moët, Dom Pérignon, Ace of Spades,
Grey Goose, Cîroc, Johnnie Walker, Don Julio, Casamigos, Belaire, Red Bull,
Coca-Cola, Sprite, Schweppes, Fever-Tree. The organisers asked for those names
to be blurred out before the images were published on a page that sells
tickets.

Each file here lists the rectangles blurred in one image, as
`[left, top, width, height]` in pixels of the 1672x941 original. To redo the
work — after a re-supply, or to widen a region that was missed:

    node scripts/dev/blur-regions.mjs <original> <output.webp> scripts/dev/blur-regions/<KEY>.json
    node --import tsx scripts/dev/load-artist-photo.ts <KEY> <output.webp> 50 55 "<licence>"

The rectangle names the lettering; the script grows it, so a region does not
have to be generous to work. What it must be is in the right place — check the
result at full size before loading it, because a rectangle that sits even
40px off leaves the name legible underneath.
