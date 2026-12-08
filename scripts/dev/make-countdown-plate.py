"""
Lifts the static number off the countdown artwork, leaving a plate to draw on.

The organisers' countdown flyer has "20" and "DAYS TO GO" baked into the
pixels, which is why it has read twenty since 4 December. The site now renders
those two pieces of type itself, over this plate, so the number is right every
morning without anybody exporting anything.

Taking the type out is the whole problem: behind it are three concentric rings
and a teal-to-pink gradient, and the rings pass under the digits rather than
stopping at them.

Two earlier attempts are worth recording, because both looked reasonable and
both were wrong.

  * Masking a rectangle around the type and filling the whole thing threw away
    a great deal of good artwork — texture, the glow, the vignette — and
    replaced it with something smooth. The join showed as a rectangle even
    where the colours matched.

  * Filling by pull-push with the pyramid stopped at four pixels left coarse
    pixels that the hole covered completely. Those have nothing above them to
    be filled from, so the middle stayed at zero and the plate came out with a
    black disc in it.

So the mask here is the type and its drop shadow and nothing else, found by
difference against a heavy blur and then dilated. Everything the type does not
cover stays exactly as the designer drew it. Inside the mask the fill is in
two parts:

  1. The gradient, from a pull-push interpolation that runs down to a single
     pixel and is blurred afterwards. Because the holes are strokes rather
     than a rectangle, it only has to cross sixty pixels or so and stays
     faithful to the colour around it.

  2. The rings, by exploiting the fact that they are circles. Their centre was
     fitted from the arcs visible outside the type, at (834, 448), and the
     rings sit near 357, 387 and 418 pixels. Nothing depends on that fit being
     exact: what is measured is a profile of how much light the rings add at
     each radius, taken only from the flat left and right of the artwork, well
     clear of the type. Adding it back reconstructs each arc at the radius it
     actually has. Sampling nearer the type does not work — the profile is
     measured against a blurred copy, and the cream of the digits bleeds into
     anything close, which is what subtracted the black disc.

    python scripts/dev/make-countdown-plate.py

Output is deterministic; re-running it overwrites the plate.
"""
from __future__ import annotations

from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter

ROOT = Path(__file__).resolve().parents[2]
MEDIA = ROOT / 'public' / 'media'
SOURCE = MEDIA / 'countdown-20-days-2026-12-04.png'
OUT = MEDIA / 'countdown-plate-1672x941.png'

# Where to look for type. Clear of the logo above, the rule and date below,
# and the palms either side, so nothing else can be mistaken for it.
SEARCH = (400, 212, 1280, 624)

# Anything this far from the heavily blurred image, inside the search box, is
# type or the shadow under it.
TYPE_THRESHOLD = 16.0
DILATE = 7.0        # grows the mask over the type's soft edges
FEATHER = 2.5       # the join itself

CENTRE = (834.0, 448.0)

# Where the artwork carries rings and nothing else.
CLEAN_BOXES = [
    (392, 230, 505, 620),      # left flat, 54px clear of the digits
    (1155, 230, 1288, 620),    # right flat, 55px clear of them
]

# Radii those boxes reach. Outside it the profile is held at zero, so nothing
# is invented where nothing was measured.
RING_RANGE = (312.0, 472.0)
RING_FADE = 12.0


def blur(arr: np.ndarray, sigma: float) -> np.ndarray:
    image = Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8))
    return np.asarray(image.filter(ImageFilter.GaussianBlur(sigma))).astype(np.float64)


def _halve(arr: np.ndarray) -> np.ndarray:
    """Sums 2x2 blocks, one axis at a time so a 1-pixel axis is left alone."""
    h, w = arr.shape[:2]
    if h > 1:
        n = h // 2
        arr = arr[: n * 2 : 2] + arr[1 : n * 2 : 2]
    if w > 1:
        n = w // 2
        arr = arr[:, : n * 2 : 2] + arr[:, 1 : n * 2 : 2]
    return arr


def pull_push(rgb: np.ndarray, valid: np.ndarray) -> np.ndarray:
    """Fills the invalid pixels with a smooth extension of the valid ones."""
    levels = [(rgb * valid[..., None], valid.astype(np.float64))]
    while max(levels[-1][1].shape[:2]) > 1:
        colour, weight = levels[-1]
        levels.append((_halve(colour), _halve(weight)))

    colour, weight = levels[-1]
    filled = colour / np.maximum(weight, 1e-9)[..., None]
    for index in range(len(levels) - 2, -1, -1):
        c, a = levels[index]
        lh, lw = a.shape
        up = np.stack(
            [
                np.asarray(
                    Image.fromarray(filled[..., ch].astype(np.float32), mode='F').resize(
                        (lw, lh), Image.BICUBIC
                    )
                )
                for ch in range(3)
            ],
            axis=-1,
        ).astype(np.float64)
        own = np.where(a[..., None] > 0, c / np.maximum(a, 1e-9)[..., None], 0.0)
        filled = np.where(a[..., None] > 0, own, up)
    return filled


def soft_dilate(mask: np.ndarray, sigma: float, level: float = 0.12) -> np.ndarray:
    grown = blur(np.repeat(mask[..., None] * 255.0, 3, axis=2), sigma)[..., 0] / 255.0
    return grown > level


def main() -> None:
    src = Image.open(SOURCE).convert('RGB')
    a = np.asarray(src).astype(np.float64)
    h, w, _ = a.shape

    ground = blur(a, 60)
    type_like = np.abs(a - ground).mean(axis=2) > TYPE_THRESHOLD
    box = np.zeros((h, w), bool)
    x0, y0, x1, y1 = SEARCH
    box[y0:y1, x0:x1] = True
    mask = soft_dilate(type_like & box, DILATE) & box

    detail = a - blur(a, 7)

    yy, xx = np.mgrid[0:h, 0:w]
    radius = np.hypot(xx - CENTRE[0], yy - CENTRE[1])
    bins = np.rint(radius).astype(int)

    clean = np.zeros((h, w), bool)
    for bx0, by0, bx1, by1 in CLEAN_BOXES:
        clean[by0:by1, bx0:bx1] = True
    clean &= ~mask

    max_r = int(radius.max()) + 2
    profile = np.zeros((max_r, 3))
    for r in range(max_r):
        sel = clean & (bins == r)
        if sel.sum() >= 12:
            profile[r] = np.median(detail[sel], axis=0)

    measured = np.flatnonzero(profile.any(axis=1))
    if len(measured):
        for c in range(3):
            profile[:, c] = np.interp(np.arange(max_r), measured, profile[measured, c])
    kernel = np.ones(3) / 3
    for c in range(3):
        profile[:, c] = np.convolve(profile[:, c], kernel, mode='same')

    r_axis = np.arange(max_r, dtype=np.float64)
    lo, hi = RING_RANGE
    gate = np.clip((r_axis - lo) / RING_FADE, 0, 1) * np.clip((hi - r_axis) / RING_FADE, 0, 1)
    profile *= gate[:, None]

    rough = pull_push(a, ~mask)
    base = blur(rough, 25)
    rebuilt = base + profile[np.clip(bins, 0, max_r - 1)]

    soft = blur(np.repeat(mask[..., None] * 255.0, 3, axis=2), FEATHER)[..., :1] / 255.0
    out = a * (1 - soft) + rebuilt * soft

    Image.fromarray(np.clip(out, 0, 255).astype(np.uint8)).save(OUT, optimize=True)
    print(f'{OUT.relative_to(ROOT)}  {w} x {h}  {OUT.stat().st_size / 1024:.0f} KB  '
          f'(type mask covers {mask.mean() * 100:.1f}% of the artwork)')


if __name__ == '__main__':
    main()
