"""
Marks up the booth-packages flyer with the corrections it needs.

The artwork supplied on 8 December 2026 is the first to carry the renamed
packages, and it went straight onto the site. But three of its figures are
the ones the booth booking system of 7 December superseded, so the homepage
now shows GHC 70,000 on the package card and GHC 60,000 on the picture
directly above it.

Only the designer can fix that — the type is a geometric sans that is not on
this machine, and patching it with the nearest Windows face would show on the
largest image on the site. So this produces something to send them instead: the
flyer itself, with each wrong figure ringed and the correct one spelled out
beneath, rather than a paragraph of prose describing where to look.

It is deliberately not a corrected flyer and must never be published as one.

    python scripts/dev/make-flyer-redline.py
"""
from __future__ import annotations

from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[2]
SOURCE = ROOT / 'public' / 'media' / 'booth-packages-green-1672x941-2026-12-08.webp'
OUT = ROOT / 'docs' / 'flyer-corrections-2026-12-08.png'

RED = (214, 31, 42)
INK = (17, 17, 17)
SOFT = (93, 88, 82)
PAPER = (255, 255, 255)

FONTS = Path('C:/Windows/Fonts')
BOLD = FONTS / 'segoeuib.ttf'
SEMI = FONTS / 'seguisb.ttf'
BOOK = FONTS / 'segoeui.ttf'

BAND = 420          # white band under the artwork, for the legend
PAD = 44


def font(path: Path, size: int) -> ImageFont.FreeTypeFont:
    return ImageFont.truetype(str(path), size)


# Each correction: the box to ring on the artwork, what it says, what it
# should say, and why. The boxes were checked against the rendered image
# rather than guessed from the layout.
CORRECTIONS = [
    {
        'box': (280, 392, 560, 480),
        'now': 'THE HYPE \u2014 $1,666 USD',
        'fix': '$1,667 USD',
        'why': 'GHC 20,000 at 12.00 to the dollar is 1,666.67, which rounds up.',
    },
    {
        'box': (1145, 392, 1425, 480),
        'now': 'BHIM ROYALTY \u2014 GHC 60,000 / $5,000 USD',
        'fix': 'GHC 70,000 / $5,833 USD',
        'why': 'The price rose on 7 December. This is the figure the website sells at.',
    },
    {
        'box': (1170, 590, 1415, 624),
        'now': 'BHIM ROYALTY \u2014 1 \u00d7 Don Julio 1942',
        'fix': '1 \u00d7 Casamigos A\u00f1ejo',
        'why': 'The bottle was changed on 7 December. The other seven are right.',
    },
]


def main() -> None:
    art = Image.open(SOURCE).convert('RGB')
    w, h = art.size

    sheet = Image.new('RGB', (w, h + BAND), PAPER)
    sheet.paste(art, (0, 0))
    draw = ImageDraw.Draw(sheet)

    # ------------------------------------------------------- the rings
    for n, item in enumerate(CORRECTIONS, start=1):
        x0, y0, x1, y1 = item['box']
        draw.rectangle((x0 - 2, y0 - 2, x1 + 2, y1 + 2), outline=RED, width=4)

        # A numbered disc on the outer side of the box, so it never sits on
        # the figure it is pointing at.
        r = 21
        cx = x0 - r - 14 if x0 > w / 2 else x1 + r + 14
        cy = (y0 + y1) // 2
        draw.ellipse((cx - r, cy - r, cx + r, cy + r), fill=RED)
        label = str(n)
        f = font(BOLD, 26)
        tw = draw.textlength(label, font=f)
        draw.text((cx - tw / 2, cy - 17), label, font=f, fill=PAPER)

    # ------------------------------------------------------ the legend
    y = h + 26
    draw.rectangle((0, h, w, h + 5), fill=RED)

    draw.text((PAD, y), 'THREE CORRECTIONS REQUIRED', font=font(BOLD, 31), fill=RED)
    y += 42
    draw.text(
        (PAD, y),
        'Booth-packages artwork of 8 December 2026. Please do not circulate this version.',
        font=font(BOOK, 21),
        fill=SOFT,
    )
    y += 44

    col = PAD + 46
    for n, item in enumerate(CORRECTIONS, start=1):
        r = 15
        draw.ellipse((PAD, y + 4, PAD + 2 * r, y + 4 + 2 * r), fill=RED)
        f = font(BOLD, 19)
        tw = draw.textlength(str(n), font=f)
        draw.text((PAD + r - tw / 2, y + 7), str(n), font=f, fill=PAPER)

        x = col
        x += draw.textlength(item['now'] + '   ', font=font(SEMI, 22))
        draw.text((col, y), item['now'], font=font(SEMI, 22), fill=INK)
        draw.text((x, y - 1), '\u2192', font=font(BOLD, 24), fill=RED)
        x += draw.textlength('\u2192  ', font=font(BOLD, 24))
        draw.text((x, y), item['fix'], font=font(BOLD, 23), fill=RED)

        draw.text((col, y + 29), item['why'], font=font(BOOK, 19), fill=SOFT)
        y += 66

    draw.text(
        (PAD, y + 6),
        'Everything else is correct \u2014 the three names, the ticket counts and the other '
        'fifteen bottles all match the approved schedule.',
        font=font(BOOK, 20),
        fill=SOFT,
    )
    draw.text(
        (PAD, y + 34),
        'Source: the booth booking system of 7 December 2026, which supersedes the flyer '
        'of 5 December.',
        font=font(BOOK, 20),
        fill=SOFT,
    )

    OUT.parent.mkdir(parents=True, exist_ok=True)
    sheet.save(OUT, optimize=True)
    print(f'{OUT.relative_to(ROOT)}  {sheet.size[0]} x {sheet.size[1]}  '
          f'{OUT.stat().st_size / 1024:.0f} KB')


if __name__ == '__main__':
    main()
