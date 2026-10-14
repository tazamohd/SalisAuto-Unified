"""Word documents (docx sample, docx+dotx template, PDF) — business and workshop documents.

Totals are computed here in integer halalas (lib.brand.totals) and passed to docx-js as text;
Word does not recalculate them. Templates are converted to genuine .dotx packages by changing
the main part content type (what Word does on "Save as template").
"""
from __future__ import annotations
import json, os, shutil, subprocess, tempfile, zipfile
from pathlib import Path
import gen_office_assets
from lib.brand import totals, sar, colors, ROOT

HERE = Path(__file__).parent

def fmt(t):
    rows = [{**r, "unit": sar(r["gross"] // max(int(r["qty"]), 1)), "disc": sar(r["disc"]) if r["disc"] else "—", "net": sar(r["net"])} for r in t["rows"]]
    return {"rows": rows, **{k: sar(t[k]) for k in ("subtotal", "doc_discount", "taxable", "vat", "total")}}

def to_dotx(docx: Path, dotx: Path):
    with zipfile.ZipFile(docx) as zi, zipfile.ZipFile(dotx, "w", zipfile.ZIP_DEFLATED) as zo:
        for item in zi.infolist():
            b = zi.read(item.filename)
            if item.filename == "[Content_Types].xml":
                b = b.replace(b"wordprocessingml.document.main+xml", b"wordprocessingml.template.main+xml")
            zo.writestr(item, b)

CB_FIX = {
    b'<w:r><w:sym w:char="2610" w:font="MS Gothic"/></w:r>': "\u2610",
    b'<w:r><w:sym w:char="2612" w:font="MS Gothic"/></w:r>': "\u2612",
}
def fix_checkboxes(docx: Path):
    """Write checkbox glyphs the way Word does (MS Gothic text run), not as <w:sym>."""
    tmp = docx.with_suffix(".tmp")
    with zipfile.ZipFile(docx) as zi, zipfile.ZipFile(tmp, "w", zipfile.ZIP_DEFLATED) as zo:
        for item in zi.infolist():
            b = zi.read(item.filename)
            if item.filename.startswith("word/") and item.filename.endswith(".xml"):
                for k, ch in CB_FIX.items():
                    b = b.replace(k, ('<w:r><w:rPr><w:rFonts w:ascii="MS Gothic" w:eastAsia="MS Gothic" w:hAnsi="MS Gothic" w:hint="eastAsia"/></w:rPr><w:t>' + ch + '</w:t></w:r>').encode())
            zo.writestr(item, b)
    tmp.replace(docx)

def lo_pdf(files: list[Path], outdir: Path):
    """LibreOffice headless export. Runs from a plain working dir (LO refuses some temp paths)."""
    outdir.mkdir(parents=True, exist_ok=True)
    work = Path(tempfile.mkdtemp(prefix="lo-", dir="/root"))
    for f in files:
        shutil.copy(f, work / f.name)
    # Keep HOME: fontconfig finds the brand fonts (~/.fonts) through it. Isolate only the LO profile.
    subprocess.run(["soffice", f"-env:UserInstallation=file://{work}/profile", "--headless", "--norestore",
                    "--convert-to", "pdf", "--outdir", str(work)] + [f.name for f in files],
                   cwd=work, check=True, capture_output=True, timeout=900)
    for f in files:
        pdf = work / (f.stem + ".pdf")
        shutil.move(str(pdf), outdir / pdf.name)
    shutil.rmtree(work, ignore_errors=True)

def build(reg, data):
    gen_office_assets.build(reg, data)
    # render assets (damage diagrams, watermark) now: docx needs them
    jobs = reg.p("qa", "render-jobs-office-assets.json")
    jobs.write_text(json.dumps([j for j in reg.jobs if "office/assets" in j["svg"]]), encoding="utf-8")
    subprocess.run(["node", str(HERE / "render.mjs"), str(jobs)], check=True)
    reg.jobs = [j for j in reg.jobs if "office/assets" not in j["svg"]]

    co, d = data["company"], data["docs"]
    vat = co["currency"]["vat_rate"]
    inv = totals(d["lines"], vat)
    inv_long = totals(d["lines"] * 4, vat)
    quo_lines = [{"type": "labour", "desc_en": f'{s["name_en"]} — {s["desc_en"]} (fleet package, per vehicle)', "desc_ar": f'{s["name_ar"]} — {s["desc_ar"]} (باقة أسطول، لكل مركبة)',
                  "qty": q, "unit_price": p, "discount": "0.00"} for s, q, p in zip(co["services"], (12, 12, 6, 6), ("250.00", "180.00", "520.00", "310.00"))]
    quo = totals(quo_lines, vat, "300.00")
    c = colors()
    a = reg.p("editable", "office", "assets", "x").parent
    out = reg.p("editable", "office", "word", "x").parent
    payload = {
        "out": str(out), "company": co, "docs": d, "staff0": data["staff"][0],
        "tokens": {k: v.lstrip("#") for k, v in c.items()},
        "totals": {"invoice": fmt(inv), "invoice_long": fmt(inv_long), "quotation": fmt(quo)},
        "assets": {"logo": str(a / "logo_full-colour.png"), "watermark": str(a / "watermark_sample-not-for-issue.png"),
                   "damage_sample": str(a / "vehicle-damage-diagram_sample.png"), "damage_blank": str(a / "vehicle-damage-diagram_blank.png")},
    }
    pj = reg.p("qa", "office-payload.json"); pj.write_text(json.dumps(payload, ensure_ascii=False, indent=1), encoding="utf-8")
    # computed totals are recorded for the QA cross-check
    reg.p("qa", "computed-totals.json").write_text(json.dumps(payload["totals"], indent=1, ensure_ascii=False), encoding="utf-8")
    subprocess.run(["node", str(HERE / "office" / "docx_build.mjs"), str(pj)], check=True, cwd=HERE)
    written = [Path(p) for p in json.loads((out / ".written.json").read_text())]
    (out / ".written.json").unlink()
    for f in written:
        fix_checkboxes(f)
    pdf_dir = reg.p("exports", "pdf", "office", "x").parent
    lo_pdf(written, pdf_dir)
    meta = {
        "letterhead_en": ("Letterhead — English", "EN", "A4"), "letterhead_ar": ("Letterhead — Arabic", "AR", "A4"),
        "invoice": ("Invoice (layout template, not an e-invoicing system)", "AR+EN", "A4"),
        "invoice_long-multipage-test": ("Invoice — 32-line multi-page test", "AR+EN", "A4"),
        "quotation": ("Quotation (business)", "AR+EN", "A4"), "workshop-estimate": ("Workshop estimate (quotation master)", "AR+EN", "A4"),
        "job-card": ("Job card / work order", "AR+EN", "A4"), "vehicle-inspection-checklist": ("Vehicle inspection checklist", "AR+EN", "A4"),
        "delivery-handover-note": ("Delivery / handover note", "AR+EN", "A4"), "warranty-card": ("Warranty card (sample terms)", "AR+EN", "A5"),
        "customer-feedback-card": ("Customer feedback card", "AR+EN", "A5"),
    }
    for f in written:
        name, mode = f.stem.rsplit("_", 1)
        title, lang, size = meta[name]
        exports = [pdf_dir / f"{f.stem}.pdf"]
        src = [f]
        if mode == "template":
            dotx = f.with_suffix(".dotx"); to_dotx(f, dotx); src.append(dotx)
        cat = "workshop" if name in ("job-card", "vehicle-inspection-checklist", "delivery-handover-note", "warranty-card", "customer-feedback-card", "workshop-estimate") else "business"
        reg.row(asset=f"{title} — {'SAMPLE' if mode == 'sample' else 'blank template'}", category=f"office-{cat}", language=lang, dimensions=size,
                editable_source="; ".join(reg.rel(s) for s in src), exports=exports,
                status="Complete — sample (SAMPLE — NOT FOR ISSUE)" if mode == "sample" else "Complete — blank template",
                notes="Totals are pre-computed text; Word does not recalculate." if name in ("invoice", "quotation", "workshop-estimate", "job-card", "invoice_long-multipage-test") else "")
