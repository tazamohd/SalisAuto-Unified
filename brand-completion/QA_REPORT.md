# QA report

Run date: 2026-10-02. Automated checks: `scripts/qa.py` (raw results in `qa/qa-results.json`), `scripts/tests/*`.

## Summary

| Check | Result | Detail |
|---|---|---|
| Word text and tables are editable | PASS | 21 .docx opened with python-docx; every form has real tables (95 tables, 1349 cells) |
| .dotx are genuine Word templates | PASS | 10 files with the template main-part content type |
| Sample Word files marked SAMPLE — NOT FOR ISSUE | PASS | Header text on every page, plus a diagonal watermark |
| Word totals match the computed values | PASS | Invoice: subtotal 2,239.50, VAT 335.93, total 2,575.43 SAR; independent recomputation agrees |
| PowerPoint is native, not flattened | PASS | 8 decks/layout files; every slide has editable text; no full-slide pictures |
| .potx are genuine templates | PASS | 2 files |
| SVG text and layers editable | PASS | 199 masters; 199 with live `<text>`; 199 with Background/Artwork/Text/Guides layers; logo nested and locked |
| Text inside the safe area | PASS | 1226 text elements in 196 masters measured in Chromium (32 failures found and fixed during QA) |
| No prohibited colours in brand graphics | PASS | Every HEX in SVG/HTML/CSS (Guides layer and embedded photos excluded) classified by hue: no green, red, yellow, purple, pink or teal |
| Sample / fictional labels present | PASS | Testimonial and results posts carry FICTIONAL SAMPLE; every sample print master is flagged; sample receipts carry SAMPLE — NOT FOR ISSUE |
| No unsupported claims | PASS | 14 prohibited patterns (e.g. 'ZATCA-compliant', 'Phase 1 and 2', 'SMS-verified', '+25%', store badges) searched in all SVG/HTML/JSON/Word/PowerPoint text: 0 hits |
| PDF fonts embedded, no substitution | PASS | 149 PDFs; Arabic always in Noto Sans Arabic. Expected exception: Word checkbox glyphs ☐/☒ render in DejaVu on the PDF machine (MS Gothic in Word) |
| Receipt arithmetic | PASS | receipt.test: 23 assertions passed |
| Newsletter responsive, unsubscribe, plain text, no tracking | FAIL | No horizontal overflow at 320/375/600/900 px |
| MP4 decode, GIF frames | PASS | reel_sample_ar_1080x1920.mp4 1080x1920 18.0 s h264; reel_sample_en_1080x1920.mp4 1080x1920 18.0 s h264; reel_template-preview_1080x1920.mp4 1080x1920 15.5 s h264; salis-auto_logo-intro_1080x1080_white.mp4 1080x1080 3.5 s h264; salis-auto_logo-intro_1920x1080_navy.mp4 1920x1080 3.5 s h264; short_sample_ar_1080x1080.mp4 1080x1080 8.5 s h264; short_sample_en_1080x1080.mp4 1080x1080 8.5 s h264 | 
| GIF | PASS | salis-auto_logo-intro_540_white.gif 540x540 70 frames; salis-auto_logo-intro_640_navy.gif 640x360 70 frames |
| Lottie plays and matches the logo | PASS | full-colour: 75 frames @ 30 fps in lottie-web, final-frame mean diff 1.008/255, 0.645% px > 32 (anti-aliasing); reversed: 75 frames @ 30 fps in lottie-web, final-frame mean diff 0.933/255, 0.356% px > 32 (anti-aliasing) |
| Logo unchanged | PASS | Byte-identical to `sites/salisauto/assets/` originals |

## Regeneration from data

Temporary data and output: `/tmp/regen-sf672wud` (outside the package).

Changes: legal name → `REGEN TEST Trading Co.`, CR → `0012345678` (leading zeros), staff #1 → `Regen Q. Tester`, Saturday opens `07:15`.

| Check | Result |
|---|---|
| build_ok | PASS |
| staff name on business card | PASS |
| hours on door vinyl | PASS |
| legal name in Word invoice header | PASS |
| CR keeps leading zeros in Word header | PASS |
| legal name in receipt | PASS |
| rendered PDF exists | PASS |
| delivered package untouched | PASS |

## Visual inspection (rendered and reviewed by eye)

| Item | Finding / fix |
|---|---|
| Business cards EN/AR, sample, long-name and template | Re-laid after the 30 mm logo minimum. Long Arabic name wraps on two lines; phone numbers keep LTR order inside the Arabic layout |
| Staff ID badges front/back | Mixed EN/AR label ran off the card; split into separate EN and AR labels |
| Company stamp | Arabic and English set on circular paths with correct shaping. Logo moved so it no longer overlaps the CR line |
| Envelopes DL / DL-window / C4 | Window guide sits on the Guides layer; URL moved inside the safe area |
| Presentation folder outside/inside | Die-line, fold, glue and slit sub-layers checked; pocket artwork rotated 180° |
| Door-hours vinyl cut/printed | Day, hours and Arabic day names align in three columns |
| Word documents (11 types, sample + template, 49 pages) | Header logo clipping, image line spacing, A5 overflow, checkbox glyphs, orphaned headings and mixed-direction runs found and fixed. Brand fonts embedded after the LibreOffice font-path fix |
| Invoice 32-line test | Five pages; table header repeats; totals box after the last line |
| Sales decks EN/AR (24 slides) | Arabic tables mirrored (first column on the right); arrows replaced with words in Arabic; only bullet glyphs fall back to LibreOffice's OpenSymbol |
| 80 mm receipt at 72 and 48 mm | Long Arabic customer name and long item text wrap; totals 492.50 − 10.00 → 482.50 + 72.38 VAT = 554.88 |
| Newsletter EN/AR at 375 and 600 px | Stacks to one column on mobile; RTL alignment correct; footer has unsubscribe and preferences placeholders |
| Customer-facing pieces | Voucher currency collided with the amount; fixed with an inline tspan. Arabic notes moved inside the safe area |
| Event pieces | Table-tent top face rotated as a group; booth and counter carry CONCEPT labels and SAMPLE flags |
| Social posts (72), store frames (38), WhatsApp (10), carousel (16) | Arabic URLs anchored correctly; content centred vertically; carousel type enlarged; store frames avoid screens that show the demo-build banner |
| Logo intro (Lottie, MP4, GIF) | Frame strip shows traces, then dots, then wordmark; the final frame matches the original SVG |
| Reels EN/AR, shorts EN/AR, template preview | Hook, three captioned product screens, CTA and end card; captions inside the story safe zone |
| Guidelines PDF (15 pages) | All sections present; figures render; the Arabic code span now uses Noto Sans Arabic |
| Outlined printer PDFs | Arabic shaping identical to live text; no fonts remain |

## Known limitations (not defects)

- **Keynote, Figma, Canva:** no native files. PPTX and SVG are supplied with import steps (`EDITING_GUIDE.md`); Figma SVG import has limited Arabic bidi support.
- **Word totals are static text.** The HTML receipt recalculates; Word documents do not. Each template says so on the page.
- **CMYK** files are soft proofs with a generic SWOP profile. **Pantone** is pending a printer drawdown.
- **Large-format and die-cut pieces** are concepts until laid on supplier templates.
- **No photography** was supplied; placeholders are labelled. **No music** in the videos.
- **Instagram, LinkedIn and WhatsApp sizes** are assumed working dimensions (official pages unreadable on the check date).
- **Product screenshots are demo data.** The store frames are pre-launch mockups; the apps are not published.
