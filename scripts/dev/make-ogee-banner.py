"""
Builds the Ogee The MC hero banner in the approved green-and-gold design.

The banner this replaces was the organisers' own key artwork, but drawn in a
neon pink and cyan palette that belongs to no other piece of the campaign. The
owner asked on 13 December 2026 for it to be removed or redrawn in the
approved design, and chose redrawn.

Assembled from the campaign's own parts rather than drawn from nothing, the
same method as make-festival-poster.py: the approved Detty December poster
supplied on 8 December 2026 is the only source, so every mark on this banner
is one the organisers have already signed off.

  * the ground is that poster, scaled to cover and blurred past legibility,
    so the green smoke is theirs and no type survives to be read twice;
  * the Afro Beach lockup, the DETTY DECEMBER / SPECIAL EDITION badge, the
    date and venue line, the dial bar, the reservations pill and the sponsor
    row are lifted whole, at the poster's own proportions;
  * Ogee himself is cut from the same poster, FROM GHANA badge included.

Only HOSTED BY and OGEE THE MC are set here, because on the poster they lie
across the figure and cannot be lifted without taking his chest with them.
They are set in Segoe UI Black Italic, the closest heavy italic on this
machine to the poster's face. Replace the whole banner the moment their
designer sends a real 16:9 one.

    python scripts/dev/make-ogee-banner.py
"""
from __future__ import annotations

from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

ROOT = Path(__file__).resolve().parents[2]
MEDIA = ROOT / 'public' / 'media'
POSTER = MEDIA / 'lineup-ogee-the-mc-2026-12-08.jpg'
OUT = MEDIA / 'ogee-banner-green-1672x941-2026-12-13.webp'

W, H = 1672, 941          # the carousel stage, exactly

# Boxes measured off the poster (1120x1400). See the commit message.
LOGO = (414, 60, 699, 214)
BADGE = (221, 210, 888, 336)        # DETTY DECEMBER + SPECIAL EDITION
# Cut BETWEEN the poster's own type, not through it. SPECIAL EDITION runs to
# y 331 and HOSTED BY starts at 844 (measured, not eyeballed); a crop of
# 300-884 dragged both into the banner, where they reappeared as ghost type
# over the left half and read as a printing fault. FROM GHANA, at 762-820,
# sits inside the safe window and is kept deliberately.
FIGURE = (236, 333, 896, 843)
DATE = (184, 1066, 951, 1154)
DIAL = (139, 1167, 982, 1269)
RESV = (169, 1275, 952, 1320)
SPON = (175, 1318, 946, 1390)

FONTS = Path('C:/Windows/Fonts')
BLACK_ITALIC = FONTS / 'seguibli.ttf'
SEMIBOLD = FONTS / 'seguisb.ttf'


def font(path: Path, size: int) -> ImageFont.FreeTypeFont:
    return ImageFont.truetype(str(path), size)


def tracked(draw, cx, y, text, f, fill, tracking):
    widths = [draw.textlength(ch, font=f) for ch in text]
    total = sum(widths) + tracking * (len(text) - 1)
    x = cx - total / 2
    for ch, w in zip(text, widths):
        draw.text((x, y), ch, font=f, fill=fill)
        x += w + tracking
    return total


def lift(poster: Image.Image, box, width: int) -> Image.Image:
    """A block from the poster, scaled to `width`, proportions kept."""
    cut = poster.crop(box)
    scale = width / cut.width
    return cut.resize((width, round(cut.height * scale)), Image.LANCZOS)


def feather(size, inset: int, blur: int) -> Image.Image:
    """A soft-edged mask, so a lifted block melts into the ground."""
    m = Image.new('L', size, 0)
    ImageDraw.Draw(m).rectangle([inset, inset, size[0] - inset, size[1] - inset], fill=255)
    return m.filter(ImageFilter.GaussianBlur(blur))


def main() -> None:
    poster = Image.open(POSTER).convert('RGB')

    # --- ground: the poster's colour field with its type destroyed.
    #
    # A Gaussian blur does NOT do this. Blurring the poster at 48px left
    # SPECIAL EDITION legible across the top left and HOSTED BY along the
    # bottom, because display type that size survives almost any blur that
    # still leaves the smoke looking like smoke. Downsampling to 42px wide
    # throws the glyphs away outright - there is no longer enough data to
    # reconstruct a letter - and scaling back up gives the same colour field
    # with nothing readable in it.
    tiny = poster.resize((42, 35), Image.LANCZOS)
    ground = tiny.resize((W, H), Image.BICUBIC).filter(ImageFilter.GaussianBlur(18))
    ground = Image.blend(ground, Image.new('RGB', (W, H), (4, 26, 18)), 0.38)

    # the gold smoke back at the edges, destroyed the same way so it cannot
    # smuggle a ghost of the poster's type in behind it
    glow = poster.resize((60, 50), Image.LANCZOS).resize((W, H), Image.BICUBIC)
    ground = Image.blend(ground, glow.filter(ImageFilter.GaussianBlur(40)), 0.26)

    banner = ground.copy()

    # --- Ogee, cut from the poster and bled off the bottom edge
    fig = poster.crop(FIGURE)
    fig_h = 840
    fig_w = round(fig.width * fig_h / fig.height)
    fig = fig.resize((fig_w, fig_h), Image.LANCZOS)
    fx, fy = 10, H - fig_h
    banner.paste(fig, (fx, fy), feather(fig.size, 26, 22))

    draw = ImageDraw.Draw(banner)
    col = 1140                      # centre of the type column

    # --- lifted blocks, in the poster's own order
    logo = lift(poster, LOGO, 300)
    banner.paste(logo, (col - logo.width // 2, 48), feather(logo.size, 4, 5))

    badge = lift(poster, BADGE, 660)
    banner.paste(badge, (col - badge.width // 2, 214), feather(badge.size, 4, 5))

    # --- the two lines that cannot be lifted
    cream = (246, 240, 226)
    tracked(draw, col, 366, 'HOSTED BY', font(SEMIBOLD, 34), cream, 13)
    rule = font(SEMIBOLD, 34).getlength('HOSTED BY') + 13 * 8
    for side in (-1, 1):
        x = col + side * (rule / 2 + 24)
        draw.line([(x, 384), (x + side * 56, 384)], fill=cream, width=3)

    name = font(BLACK_ITALIC, 96)
    for i, line in enumerate(('OGEE', 'THE MC')):
        w = draw.textlength(line, font=name)
        draw.text((col - w / 2 + 3, 418 + i * 104 + 4), line, font=name, fill=(2, 20, 14))
        draw.text((col - w / 2, 418 + i * 104), line, font=name, fill=cream)

    date = lift(poster, DATE, 680)
    banner.paste(date, (col - date.width // 2, 648), feather(date.size, 4, 5))

    dial = lift(poster, DIAL, 752)
    banner.paste(dial, (col - dial.width // 2, 726), feather(dial.size, 3, 4))

    resv = lift(poster, RESV, 690)
    banner.paste(resv, (col - resv.width // 2, 822), feather(resv.size, 3, 4))

    spon = lift(poster, SPON, 560)
    banner.paste(spon, (col - spon.width // 2, 872), feather(spon.size, 3, 4))

    banner.save(OUT, 'WEBP', quality=92, method=6)
    print(f'{OUT.relative_to(ROOT)}  {banner.width}x{banner.height}  {OUT.stat().st_size/1024:.0f} KB')


if __name__ == '__main__':
    main()
