"""Render the content bank's designs from its copy files.

    python3 marketing/content-bank/render_bank.py [tips] [carousels]

Inputs (copy/, written and claim-checked against brand-completion/handoff/CLAIMS_EVIDENCE.md)
  copy/tips.json        workshop tips, AR + EN
  copy/carousels.json   8-slide LinkedIn / Instagram carousels, AR + EN
Output
  designs/tips/<id>/            square 1080x1080 and story 1080x1920 per language (SVG layered, PNG)
  designs/carousels/<id>/<lang>/ eight 1080x1350 pages plus carousel.pdf (LinkedIn document post)
  designs/contact-sheet_*.jpg   review sheets

Built with the brand-package components (gen_social's frame, Post, header and footer), so fonts,
colours and logo match the rest of the social kit. Undated: nothing here names a launch day.
"""
import json, re, subprocess, sys
from pathlib import Path
from PIL import Image
HERE = Path(__file__).resolve().parent
BC = HERE.parents[1] / "brand-completion"
sys.path.insert(0, str(BC / "scripts"))
from lib.brand import Svg, colors, wrap               # noqa: E402
from gen_social import Post, frame, brand_header, footer  # noqa: E402

WEB = "salisauto.app"
OUT = HERE / "designs"

def tip(t, size, lang, offset=None):
    """One tip card. A dry run measures the block, the real run centres it between header and footer."""
    c = colors(); d = t[lang]
    s, top, bottom = frame(f"salis-auto_tip_{t['id']}_{size}_{lang}", size, lang, f"Workshop tip {t['id']} — {size} — {lang}")
    p = Post(s, lang, top, bottom)
    brand_header(s, p)
    if offset is None:
        end = tip(t, size, lang, offset=-1)
        return tip(t, size, lang, offset=max(0, ((bottom - 90) - end) * 0.5))
    if offset > 0: p.y += offset
    big = {"square": 60, "story": 76}[size]
    p.txt(d["kicker"], 30, "body", 700, c["orange"], gap=24)
    p.txt(d["title"], big, "display", 800, "#FFFFFF", gap=30, leading=1.22)
    p.txt(d["body"], 34 if size == "square" else 40, "body", 400, c["n300"], gap=34, leading=1.42)
    if d.get("tie"):
        p.txt(d["tie"], 30 if size == "square" else 34, "body", 700, c["bright"], gap=0, leading=1.35)
    if offset == -1: return p.y
    footer(s, p, WEB)
    path = OUT / "tips" / t["id"] / f"{s.name}.svg"; path.parent.mkdir(parents=True, exist_ok=True); s.save(path)
    return path

def slide(cid, lang, i, n, sl):
    c = colors(); ar = lang == "ar"
    kind = sl.get("kind", "point"); h, b = sl["title"], sl.get("body", "")
    dark = kind in ("cover", "cta", "status")
    s = Svg(f"salis-auto_carousel_{cid}_{lang}_p{i:02d}", 1080, 1350, unit="px", lang=lang, title=f"Carousel {cid} page {i}")
    s.rect(0, 0, 1080, 1350, c["navy"] if dark else c["white"], "background", ident="bg")
    if dark:
        s.add("background", f'<circle cx="{60 if ar else 1020}" cy="1270" r="450" fill="{c["blue"]}" opacity="0.18"/>')
    p = Post(s, lang, 90, 1260)
    brand_header(s, p, dark)
    s.text(1080 - p.x0(), 120, f"{i}/{n}", 26, "mono", 500, c["n300"] if dark else c["faint"], anchor="start" if ar else "end", ident="page-no", lang="en")
    fg = "#FFFFFF" if dark else c["navy"]
    hs, bs = (92 if kind == "cover" else 84), (48 if len(b) < 140 else 42)
    hh = len(wrap(h, 1080 - 2 * p.m, "ar" if ar else "display", 800, hs)) * hs * 1.18 + 40
    bh = len(wrap(b, 1080 - 2 * p.m, "ar" if ar else "body", 400, bs)) * bs * 1.45 if b else 0
    extra = 60 if sl.get("note") else 0
    p.y += max(0, ((1200 - p.y) - (hh + bh + extra)) / 2 - 30)
    if sl.get("kicker"):
        p.txt(sl["kicker"], 34, "body", 700, c["orange"], gap=20)
    p.txt(h, hs, "display", 800, fg, gap=40, leading=1.18)
    if b: p.txt(b, bs, "body", 400, c["n300"] if dark else c["body"], gap=36, leading=1.45)
    if sl.get("note"):
        p.txt(sl["note"], 32, "body", 700, c["bright"] if dark else c["blue"], gap=0, leading=1.35)
    s.text(p.x0(), 1300, WEB, 26, "body", 600, c["n300"] if dark else c["muted"], ident="web", anchor="end" if ar else "start", lang="en")
    s.rect(0, 1338, 1080, 12, c["orange"] if kind == "status" else c["blue"], ident="bar")
    path = OUT / "carousels" / cid / lang / f"{s.name}.svg"; path.parent.mkdir(parents=True, exist_ok=True); s.save(path)
    return path

def as_slide(d, lang, i, n):
    """copy/carousels.json slide text -> layout spec: first page is the cover, last the call to action.
    A leading stage number ("3 · Estimate") becomes the kicker, so Arabic bidi cannot reorder it."""
    body, _, note = d.get("body", "").partition("\n")
    title, kicker = d["title"], ""
    m = re.match(r"^([0-9\u0660-\u0669]+(?:[–-][0-9\u0660-\u0669]+)?)\s*·\s*(.+)$", title)
    if m: kicker, title = ("المرحلة " if lang == "ar" else "Stage ") + m.group(1), m.group(2)
    if lang == "ar":  # a dash between Arabic digits flips under bidi, and a dot can strand at a line end
        kicker, title = re.sub(r"\s*[–-]\s*", " إلى ", kicker), title.replace(" · ", "، ")
    return {"kind": "cover" if i == 0 else "cta" if i == n - 1 else "point", "kicker": kicker, "title": title, "body": body.strip(), "note": note.strip()}

def render(svgs):
    jobs = [{"svg": str(p), "png": str(p.with_suffix(".png"))} for p in svgs]
    jf = OUT / "_jobs.json"; jf.write_text(json.dumps(jobs))
    subprocess.run(["node", str(BC / "scripts/render.mjs"), str(jf)], check=True, cwd=BC); jf.unlink()
    return [p.with_suffix(".png") for p in svgs]

def sheet(pngs, name, cols=8, w=240):
    ims = [Image.open(p).convert("RGB") for p in pngs]
    hs = [int(w * im.height / im.width) for im in ims]
    rows = [list(range(k, min(k + cols, len(ims)))) for k in range(0, len(ims), cols)]
    H = sum(max(hs[i] for i in r) + 12 for r in rows)
    out = Image.new("RGB", (cols * (w + 12) + 12, H + 12), "#E9EDF2"); y = 12
    for r in rows:
        for k, i in enumerate(r): out.paste(ims[i].resize((w, hs[i])), (12 + k * (w + 12), y))
        y += max(hs[i] for i in r) + 12
    out.save(OUT / f"contact-sheet_{name}.jpg", quality=82)

def main(which):
    OUT.mkdir(exist_ok=True)
    if "tips" in which:
        tips = json.loads((HERE / "copy/tips.json").read_text())
        tips = tips.get("tips", tips) if isinstance(tips, dict) else tips
        svgs = [tip(t, size, lang) for t in tips for size in ("square", "story") for lang in ("ar", "en")]
        pngs = render(svgs)
        sheet([p for p in pngs if "_square_" in p.name], "tips-square")
        sheet([p for p in pngs if "_story_" in p.name], "tips-story", cols=12, w=160)
        print("tips:", len(pngs))
    if "carousels" in which:
        cars = json.loads((HERE / "copy/carousels.json").read_text())
        cars = cars.get("carousels", cars) if isinstance(cars, dict) else cars
        allp = []
        for car in cars:
            for lang in ("ar", "en"):
                slides = [as_slide(sl[lang], lang, i, len(car["slides"])) for i, sl in enumerate(car["slides"])]
                svgs = [slide(car["id"], lang, i + 1, len(slides), sl) for i, sl in enumerate(slides)]
                pngs = render(svgs); allp += pngs
                pages = [Image.open(f).convert("RGB") for f in pngs]
                pages[0].save(svgs[0].parent / "carousel.pdf", save_all=True, append_images=pages[1:], resolution=144)
        sheet(allp, "carousels")
        print("carousel pages:", len(allp))

if __name__ == "__main__":
    main(sys.argv[1:] or ["tips", "carousels"])
