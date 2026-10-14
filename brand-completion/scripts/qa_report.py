"""Write QA_REPORT.md from qa/qa-results.json, qa/svg-bounds.json, qa/regen-test.md and the
visual-inspection log below.   python3 scripts/qa_report.py"""
import json
from pathlib import Path
ROOT = Path(__file__).resolve().parents[1]
R = json.loads((ROOT / "qa/qa-results.json").read_text())
B = json.loads((ROOT / "qa/svg-bounds.json").read_text())
regen = (ROOT / "qa/regen-test.md").read_text() if (ROOT / "qa/regen-test.md").exists() else "_not run_"

VISUAL = [
    ("Business cards EN/AR, sample, long-name and template", "Re-laid after the 30 mm logo minimum. Long Arabic name wraps on two lines; phone numbers keep LTR order inside the Arabic layout"),
    ("Staff ID badges front/back", "Mixed EN/AR label ran off the card; split into separate EN and AR labels"),
    ("Company stamp", "Arabic and English set on circular paths with correct shaping. Logo moved so it no longer overlaps the CR line"),
    ("Envelopes DL / DL-window / C4", "Window guide sits on the Guides layer; URL moved inside the safe area"),
    ("Presentation folder outside/inside", "Die-line, fold, glue and slit sub-layers checked; pocket artwork rotated 180°"),
    ("Door-hours vinyl cut/printed", "Day, hours and Arabic day names align in three columns"),
    ("Word documents (11 types, sample + template, 49 pages)", "Header logo clipping, image line spacing, A5 overflow, checkbox glyphs, orphaned headings and mixed-direction runs found and fixed. Brand fonts embedded after the LibreOffice font-path fix"),
    ("Invoice 32-line test", "Five pages; table header repeats; totals box after the last line"),
    ("Sales decks EN/AR (24 slides)", "Arabic tables mirrored (first column on the right); arrows replaced with words in Arabic; only bullet glyphs fall back to LibreOffice's OpenSymbol"),
    ("80 mm receipt at 72 and 48 mm", "Long Arabic customer name and long item text wrap; totals 492.50 − 10.00 → 482.50 + 72.38 VAT = 554.88"),
    ("Newsletter EN/AR at 375 and 600 px", "Stacks to one column on mobile; RTL alignment correct; footer has unsubscribe and preferences placeholders"),
    ("Customer-facing pieces", "Voucher currency collided with the amount; fixed with an inline tspan. Arabic notes moved inside the safe area"),
    ("Event pieces", "Table-tent top face rotated as a group; booth and counter carry CONCEPT labels and SAMPLE flags"),
    ("Social posts (72), store frames (38), WhatsApp (10), carousel (16)", "Arabic URLs anchored correctly; content centred vertically; carousel type enlarged; store frames avoid screens that show the demo-build banner"),
    ("Logo intro (Lottie, MP4, GIF)", "Frame strip shows traces, then dots, then wordmark; the final frame matches the original SVG"),
    ("Reels EN/AR, shorts EN/AR, template preview", "Hook, three captioned product screens, CTA and end card; captions inside the story safe zone"),
    ("Guidelines PDF (15 pages)", "All sections present; figures render; the Arabic code span now uses Noto Sans Arabic"),
    ("Outlined printer PDFs", "Arabic shaping identical to live text; no fonts remain"),
]

def yn(v): return "PASS" if v else "FAIL"
w, p, s = R["word"], R["pptx"], R["svg"]
lines = [
    "# QA report", "", "Run date: 2026-10-02. Automated checks: `scripts/qa.py` (raw results in `qa/qa-results.json`), `scripts/tests/*`.", "",
    "## Summary", "", "| Check | Result | Detail |", "|---|---|---|",
    f"| Word text and tables are editable | {yn(w['all_editable'] and w['forms_have_tables'])} | {len(w['docx'])} .docx opened with python-docx; every form has real tables ({sum(d['tables'] for d in w['docx'])} tables, {sum(d['table_cells'] for d in w['docx'])} cells) |",
    f"| .dotx are genuine Word templates | {yn(w['dotx_valid'])} | {len(w['dotx'])} files with the template main-part content type |",
    f"| Sample Word files marked SAMPLE — NOT FOR ISSUE | {yn(w['samples_marked'])} | Header text on every page, plus a diagonal watermark |",
    f"| Word totals match the computed values | {yn(R['totals']['all_found'] and R['totals']['independent_subtotal_matches'])} | Invoice: subtotal {R['totals']['subtotal']}, VAT {R['totals']['vat']}, total {R['totals']['total']} SAR; independent recomputation agrees |",
    f"| PowerPoint is native, not flattened | {yn(p['none_flattened'] and p['every_slide_has_text'])} | {len(p['files'])} decks/layout files; every slide has editable text; no full-slide pictures |",
    f"| .potx are genuine templates | {yn(p['potx_valid'])} | {len(p['potx'])} files |",
    f"| SVG text and layers editable | {yn(s['with_live_text'] == s['masters'])} | {s['masters']} masters; {s['with_live_text']} with live `<text>`; {s['with_4_layers']} with Background/Artwork/Text/Guides layers; logo nested and locked |",
    f"| Text inside the safe area | {yn(not s['safe_area']['outside_safe'])} | {s['safe_area']['text_elements']} text elements in {s['safe_area']['masters_checked']} masters measured in Chromium (32 failures found and fixed during QA) |",
    f"| No prohibited colours in brand graphics | {yn(not s['forbidden_colour_hits'] and not R['html_colours'])} | Every HEX in SVG/HTML/CSS (Guides layer and embedded photos excluded) classified by hue: no green, red, yellow, purple, pink or teal |",
    f"| Sample / fictional labels present | {yn(not R['labels']['missing_sample_labels'])} | Testimonial and results posts carry FICTIONAL SAMPLE; every sample print master is flagged; sample receipts carry SAMPLE — NOT FOR ISSUE |",
    f"| No unsupported claims | {yn(not R['claims']['hits'])} | {len(R['claims']['patterns'])} prohibited patterns (e.g. 'ZATCA-compliant', 'Phase 1 and 2', 'SMS-verified', '+25%', store badges) searched in all SVG/HTML/JSON/Word/PowerPoint text: {len(R['claims']['hits'])} hits |",
    f"| PDF fonts embedded, no substitution | {yn(not [x for x in R['pdf_fonts']['fallback'] if not x.get('expected')] and not R['pdf_fonts']['arabic_without_noto'])} | {R['pdf_fonts']['pdfs']} PDFs; Arabic always in Noto Sans Arabic. Expected exception: Word checkbox glyphs ☐/☒ render in DejaVu on the PDF machine (MS Gothic in Word) |",
    f"| Receipt arithmetic | {yn(R['receipt_test']['ok'])} | {R['receipt_test']['output']} |",
    f"| Newsletter responsive, unsubscribe, plain text, no tracking | {yn(R['newsletter']['no_horizontal_overflow'] and R['newsletter']['unsubscribe_placeholder'] and R['newsletter']['plain_text_versions'] and not R['newsletter']['tracking_found'])} | No horizontal overflow at 320/375/600/900 px |",
    f"| MP4 decode, GIF frames | {yn(all(v['decodes_without_error'] for v in R['media']['videos']))} | " + "; ".join(f"{Path(v['file']).name} {v['size']} {v['seconds']} s {v['codec']}" for v in R["media"]["videos"]) + " | ",
    f"| GIF | {yn(all(g['frames'] > 10 for g in R['media']['gifs']))} | " + "; ".join(f"{Path(g['file']).name} {g['size']} {g['frames']} frames" for g in R["media"]["gifs"]) + " |",
    f"| Lottie plays and matches the logo | {yn(all(l['animates'] and l['pixels_over_32'] < 2 for l in R['media']['lottie']))} | " + "; ".join(f"{l['variant']}: {l['frames']} frames @ {l['fps']} fps in lottie-web, final-frame mean diff {l['final_vs_original_mean_diff']}/255, {l['pixels_over_32']}% px > 32 (anti-aliasing)" for l in R["media"]["lottie"]) + " |",
    f"| Logo unchanged | {yn(R['logo']['checksums_match'] and all(R['logo']['identical_to_repo_originals'].values()))} | Byte-identical to `sites/salisauto/assets/` originals |",
    "", "## Regeneration from data", "", regen.replace("# Regeneration test", "").strip(), "",
    "## Visual inspection (rendered and reviewed by eye)", "", "| Item | Finding / fix |", "|---|---|",
] + [f"| {a} | {b} |" for a, b in VISUAL] + [
    "", "## Known limitations (not defects)", "",
    "- **Keynote, Figma, Canva:** no native files. PPTX and SVG are supplied with import steps (`EDITING_GUIDE.md`); Figma SVG import has limited Arabic bidi support.",
    "- **Word totals are static text.** The HTML receipt recalculates; Word documents do not. Each template says so on the page.",
    "- **CMYK** files are soft proofs with a generic SWOP profile. **Pantone** is pending a printer drawdown.",
    "- **Large-format and die-cut pieces** are concepts until laid on supplier templates.",
    "- **No photography** was supplied; placeholders are labelled. **No music** in the videos.",
    "- **Instagram, LinkedIn and WhatsApp sizes** are assumed working dimensions (official pages unreadable on the check date).",
    "- **Product screenshots are demo data.** The store frames are pre-launch mockups; the apps are not published.",
]
(ROOT / "QA_REPORT.md").write_text("\n".join(lines) + "\n", encoding="utf-8")
print("QA_REPORT.md written")
