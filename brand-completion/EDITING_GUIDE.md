# Editing guide

Every deliverable can be edited directly in its own application, with no code. Regeneration from
`data/` is optional; it is useful when a value (a phone number, a legal name) appears in many
files.

**First, install the fonts** in `brand/fonts/`: Inter, Montserrat, Noto Sans Arabic and JetBrains
Mono, all SIL OFL. Without them, applications substitute other fonts and Arabic shaping or
spacing may change.

## Word — `editable/office/word/`
- `*_sample.docx`: populated examples, watermarked **SAMPLE — NOT FOR ISSUE**.
- `*_template.dotx`: real Word templates. Double-click one to start a new document; save it as
  `.docx`. `*_template.docx` is the same content for tools that cannot open `.dotx` (Google Docs).
- Placeholders are shaded light blue (`[Customer name]`, `[الاسم الكامل]`). Type over them.
- Checkboxes are Word content controls: click to tick.
- Tables are real Word tables. Add a row with **Tab** in the last cell. The header row repeats on
  every page.
- **Totals are not calculated by Word.** Enter them from your accounting or e-invoicing system,
  or use the formula printed under the totals box. The sample totals were computed by the
  generator in halalas.
- The company block is in the page header (**Insert → Header → Edit Header**). The watermark on
  sample files is a picture in the header; delete it there.
- Arabic paragraphs are right-to-left. Use the RTL/LTR paragraph buttons if you add new ones.

## PowerPoint — `editable/office/powerpoint/`
- `sales-presentation_<en|ar>_sample.pptx`: the full 12-slide deck. Text, shapes and tables are
  native; layouts come from the slide masters (**View → Slide Master**).
- `*_template.potx`: the same structure with placeholders. Open it to start a new deck.
- **Keynote:** there is no native `.key` file, because no Keynote tooling was available. To use
  Keynote, open the `.pptx` (**File → Open**), then check the fonts (install `brand/fonts` first)
  and right-to-left alignment on the Arabic deck. Save it as `.key`. Tables and text stay editable.
- **Google Slides:** **File → Import slides**. Inter, Montserrat and Noto Sans Arabic are in
  Google's font list. Recheck right alignment in the Arabic tables.

## Vector print and social — `editable/vector/`, `editable/social/`
- SVG masters have four layers: **Background**, **Artwork**, **Text (editable)**,
  **Guides — do not print** (locked).
- Text is live `<text>`. Edit it in Inkscape (**Text tool**) or Illustrator (**File → Open**,
  not Place). The logo is a nested group labelled *Logo — original artwork*. Do not ungroup or
  recolour it; to swap colourways, use the files in `brand/logo/`.
- Units: print masters are millimetres (1 SVG unit = 1 mm, bleed included); social and digital
  masters are pixels.
- Arabic text uses `direction="rtl"`. In Inkscape, set text direction right-to-left in the Text
  toolbar when adding new Arabic text.
- Export for print: hide the Guides layer, then save as PDF. The supplied `exports/pdf/print/`
  files were made that way.
- Social images (product screens) are embedded, so each SVG is a single portable file.
- **Figma:** drag an SVG onto the canvas. Text imports as editable text layers if the fonts are
  available in Figma; Arabic RTL may need re-checking, because Figma's SVG import has limited bidi
  support. Imported SVGs are **not native Figma components**; rebuild components in Figma if you
  need variants.
- **Canva:** upload the SVG (it becomes a graphic; text is not editable) or import the PPTX
  layouts in `editable/social/social-layouts_*.pptx`. Text in those stays editable in Canva.
  Upload the brand fonts to a Canva Brand Kit first. No native Canva template was created; that
  needs a Canva account.

## HTML — receipt, e-mail
- **Receipt** `editable/receipt/receipt-80mm_*.html`:
  - Edit the JSON block at the top: items, discount, VAT rate, printable width. Totals are
    recalculated when the page opens.
  - Change `print_width_mm` (72 / 64 / 48) to match your printer.
  - Print from the browser with margins **None** and scale **100%**.
- **Signatures** `editable/email/signatures/`:
  - Open the `.html` in a browser, select all, copy, and paste into your mail client's signature
    editor.
  - Re-point the logo `src` to a hosted HTTPS URL.
  - The `.txt` file is the plain-text fallback.
- **Newsletter** `editable/email/newsletter/`:
  - Table layout with inline styles. Paste the HTML into your e-mail tool's code editor and map
    `{{unsubscribe_url}}`, `{{preferences_url}}` and other merge tags.
  - Host the images and replace their `src`.
  - The `.txt` file is the plain-text part.
  - Nothing is sent, and there is no tracking.

## Motion — `editable/motion/`, `exports/lottie/`
- **Reels and shorts:**
  - Edit `reel.sample.en.json` (or `.ar`, `short.*`, `reel.template.json`): text, timings in
    seconds, media images, captions, CTA and end card.
  - Preview by opening `reel.html?config=reel.sample.en.js` in a browser and appending `&t=5` to
    see second 5.
  - Render with `python3 scripts/build.py --only motion`.
- **Lottie:**
  - `exports/lottie/*.json` are vector Lottie files. Test them in LottieFiles or use them with
    lottie-web or lottie-android/ios.
  - To change timing, edit `scripts/motion/lottie_logo.py` (frames at 30 fps) and rebuild.
- Add licensed music in your video editor; none is included.

## Regenerating everything from data

    cd brand-completion/scripts && npm install        # once: docx, pptxgenjs, lottie-web
    cd .. && python3 scripts/build.py                 # all modules (≈10 min, motion is the slow part)
    python3 scripts/build.py --only business office   # selected modules
    python3 scripts/printer_exports.py                # outlined + CMYK proof PDFs
    python3 scripts/qa.py                             # checks → QA_REPORT.md
    python3 scripts/package.py                        # index.html, DELIVERABLES.csv, ZIP

Requirements:
- Python 3.11 with pillow, numpy, cairosvg, pymupdf, pypdf, python-docx, python-pptx,
  uharfbuzz, fonttools, svgelements and imageio-ffmpeg
- Node 22 with Playwright/Chromium
- LibreOffice (Office → PDF), Inkscape (outlined PDFs), Ghostscript (CMYK proofs) and pandoc
  (guidelines)
- Real screenshots are captured with `node scripts/capture_screens.mjs` after `cd ../app && npx vite build`.
