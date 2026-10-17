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

WHO = {"independent-owner": ("لأصحاب الورش المستقلة", "For independent workshop owners"),
       "multi-branch": ("للورش متعددة الفروع", "For multi-branch workshops"),
       "service-advisor": ("لمستشاري الخدمة", "For service advisors"),
       "accountant": ("للمحاسبين", "For workshop accountants"),
       "fleet-manager": ("لمديري الأساطيل", "For fleet managers")}

def onepager(op, lang, k=None):
    """A4 sales sheet (794x1123 px = A4 at 96 dpi): vector PDF with live text, plus a PNG preview.
    Type scales with k; the largest k whose content clears the footer is used."""
    if k is None:
        for k in (1.0, 0.96, 0.92, 0.88, 0.84, 0.8, 0.76):
            if onepager(op, lang, -k) <= 1123 - 92: break
        return onepager(op, lang, k)
    dry = k < 0; k = abs(k)
    c = colors(); d = op[lang]; ar = lang == "ar"; W, H, m = 794, 1123, 56
    f = lambda v: v * k
    key = op["id"].replace("onepager-", "")
    s = Svg(f"salis-auto_one-pager_{key}_{lang}", W, H, unit="px", lang=lang, title=f"One-pager — {key} — {lang}")
    s.rect(0, 0, W, H, c["white"], "background", ident="bg")
    p = Post(s, lang, 44, H - 60, m=m)
    hw = W - 2 * m
    band = 44 + 92 + 30 + len(wrap(d["headline"], hw, "ar" if ar else "display", 800, f(42))) * f(42) * 1.2 + f(18) \
        + len(wrap(d["sub"], hw, "ar" if ar else "body", 400, f(19))) * f(19) * 1.5 + 44
    s.rect(0, 0, W, band, c["navy"], ident="band")
    s.defs.append(f'<clipPath id="band-{s.name}"><rect width="{W}" height="{band:.1f}"/></clipPath>')
    s.add("background", f'<circle cx="{60 if ar else W - 60}" cy="{band - 20:.0f}" r="210" fill="{c["blue"]}" opacity="0.25" clip-path="url(#band-{s.name})"/>')
    s.logo(W - m - 120 if ar else m, 40, 120, "reversed")
    s.text(m if ar else W - m, 68, WHO.get(key, ("", ""))[0 if ar else 1], 14, "body", 700, c["orange"], anchor="end", ident="persona")
    p.y = 44 + 92
    p.txt(d["headline"], f(42), "display", 800, "#FFFFFF", gap=f(18), leading=1.2)
    p.txt(d["sub"], f(19), "body", 400, c["n300"], gap=0, leading=1.5)
    p.y = band + f(44)
    p.txt("مألوف لك؟" if ar else "Sound familiar?", f(16), "body", 700, c["orange"], gap=f(14))
    for t in d["pains"]:
        p.txt("— " + t, f(18), "body", 500, c["navy"], gap=f(10), leading=1.4)
    p.y += f(34)
    p.txt("كيف يساعد سلس أوتو" if ar else "How SALIS AUTO helps", f(16), "body", 700, c["orange"], gap=f(16))
    cw, gap = (W - 2 * m - 20) / 2, 20
    for row in [d["how"][i:i + 2] for i in range(0, len(d["how"]), 2)]:
        ch = max(f(34) + f(21) * 1.25 * len(wrap(h["title"], cw - 40, "ar" if ar else "display", 800, f(21))) + f(12)
                 + f(17) * 1.5 * len(wrap(h["body"], cw - 40, "ar" if ar else "body", 400, f(17))) + f(26) for h in row)
        for i, h in enumerate(row):
            x = (W - m - cw - i * (cw + gap)) if ar else (m + i * (cw + gap))
            s.rect(x, p.y, cw, ch, c["page"], rx=12, stroke=c["border"], sw=1, ident="how-card")
            s.rect(x + cw - 4 if ar else x, p.y + 16, 4, 28, c["blue"], ident="how-mark")
            tx = x + cw - 20 if ar else x + 20
            th = s.text(tx, p.y + f(34) + f(21), h["title"], f(21), "display", 800, c["navy"], max_w=cw - 40, leading=1.25, ident="how-title")
            s.text(tx, p.y + f(34) + th + f(12) + f(17), h["body"], f(17), "body", 400, c["body"], max_w=cw - 40, leading=1.5, ident="how-body")
        p.y += ch + gap
    p.y += f(14)
    sh = f(22) + f(17) * 1.45 * len(wrap(d["status_line"], W - 2 * m - 44, "ar" if ar else "body", 600, f(17))) + f(16)
    s.rect(m, p.y, W - 2 * m, sh, "#FFF4EC", rx=10, ident="status")
    s.rect(W - m - 5 if ar else m, p.y, 5, sh, c["orange"], ident="status-bar")
    s.text(W - m - 22 if ar else m + 22, p.y + f(22) + f(15), d["status_line"], f(17), "body", 600, c["navy"], max_w=W - 2 * m - 44, leading=1.45, ident="status-text")
    p.y += sh + f(34)
    p.txt(d["cta"], f(22), "body", 700, c["blue"], gap=0, leading=1.35)
    if dry: return p.y
    s.line(m, H - 70, W - m, H - 70, c["border"], 1)
    s.text(p.x0(), H - 42, "salisauto.app  ·  info@salisauto.app", 13, "body", 600, c["muted"], anchor="end" if ar else "start", lang="en", ident="contact")
    if op.get("needs_tax_adviser_signoff"):
        s.add("guides", f'<text x="{W/2}" y="{H-14}" text-anchor="middle" font-family="Inter" font-size="11" fill="#FF00FF">HOLD: e-invoicing wording needs tax-adviser sign-off</text>')
    path = OUT / "one-pagers" / f"{s.name}.svg"; path.parent.mkdir(parents=True, exist_ok=True); s.save(path)
    return path

def render(svgs, pdf=False, scale=1):
    jobs = [{"svg": str(p), "png": str(p.with_suffix(".png")), "scale": scale, **({"pdf": str(p.with_suffix(".pdf"))} if pdf else {})} for p in svgs]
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
    if "one-pagers" in which:
        ops = json.loads((HERE / "copy/one-pagers.json").read_text())
        pngs = render([onepager(op, lang) for op in ops for lang in ("ar", "en")], pdf=True, scale=2)
        sheet(pngs, "one-pagers", cols=5, w=360)
        print("one-pagers:", len(pngs))

if __name__ == "__main__":
    main(sys.argv[1:] or ["tips", "carousels", "one-pagers"])
