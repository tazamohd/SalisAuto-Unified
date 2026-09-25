# SALIS AUTO — Brand kit (vector masters)

The masters a designer or printer needs. Everything here is vector or a small
web asset; the full rendered kit (print PDFs with bleed, 300 dpi PNGs, social
templates, mockups, the brand book) is regenerated from `tools/brand-identity/`.

| Folder | Contents |
|---|---|
| `logo-original/` | **The main logo, untouched.** The approved artwork from `sites/salisauto/assets/`, viewBox cropped to the art, in six colourways per language: full-colour, reversed, mono-navy, mono-white, mono-black, mono-blue. Colourways only swap `fill` values — every path is byte-identical to the original. |
| `logo-redrawn/` | Optional alternates: the same badge redrawn as clean geometry (true circles, uniform strokes) for very large formats, plus the compact, wordmark, SΛ icon and horizontal-with-tagline lockups. 73 SVGs. |
| `icons/web/` | `favicon.ico` (16/32/48), `favicon.svg` (switches for dark UI), `apple-touch-icon.png`, PWA icons incl. maskable, `site.webmanifest`, `browserconfig.xml`, Windows tiles, `head-snippet.html`. |
| `icons/master-svg/` | App-icon masters in navy / light / blue, with and without traces. |
| `colour/` | `salis-auto.ase` (Adobe), `salis-auto.gpl` (GIMP/Inkscape), `salis-auto_colours.json`, `salis-auto_colours.css`. Values are read from `app/src/styles/tokens/colors.css`. |
| `pattern/` | Seamless circuit-trace tiles (1200 px) in six colourways. |

Rules live in [`docs/brand-guidelines.md`](../brand-guidelines.md). The main
logo is never redrawn, recoloured outside the palette, or separated.

Company facts used across templates come from the repo (`sites/salisauto/config.mjs`):
salisauto.app · info@salisauto.app · +966 59 020 6646 · Riyadh. CR and VAT
numbers are not in the repo, so every template shows `[CR No.]` / `[VAT No.]`
until they are supplied.
