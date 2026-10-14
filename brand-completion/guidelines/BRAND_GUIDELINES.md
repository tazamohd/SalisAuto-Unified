---
title: "SALIS AUTO — Brand Guidelines"
subtitle: "Brand-completion edition · سلس أوتو · SALISCO"
lang: en
---

# How to use this guide

This guide governs every file in the brand-completion package. It extends the product's own
guidelines (`docs/brand-guidelines.md`) and the colour tokens in
`app/src/styles/tokens/colors.css`, which remain the source of truth. Where older material
disagreed, the latest approved product identity won; each decision is recorded in
`ASSUMPTIONS.md`.

| Topic | Source of truth | Decision |
|---|---|---|
| Logo | `sites/salisauto/assets/logo-*.svg` (copied unchanged to `brand/logo/`, SHA-256 in `SHA256SUMS.txt`) | Never redrawn; the redrawn kit in `docs/brand-kit/logo-redrawn` is an optional alternate, not used here |
| Brand name | Latest fix (#71, 2026-09-27) | **SALIS AUTO** / **سلس أوتو**; parent company **SALISCO** / **ساليسكو** |
| Colour | Product token file | The press kit's older palette (#1B4F9C, green, red) is retired |
| Arabic type | `docs/brand-guidelines.md` | **Noto Sans Arabic** (the press kit's IBM Plex Sans Arabic is retired) |
| Latin type | Product typography tokens | **Montserrat** (display) and **Inter** (body/UI); JetBrains Mono for identifiers |
| Claims | `handoff/CLAIMS_EVIDENCE.md` | Pre-launch wording; no unverified results, partnerships or certifications |

# Logo

![Logo versions](figures/fig_logo-versions.png)

Use the **full-colour** logo on white or light surfaces and the **reversed** logo (white
wordmark) on navy or dark photography. One-colour versions exist for single-ink processes:
mono navy for one-colour print, mono black for fax and thermal printers, mono blue for stamps.

**Arabic logo.** `logo-arabic-*.svg` is a traced draft whose wordmark reads «سلس اوتو», while
the approved name is «سلس أوتو» (with hamza). Until a type designer corrects it, this package
uses the primary logo in both languages and sets the Arabic name as live text in Noto Sans
Arabic. The draft is listed in `INVENTORY.md` as *needing correction*.

## Clear space and minimum size

![Clear space and minimum size](figures/fig_clear-space.png)

- **Clear space:** keep X = 25% of the logo's height free on every side. This is how this package
  applies the "one icon height" rule in `docs/brand-guidelines.md` to the full lockup.
- **Minimum size:** 120 px wide on screen, 30 mm wide in print.
- **Exception:** the 40 mm round company stamp carries the logo at 16 mm in one colour. Check it
  on a physical proof, or make the stamp without the logo.

## Misuse

![Logo misuse](figures/fig_misuse.png)

Do not stretch, rotate, recolour, outline, add shadows or glows, place the logo on busy
backgrounds, separate or rearrange its parts, or retype the wordmark in another font.

# Colour

![Palette](figures/fig_palette.png)

| Name | HEX | Token | Use |
|---|---|---|---|
| SALIS Navy | `#0B1F3B` | `--salis-navy` | Primary dark, headings, formal print |
| SALIS Blue | `#0A5ED7` | `--salis-blue` | Primary action, links, success |
| SALIS Blue Bright | `#0BB3FF` | `--salis-blue-bright` | Information; highlight text on navy |
| SALIS Orange | `#F97316` | `--salis-orange` | Warnings and critical calls to action only |
| Navy Dark | `#1E3A5F` | `--navy-dark` | Raised navy surfaces |
| Page | `#F8FAFC` | `--bg-page` | Light page background |
| Border | `#E2E8F0` | `--border-default` | Dividers, table rules |
| Text body | `#2A2F3A` | `--text-body` | Body copy |
| Text muted | `#64748B` | `--text-muted` | Captions, labels |
| Ring light | `#D7E5FA` | `--ring-light` | Placeholder shading in templates |

- **Prohibited in brand graphics:** green, red, yellow, purple, pink and teal, in any shade. Blue
  means success and orange means warning. These rules come from the product.
- Authentic photography and third-party logos are **not** recoloured to fit the palette.
- Use orange sparingly: one warning or one primary CTA per view.
- **Print:** masters stay RGB. The CMYK files in `exports/cmyk/` are soft proofs made with
  *Artifex CMYK SWOP* (Ghostscript `default_cmyk.icc`), a generic profile. The printer must
  convert with their own press profile. **Pantone equivalents are pending** a physical drawdown
  with the printer; none are given here.

# Typography

![Type specimen](figures/fig_typography.png)

| Role | Latin | Arabic | Notes |
|---|---|---|---|
| Display / headlines | Montserrat ExtraBold–Bold | Noto Sans Arabic Bold–ExtraBold | Short lines, tight leading (1.1–1.2) |
| Body / documents | Inter Regular–SemiBold | Noto Sans Arabic Regular–SemiBold | Arabic ≈ 1 pt larger than Latin at the same role; leading 1.4–1.5 |
| Identifiers, money | JetBrains Mono | — | Invoice numbers, plates, VINs, amounts (SAR, 2 decimals) |

**Fallback stacks** (web/e-mail): `Inter, "Noto Sans Arabic", system-ui, sans-serif` for body,
and `Montserrat, "Noto Sans Arabic", sans-serif` for display. In Word and PowerPoint the Latin
slot is set to Inter or Montserrat and the complex-script slot to Noto Sans Arabic, so mixed
lines render correctly. All fonts are OFL and are bundled in `brand/fonts/`. Install them before
editing.

# Arabic RTL and English LTR

![RTL and LTR mirroring](figures/fig_rtl-ltr.png)

- Arabic layouts mirror: reading start, alignment, logo position, progress direction and
  directional arrows all move to the right.
- **Do not mirror** the logo artwork, numbers, phone numbers, plates, VINs, e-mail addresses or
  product screenshots.
- Latin runs inside Arabic text are wrapped in bidi isolates (LRI…PDI). The generators do this
  automatically, which keeps `+966 …`, `SAMPLE-CR-0000` and e-mail addresses in order.
- Use bilingual layouts (EN + AR in one piece) for forms, receipts and signage, where people
  scan labels. Use separate EN and AR files for letters, decks, posts and long reading.
- Keep Arabic as long as it needs to be. Fix length differences in the layout, never by
  abbreviating Arabic.

# Print and screen

| | Print | Screen |
|---|---|---|
| Colour | RGB masters → printer converts with their profile; soft proofs in `exports/cmyk` | sRGB |
| Logo minimum | 30 mm | 120 px |
| Body text minimum | 7 pt documents, 6 pt cards (fine print only) | 14 px (e-mail 14–16 px) |
| Bleed / safe | 3 mm bleed; 4–12 mm safe area (per item in `data/printer-assumptions.json`) | Story/reel: keep 250 px clear at top and bottom |
| Text | Live text in masters; outlined copies in `exports/outlined/` for printers who require them | Live text |
| Thermal receipts | One colour (black); mono-black logo | — |


# Photography direction

Real photographs of real workshops, not stock imagery of supercars. No photographs were supplied
with this brief, so **every image area in this package is a labelled placeholder or a real product
screenshot**. Never present illustrations or generated scenes as photographs of the business.

![Placeholder](figures/ph_technician-diagnostics.png)

**Shot list (minimum set):**

| # | Subject | Framing | Notes |
|---|---|---|---|
| 1 | Technician running computer diagnostics | Medium, eye level, laptop/tablet visible | Real work in progress, not posed thumbs-up |
| 2 | Vehicle inspection with a checklist | Over-the-shoulder | Hands and tool in focus |
| 3 | Brake/suspension work on a lift | Low angle, wide | Clean bay, tools in order |
| 4 | Service advisor explaining an estimate | Two-shot at the desk | Screen readable, customer's face optional |
| 5 | Customer handover with keys | Medium | Natural smile, no staged handshake |
| 6 | Workshop exterior and signage | Wide, golden hour | Shows the branch as customers see it |
| 7 | Team portrait | Group, natural light | Uniforms clean; consent from each person |
| 8 | Detail shots: parts, gauges, tyre tread | Macro | For backgrounds and social |

**Lighting:** soft daylight or bright, even workshop light. Avoid harsh flash and coloured gels.
**Backgrounds:** tidy bays and neutral walls; remove clutter and competitor branding.
**Treatment:** natural colour and contrast. Do not recolour photos to the brand palette. Navy
overlays at 60–80% are allowed behind text.
**Consent and privacy:**
- Get written model releases from staff and customers.
- Blur or crop **licence plates, VINs, faces of bystanders, customer names on screens and
  documents**.
- Never photograph a real customer's invoice or job card.
- Keep release forms with the image files.

# Illustration direction

Illustration is limited to the logo's own **circuit-trace motif**: straight runs, 45° turns and
round terminals, drawn as navy, blue and bright-blue lines with occasional orange nodes. Use it
for patterns, dividers and empty states. Do not use characters, 3D renders or AI-generated
"photographs".

# Applications

## Documents

Word templates (`editable/office/word/*.dotx`) carry descriptive placeholders shaded light blue.
Sample versions are watermarked **SAMPLE — NOT FOR ISSUE**. Invoices are *layouts*: legal tax
invoices must come from a ZATCA-compliant e-invoicing system, which also generates the QR code.

## Social

Testimonials and statistics in the samples are **fictional** and carry that label on the
artwork. Publish only real quotes with written consent and measured results with a stated
baseline.

## Event

Large-format pieces are **concepts**: verify every size against the supplier's template.

## Motion
![Motion](figures/ex_motion.jpg)

Motion is restrained:
- Reveals use fades and slides of no more than 0.5 s, with ease-out curves.
- The logo animates only by revealing its existing parts; the final frame is the logo unchanged.
- No music is supplied. Add only licensed audio.

# Sample data and replacement procedure

1. Edit the files in `data/`: company, staff, hours, testimonials, results, printer assumptions.
   Keep CR and VAT numbers as **text** so leading zeros survive.
2. Run `python3 scripts/build.py`. Every SVG, Word file, deck, HTML piece and video is regenerated
   from the data.
3. Search the outputs for `SAMPLE`, `example.com`, `FICTIONAL` and `عيّنة`. Nothing should remain
   in a piece you intend to issue. Use the checklist in `REPLACE_BEFORE_RELEASE.md`.
4. For one-off edits, open the template directly (Word, PowerPoint, Inkscape/Illustrator, a text
   editor for HTML). You do not need to run any code.
