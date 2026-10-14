# Brand identity generators

> **Superseded — do not publish these outputs as-is (2026-10-02).** Several templates here state
> claims the product cannot yet support ("ZATCA-compliant from day one", "Phase 1 and 2",
> "SMS-verified signature"). See `brand-completion/handoff/CLAIMS_EVIDENCE.md`. Use the
> `brand-completion/` package instead; it is checked against that evidence and uses the
> current colour tokens and Noto Sans Arabic.

Regenerates every SALIS AUTO identity asset from code: logo system, app icons,
colour/type/pattern foundations, stationery, print, signage, merch, social,
digital, mockups and the brand book. Vector masters are committed in
`docs/brand-kit/`; rendered output is ignored by git.

## Requirements

- Python 3.11 with `skia-pathops uharfbuzz fonttools cairosvg numpy pillow pypdf`
- Node 22 with Playwright + Chromium (`PLAYWRIGHT_MODULES` can point at a global `node_modules/`)
- Fonts installed locally (`BRAND_FONTS`, default `~/.fonts`): Inter, Montserrat,
  Poppins, JetBrains Mono, Noto Sans Arabic (Google Fonts, OFL)

## Logo system — `logo/`

| Script | Output (`logo/kit/`) |
|---|---|
| `logo_geom.py` | Redrawn badge geometry. Traces, pads and letters are built on an orthogonal grid, sheared 12° by one affine transform, and outlined with Skia PathOps. Shear and offset were fitted to the approved artwork by raster overlap. |
| `variants.py` | 73 SVG lockups × colourways (primary, compact, wordmark, icon, icon-simple, horizontal; EN/AR). |
| `export.py` | PDF, EPS and PNG 1024/4096/8192 for every SVG. |
| `icons.py` | iOS AppIcon set, Android adaptive/legacy/Play, PWA, favicons, social avatars. |
| `sheets.py` | Swatch files (.ase/.gpl/.json/.css) and the seamless circuit-trace pattern. |

## Editable Office files — `office/`

PowerPoint deck (EN/AR, with brand slide masters) and Word templates. See `office/README.md`.

## Motion — `motion/`

Animated logo intros (16:9, 9:16, 1:1), stings (incl. transparent WebM/ProRes 4444) and 9-second reel
templates in EN/AR. The original logo is inlined unchanged; motion only reveals its own groups.

```bash
python3 motion/motion.py && node motion/frames.mjs && python3 motion/encode.py   # -> motion/out/
```

## Identity templates — `templates/`

Every asset is an exact-size HTML page. Print pieces are in mm with 3 mm bleed;
digital pieces are in px. `render.mjs` produces vector PDF plus PNG
(300 dpi print, lower for large format by viewing distance; 1× and @2× digital).
All templates use the **original logo artwork untouched** (`assets/logo/`).

```bash
cd templates
python3 build.py foundations stationery printing social mockups book workshop appstore   # writes html/ + manifest.json
node render.mjs "$PWD/out"                                               # all ~500 assets
node render.mjs "$PWD/out" "01_stationery"                               # or a subset (regex)
```

| Module | Assets |
|---|---|
| `foundations.py` | Colour palette, WCAG contrast matrix, typography, logo usage (A3) |
| `stationery.py` | Business cards 90×50 / 85×55 (EN/AR, front/back), letterhead + continuation, envelopes DL/C5/C4, compliment slip, notepad, ID badge, company stamp, stickers, key tag, bilingual tax-invoice layout, folder, email signature |
| `printing.py` | Posters A0–A4, flyers A5/A4, tri-fold brochure, roll-ups, X-banner, backdrop, shopfront fascia, blade sign, service-bay and wayfinding signs, door vinyl, vehicle decals, floor mat, merch print files |
| `social.py` | Profiles for 12 platforms, 12 cover types with safe-area guides, 20 post subjects × 4 formats × EN/AR, highlight covers, IAB display ads, video graphics, presentation slides |
| `mockups.py` | 12 presentation mockups built from the rendered assets |
| `book.py` | Brand book pages (merge with `pypdf` into one PDF) |
| `appstore.py` | App Store frames (iPhone 6.9/6.7/6.5, iPad 13, Android) × 5 captions × EN/AR, Play feature graphic, bilingual email newsletter (HTML), photography and motion guide pages |
| `workshop.py` | Job card, estimate, multi-point inspection, handover note, 80 mm thermal receipt, warranty and feedback cards, mirror hang-tag, appointment/loyalty cards, gift voucher, parking sign, plate-frame strip, booth back wall and counter, feather flag, table tent, event badge, SALISCO endorsement lockup |

Placeholders in `[brackets]` (names, CR/VAT, quotes, statistics, dates) are
intentional: nothing is invented, and every number must carry its baseline.
