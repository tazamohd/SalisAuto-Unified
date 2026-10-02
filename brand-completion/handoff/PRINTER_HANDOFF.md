# Printer handoff checklist

**Status of every print file in this package: PROOF / PRINT-CANDIDATE — not production-approved.**
No printer, stock or hardware has been chosen. Sizes, bleed and tolerances are the assumptions in
`data/printer-assumptions.json`. A file becomes production-ready only after the printer confirms it
against their own template and a signed proof.

## What to send

| Folder | What it is | Send to printer? |
|---|---|---|
| `exports/pdf/print/<category>/` | RGB vector PDF, artwork + bleed, **guides hidden**, live embedded fonts | Yes — the main print-candidate file |
| `exports/pdf/proof/<category>/*_proof.pdf` | Same with **guides visible** (trim, bleed, safe, die-lines, window, folds) | Yes — for checking positions; **not for printing** |
| `exports/outlined/<category>/*_outlined.pdf` | Text converted to outlines, guides removed | Only if the printer cannot use embedded fonts |
| `exports/cmyk/<category>/*_CMYK-proof_ArtifexSWOP.pdf` | DeviceCMYK soft proof, converted with **Artifex CMYK SWOP Profile** (Ghostscript `default_cmyk.icc`) | Reference only — **not a separation**. The printer converts with their own profile |
| `editable/vector/<category>/*.svg` | Layered RGB masters (Background / Artwork / Text / Guides) | If the printer edits in Illustrator/Inkscape |

## Before ordering — the printer must supply

- [ ] Die-lines for the presentation folder, mirror hang-tag, plate frame and any shaped item
- [ ] Exact trim size, bleed and safe area for every item (the assumed values are in `data/printer-assumptions.json`)
- [ ] Their ICC output profile, and whether they accept RGB PDF/X-4 or require CMYK PDF/X-1a
- [ ] Pantone or spot-colour matches from a **physical** drawdown. None are given here; do not derive Pantone numbers from HEX
- [ ] Minimum line weight and text size per process (offset, digital, screen, cut vinyl, embroidery)
- [ ] Stock, finish and envelope window film; envelope converter's window and seam positions
- [ ] Large format: booth wall panel sizes and visible area, counter dimensions, feather-flag shape and sleeve side
- [ ] Proof method (PDF soft proof, printed proof) and the approval sign-off

## Before sending — check on our side

- [ ] All `SAMPLE`, `example.com`, `SAMPLE-CR-0000` and `SAMPLE-VAT-0000` values replaced (see `REPLACE_BEFORE_RELEASE.md`)
- [ ] Company stamp made only from verified legal details
- [ ] Hours on the door vinyl confirmed for the branch
- [ ] Fonts installed (from `brand/fonts/`) on any machine that re-exports
- [ ] Guides layer hidden, or the `print` PDFs used
- [ ] Concept pieces (booth, counter, flag, plate frame, hang-tag die) re-laid on the supplier template

## Assumed values used

| Item | Assumed size | Bleed | Notes |
|---|---|---|---|
| Business card | 90 × 50 mm | 3 mm | |
| Letterhead | A4 | 3 mm (pre-printed) | Word version prints on office printers |
| Staff ID badge | CR80 54 × 85.6 mm | 2 mm | Slot punch assumed |
| Company stamp | Ø 40 mm | — | One colour |
| Envelopes | DL 220 × 110 (window 90 × 45 @ 20/15 mm), C4 324 × 229 | 3 mm | Window per converter |
| Presentation folder | 2 × 220 × 307 + 5 mm spine, 100 mm pockets | 3 mm | **Provisional die** |
| Door hours vinyl | 400 × 600 mm | — | Cut vinyl, min. stroke 2 mm assumed |
| Mirror hang-tag | 100 × 260 mm | 3 mm | **Concept die** |
| Plate frame | 560 × 160 mm (window 520 × 110) | — | **Concept**; verify plate type |
| Parking sign | 450 × 600 mm | 5 mm | Fixing holes assumed |
| Loyalty card | CR80 85.6 × 54 mm | 2 mm | |
| Gift voucher | DL 210 × 99 mm, 50 mm stub | 3 mm | Perforation guide |
| Appointment card | 90 × 50 mm | 3 mm | |
| Booth back wall | 3000 × 2500 mm, 3 panels | 20 mm | **Concept — verify against supplier template** |
| Counter front | 1000 × 900 mm | 10 mm | **Concept** |
| Feather flag | 800 × 3000 mm | — | **Concept**, hardware-specific |
| Table tent | A4 → A5 landscape tent | 3 mm | |
| Event badge | 90 × 130 mm | 3 mm | |
