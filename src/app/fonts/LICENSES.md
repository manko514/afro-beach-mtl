# Font licences

The five families this site uses are served from here rather than from
Google's servers. Each is licensed for self-hosting. Downloaded 14 December
2026 by `scripts/dev/fetch-fonts.py`.

| Family | Files | Licence |
|---|---|---|
| Inter | 400, 500, 600, 700 | SIL Open Font License 1.1 |
| Manrope | 600, 700, 800 | SIL Open Font License 1.1 |
| Bodoni Moda | 500, 700, 500 italic, 700 italic | SIL Open Font License 1.1 |
| Anton | 400 | SIL Open Font License 1.1 |
| Poppins | 700 | SIL Open Font License 1.1 |

The OFL permits redistribution and web embedding, including commercially,
provided the fonts are not sold on their own and any modified version is not
released under the original reserved name. Neither applies here: these are
unmodified files served as part of the site.

**These are not the brand's first-choice faces.** Neue Montreal is, and it is a
licensed retail typeface — see `docs/ASSET-REGISTER.md`, entry `BRAND-FONT-01`.
Inter stands in for it, is the brief's own named alternative, and is free to
serve. Nothing here changes that position; self-hosting changed the server, not
the typefaces.

To re-fetch or add a weight, edit `FACES` in `scripts/dev/fetch-fonts.py` and
run it. Do not hand-download a font into this folder: the script records where
each file came from.
