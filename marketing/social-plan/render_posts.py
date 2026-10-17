"""Render the daily posts' designs from posts/month-NN.json.

    python3 marketing/social-plan/render_posts.py [month numbers...]     # default: every month file

For every morning/night post with a `design`, writes square 1080x1080 and story 1080x1920 PNGs in AR and EN to
posts/designs/month-NN/<post id>_<size>_<lang>.png, plus a contact sheet per month. Each stream template has
its own badge and colourway so followers recognise the post type at a glance (CONTENT_SYSTEM.md §1).
SVG masters are written to a scratch folder and not kept; rerun the script to regenerate.
"""
import json, re, shutil, subprocess, sys, tempfile
from pathlib import Path
from PIL import Image
HERE = Path(__file__).resolve().parent
BC = HERE.parents[1] / "brand-completion"
sys.path.insert(0, str(BC / "scripts"))
from lib.brand import Svg, colors, logo_h, wrap, measure  # noqa: E402
from gen_social import Post  # noqa: E402

WEB = "salisauto.app"
SIGN = {"ar": "خلّ ورشتك سلسة", "en": "Run your workshop smoothly"}

def T():
    c = colors()
    navy, white, page, blue, bright, orange = c["navy"], c["white"], c["page"], c["blue"], c["bright"], c["orange"]
    # template -> (badge AR, badge EN, background, badge colour, title colour, body colour, glyph)
    return {
        "awareness":   ("سلس أوتو", "SALIS AUTO", navy, bright, white, c["n300"], ""),
        "feature":     ("ميزة", "Feature", white, blue, navy, c["body"], ""),
        "tip":         ("نصيحة للورشة", "Workshop tip", navy, orange, white, c["n300"], ""),
        "news":        ("خبر الأسبوع", "Industry news", white, orange, navy, c["body"], ""),
        "brand":       ("للورش", "Heads-up", page, blue, navy, c["body"], ""),
        "version":     ("إصدار جديد", "New version", navy, bright, white, c["n300"], ""),
        "update":      ("تحديث", "Update", white, blue, navy, c["body"], ""),
        "coming-soon": ("قريباً", "Coming soon", navy, orange, white, c["n300"], ""),
        "question":    ("سؤال", "Question", blue, white, white, "#E6EEFB", "؟"),
        "poll":        ("صوّت", "Poll", blue, white, white, "#E6EEFB", "؟"),
        "quiz":        ("خمّن العطل", "Guess the fault", navy, orange, white, c["n300"], "؟"),
        "challenge":   ("خمّن العطل", "Guess the fault", navy, orange, white, c["n300"], "؟"),
        "answer":      ("الجواب", "The answer", white, orange, navy, c["body"], ""),
        "competition": ("مسابقة", "Competition", orange, navy, white, "#FFF4EC", ""),
        "greeting":    ("", "", navy, bright, white, c["n300"], ""),
    }

def pill(s, p, text, col, dark_bg):
    role = "ar" if p.ar else "body"
    w = measure(text, role, 800, 28) + 48
    x = s.w - p.m - w if p.ar else p.m
    s.rect(x, p.y, w, 54, col, rx=27, ident="badge")
    s.text(x + w / 2, p.y + 37, text, 28, role, 800, "#FFFFFF" if col != "#FFFFFF" else colors()["blue"], anchor="middle", ident="badge-text")
    p.y += 54 + 34

def card(pid, tpl, size, lang, d, hold=False):
    c = colors(); ar = lang == "ar"
    bar, ben, bg, bc, tc, bodyc, glyph = T().get(tpl, T()["awareness"])
    W, H = 1080, (1080 if size == "square" else 1920)
    top, bottom = (84, H - 84) if size == "square" else (250, H - 250)
    s = Svg(f"{pid}_{size}_{lang}", W, H, unit="px", lang=lang, title=f"{pid} {tpl} {size} {lang}")
    s.rect(0, 0, W, H, bg, "background", ident="bg")
    dark = bg in (c["navy"], c["blue"], c["orange"])
    if dark:
        s.add("background", f'<circle cx="{60 if ar else W - 60}" cy="{H - 60}" r="{W * 0.42:.0f}" fill="#FFFFFF" opacity="0.06"/>')
    else:
        s.rect(0, 0, 14, H, bc, ident="edge") if not ar else s.rect(W - 14, 0, 14, H, bc, ident="edge")
    if tpl == "coming-soon":
        s.add("artwork", f'<rect x="40" y="40" width="{W-80}" height="{H-80}" rx="28" fill="none" stroke="{c["orange"]}" stroke-width="4" stroke-dasharray="18 14"/>')
    if glyph:
        s.add("background", f'<text x="{W * (0.22 if ar else 0.78):.0f}" y="{H * 0.66:.0f}" text-anchor="middle" '
                            f'font-family="Montserrat, \'Noto Sans Arabic\', sans-serif" font-weight="800" font-size="{W * 0.6:.0f}" '
                            f'fill="#FFFFFF" opacity="0.10">{glyph}</text>')
    p = Post(s, lang, top, bottom)
    lw = 170
    s.logo(W - p.m - lw if ar else p.m, p.y, lw, "reversed" if dark else "full-colour")
    p.y += logo_h(lw) + 50
    # content block, vertically centred in the remaining space
    big = 66 if size == "square" else 80
    bs = (36 if size == "square" else 42) * (1.1 if ar else 1)
    title, body, kicker = d.get("title", ""), d.get("body", ""), d.get("kicker", "")
    rw = W - 2 * p.m
    th = len(wrap(title, rw, "ar" if ar else "display", 800, big)) * big * 1.2
    bh = len(wrap(body, rw, "ar" if ar else "body", 400, bs)) * bs * 1.42 if body else 0
    kh = 54 + 34 if (bar or ben) else 0
    kk = (30 * 1.3 + 22) if kicker else 0
    free = (bottom - 110) - p.y - (kh + kk + th + 30 + bh)
    p.y += max(0, free * 0.45)
    if bar or ben:
        pill(s, p, bar if ar else ben, bc if bc != tc else c["orange"], dark)
    def say(text, size, role, weight, fill, gap, leading=1.18):
        # Arabic cards stay right-to-left even when a line opens with Latin ("DOT 4 و DOT 5")
        if not ar: return p.txt(text, size, role, weight, fill, gap=gap, leading=leading)
        h = s.text(p.x0(), p.y + size, text, size, "ar", weight, fill, lang="ar", max_w=W - 2 * p.m, leading=leading, ident="t")
        p.y += h + gap
    if kicker:
        say(kicker, 30, "body", 700, c["orange"] if bg != c["orange"] else c["navy"], 22)
    say(title, big, "display", 800, tc, 30, 1.2)
    if body:
        say(body, bs, "body", 400, bodyc, 0, 1.42)
    # footer: sign-off + site
    y = bottom - 10
    s.line(p.m, y - 52, W - p.m, y - 52, "#FFFFFF" if dark else c["border"], 2)
    fc = "#FFFFFF" if dark else c["blue"]
    s.text(p.x0(), y, WEB, 28, "body", 600, fc, anchor="end" if ar else "start", lang="en", ident="web")
    s.text(W - p.x0(), y, SIGN[lang], 30 if ar else 28, "ar" if ar else "body", 700, fc, anchor="end", ident="sign")
    if hold:
        s.add("guides", f'<text x="{W/2}" y="40" text-anchor="middle" font-family="Inter" font-size="24" fill="#FF00FF">HOLD — see post record</text>')
    return s

def posts_of(month_file):
    data = json.loads(month_file.read_text())
    for day in data.get("days", []):
        for slot in ("morning", "night"):
            p = day.get(slot)
            if p and p.get("design") and p["design"].get("ar") and p["design"].get("en"):
                yield p

def sheet(pngs, out, cols=8, w=200):
    ims = [Image.open(p).convert("RGB") for p in pngs]
    if not ims: return
    rows = (len(ims) + cols - 1) // cols
    h = int(w * ims[0].height / ims[0].width)
    o = Image.new("RGB", (cols * (w + 8) + 8, rows * (h + 8) + 8), "#E9EDF2")
    for i, im in enumerate(ims): o.paste(im.resize((w, h)), (8 + (i % cols) * (w + 8), 8 + (i // cols) * (h + 8)))
    o.save(out, quality=80)

def main(months):
    files = sorted((HERE / "posts").glob("month-*.json"))
    if months: files = [f for f in files if int(re.search(r"(\d+)", f.stem).group(1)) in months]
    tmp = Path(tempfile.mkdtemp())
    for f in files:
        out = HERE / "posts" / "designs" / f.stem; shutil.rmtree(out, ignore_errors=True); out.mkdir(parents=True)
        jobs, squares = [], []
        for p in posts_of(f):
            tpl = p["design"].get("template", "awareness")
            for size in ("square", "story"):
                for lang in ("ar", "en"):
                    s = card(p["id"], tpl, size, lang, p["design"][lang], hold=bool(p.get("hold")))
                    svg = tmp / f"{s.name}.svg"; s.save(svg)
                    png = out / f"{s.name}.png"
                    jobs.append({"svg": str(svg), "png": str(png)})
                    if size == "square": squares.append(png)
        jf = tmp / "jobs.json"; jf.write_text(json.dumps(jobs))
        subprocess.run(["node", str(BC / "scripts/render.mjs"), str(jf)], check=True, cwd=BC, stdout=subprocess.DEVNULL)
        sheet(squares, HERE / "posts" / f"contact-sheet_{f.stem}.jpg")
        print(f.stem, "designs:", len(jobs))
    shutil.rmtree(tmp, ignore_errors=True)

if __name__ == "__main__":
    main([int(a) for a in sys.argv[1:]])
