"""Brand guidelines (Markdown master → Word .docx + PDF), corrected press kit, photography
shot list with labelled placeholders, figure masters (SVG → PNG)."""
from __future__ import annotations
import json, re, shutil, subprocess
from pathlib import Path
from lib.brand import Svg, colors, tokens, logo_h, esc, REPO

HERE = Path(__file__).parent

def fig(reg, s: Svg):
    p = reg.p("guidelines", "figures", f"{s.name}.svg"); s.save(p)
    reg.jobs.append({"svg": str(p), "png": str(reg.p("guidelines", "figures", f"{s.name}.png")), "scale": 2})
    return f"figures/{s.name}.png"

def figures(reg, data):
    c = colors(); F = {}
    # logo versions
    s = Svg("fig_logo-versions", 1600, 760, unit="px"); s.rect(0, 0, 1600, 760, "#FFFFFF", "background")
    tiles = [("full-colour", "#FFFFFF", "Full colour — primary, light backgrounds"), ("reversed", c["navy"], "Reversed — navy and dark backgrounds"),
             ("mono-navy", "#FFFFFF", "Mono navy — one-colour print"), ("mono-white", c["blue"], "Mono white — on brand blue / photos"),
             ("mono-black", "#FFFFFF", "Mono black — fax, thermal, stamps"), ("mono-blue", "#FFFFFF", "Mono blue — rubber stamp ink")]
    for i, (v, bg, lab) in enumerate(tiles):
        x, y = 40 + (i % 3) * 520, 30 + (i // 3) * 370
        s.rect(x, y, 480, 300, bg, rx=14, stroke=c["border"], sw=2)
        s.logo(x + 120, y + 45, 240, v)
        s.text(x + 240, y + 335, lab, 22, "body", 600, c["heading"], anchor="middle")
    F["versions"] = fig(reg, s)
    # clear space + minimum size
    s = Svg("fig_clear-space", 1600, 700, unit="px"); s.rect(0, 0, 1600, 700, "#FFFFFF", "background")
    lw = 520; lh = logo_h(lw); x0, y0 = 220, 140; X = lh * 0.25
    s.rect(x0 - X, y0 - X, lw + 2 * X, lh + 2 * X, c["ring"], rx=0, ident="clear-zone")
    s.logo(x0, y0, lw)
    for (ax, ay, bx, by) in ((x0 - X, y0 - X - 24, x0, y0 - X - 24),):
        pass
    s.rect(x0 - X, y0 + lh / 2 - 6, X, 12, c["orange"]); s.text(x0 - X / 2, y0 + lh / 2 - 18, "X", 26, "body", 800, c["orange"], anchor="middle")
    s.text(x0 + lw / 2, y0 + lh + X + 60, "Clear space X = 25% of the logo height, on every side", 26, "body", 600, c["heading"], anchor="middle")
    s.text(1200, 200, "Minimum size", 34, "display", 800, c["navy"], anchor="middle")
    s.logo(1200 - 57, 260, 114); s.text(1200, 380, "Screen: 120 px wide", 24, "body", 600, c["body"], anchor="middle")
    s.text(1200, 430, "Print: 30 mm wide", 24, "body", 600, c["body"], anchor="middle")
    s.text(1200, 480, "Exception: 40 mm round stamp (16 mm, one colour)", 20, "body", 500, c["muted"], anchor="middle")
    F["clear"] = fig(reg, s)
    # misuse
    s = Svg("fig_misuse", 1600, 760, unit="px"); s.rect(0, 0, 1600, 760, "#FFFFFF", "background")
    cases = [("Do not stretch", 'transform="matrix(1.35 0 0 0.75 0 0)"'), ("Do not rotate", "rotate"), ("Do not recolour", "recolour"),
             ("Do not add effects", "shadow"), ("No busy backgrounds", "busy"), ("Do not redraw or retype", "retype")]
    for i, (lab, kind) in enumerate(cases):
        x, y = 40 + (i % 3) * 520, 30 + (i // 3) * 370
        s.rect(x, y, 480, 300, "#FFFFFF", rx=14, stroke=c["border"], sw=2)
        if kind == "busy":
            s.add("artwork", f'<g opacity="0.9">' + "".join(f'<rect x="{x + 20 + k * 44}" y="{y + 20 + (k % 3) * 80}" width="40" height="70" fill="{[c["orange"], c["bright"], c["navy"]][k % 3]}"/>' for k in range(10)) + "</g>")
            s.logo(x + 120, y + 45, 240)
        elif kind == "retype":
            s.add("artwork", f'<text x="{x+240}" y="{y+170}" font-family="Times New Roman, serif" font-size="58" fill="{c["navy"]}" text-anchor="middle">Salis Auto</text>')
        elif kind == "rotate":
            s.add("artwork", f'<g transform="rotate(-18 {x+240} {y+150})">' + __import__("lib.brand", fromlist=["logo"]).logo(x + 120, y + 45, 240) + "</g>")
        elif kind == "recolour":
            s.add("artwork", '<g style="filter:grayscale(1) brightness(1.4)">' + __import__("lib.brand", fromlist=["logo"]).logo(x + 120, y + 45, 240) + "</g>")
        elif kind == "shadow":
            s.defs.append('<filter id="ds"><feDropShadow dx="10" dy="12" stdDeviation="6" flood-opacity="0.6"/></filter>')
            s.add("artwork", '<g filter="url(#ds)">' + __import__("lib.brand", fromlist=["logo"]).logo(x + 120, y + 45, 240) + "</g>")
        else:
            s.add("artwork", f'<g transform="translate({x+240} {y+150}) scale(1.35 0.7) translate({-(x+240)} {-(y+150)})">' + __import__("lib.brand", fromlist=["logo"]).logo(x + 120, y + 45, 240) + "</g>")
        s.add("artwork", f'<path d="M{x+20} {y+20} L{x+460} {y+280} M{x+460} {y+20} L{x+20} {y+280}" stroke="{c["orange"]}" stroke-width="6" opacity="0.85"/>')
        s.text(x + 240, y + 335, "×  " + lab, 24, "body", 700, c["orange"], anchor="middle")
    F["misuse"] = fig(reg, s)
    # palette
    t = tokens()
    sw = [("SALIS Navy", "salis-navy", "Primary dark, text, formal print"), ("SALIS Blue", "salis-blue", "Primary action, success"),
          ("SALIS Blue Bright", "salis-blue-bright", "Information, highlights on navy"), ("SALIS Orange", "salis-orange", "Warnings and critical CTAs only"),
          ("Page", "bg-page", "Light backgrounds"), ("Border", "border-default", "Dividers"), ("Text muted", "text-muted", "Captions"), ("Navy dark", "navy-dark", "Raised navy surfaces")]
    s = Svg("fig_palette", 1600, 820, unit="px"); s.rect(0, 0, 1600, 820, "#FFFFFF", "background")
    for i, (n, k, u) in enumerate(sw):
        x, y = 40 + (i % 4) * 390, 30 + (i // 4) * 300
        s.rect(x, y, 360, 170, t[k], rx=12, stroke=c["border"], sw=2)
        s.text(x, y + 205, n, 26, "display", 700, c["heading"]); s.text(x, y + 238, f"{t[k]}  ·  --{k}", 20, "mono", 500, c["muted"])
        s.text(x, y + 266, u, 19, "body", 400, c["body"], max_w=350)
    s.text(40, 680, "Prohibited in brand graphics: green, red, yellow, purple, pink, teal (any shade).", 26, "body", 700, c["orange"])
    s.text(40, 720, "Product UI status colours follow the token file (success = blue, warning/destructive = orange). Authentic photography and third-party logos are not recoloured.", 20, "body", 400, c["body"], max_w=1500)
    s.text(40, 790, f"Values read from {t.get('_source', 'brand/tokens.json')} on build.", 18, "mono", 400, c["muted"])
    F["palette"] = fig(reg, s)
    # typography
    s = Svg("fig_typography", 1600, 900, unit="px"); s.rect(0, 0, 1600, 900, "#FFFFFF", "background")
    rows = [("Montserrat ExtraBold — display / headlines (Latin)", "Workshop management, built for Saudi workshops.", "display", 800, 52),
            ("Inter — body, UI, documents (Latin)", "Every vehicle on one job card, from check-in to invoice.", "body", 400, 34),
            ("Noto Sans Arabic Bold — Arabic headlines", "إدارة ورش السيارات، مصمَّمة للورش السعودية.", "ar", 700, 52),
            ("Noto Sans Arabic Regular — Arabic body", "كل مركبة على بطاقة عمل واحدة، من الاستقبال إلى الفاتورة.", "ar", 400, 34),
            ("JetBrains Mono — IDs, plates, VINs, amounts", "INV-2026-000123 · SAMPLEVIN00000000 · 1,234.50", "mono", 500, 34)]
    y = 60
    for lab, sample, role, wgt, size in rows:
        s.text(40, y, lab, 20, "body", 600, c["muted"])
        s.text(40 if role != "ar" else 1560, y + size + 16, sample, size, role, wgt, c["navy"])
        y += size + 110
    F["type"] = fig(reg, s)
    # RTL / LTR mirroring
    s = Svg("fig_rtl-ltr", 1600, 620, unit="px"); s.rect(0, 0, 1600, 620, "#FFFFFF", "background")
    for k, (lang, x) in enumerate((("en", 60), ("ar", 830))):
        s.rect(x, 60, 710, 420, c["page"], rx=16, stroke=c["border"], sw=2)
        ar = lang == "ar"
        s.logo(x + (710 - 40 - 170 if ar else 40), 90, 170)
        s.rect(x + (710 - 40 - 12 if ar else 40), 230, 12, 210, c["blue"])
        tx = x + 710 - 70 if ar else x + 70
        s.text(tx, 270, "عنوان يبدأ من اليمين" if ar else "Heading starts on the left", 38, "ar" if ar else "display", 800, c["navy"])
        s.text(tx, 330, "النص والمحاذاة والأيقونات الاتجاهية تنعكس." if ar else "Text, alignment and directional icons mirror.", 26, "ar" if ar else "body", 400, c["body"])
        s.text(tx, 380, "الرقم SAMPLE-CR-0000 يبقى كما هو" if ar else "IDs like SAMPLE-CR-0000 never mirror", 26, "ar" if ar else "body", 400, c["body"])
        s.text(tx, 430, "← التالي" if ar else "Next →", 28, "ar" if ar else "body", 700, c["blue"])
        s.text(x + 355, 540, "Arabic (RTL)" if ar else "English (LTR)", 26, "body", 700, c["muted"], anchor="middle")
    F["rtl"] = fig(reg, s)
    # photography placeholders
    shots = [("ph_technician-diagnostics", "Technician running computer diagnostics at the vehicle"), ("ph_inspection-checklist", "Advisor inspecting a vehicle with a tablet checklist"),
             ("ph_customer-handover", "Customer handover at the service desk, keys and invoice"), ("ph_workshop-bays", "Clean, well-lit workshop bays, wide shot")]
    for nm, lab in shots:
        s = Svg(nm, 1600, 1000, unit="px")
        s.rect(0, 0, 1600, 1000, c["page"], "background")
        s.add("artwork", f'<rect x="20" y="20" width="1560" height="960" fill="none" stroke="{c["n300"]}" stroke-width="6" stroke-dasharray="30 18"/>'
                         f'<path d="M20 20 L1580 980 M1580 20 L20 980" stroke="{c["border"]}" stroke-width="4"/>')
        s.text(800, 470, "PHOTO PLACEHOLDER — NOT A PHOTOGRAPH", 46, "display", 800, c["orange"], anchor="middle")
        s.text(800, 540, lab, 34, "body", 600, c["heading"], anchor="middle")
        s.text(800, 600, "Replace with an authentic, licensed photo taken with consent (see shot list).", 26, "body", 400, c["muted"], anchor="middle")
        F[nm] = fig(reg, s)
    return F

# ----------------------------------------------------------------------------- composites from rendered previews
def composites(reg):
    from PIL import Image
    out = {}
    def grid(name, files, cols=4, cell=420):
        files = [f for f in files if Path(f).exists()]
        if not files: return None
        rows = (len(files) + cols - 1) // cols
        im = Image.new("RGB", (cols * cell, rows * cell), "#F8FAFC")
        for i, f in enumerate(files):
            t = Image.open(f).convert("RGB"); t.thumbnail((cell - 24, cell - 24))
            im.paste(t, ((i % cols) * cell + (cell - t.width) // 2, (i // cols) * cell + (cell - t.height) // 2))
        p = reg.p("guidelines", "figures", f"{name}.jpg"); im.save(p, quality=86); return f"figures/{name}.jpg"
    P = reg.out / "previews"
    out["docs"] = grid("ex_documents", [P / "office" / f for f in ("invoice_sample_p1.png", "job-card_sample_p1.png", "letterhead_ar_sample_p1.png", "warranty-card_sample_p1.png")])
    out["social"] = grid("ex_social", [P / "social" / f for f in ("post_feature_portrait_en_sample.png", "post_testimonial_portrait_ar_sample.png", "post_results_square_en_sample.png", "post_tip_story_ar_sample.png")])
    out["event"] = grid("ex_event", [P / "event" / f for f in ("booth-back-wall_3x3_sample.png", "booth-counter-front_sample.png", "feather-flag_sample.png", "event-badge_sample.png")])
    out["motion"] = grid("ex_motion", [P / "motion" / f for f in ("logo-intro_navy_005.png", "logo-intro_navy_045.png", "reel_sample_en_008.png", "reel_sample_en_050.png")])
    out["print"] = grid("ex_print", [P / "business" / f for f in ("business-card_en_sample.png", "business-card_ar_sample.png", "presentation-folder_outside_sample.png", "envelope_dl-window_sample.png")])
    return out

# ----------------------------------------------------------------------------- markdown
def guidelines_md(data, F, X):
    t = tokens(); co = data["company"]
    tok_rows = "\n".join(f"| {n} | `{t[k]}` | `--{k}` | {u} |" for n, k, u in [
        ("SALIS Navy", "salis-navy", "Primary dark, headings, formal print"), ("SALIS Blue", "salis-blue", "Primary action, links, success"),
        ("SALIS Blue Bright", "salis-blue-bright", "Information; highlight text on navy"), ("SALIS Orange", "salis-orange", "Warnings and critical calls to action only"),
        ("Navy Dark", "navy-dark", "Raised navy surfaces"), ("Page", "bg-page", "Light page background"), ("Border", "border-default", "Dividers, table rules"),
        ("Text body", "text-body", "Body copy"), ("Text muted", "text-muted", "Captions, labels"), ("Ring light", "ring-light", "Placeholder shading in templates")])
    def img(k, alt): return f"![{alt}]({k})\n" if k else ""
    return f"""---
title: "SALIS AUTO — Brand Guidelines"
subtitle: "Brand-completion edition · {co['brand']['product_name_ar']} · SALISCO"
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

{img(F['versions'], 'Logo versions')}
Use the **full-colour** logo on white or light surfaces and the **reversed** logo (white
wordmark) on navy or dark photography. One-colour versions exist for single-ink processes:
mono navy for one-colour print, mono black for fax and thermal printers, mono blue for stamps.

**Arabic logo.** `logo-arabic-*.svg` is a traced draft whose wordmark reads «سلس اوتو», while
the approved name is «سلس أوتو» (with hamza). Until a type designer corrects it, this package
uses the primary logo in both languages and sets the Arabic name as live text in Noto Sans
Arabic. The draft is listed in `INVENTORY.md` as *needing correction*.

## Clear space and minimum size

{img(F['clear'], 'Clear space and minimum size')}
- **Clear space:** keep X = 25% of the logo's height free on every side. This is how this package
  applies the "one icon height" rule in `docs/brand-guidelines.md` to the full lockup.
- **Minimum size:** 120 px wide on screen, 30 mm wide in print.
- **Exception:** the 40 mm round company stamp carries the logo at 16 mm in one colour. Check it
  on a physical proof, or make the stamp without the logo.

## Misuse

{img(F['misuse'], 'Logo misuse')}
Do not stretch, rotate, recolour, outline, add shadows or glows, place the logo on busy
backgrounds, separate or rearrange its parts, or retype the wordmark in another font.

# Colour

{img(F['palette'], 'Palette')}
| Name | HEX | Token | Use |
|---|---|---|---|
{tok_rows}

- **Prohibited in brand graphics:** green, red, yellow, purple, pink and teal, in any shade. Blue
  means success and orange means warning. These rules come from the product.
- Authentic photography and third-party logos are **not** recoloured to fit the palette.
- Use orange sparingly: one warning or one primary CTA per view.
- **Print:** masters stay RGB. The CMYK files in `exports/cmyk/` are soft proofs made with
  *Artifex CMYK SWOP* (Ghostscript `default_cmyk.icc`), a generic profile. The printer must
  convert with their own press profile. **Pantone equivalents are pending** a physical drawdown
  with the printer; none are given here.

# Typography

{img(F['type'], 'Type specimen')}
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

{img(F['rtl'], 'RTL and LTR mirroring')}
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

{img(X.get('print'), 'Print examples')}
# Photography direction

Real photographs of real workshops, not stock imagery of supercars. No photographs were supplied
with this brief, so **every image area in this package is a labelled placeholder or a real product
screenshot**. Never present illustrations or generated scenes as photographs of the business.

{img(F['ph_technician-diagnostics'], 'Placeholder')}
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
{img(X.get('docs'), 'Documents')}
Word templates (`editable/office/word/*.dotx`) carry descriptive placeholders shaded light blue.
Sample versions are watermarked **SAMPLE — NOT FOR ISSUE**. Invoices are *layouts*: legal tax
invoices must come from a ZATCA-compliant e-invoicing system, which also generates the QR code.

## Social
{img(X.get('social'), 'Social')}
Testimonials and statistics in the samples are **fictional** and carry that label on the
artwork. Publish only real quotes with written consent and measured results with a stated
baseline.

## Event
{img(X.get('event'), 'Event')}
Large-format pieces are **concepts**: verify every size against the supplier's template.

## Motion
{img(X.get('motion'), 'Motion')}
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
"""

PRESS_HEAD = """# SALIS AUTO — Press Kit (corrected copy)

> **Corrected copy for the brand-completion package, 2026-10-02.** The original
> `docs/marketing/press-kit.md` (SA-MKT-011 v1.0) is unchanged in the repository. This copy:
> 1. replaces the retired palette (#1B4F9C, #0D2137, #E67E22 and the green and red status colours) with the product colour tokens;
> 2. replaces IBM Plex Sans Arabic with **Noto Sans Arabic** and states the product's Latin fonts;
> 3. rewrites the boilerplates and message pillars to remove unsupported claims (see `handoff/CLAIMS_EVIDENCE.md`).
> CMYK values are removed: they were not derived from a press profile. Pantone matching is pending a printer proof.

"""

def press_kit(reg, data):
    src = (REPO / "docs" / "marketing" / "press-kit.md").read_text(encoding="utf-8")
    t = tokens()
    i3, i5, i7 = src.index("## 3. Color Palette"), src.index("## 5. Boilerplate Texts"), src.index("## 7. PR Templates")
    head = src[:i3]
    head = re.sub(r"^# SALIS AUTO -- Press Kit\n", "", head)
    colour = f"""## 3. Colour Palette (product tokens)

| Colour | HEX | RGB | Usage |
|---|---|---|---|
""" + "\n".join(f"| {n} | {t[k]} | {', '.join(str(int(t[k][i:i+2], 16)) for i in (1, 3, 5))} | {u} |" for n, k, u in [
        ("SALIS Navy", "salis-navy", "Text, headers, dark backgrounds"), ("SALIS Blue", "salis-blue", "Primary brand colour, actions, success"),
        ("SALIS Blue Bright", "salis-blue-bright", "Information, highlights on navy"), ("SALIS Orange", "salis-orange", "Warnings and critical calls to action only"),
        ("Page", "bg-page", "Light backgrounds"), ("Text body", "text-body", "Body text"), ("Text muted", "text-muted", "Captions")]) + """

Prohibited in brand graphics: green, red, yellow, purple, pink, teal. Status colours follow the product:
success is blue, warning is orange. CMYK/Pantone: pending printer proof (see `data/printer-assumptions.json`).

---

## 4. Typography

| Role | Typeface | Licence |
|---|---|---|
| Display (Latin) | Montserrat Bold/ExtraBold | SIL OFL 1.1 |
| Body and UI (Latin) | Inter Regular–SemiBold | SIL OFL 1.1 |
| Arabic (all roles) | **Noto Sans Arabic** Regular–ExtraBold | SIL OFL 1.1 |
| Identifiers and amounts | JetBrains Mono | SIL OFL 1.1 |

Left-align English and right-align Arabic. Minimum body size: 14 px on screen and 7 pt in print.
Latin identifiers inside Arabic text (plates, VINs, invoice numbers) keep left-to-right order.

---

"""
    boiler = f"""## 5. Boilerplate Texts

### 5.1 30-word boilerplate

SALIS AUTO is a bilingual, Arabic-first workshop management system built for Saudi automotive workshops,
covering job cards, inspections, estimates, VAT invoicing and parts in one place. It is currently pre-launch.

### 5.2 50-word boilerplate

SALIS AUTO, by SALISCO, is a workshop management system built for Saudi workshops. Each vehicle stays on one job
card that moves through check-in, inspection, estimate, repair, quality check and delivery. Invoices are calculated
in halalas with VAT and posted to a double-entry ledger. The product is built and tested, and pre-launch.

### 5.3 Arabic boilerplate

سلس أوتو من ساليسكو نظام لإدارة ورش السيارات مصمَّم للورش السعودية، بالعربية أولًا. تبقى كل مركبة على بطاقة عمل
واحدة تمر بالاستقبال والفحص والتقدير والإصلاح وفحص الجودة والتسليم، وتُحسب الفواتير بالهللة مع ضريبة القيمة
المضافة وتُرحَّل إلى قيود محاسبية مزدوجة. المنتج مبني ومُختبَر، وفي مرحلة ما قبل الإطلاق.

### 5.4 Tagline options

| Tagline | Use |
|---|---|
| "Workshop management, built for Saudi workshops." | Primary |
| «إدارة ورش السيارات، مصمَّمة للورش السعودية.» | Primary (Arabic) |
| "From paper job cards to one shared status." | Digital-transformation messaging |
| "Every bay. Every branch. Every riyal." | Multi-branch messaging (retained) |

Retired: "ZATCA-compliant from day one." This needs legal and tax sign-off; ZATCA Phase 2 is not yet onboarded.

---

## 6. Key Messages

| Pillar | Message (supported) |
|---|---|
| Saudi-built | Arabic-first, right to left by default, SAR in halalas, VAT-aware invoicing. |
| One flow | One job card per vehicle with an enforced stage order. |
| Customer approval | Customers see and approve estimates before work starts (customer approval screen). |
| Finance built in | Invoices post to a double-entry ledger; credit and debit notes supported. |
| Honest status | Built and tested, pre-launch. ZATCA Phase 1 QR implemented; Phase 2 built, pending Fatoora onboarding and tax-adviser sign-off. |

**Removed proof points:** "91% faster approvals", "87% faster invoicing", "+25% throughput", "−40% procurement" and
"+30% utilisation". There are no deployments to measure them. Re-add a figure only with the measurement, its
baseline and permission to publish.

---

"""
    rest = src[i7:]
    flags = []
    for pat in ("ZATCA-compliant", "ZATCA Phase 2", "AI-powered", "91%", "87%", "+25%", "SMS-verified", "real-time"):
        if pat in rest:
            flags.append(pat)
    note = ("\n\n> **Review before use:** the PR templates below are kept from the original and still contain these phrases, which "
            "need evidence or rewording first: " + ", ".join(f"«{f}»" for f in flags) + ".\n\n") if flags else ""
    out = PRESS_HEAD + head.lstrip() + colour + boiler + note + rest
    p = reg.p("brand", "press-kit", "press-kit_corrected.md"); p.write_text(out, encoding="utf-8")
    return p

def build(reg, data):
    before = list(reg.jobs)
    F = figures(reg, data)
    mine = reg.jobs[len(before):]
    jf = reg.p("qa", "render-jobs-guidelines-figs.json"); jf.write_text(json.dumps(mine), encoding="utf-8")
    subprocess.run(["node", str(HERE / "render.mjs"), str(jf)], check=True)
    reg.jobs = before                                   # keep other modules' queued jobs
    X = composites(reg)
    md = guidelines_md(data, F, X)
    g = reg.p("guidelines", "BRAND_GUIDELINES.md"); g.write_text(md, encoding="utf-8")
    gdir = g.parent
    # Word: pandoc, then brand fonts in the styles (Latin Inter/Montserrat, complex script Noto Sans Arabic)
    docx = gdir / "BRAND_GUIDELINES.docx"
    subprocess.run(["pandoc", g.name, "-o", docx.name, "--toc", "--toc-depth=2"], cwd=gdir, check=True)
    import zipfile
    tmp = docx.with_suffix(".tmp")
    with zipfile.ZipFile(docx) as zi, zipfile.ZipFile(tmp, "w", zipfile.ZIP_DEFLATED) as zo:
        for it in zi.infolist():
            b = zi.read(it.filename)
            if it.filename == "word/styles.xml":
                s = b.decode()
                s = re.sub(r'<w:rFonts [^>]*/>', '<w:rFonts w:ascii="Inter" w:hAnsi="Inter" w:eastAsia="Inter" w:cs="Noto Sans Arabic"/>', s)
                s = s.replace('w:asciiTheme="majorHAnsi"', 'w:ascii="Montserrat"')
                b = s.encode()
            zo.writestr(it, b)
    tmp.replace(docx)
    # PDF: pandoc → standalone HTML with brand CSS → Chromium
    css = gdir / "guidelines.css"
    css.write_text(GUIDE_CSS, encoding="utf-8")
    html = gdir / "BRAND_GUIDELINES.html"
    subprocess.run(["pandoc", g.name, "-s", "-o", html.name, "--toc", "--toc-depth=2", "-c", "guidelines.css", "--metadata", "pagetitle=SALIS AUTO Brand Guidelines"], cwd=gdir, check=True)
    pdf = reg.p("exports", "pdf", "guidelines", "SALIS-AUTO_Brand-Guidelines.pdf")
    subprocess.run(["node", "-e", PDF_JS, str(html), str(pdf)], check=True, cwd=HERE)
    pk = press_kit(reg, data)
    subprocess.run(["pandoc", pk.name, "-o", "press-kit_corrected.docx"], cwd=pk.parent, check=True)
    reg.row(asset="Brand guidelines", category="guidelines", language="EN (Arabic examples)", dimensions="A4",
            editable_source="guidelines/BRAND_GUIDELINES.md; guidelines/BRAND_GUIDELINES.docx; guidelines/figures/*.svg",
            exports=[pdf], status="Complete", notes="Covers logo, colour, type, RTL/LTR, print vs screen, photography, illustration, applications, sample-data procedure.")
    reg.row(asset="Press kit — corrected copy", category="guidelines", language="EN + AR boilerplate", dimensions="—",
            editable_source="brand/press-kit/press-kit_corrected.md; brand/press-kit/press-kit_corrected.docx", exports=[],
            status="Complete — corrected copy", notes="Original in docs/marketing unchanged. Remaining PR-template phrases flagged inline for review.")
    reg.row(asset="Photography shot list + placeholders", category="guidelines", language="EN", dimensions="1600×1000 px placeholders",
            editable_source="guidelines/BRAND_GUIDELINES.md (Photography); guidelines/figures/ph_*.svg", exports=[],
            status="Complete — no photos supplied; placeholders only", notes="Placeholders are labelled NOT A PHOTOGRAPH.")

GUIDE_CSS = """
@page { size: A4; margin: 18mm 16mm 20mm; }
body { font-family: Inter, "Noto Sans Arabic", sans-serif; color: #2A2F3A; font-size: 10pt; line-height: 1.5; max-width: none; }
h1, h2 { font-family: Montserrat, "Noto Sans Arabic", sans-serif; color: #0B1F3B; }
h1 { font-size: 21pt; border-bottom: 3px solid #0BB3FF; padding-bottom: 4pt; margin-top: 0; page-break-before: always; }
h1.title { page-break-before: avoid; font-size: 30pt; border: 0; margin-top: 60mm; }
p.subtitle { font-size: 14pt; color: #0A5ED7; }
h2 { font-size: 14pt; margin-top: 16pt; }
img { max-width: 100%; display: block; margin: 8pt 0 12pt; border: 1px solid #E2E8F0; border-radius: 6px; }
table { border-collapse: collapse; width: 100%; margin: 8pt 0 12pt; font-size: 9pt; page-break-inside: avoid; }
th { background: #0B1F3B; color: #fff; text-align: left; padding: 5pt 6pt; }
td { border: 1px solid #E2E8F0; padding: 4pt 6pt; vertical-align: top; }
code { font-family: "JetBrains Mono", "Noto Sans Arabic", monospace; font-size: 8.5pt; color: #0A5ED7; }
nav#TOC { page-break-after: always; }
nav#TOC a { color: #0B1F3B; text-decoration: none; }
blockquote { border-left: 4px solid #F97316; margin: 0; padding: 4pt 10pt; background: #F8FAFC; }
"""
PDF_JS = r"""
const { createRequire } = require("module");
const r = createRequire(process.env.PLAYWRIGHT_MODULES || "/opt/node22/lib/node_modules/");
const { chromium } = r("playwright");
(async () => {
  const b = await chromium.launch(); const p = await b.newPage();
  await p.goto("file://" + process.argv[1], { waitUntil: "load" }); await p.evaluate(() => document.fonts.ready);
  await p.pdf({ path: process.argv[2], format: "A4", printBackground: true, displayHeaderFooter: true,
    headerTemplate: "<span></span>", footerTemplate: '<div style="font:8px Inter,sans-serif;color:#64748B;width:100%;text-align:center">SALIS AUTO Brand Guidelines · <span class=pageNumber></span>/<span class=totalPages></span></div>',
    margin: { top: "16mm", bottom: "18mm", left: "16mm", right: "16mm" } });
  await b.close();
})();
"""
