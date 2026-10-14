"""Package: DELIVERABLES.csv, preview index (index.html + previews-index/ thumbnails), final ZIP.

    python3 scripts/package.py            # after scripts/build.py, printer_exports.py, qa.py
"""
from __future__ import annotations
import csv, glob, html, json, os, zipfile
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]

EXTRA = [
    ("Shared sample data (company, staff, hours, testimonials, results, documents, printer assumptions)", "data", "AR+EN", "—", "data/*.json; data/*.csv; data/README.md", "", "Complete"),
    ("Logo masters (original, unchanged) + checksums", "brand", "—", "SVG", "brand/logo/*.svg; brand/logo/SHA256SUMS.txt", "", "Complete — reused"),
    ("Brand fonts (OFL) with licences", "brand", "AR+EN", "TTF", "brand/fonts/*", "", "Complete"),
    ("Colour tokens (read from the product token file)", "brand", "—", "JSON", "brand/tokens.json", "", "Complete"),
    ("Product screenshots (real UI, demo data)", "brand", "AR+EN", "1440×900 @1.5x / 390×844 @3x", "brand/screenshots/*.png; brand/screenshots/MANIFEST.json", "", "Complete"),
    ("Printer handoff checklist", "handoff", "EN", "—", "handoff/PRINTER_HANDOFF.md", "", "Complete"),
    ("Platform specifications (checked 2026-10-02)", "handoff", "EN", "—", "handoff/PLATFORM_SPECS.md", "", "Complete — partly assumed"),
    ("Claims evidence", "handoff", "EN", "—", "handoff/CLAIMS_EVIDENCE.md", "", "Complete"),
    ("Outlined-text printer PDFs (sample print items)", "print", "AR+EN", "as masters", "scripts/printer_exports.py", "exports/outlined/*/*.pdf", "Complete — convenience copies"),
    ("CMYK soft proofs — Artifex CMYK SWOP profile", "print", "AR+EN", "as masters", "scripts/printer_exports.py", "exports/cmyk/*/*.pdf", "Proof only — not separations"),
    ("Keynote (.key) version of the deck", "presentation", "AR+EN", "—", "editable/office/powerpoint/*.pptx", "", "BLOCKED — no Keynote tooling; import PPTX (EDITING_GUIDE.md)"),
    ("Native Figma / Canva templates", "social", "—", "—", "editable/social/**/*.svg; editable/social/social-layouts_*.pptx", "", "BLOCKED — no tool/account access; SVG + PPTX with import instructions"),
    ("Licensed photography", "guidelines", "—", "—", "guidelines/BRAND_GUIDELINES.md (shot list); guidelines/figures/ph_*.svg", "", "BLOCKED — none supplied; labelled placeholders"),
]

SECTIONS = [("Business essentials — print", "business"), ("Office documents (Word)", "office"), ("Presentation", "presentation"),
            ("Workshop receipt", "receipt"), ("E-mail", "email"), ("Customer-facing", "customer"), ("Event (concepts)", "event"),
            ("Social posts", "social"), ("App Store / Google Play frames (pre-launch mockups)", "store"), ("WhatsApp catalogue", "whatsapp"),
            ("LinkedIn carousel", "linkedin"), ("Motion", "motion"), ("Guidelines", "guidelines")]

def thumbs():
    out = ROOT / "previews-index"; out.mkdir(exist_ok=True)
    made = {}
    for cat_dir in sorted((ROOT / "previews").iterdir()):
        if not cat_dir.is_dir(): continue
        for f in sorted(cat_dir.glob("*.png")):
            t = out / cat_dir.name / (f.stem + ".jpg"); t.parent.mkdir(exist_ok=True)
            if not t.exists() or t.stat().st_mtime < f.stat().st_mtime:
                im = Image.open(f).convert("RGB"); im.thumbnail((520, 520)); im.save(t, quality=82, optimize=True)
            made.setdefault(cat_dir.name, []).append(t)
    return made

def index(made, rows):
    def card(t):
        name = t.stem
        return f'<figure><a href="{html.escape(str(t.relative_to(ROOT)))}"><img loading="lazy" src="{html.escape(str(t.relative_to(ROOT)))}" alt=""></a><figcaption>{html.escape(name)}</figcaption></figure>'
    parts = []
    for title, key in SECTIONS:
        items = made.get(key, [])
        if key == "social":
            items = [t for t in items if "_sample" in t.stem] + [t for t in items if "_template" in t.stem and "square" in t.stem]
        if key == "office":
            items = [t for t in items if t.stem.endswith("_p1")]
        if key == "guidelines":
            items = items[:8]
        if not items: continue
        parts.append(f'<section><h2>{html.escape(title)} <small>{len(items)} previews</small></h2><div class="grid">{"".join(card(t) for t in items)}</div></section>')
    vids = sorted((ROOT / "exports/video").glob("*.mp4"))
    vid_html = "".join(f'<figure><video src="{v.relative_to(ROOT)}" controls muted preload="metadata" style="max-height:340px"></video><figcaption>{v.name}</figcaption></figure>' for v in vids)
    n_ok = sum(1 for r in rows if not r["status"].startswith("BLOCKED"))
    return f"""<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>SALIS AUTO brand-completion — preview index</title>
<style>
:root{{--navy:#0B1F3B;--blue:#0A5ED7;--bright:#0BB3FF;--orange:#F97316;--page:#F8FAFC;--border:#E2E8F0;--body:#2A2F3A;--muted:#64748B}}
body{{margin:0;font:15px/1.5 Inter,"Noto Sans Arabic",system-ui,sans-serif;color:var(--body);background:var(--page)}}
header{{background:var(--navy);color:#fff;padding:28px 24px}} header h1{{margin:0;font:800 26px Montserrat,Inter,sans-serif}}
header p{{margin:6px 0 0;color:#CBD5E1}} .warn{{background:#FFF4EC;border:1px solid var(--orange);color:#7C2D12;padding:10px 14px;border-radius:8px;margin:16px 24px}}
main{{padding:0 24px 40px;max-width:1500px;margin:0 auto}} h2{{font:700 19px Montserrat,Inter,sans-serif;color:var(--navy);border-bottom:2px solid var(--bright);padding-bottom:6px;margin-top:34px}}
h2 small{{font:500 13px Inter,sans-serif;color:var(--muted)}} .grid{{display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:14px}}
figure{{margin:0;background:#fff;border:1px solid var(--border);border-radius:10px;padding:8px}} figure img,figure video{{width:100%;display:block;border-radius:6px;background:#E6E9ED}}
figcaption{{font:12px/1.3 "JetBrains Mono",monospace;color:var(--muted);margin-top:6px;word-break:break-all}} a{{color:var(--blue)}}
nav a{{margin-right:14px}}
</style></head><body>
<header><h1>SALIS AUTO · سلس أوتو — brand-completion package</h1><p>Preview index · {len(rows)} deliverable rows ({n_ok} produced, {len(rows) - n_ok} documented blockers) · built 2026-10-02</p></header>
<div class="warn"><strong>Sample content.</strong> Company details, staff, testimonials and results are fictional placeholders. Replace before release — see REPLACE_BEFORE_RELEASE.md. Print pieces are proofs, not production-approved.</div>
<main><nav><a href="README.md">README</a><a href="DELIVERABLES.csv">DELIVERABLES.csv</a><a href="QA_REPORT.md">QA report</a><a href="EDITING_GUIDE.md">Editing guide</a><a href="ASSUMPTIONS.md">Assumptions</a><a href="handoff/PRINTER_HANDOFF.md">Printer handoff</a><a href="exports/pdf/guidelines/SALIS-AUTO_Brand-Guidelines.pdf">Guidelines PDF</a></nav>
{"".join(parts)}
<section><h2>Videos <small>{len(vids)} files</small></h2><div class="grid">{vid_html}</div></section>
</main></body></html>"""

def deliverables():
    rows = json.loads((ROOT / "qa" / "deliverables.json").read_text())
    for a, cat, lang, dims, src, exp, status in EXTRA:
        rows.append({"asset": a, "category": cat, "language": lang, "dimensions": dims, "editable_source": src, "exports": exp, "status": status, "notes": ""})
    for r in rows:   # existence check of every listed path (globs allowed)
        missing = []
        for field in ("editable_source", "exports"):
            for part in [x.strip() for x in (r.get(field) or "").split(";") if x.strip()]:
                part = part.split(" (")[0]
                if not glob.glob(str(ROOT / part), recursive=True):
                    missing.append(part)
        r["files_present"] = "yes" if not missing else "MISSING: " + ", ".join(missing[:3])
    with open(ROOT / "DELIVERABLES.csv", "w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, fieldnames=["asset", "category", "language", "dimensions", "editable_source", "exports", "status", "files_present", "notes"])
        w.writeheader(); w.writerows(rows)
    return rows

def zip_all():
    z = ROOT.parent / "brand-completion.zip"
    skip = ("scripts/node_modules", "__pycache__", ".render", "/qa/lottie_")
    with zipfile.ZipFile(z, "w", zipfile.ZIP_DEFLATED, compresslevel=6) as zf:
        for p in sorted(ROOT.rglob("*")):
            rp = str(p.relative_to(ROOT.parent))
            if p.is_dir() or any(s in "/" + rp for s in skip): continue
            zf.write(p, rp)
    return z

if __name__ == "__main__":
    rows = deliverables()
    made = thumbs()
    (ROOT / "index.html").write_text(index(made, rows), encoding="utf-8")
    missing = [r for r in rows if r["files_present"] != "yes"]
    print(f"DELIVERABLES.csv: {len(rows)} rows, {len(missing)} with missing files")
    for r in missing[:10]: print("  ", r["asset"], r["files_present"])
    z = zip_all(); print("zip", z, round(z.stat().st_size / 1e6, 1), "MB")
