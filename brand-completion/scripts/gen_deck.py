"""Sales presentation (EN/AR) as editable PPTX + POTX template + PDF export."""
from __future__ import annotations
import json, subprocess, zipfile
from pathlib import Path
from lib.brand import ROOT, colors
from gen_office import lo_pdf
import gen_office_assets

HERE = Path(__file__).parent

def to_potx(pptx: Path, potx: Path):
    with zipfile.ZipFile(pptx) as zi, zipfile.ZipFile(potx, "w", zipfile.ZIP_DEFLATED) as zo:
        for item in zi.infolist():
            b = zi.read(item.filename)
            if item.filename == "[Content_Types].xml":
                b = b.replace(b"presentationml.presentation.main+xml", b"presentationml.template.main+xml")
            zo.writestr(item, b)

def fix_fonts(pptx: Path):
    """Latin/East-Asian runs use Inter; complex script (Arabic) uses Noto Sans Arabic."""
    tmp = pptx.with_suffix(".tmp")
    with zipfile.ZipFile(pptx) as zi, zipfile.ZipFile(tmp, "w", zipfile.ZIP_DEFLATED) as zo:
        for item in zi.infolist():
            b = zi.read(item.filename)
            if item.filename.startswith("ppt/") and item.filename.endswith(".xml"):
                b = (b.replace(b'<a:latin typeface="Noto Sans Arabic"', b'<a:latin typeface="Inter"')
                      .replace(b'<a:ea typeface="Noto Sans Arabic"', b'<a:ea typeface="Inter"')
                      .replace(b'<a:cs typeface="Inter"', b'<a:cs typeface="Noto Sans Arabic"')
                      .replace(b'<a:cs typeface="Montserrat"', b'<a:cs typeface="Noto Sans Arabic"'))
            zo.writestr(item, b)
    tmp.replace(pptx)

def build(reg, data):
    a = reg.p("editable", "office", "assets", "x").parent
    if not (a / "logo_full-colour.png").exists():
        gen_office_assets.logo_png("full-colour", a / "logo_full-colour.png")
        gen_office_assets.logo_png("reversed", a / "logo_reversed-white.png")
    sh = ROOT / "brand" / "screenshots"
    shots = {l: {"dashboard": str(sh / f"dashboard_{l}_desktop.png"), "jobcards": str(sh / f"job-cards_{l}_desktop.png"),
                 "customer": str(sh / f"customer-app-home_{l}_mobile.png"), "approval": str(sh / f"customer-approval_{l}_mobile.png")} for l in ("en", "ar")}
    out = reg.p("editable", "office", "powerpoint", "x").parent
    payload = {"out": str(out), "tokens": {k: v.lstrip("#") for k, v in colors().items()}, "logo": str(a / "logo_full-colour.png"),
               "logo_rev": str(a / "logo_reversed-white.png"), "shots": shots, "company": data["company"],
               "results": data["results"], "testimonials": data["testimonials"]}
    pj = reg.p("qa", "deck-payload.json"); pj.write_text(json.dumps(payload, ensure_ascii=False, indent=1), encoding="utf-8")
    subprocess.run(["node", str(HERE / "office" / "deck_build.mjs"), str(pj)], check=True, cwd=HERE)
    files = sorted(out.glob("sales-presentation_*.pptx"))
    for f in files:
        fix_fonts(f)
    pdf_dir = reg.p("exports", "pdf", "presentation", "x").parent
    lo_pdf(files, pdf_dir)
    for f in files:
        _, lang, mode = f.stem.split("_")
        src = [f]
        if mode == "template":
            potx = f.with_suffix(".potx"); to_potx(f, potx); src.append(potx)
        reg.row(asset=f"Sales/company presentation — {lang.upper()} — {'SAMPLE' if mode == 'sample' else 'template'}", category="presentation",
                language=lang.upper(), dimensions="16:9 (13.33×7.5 in), 12 slides", editable_source="; ".join(reg.rel(s) for s in src),
                exports=[pdf_dir / f"{f.stem}.pdf"], status="Complete — sample" if mode == "sample" else "Complete — template (.potx)",
                notes="Native text, shapes, tables and masters. Keynote: no native .key produced (no Keynote tooling) — import the PPTX, see EDITING_GUIDE.md.")
