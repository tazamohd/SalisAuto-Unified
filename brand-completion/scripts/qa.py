"""Automated QA for the brand-completion package → qa/qa-results.json (QA_REPORT.md cites it).

    python3 scripts/qa.py
"""
from __future__ import annotations
import colorsys, glob, json, re, subprocess, zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
R: dict = {}

def rel(p): return str(Path(p).relative_to(ROOT))

# ---------------------------------------------------------------- Word
def word():
    from docx import Document
    out = []
    for f in sorted(glob.glob(str(ROOT / "editable/office/word/*.docx"))):
        d = Document(f)
        text = "\n".join(p.text for p in d.paragraphs) + "\n".join(c.text for t in d.tables for r in t.rows for c in r.cells)
        hdr = "\n".join(p.text for s in d.sections for p in s.header.paragraphs)
        sample = "_sample" in f
        out.append({"file": rel(f), "paragraphs": len(d.paragraphs), "tables": len(d.tables),
                    "table_cells": sum(len(r.cells) for t in d.tables for r in t.rows),
                    "sample_marker_in_header": ("SAMPLE — NOT FOR ISSUE" in hdr) if sample else None,
                    "placeholders": len(re.findall(r"\[[^\]]{3,}\]", text)) if not sample else None})
    dotx = []
    for f in sorted(glob.glob(str(ROOT / "editable/office/word/*.dotx"))):
        ct = zipfile.ZipFile(f).read("[Content_Types].xml").decode()
        dotx.append({"file": rel(f), "template_content_type": "wordprocessingml.template.main+xml" in ct})
    R["word"] = {"docx": out, "dotx": dotx,
                 "all_editable": all(o["paragraphs"] > 5 for o in out),
                 "forms_have_tables": all(o["tables"] > 0 for o in out if "letterhead" not in o["file"]),
                 "samples_marked": all(o["sample_marker_in_header"] for o in out if o["sample_marker_in_header"] is not None),
                 "dotx_valid": all(x["template_content_type"] for x in dotx)}

def totals_in_word():
    from docx import Document
    tot = json.loads((ROOT / "qa/computed-totals.json").read_text())
    checks = []
    for doc, key in (("invoice_sample.docx", "invoice"), ("invoice_long-multipage-test_sample.docx", "invoice_long"),
                     ("quotation_sample.docx", "quotation"), ("workshop-estimate_sample.docx", "invoice"), ("job-card_sample.docx", "invoice")):
        d = Document(ROOT / "editable/office/word" / doc)
        cells = " ".join(c.text for t in d.tables for r in t.rows for c in r.cells for t in [t] if True)
        def alltext(tables):
            s = []
            for t in tables:
                for r in t.rows:
                    for c in r.cells:
                        s.append(c.text); s.append(alltext(c.tables))
            return " ".join(s)
        txt = alltext(d.tables)
        exp = tot[key]
        found = {k: (exp[k] in txt) for k in ("subtotal", "vat", "total")}
        checks.append({"doc": doc, "expected": {k: exp[k] for k in ("subtotal", "vat", "total")}, "found": found})
    # independent recomputation of the invoice from the source data
    import sys; sys.path.insert(0, str(ROOT / "scripts"))
    from lib.brand import load_data, totals, sar
    d = load_data(); t = totals(d["docs"]["lines"], d["company"]["currency"]["vat_rate"])
    manual = sum(round(float(l["unit_price"]) * 100) * l["qty"] - round(float(l["discount"]) * 100) for l in d["docs"]["lines"])
    R["totals"] = {"word": checks, "all_found": all(all(c["found"].values()) for c in checks),
                   "independent_subtotal_matches": manual == t["subtotal"], "subtotal": sar(t["subtotal"]), "vat": sar(t["vat"]), "total": sar(t["total"])}

# ---------------------------------------------------------------- PowerPoint
def pptx():
    from pptx import Presentation
    from pptx.util import Emu
    out = []
    for f in sorted(glob.glob(str(ROOT / "editable/office/powerpoint/*.pptx")) + glob.glob(str(ROOT / "editable/social/*.pptx"))):
        p = Presentation(f); W, H = p.slide_width, p.slide_height
        slides = []
        for s in p.slides:
            texts = sum(1 for sh in s.shapes if sh.has_text_frame and sh.text_frame.text.strip())
            tables = sum(1 for sh in s.shapes if sh.has_table)
            full_pics = sum(1 for sh in s.shapes if sh.shape_type == 13 and sh.width >= W * 0.95 and sh.height >= H * 0.95)
            slides.append({"text_boxes": texts, "tables": tables, "full_slide_pictures": full_pics})
        out.append({"file": rel(f), "slides": len(slides), "masters_layouts": sum(len(m.slide_layouts) for m in p.slide_masters),
                    "min_text_boxes": min(s["text_boxes"] for s in slides), "tables": sum(s["tables"] for s in slides),
                    "flattened_slides": sum(1 for s in slides if s["full_slide_pictures"] and s["text_boxes"] == 0)})
    potx = [{"file": rel(f), "template_content_type": "presentationml.template.main+xml" in zipfile.ZipFile(f).read("[Content_Types].xml").decode()}
            for f in sorted(glob.glob(str(ROOT / "editable/office/powerpoint/*.potx")))]
    R["pptx"] = {"files": out, "potx": potx, "none_flattened": all(o["flattened_slides"] == 0 for o in out),
                 "every_slide_has_text": all(o["min_text_boxes"] > 0 for o in out), "potx_valid": all(x["template_content_type"] for x in potx)}

# ---------------------------------------------------------------- SVG
FORBIDDEN = {"green": (75, 165), "teal": (165, 195), "purple": (260, 295), "pink": (295, 340), "yellow": (48, 75)}
def classify(hexc):
    r, g, b = (int(hexc[i:i + 2], 16) / 255 for i in (1, 3, 5))
    h, l, s = colorsys.rgb_to_hls(r, g, b); h *= 360
    if s < 0.25 or l < 0.12 or l > 0.92:
        return None
    if h < 12 or h >= 340:
        return "red"
    for name, (a, b2) in FORBIDDEN.items():
        if a <= h < b2:
            return name
    return None

def svg():
    files = sorted(glob.glob(str(ROOT / "editable/**/*.svg"), recursive=True) + glob.glob(str(ROOT / "guidelines/figures/*.svg")))
    bad, stats = [], []
    for f in files:
        s = Path(f).read_text(encoding="utf-8")
        body = re.sub(r'<g id="layer-guides".*?</g>\n</svg>', "</svg>", s, flags=re.S)
        body = re.sub(r'href="data:image/[^"]+"', "", body)
        cols = set(c.upper() for c in re.findall(r"#[0-9A-Fa-f]{6}\b", body))
        hits = {c: classify(c) for c in cols if classify(c)}
        if hits and "fig_misuse" not in f:
            bad.append({"file": rel(f), "colours": hits})
        stats.append({"file": rel(f), "text": len(re.findall(r"<text\b", s)), "layers": len(re.findall(r'inkscape:groupmode="layer"', s)),
                      "logo_locked": ('Logo — original artwork' in s) or "logo" not in s.lower()})
    editable = [x for x in stats if "/editable/" in "/" + x["file"]]
    R["svg"] = {"masters": len(editable), "with_live_text": sum(1 for x in editable if x["text"] > 0),
                "with_4_layers": sum(1 for x in editable if x["layers"] >= 4), "forbidden_colour_hits": bad}
    b = json.loads((ROOT / "qa/svg-bounds.json").read_text())
    R["svg"]["safe_area"] = {"masters_checked": len(b), "text_elements": sum(x["texts"] for x in b),
                             "outside_safe": [x["svg"] for x in b if x["outside_safe"]]}

def html_colours():
    bad = []
    for f in glob.glob(str(ROOT / "editable/**/*.html"), recursive=True) + glob.glob(str(ROOT / "editable/**/*.css"), recursive=True):
        s = Path(f).read_text(encoding="utf-8")
        hits = {c: classify(c) for c in set(re.findall(r"#[0-9A-Fa-f]{6}\b", s)) if classify(c)}
        if hits: bad.append({"file": rel(f), "colours": hits})
    R["html_colours"] = bad

# ---------------------------------------------------------------- sample labels and claims
def labels_and_claims():
    miss = []
    for f in glob.glob(str(ROOT / "editable/social/posts/*/post_testimonial_*_sample.svg")) + glob.glob(str(ROOT / "editable/social/posts/*/post_results_*.svg")):
        s = Path(f).read_text(encoding="utf-8")
        if "FICTIONAL SAMPLE" not in s and "نموذج خيالي" not in s:
            miss.append(rel(f))
    for f in glob.glob(str(ROOT / "editable/vector/**/*_sample*.svg"), recursive=True):
        s = Path(f).read_text(encoding="utf-8")
        if "SAMPLE" not in s:
            miss.append(rel(f))
    for f in glob.glob(str(ROOT / "editable/receipt/*sample*.html")):
        if "SAMPLE — NOT FOR ISSUE" not in Path(f).read_text(encoding="utf-8"):
            miss.append(rel(f))
    patterns = [r"ZATCA[- ]compliant(?! e-invoicing system)", r"Phase 1 and 2", r"SMS[- ]verified", r"\b9[17]% faster", r"\+25%", r"certified",
                r"official partner", r"trusted by", r"Download on the App Store", r"Get it on Google Play", r"available (now )?on the App Store",
                r"متوافق(ة)? مع الهيئة من اليوم", r"المرحلتان الأولى والثانية", r"موثّق برسالة نصية"]
    exempt_files = ("CLAIMS_EVIDENCE.md", "press-kit_corrected", "REPLACE_BEFORE_RELEASE.md", "INVENTORY.md", "QA_REPORT.md", "ASSUMPTIONS.md")
    hits = []
    for f in glob.glob(str(ROOT / "editable/**/*"), recursive=True) + glob.glob(str(ROOT / "guidelines/*.md")) + glob.glob(str(ROOT / "*.md")) + glob.glob(str(ROOT / "editable/motion/*.json")):
        if not f.endswith((".svg", ".html", ".txt", ".json", ".md", ".js")) or any(e in f for e in exempt_files):
            continue
        s = Path(f).read_text(encoding="utf-8", errors="ignore")
        s = re.sub(r'href="data:image/[^"]+"', "", s)
        for p in patterns:
            for m in re.finditer(p, s, re.I):
                ctx = s[max(0, m.start() - 60): m.end() + 40].replace("\n", " ")
                hits.append({"file": rel(f), "pattern": p, "context": ctx})
    # Office binaries: extract text
    from docx import Document
    from pptx import Presentation
    for f in glob.glob(str(ROOT / "editable/office/word/*.docx")):
        d = Document(f); s = "\n".join(p.text for p in d.paragraphs) + " ".join(c.text for t in d.tables for r in t.rows for c in r.cells)
        for p in patterns:
            for m in re.finditer(p, s, re.I):
                hits.append({"file": rel(f), "pattern": p, "context": s[max(0, m.start() - 60): m.end() + 40]})
    for f in glob.glob(str(ROOT / "editable/office/powerpoint/*.pptx")) + glob.glob(str(ROOT / "editable/social/*.pptx")):
        s = " ".join(sh.text_frame.text for sl in Presentation(f).slides for sh in sl.shapes if sh.has_text_frame)
        for p in patterns:
            for m in re.finditer(p, s, re.I):
                hits.append({"file": rel(f), "pattern": p, "context": s[max(0, m.start() - 60): m.end() + 40]})
    R["labels"] = {"missing_sample_labels": miss}
    R["claims"] = {"patterns": patterns, "hits": hits}

# ---------------------------------------------------------------- PDFs: fonts
def pdf_fonts():
    import pymupdf
    subs, arabic_missing, n = [], [], 0
    for f in sorted(glob.glob(str(ROOT / "exports/pdf/**/*.pdf"), recursive=True)):
        n += 1
        d = pymupdf.open(f); fonts = set()
        for p in d:
            fonts |= {x[3].split("+")[-1] for x in p.get_fonts()}
        sub = [x for x in fonts if re.search(r"DejaVu|FreeSans|FreeSerif|Liberation|Arial|Times|Helvetica|Carlito|Caladea", x)]
        if sub:
            chars = set()
            for p in d:
                for b in p.get_text("dict")["blocks"]:
                    for l in b.get("lines", []):
                        for sp in l["spans"]:
                            if any(k in sp["font"] for k in sub): chars |= set(sp["text"])
            expected = chars <= {"\u2610", "\u2612", " "}
            subs.append({"file": rel(f), "fallback_fonts": sorted(sub), "glyphs": "".join(sorted(chars))[:40],
                         "expected": expected, "note": "Word checkbox glyphs (MS Gothic in Word; DejaVu on the PDF machine)" if expected else ""})
        txt = "".join(p.get_text() for p in d)
        if re.search(r"[؀-ۿ]", txt) and not any("NotoSansArabic" in x for x in fonts):
            arabic_missing.append(rel(f))
    R["pdf_fonts"] = {"pdfs": n, "fallback": subs, "arabic_without_noto": arabic_missing}

# ---------------------------------------------------------------- media
def media():
    import imageio_ffmpeg
    from PIL import Image
    ff = imageio_ffmpeg.get_ffmpeg_exe()
    vids = []
    for f in sorted(glob.glob(str(ROOT / "exports/video/*.mp4"))):
        r = subprocess.run([ff, "-v", "error", "-i", f, "-f", "null", "-"], capture_output=True, text=True)   # full decode
        info = subprocess.run([ff, "-i", f], capture_output=True, text=True).stderr
        dur = re.search(r"Duration: (\d+):(\d+):([\d.]+)", info); res = re.search(r"Video: (\w+).*?, (\d{3,4})x(\d{3,4})", info)
        vids.append({"file": rel(f), "decodes_without_error": r.returncode == 0 and not r.stderr.strip(), "codec": res.group(1) if res else None,
                     "size": f"{res.group(2)}x{res.group(3)}" if res else None,
                     "seconds": round(int(dur.group(1)) * 3600 + int(dur.group(2)) * 60 + float(dur.group(3)), 2) if dur else None,
                     "audio": "Audio:" in info})
    gifs = []
    for f in sorted(glob.glob(str(ROOT / "exports/video/*.gif"))):
        im = Image.open(f); gifs.append({"file": rel(f), "frames": im.n_frames, "size": f"{im.width}x{im.height}", "loop": im.info.get("loop")})
    lt = json.loads((ROOT / "qa/lottie-test.json").read_text())
    import numpy as np
    lot = []
    for r in lt:
        a = np.asarray(Image.open(r["final"]).convert("RGB"), float); b = np.asarray(Image.open(r["reference"]).convert("RGB"), float)
        f0 = np.asarray(Image.open(r["first"]).convert("RGB"), float); dd = np.abs(a - b).max(axis=2)
        lot.append({"variant": r["variant"], "frames": r["totalFrames"], "fps": r["frameRate"], "final_vs_original_mean_diff": round(float(dd.mean()), 3),
                    "pixels_over_32": round(float((dd > 32).mean() * 100), 3), "animates": float(np.abs(f0 - a).mean()) > 5})
    R["media"] = {"videos": vids, "gifs": gifs, "lottie": lot}

def receipt_test():
    r = subprocess.run(["node", str(ROOT / "scripts/tests/receipt.test.mjs")], capture_output=True, text=True)
    R["receipt_test"] = {"ok": r.returncode == 0, "output": (r.stdout + r.stderr).strip()}

def newsletter_responsive():
    js = r"""
const { createRequire } = require("module"); const r = createRequire(process.env.PLAYWRIGHT_MODULES || "/opt/node22/lib/node_modules/");
const { chromium } = r("playwright"); const fs = require("fs");
(async () => { const b = await chromium.launch(); const out = [];
  for (const f of JSON.parse(process.argv[1])) for (const w of [320, 375, 600, 900]) {
    const p = await b.newPage({ viewport: { width: w, height: 800 } }); await p.goto("file://" + f);
    const sw = await p.evaluate(() => document.documentElement.scrollWidth); out.push({ f, w, scrollWidth: sw, overflow: sw > w + 1 }); await p.close(); }
  await b.close(); console.log(JSON.stringify(out)); })();
"""
    files = sorted(glob.glob(str(ROOT / "editable/email/newsletter/*.html")))
    r = subprocess.run(["node", "-e", js, json.dumps(files)], capture_output=True, text=True)
    res = json.loads(r.stdout.strip().splitlines()[-1])
    for x in res: x["f"] = rel(x["f"])
    R["newsletter"] = {"checks": res, "no_horizontal_overflow": not any(x["overflow"] for x in res),
                       "unsubscribe_placeholder": all("{{unsubscribe_url}}" in Path(f).read_text() for f in files),
                       "plain_text_versions": all(Path(f).with_suffix(".txt").exists() for f in files),
                       "tracking_found": any(re.search(r"utm_|pixel|track", Path(f).read_text(), re.I) for f in files)}

def logo_integrity():
    import hashlib
    sums = dict(reversed(l.split()) for l in (ROOT / "brand/logo/SHA256SUMS.txt").read_text().splitlines())
    ok = {n: hashlib.sha256((ROOT / "brand/logo" / n).read_bytes()).hexdigest() == h for n, h in sums.items()}
    repo = {"salis-auto_logo_full-colour.svg": ROOT.parent / "sites/salisauto/assets/logo-full-colour.svg",
            "salis-auto_logo_reversed-white.svg": ROOT.parent / "sites/salisauto/assets/logo-reversed-white.svg"}
    same = {k: (ROOT / "brand/logo" / k).read_bytes() == v.read_bytes() for k, v in repo.items() if v.exists()}
    R["logo"] = {"checksums_match": all(ok.values()), "identical_to_repo_originals": same}

if __name__ == "__main__":
    for fn in (word, totals_in_word, pptx, svg, html_colours, labels_and_claims, pdf_fonts, media, receipt_test, newsletter_responsive, logo_integrity):
        try:
            fn(); print("ok", fn.__name__)
        except Exception as e:
            R[fn.__name__ + "_error"] = repr(e); print("ERR", fn.__name__, e)
    (ROOT / "qa/qa-results.json").write_text(json.dumps(R, indent=1, ensure_ascii=False), encoding="utf-8")
    s = R
    print(json.dumps({k: v for k, v in {
        "word_editable": s.get("word", {}).get("all_editable"), "dotx_valid": s.get("word", {}).get("dotx_valid"), "samples_marked": s.get("word", {}).get("samples_marked"),
        "totals_found": s.get("totals", {}).get("all_found"), "pptx_not_flattened": s.get("pptx", {}).get("none_flattened"), "potx_valid": s.get("pptx", {}).get("potx_valid"),
        "svg_masters": s.get("svg", {}).get("masters"), "svg_live_text": s.get("svg", {}).get("with_live_text"), "forbidden_colours": len(s.get("svg", {}).get("forbidden_colour_hits", [])),
        "html_forbidden": len(s.get("html_colours", [])), "missing_labels": len(s.get("labels", {}).get("missing_sample_labels", [])),
        "claim_hits": len(s.get("claims", {}).get("hits", [])), "pdfs": s.get("pdf_fonts", {}).get("pdfs"), "pdf_fallbacks_unexpected": len([x for x in s.get("pdf_fonts", {}).get("fallback", []) if not x.get("expected")]),
        "arabic_without_noto": len(s.get("pdf_fonts", {}).get("arabic_without_noto", [])), "receipt_test": s.get("receipt_test", {}).get("ok"),
        "newsletter_ok": s.get("newsletter", {}).get("no_horizontal_overflow"), "logo_ok": s.get("logo", {}).get("checksums_match")}.items()}, indent=1))
