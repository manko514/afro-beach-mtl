"""
Rebuilds the festival line-up slide with Stonebwoy as headliner.

The organisers' own festival flyer sets HEADLINER KWEKU SMOKE across the
middle in type a third of the poster high. He came off the bill on
7 December 2026, so the slide was withdrawn; this puts it back.

It is assembled from the campaign's own parts rather than drawn from
nothing, because a poster that does not look like the one beside it in the
same carousel is worse than no poster:

  * the masthead — presented-by line, PRESENTS, the Afro Beach lockup and
    its gold arcs — is lifted whole from the teal booths flyer, so the two
    slides share a header to the pixel;
  * the footer — the date, the venue, the reservations line and both
    logos — comes from the same flyer the same way;
  * the STONEBWOY wordmark, swoosh and all, is cut from the rail banner the
    organisers supplied. It is their type, their artwork and their spelling,
    not a font I guessed at.

Only the middle band is set here, and only in Segoe UI Black Italic, which
is the closest heavy italic on this machine to the face the flyers use.
Replace the whole thing the moment their designer sends a real one.

    python scripts/dev/make-festival-poster.py
"""
from __future__ import annotations

from pathlib import Path

import numpy as np
from PIL import Image, ImageChops, ImageDraw, ImageFilter, ImageFont

ROOT = Path(__file__).resolve().parents[2]
MEDIA = ROOT / 'public' / 'media'
FLYER = MEDIA / 'booth-packages-teal-1440x900-2026-12-07.jpg'
BANNER = MEDIA / 'stonebwoy-banner-2026-12-07.webp'
SMOKE = MEDIA / 'campaign-teal-smoke-2026-12-07.webp'
OUT = MEDIA / 'festival-poster-teal-1440x900-2026-12-07.jpg'

W, H = 1440, 900
HEADER_TO = 193          # the flyer's masthead ends just above its section pill
FOOTER_FROM = 762        # and its bottom bar begins here

CREAM = (255, 244, 220)
AQUA = (64, 214, 214)
DEEP = (3, 32, 37)
MID = (0, 72, 80)
GOLD = (237, 202, 115)

FONTS = Path('C:/Windows/Fonts')
BLACK_ITALIC = FONTS / 'seguibli.ttf'
SEMIBOLD = FONTS / 'seguisb.ttf'
BOLD = FONTS / 'segoeuib.ttf'


def font(path: Path, size: int) -> ImageFont.FreeTypeFont:
    return ImageFont.truetype(str(path), size)


def tracked(draw: ImageDraw.ImageDraw, cx: int, y: int, text: str,
            f: ImageFont.FreeTypeFont, fill, tracking: int) -> int:
    """Letterspaced text, centred on cx. Returns its width."""
    widths = [draw.textlength(ch, font=f) for ch in text]
    total = sum(widths) + tracking * (len(text) - 1)
    x = cx - total / 2
    for ch, w in zip(text, widths):
        draw.text((x, y), ch, font=f, fill=fill)
        x += w + tracking
    return int(total)


def pill(draw: ImageDraw.ImageDraw, cx: int, cy: int, text: str,
         f: ImageFont.FreeTypeFont, tracking: int, pad_x: int = 34,
         rules: bool = False) -> None:
    """The cream outlined capsule the flyers use for section labels."""
    widths = [draw.textlength(ch, font=f) for ch in text]
    total = sum(widths) + tracking * (len(text) - 1)
    ascent, descent = f.getmetrics()
    h = ascent + descent + 14
    x0, x1 = cx - total / 2 - pad_x, cx + total / 2 + pad_x
    draw.rounded_rectangle((x0, cy - h / 2, x1, cy + h / 2), radius=h / 2,
                           outline=CREAM, width=3)
    tracked(draw, cx, int(cy - (ascent + descent) / 2) + 1, text, f, CREAM, tracking)
    if rules:
        for a, b in ((x0 - 150, x0 - 24), (x1 + 24, x1 + 150)):
            draw.line((a, cy, b, cy), fill=CREAM, width=3)


def keyed(source: Image.Image, box: tuple[int, int, int, int]) -> Image.Image:
    """Cut cream and aqua artwork off its dark teal ground, as RGBA.

    A luminance threshold would also take the pink announcement strip above
    the wordmark and the fur coat beside it, both of which are bright. Asking
    for the two colours the artwork is actually drawn in leaves them behind:
    pink has no green, and the coat has far too much red to be aqua.
    """
    part = source.crop(box).convert('RGB')
    a = np.asarray(part).astype(np.int16)
    r, g, b = a[:, :, 0], a[:, :, 1], a[:, :, 2]
    cream = (r > 170) & (g > 160) & (b > 125)
    aqua = (b > 120) & (g > 120) & (r < 130)
    alpha = Image.fromarray(((cream | aqua) * 255).astype(np.uint8), 'L')
    alpha = alpha.filter(ImageFilter.MaxFilter(3)).filter(ImageFilter.GaussianBlur(0.9))
    out = part.convert('RGBA')
    out.putalpha(alpha)
    return out


def middle_background() -> Image.Image:
    """The campaign's own smoke plate, which is this flyer with its cards off.

    Two earlier attempts invented a teal gradient and then averaged the
    flyer's clear margins row by row. Both left the middle of the poster
    greyer than the masthead above it, with horizontal seams where the
    invented tone met the real one. There was no need for either: the smoke
    plate was lifted from this very artwork for the website background, so
    its teal is the flyer's teal and its clouds sit where the flyer's do.
    """
    return Image.open(SMOKE).convert('RGB').resize((W, H), Image.LANCZOS)


def main() -> None:
    flyer = Image.open(FLYER).convert('RGB').resize((W, H), Image.LANCZOS)
    canvas = middle_background()

    # The masthead and the bottom bar, verbatim, feathered into the generated
    # band so the smoke does not change texture on a hard line.
    feather = 26
    for box, edge in (((0, 0, W, HEADER_TO), 'bottom'), ((0, FOOTER_FROM, W, H), 'top')):
        piece = flyer.crop(box)
        mask = Image.new('L', piece.size, 255)
        ramp = np.linspace(0, 255, feather).astype(np.uint8)
        band = np.asarray(mask).copy()
        if edge == 'bottom':
            band[-feather:, :] = ramp[::-1, None]
        else:
            band[:feather, :] = ramp[:, None]
        canvas.paste(piece, box[:2], Image.fromarray(band, 'L'))

    draw = ImageDraw.Draw(canvas)
    cx = W // 2

    tracked(draw, cx, 212, 'HEADLINER', font(SEMIBOLD, 27), CREAM, tracking=13)

    word = keyed(Image.open(BANNER), (18, 1052, 656, 1192))
    word = word.resize((720, round(word.height * 720 / word.width)), Image.LANCZOS)
    canvas.paste(word, (cx - word.width // 2, 252), word)

    pill(draw, cx, 434, 'OFFICIAL HOST', font(SEMIBOLD, 24), tracking=6, rules=True)

    draw.text((cx, 470), 'OGEE THE MC', font=font(BLACK_ITALIC, 64), fill=CREAM, anchor='ma')

    pill(draw, cx, 580, 'LIVE DJ SETS & ENTERTAINMENT', font(SEMIBOLD, 23), tracking=5)

    djs = ['DJ DIMPLES\nNIPPLE', 'DJ VYRUSKY', 'DJ MC\nVIPER', 'DJ BELLA\nWORLDWIDE']
    dj_font = font(BLACK_ITALIC, 28)
    column = W / len(djs)
    for i, name in enumerate(djs):
        draw.multiline_text((column * (i + 0.5), 606), name, font=dj_font, fill=CREAM,
                            anchor='ma', align='center', spacing=4)
        if i:
            draw.line((column * i, 608, column * i, 662), fill=AQUA, width=3)

    dial = font(BLACK_ITALIC, 30)
    text = 'DIAL *714*11*90#  TO PURCHASE TICKETS'
    tw = draw.textlength(text, font=dial)
    draw.rounded_rectangle((cx - tw / 2 - 46, 696, cx + tw / 2 + 46, 754), radius=29, fill=CREAM)
    draw.text((cx, 708), text, font=dial, fill=(0, 47, 52), anchor='ma')

    canvas.save(OUT, 'JPEG', quality=92, optimize=True, progressive=True)
    print(f'{OUT.relative_to(ROOT)}  {W}x{H}  {OUT.stat().st_size:,} bytes')


if __name__ == '__main__':
    main()
