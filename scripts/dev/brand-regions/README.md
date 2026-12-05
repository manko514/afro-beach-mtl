# Brand marks removed from the booth photographs

The three bottle-service images the organisers supplied on 4 December 2026
showed real drinks brands — Hennessy, Moët, Dom Pérignon, Ace of Spades, Grey
Goose, Cîroc, Johnnie Walker, Don Julio, Casamigos, Belaire, Red Bull,
Coca-Cola, Sprite, Schweppes, Fever-Tree — on a page that sells tickets. The
organisers asked for the names to be taken out before publication, and asked
that they not simply be blurred.

Each file here lists the rectangles erased in one image, as
`[left, top, width, height]` in pixels of the 1672x941 original. To redo the
work after a re-supply:

    node scripts/dev/erase-regions.mjs <original> <out.webp> scripts/dev/brand-regions/<KEY>.json
    node --import tsx scripts/dev/load-artist-photo.ts <KEY> <out.webp> 50 55 "<licence>"

`erase-regions.mjs` explains the method. Two things to know before editing
these rectangles:

**Hug the lettering.** The fill runs each column from the pixel above the
rectangle to the pixel below it, so a rectangle that is much taller than the
text anchors on the wrong material and draws a long vertical smear — a can
whose rectangle reaches down into the ice ends up a streak. Tight rectangles
on the words themselves give a plain, clean label.

**Check at full size, then zoom.** Lettering sits higher or wider than it
looks at a glance. Moët, Johnnie Walker's "BLACK LABEL", the Casamigos agave
and Grey Goose all survived a first pass here, legibly, because the rectangle
was 40px out.
