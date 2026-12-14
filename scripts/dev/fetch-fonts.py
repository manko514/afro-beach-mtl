"""
Downloads the five families the site uses, so the build never calls Google.

next/font/google fetches every face from Google's servers AT BUILD TIME. That
made a third party a hard dependency of our deploys, and on 13 and 14 December
2026 it failed twice in two days: Turbopack could not resolve the font module
and the production build died with 16 errors both times. A retry fixed it both
times, which is the worst kind of failure - intermittent, and nothing to do
with the change being deployed.

These are the SAME faces at the SAME weights, not substitutes. The brief
forbids changing the brand's typography and this does not change it; it only
changes who serves it. All five are OFL or Apache licensed, so serving them
ourselves is permitted - see fonts/LICENSES.md.

    python scripts/dev/fetch-fonts.py
"""
from __future__ import annotations

import re
import urllib.request
from pathlib import Path

OUT = Path(__file__).resolve().parents[2] / 'src' / 'app' / 'fonts'

# A browser UA, so Google serves woff2 rather than the ttf it gives old clients.
UA = ('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 '
      '(KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36')

# (file stem, css2 family spec, which @font-face block to take)
FACES = [
    ('Inter-400', 'Inter:wght@400', 'latin'),
    ('Inter-500', 'Inter:wght@500', 'latin'),
    ('Inter-600', 'Inter:wght@600', 'latin'),
    ('Inter-700', 'Inter:wght@700', 'latin'),
    ('Manrope-600', 'Manrope:wght@600', 'latin'),
    ('Manrope-700', 'Manrope:wght@700', 'latin'),
    ('Manrope-800', 'Manrope:wght@800', 'latin'),
    ('BodoniModa-500', 'Bodoni+Moda:ital,wght@0,500', 'latin'),
    ('BodoniModa-700', 'Bodoni+Moda:ital,wght@0,700', 'latin'),
    ('BodoniModa-500italic', 'Bodoni+Moda:ital,wght@1,500', 'latin'),
    ('BodoniModa-700italic', 'Bodoni+Moda:ital,wght@1,700', 'latin'),
    ('Anton-400', 'Anton:wght@400', 'latin'),
    ('Poppins-700', 'Poppins:wght@700', 'latin'),
]


def get(url: str) -> bytes:
    req = urllib.request.Request(url, headers={'User-Agent': UA})
    with urllib.request.urlopen(req, timeout=60) as resp:
        return resp.read()


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    for stem, spec, subset in FACES:
        css = get(f'https://fonts.googleapis.com/css2?family={spec}&display=swap').decode()

        # Each @font-face is preceded by a /* subset */ comment. Take the one
        # we asked for: the latin block, not latin-ext, greek or cyrillic.
        blocks = re.split(r'/\*\s*([a-z-]+)\s*\*/', css)
        url = None
        for i in range(1, len(blocks), 2):
            if blocks[i] == subset:
                m = re.search(r"src:\s*url\((https://[^)]+\.woff2)\)", blocks[i + 1])
                if m:
                    url = m.group(1)
                    break
        if url is None:
            raise SystemExit(f'{stem}: no {subset} woff2 found in\n{css}')

        data = get(url)
        if data[:4] != b'wOF2':
            raise SystemExit(f'{stem}: not a woff2 file')
        (OUT / f'{stem}.woff2').write_bytes(data)
        print(f'{stem}.woff2  {len(data) / 1024:6.1f} KB')


if __name__ == '__main__':
    main()
