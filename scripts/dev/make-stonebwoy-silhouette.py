"""
Builds the Stonebwoy teaser poster for the lineup card, as a silhouette.

The organisers asked for Kweku Smoke to come off the site and Stonebwoy to
take his place, and for a silhouette wherever there is no Stonebwoy artwork
for the slot — the lineup card being the one that matters, since every other
artist there has a full promotional flyer.

There is no Stonebwoy lineup flyer, so this derives one from the artwork the
organisers did supply: the 670x2000 rail banner. The figure separates from
that banner's teal background cleanly on red-minus-blue, because the
background is teal (red near zero) while hair, skin and the fur coat all
carry far more red than blue. No cutout by hand, and no photograph of
Stonebwoy is published that the organisers did not already supply.

The output is deliberately typeless. Every other lineup flyer carries its own
wording, and matching that typography without the source files would look
like a forgery of their designer's work; the card prints the name and billing
underneath in the site's own type anyway. What is left is the shape, which is
the point of a teaser.

    python scripts/dev/make-stonebwoy-silhouette.py
"""
from __future__ import annotations

from pathlib import Path

import numpy as np
from PIL import Image, ImageChops, ImageDraw, ImageFilter
from scipy import ndimage

ROOT = Path(__file__).resolve().parents[2]
MEDIA = ROOT / 'public' / 'media'
SOURCE = MEDIA / 'stonebwoy-banner-2026-12-07.webp'
SMOKE = MEDIA / 'campaign-teal-smoke-2026-12-07.webp'
OUT = MEDIA / 'lineup-stonebwoy-silhouette-2026-12-07.png'

# The portrait band of the banner: below the Afro Beach logo, above the pink
# "artist announcement" strip. Measured, not guessed — the figure's coverage
# per row climbs off zero at y=300 and the strip starts at y=1010.
CROP = (0, 285, 670, 1005)

W, H = 1086, 1448                      # the shape every other lineup poster is
DEEP = (1, 30, 35)                     # the campaign's deepest teal
MID = (0, 86, 95)
GLOW = (0, 206, 210)                   # campaign aqua
RIM = (116, 222, 214)                  # campaign seafoam
GOLD = (237, 202, 115)


def fill_holes(mask: Image.Image) -> Image.Image:
    """Close pockets of background trapped inside the figure.

    A threshold on colour leaves holes wherever a shadow on the skin happened
    to be as blue as it was red — across the cheek, under the chain, inside
    the coat. Those read as punctures in a silhouette. Anything background is
    reachable from the border; anything not reachable is inside the man.
    """
    a = np.asarray(mask) > 127
    h, w = a.shape
    reachable = np.zeros((h + 2, w + 2), bool)
    reachable[1:-1, 1:-1] = ~a
    # Seeded from three sides, not four. A gap between the coat and the body
    # runs off the BOTTOM of the crop, so with the bottom seeded it counted as
    # background and left a bright scratch up through the chest.
    seed = np.zeros_like(reachable)
    seed[0, :] = seed[:, 0] = seed[:, -1] = True
    while True:
        grown = seed.copy()
        grown[1:, :] |= seed[:-1, :]
        grown[:-1, :] |= seed[1:, :]
        grown[:, 1:] |= seed[:, :-1]
        grown[:, :-1] |= seed[:, 1:]
        grown &= reachable
        if (grown == seed).all():
            break
        seed = grown
    filled = ~seed[1:-1, 1:-1]
    return Image.fromarray((filled * 255).astype(np.uint8), 'L')


def figure_mask(portrait: Image.Image) -> Image.Image:
    """White where the man is, black where the banner's teal background is."""
    a = np.asarray(portrait).astype(np.int16)
    red_over_blue = a[:, :, 0] - a[:, :, 2]
    mask = Image.fromarray(((red_over_blue > 10) * 255).astype(np.uint8), 'L')
    # Close the speckle the threshold leaves in the hair, then pull the edge
    # back by the same amount so the outline does not grow.
    mask = mask.filter(ImageFilter.MaxFilter(5)).filter(ImageFilter.MinFilter(5))
    mask = fill_holes(mask)
    mask = mask.filter(ImageFilter.MinFilter(3)).filter(ImageFilter.MaxFilter(3))
    # Only the man. The threshold also catches warm patches in the banner's
    # own background glow, which arrive as islands floating beside his head;
    # a silhouette with debris around it reads as a mistake, not a tease.
    labels, count = ndimage.label(np.asarray(mask) > 127)
    if count:
        biggest = 1 + np.argmax(ndimage.sum(np.ones(1), labels, range(1, count + 1))
                                if False else np.bincount(labels.ravel())[1:])
        mask = Image.fromarray(((labels == biggest) * 255).astype(np.uint8), 'L')
    return mask.filter(ImageFilter.GaussianBlur(0.8))


def background() -> Image.Image:
    """Deep teal, lit from behind the head, with the campaign's own smoke."""
    y = np.linspace(0, 1, H)[:, None]
    ramp = np.stack(
        [np.full((H, W), DEEP[c]) + (MID[c] - DEEP[c]) * (1 - (y - 0.32) ** 2 * 2.6).clip(0, 1)
         for c in range(3)],
        axis=2,
    ).clip(0, 255).astype(np.uint8)
    canvas = Image.fromarray(ramp, 'RGB')

    halo = Image.new('L', (W, H), 0)
    ImageDraw.Draw(halo).ellipse((W * 0.14, H * 0.03, W * 0.86, H * 0.62), fill=150)
    halo = halo.filter(ImageFilter.GaussianBlur(150))
    canvas = Image.composite(Image.new('RGB', (W, H), GLOW), canvas, halo.point(lambda v: v // 3))

    rings = Image.new('L', (W, H), 0)
    pen = ImageDraw.Draw(rings)
    for i, r in enumerate((0.30, 0.37, 0.44)):
        pen.ellipse(
            (W / 2 - W * r, H * 0.30 - W * r, W / 2 + W * r, H * 0.30 + W * r),
            outline=90 - i * 22,
            width=2,
        )
    canvas = Image.composite(Image.new('RGB', (W, H), GOLD), canvas,
                             rings.filter(ImageFilter.GaussianBlur(1)))

    if SMOKE.exists():
        smoke = Image.open(SMOKE).convert('RGB').resize((W, H), Image.LANCZOS)
        canvas = ImageChops.screen(canvas, smoke.point(lambda v: int(v * 0.42)))
    return canvas


def main() -> None:
    portrait = Image.open(SOURCE).convert('RGB').crop(CROP)
    mask = figure_mask(portrait)

    # Fit to the WIDTH, not the height. The crop is 670x720 and the card is
    # 1086x1448: scaling by height made the figure 1159px wide inside a
    # 1086px frame, so both shoulders were cut off at the edges. Fitting the
    # width keeps the pose whole and leaves the teal field above the head
    # that a teaser wants.
    scale = W / portrait.width
    size = (W, int(portrait.height * scale))
    mask = mask.resize(size, Image.LANCZOS)

    placed = Image.new('L', (W, H), 0)
    placed.paste(mask, (0, H - size[1]))

    # Soften only the last tenth, so the coat meets the foot of the card
    # without a hard horizontal cut. An earlier version faded from the top
    # down and dissolved the whole body into the background.
    fade = np.ones(H)
    tail = int(H * 0.06)
    fade[-tail:] = np.linspace(1.0, 0.82, tail)
    placed = Image.fromarray((np.asarray(placed) * fade[:, None]).astype(np.uint8), 'L')

    canvas = background()

    # A soft glow around the shape, so it reads as lit from behind rather than
    # pasted on, then the shape itself in near-black.
    aura = placed.filter(ImageFilter.GaussianBlur(26)).point(lambda v: min(255, int(v * 0.55)))
    canvas = Image.composite(Image.new('RGB', (W, H), GLOW), canvas, aura)

    edge = ImageChops.subtract(placed.filter(ImageFilter.MaxFilter(5)), placed)
    canvas = Image.composite(Image.new('RGB', (W, H), RIM), canvas,
                             edge.filter(ImageFilter.GaussianBlur(1.6)).point(lambda v: int(v * 0.85)))

    canvas = Image.composite(Image.new('RGB', (W, H), (2, 12, 15)), canvas, placed)

    canvas.save(OUT, 'PNG', optimize=True)
    print(f'{OUT.relative_to(ROOT)}  {canvas.size[0]}x{canvas.size[1]}  {OUT.stat().st_size:,} bytes')


if __name__ == '__main__':
    main()
