# SALIS AUTO · سلس أوتو — brand-completion package

The complete, editable brand and business-template package for **SALIS AUTO** (a **SALISCO**
product), built from the approved logo, the product's colour tokens and its typography. Built
2026-10-02.

**Start here:** open `index.html` (visual preview index), then read `REPLACE_BEFORE_RELEASE.md`.

> All company details, staff, testimonials and results are **fictional sample data**
> (`SAMPLE-CR-0000`, `example.com`, "FICTIONAL SAMPLE"). Transactional samples say
> **SAMPLE — NOT FOR ISSUE**. Print files are **proofs**, not production-approved.

## Layout

| Folder | Contents |
|---|---|
| `data/` | The single source of truth for every sample value (`README.md` explains each file) |
| `brand/` | Original logos (unchanged, checksummed), OFL fonts, colour tokens, real product screenshots (demo data), corrected press kit |
| `editable/office/` | Word `.docx` samples, `.dotx` + `.docx` blank templates, PowerPoint decks `.pptx` + `.potx` |
| `editable/vector/` | Layered SVG print masters: business, customer-facing, event (sample + template) |
| `editable/social/` | SVG posts, store frames, WhatsApp cards, LinkedIn carousel; PPTX layouts for Canva/Keynote/Slides |
| `editable/email/` | E-mail signatures and the responsive newsletter (`.html` + `.txt`) |
| `editable/receipt/` | 80 mm thermal receipt (`.html` + `receipt.css` + `receipt.js`, tested totals) |
| `editable/motion/` | Reel and short-video template (`reel.html` + JSON configs + media) |
| `exports/` | PDFs (`print/` candidates, `proof/` with guides, `office/`, `presentation/`, …), PNGs, video (MP4/GIF), Lottie, outlined PDFs, CMYK proofs |
| `previews/` | Full-size previews; `previews-index/` holds the thumbnails used by `index.html` |
| `guidelines/` | Brand guidelines `.md` + `.docx` (PDF in `exports/pdf/guidelines/`) and figure masters |
| `handoff/` | Printer handoff checklist, platform specs (checked 2026-10-02), claims evidence |
| `scripts/` | Generators, renderers, tests, QA and packaging |
| `qa/` | QA results, test outputs, contact sheets, regeneration test |

## Key documents

`DELIVERABLES.csv` · `ASSUMPTIONS.md` · `REPLACE_BEFORE_RELEASE.md` · `EDITING_GUIDE.md` ·
`QA_REPORT.md` · `INVENTORY.md`

## Rebuild

    cd scripts && npm install && cd ..
    python3 scripts/build.py && python3 scripts/printer_exports.py && python3 scripts/qa.py && python3 scripts/package.py

In git, `exports/`, `previews/` and `scripts/node_modules/` are not committed, because they are
regenerable. The ZIP contains everything.
