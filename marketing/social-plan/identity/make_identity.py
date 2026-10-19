"""Account identity for every SALIS AUTO platform: avatars, covers/banners, Instagram highlight covers, share image.

    python3 marketing/social-plan/identity/make_identity.py

Writes layered SVGs to ./svg and PNGs to ./png via brand-completion/scripts/render.mjs, plus a review sheet.
Each cover keeps its text inside the platform's safe area (shown on the Guides layer, hidden in the PNG)
and clear of where the platform overlays the avatar. Slogan system: see ../SLOGANS.md.
"""
import json, subprocess, sys
from pathlib import Path
from PIL import Image
HERE = Path(__file__).resolve().parent
BC = HERE.parents[2] / "brand-completion"
sys.path.insert(0, str(BC / "scripts"))
from lib.brand import Svg, colors, logo_h, wrap  # noqa: E402

MASTER = ("خلّ ورشتك سلسة", "Run your workshop smoothly")
PRODUCT = ("ورشتك كلها على بطاقة وحدة", "Your whole workshop on one job card")
PROCESS = ("سلس من الاستلام للفاتورة", "Smooth from check-in to invoice")
DESCRIPTOR = ("إدارة ورش السيارات، مصمَّمة للورش السعودية", "Workshop management, built for Saudi workshops")
WEB = "salisauto.app"

def backdrop(s, W, H, dark=True):
    c = colors()
    s.rect(0, 0, W, H, c["navy"] if dark else c["white"], "background", ident="bg")
    s.add("background", f'<circle cx="{W * 0.08:.0f}" cy="{H * 1.05:.0f}" r="{max(W, H) * 0.32:.0f}" fill="{c["blue"]}" opacity="0.22"/>'
                        f'<circle cx="{W * 0.97:.0f}" cy="{-H * 0.1:.0f}" r="{max(W, H) * 0.22:.0f}" fill="{c["bright"]}" opacity="0.10"/>')

def guide_rect(s, x, y, w, h, label):
    s.add("guides", f'<rect x="{x:.0f}" y="{y:.0f}" width="{w:.0f}" height="{h:.0f}" fill="none" stroke="#FF00FF" stroke-width="3" stroke-dasharray="12 8"/>'
                    f'<text x="{x + 10:.0f}" y="{y + 30:.0f}" font-family="Inter" font-size="22" fill="#FF00FF">{label}</text>')

def avatar(name, size=1080, dark=True):
    """Square master; the logo sits inside the circle crop every platform applies."""
    c = colors()
    s = Svg(f"salis-auto_avatar_{name}", size, size, unit="px", title=f"Profile picture — {name}")
    s.rect(0, 0, size, size, c["navy"] if dark else c["white"], "background", ident="bg")
    if dark:
        s.add("background", f'<circle cx="{size/2}" cy="{size/2}" r="{size*0.47:.0f}" fill="{c["blue"]}" opacity="0.16"/>')
    w = size * 0.66
    s.logo((size - w) / 2, (size - logo_h(w)) / 2, w, "reversed" if dark else "full-colour")
    s.add("guides", f'<circle cx="{size/2}" cy="{size/2}" r="{size/2}" fill="none" stroke="#FF00FF" stroke-width="3" stroke-dasharray="12 8"/>')
    return s

def cover(name, W, H, safe, avoid, line, logo=False, title=""):
    """safe = (x, y, w, h) visible on every device; avoid = (x, y, w, h) covered by the avatar."""
    c = colors()
    s = Svg(f"salis-auto_cover_{name}", W, H, unit="px", title=title or f"Cover — {name}")
    backdrop(s, W, H)
    sx, sy, sw, sh = safe
    guide_rect(s, sx, sy, sw, sh, "safe area")
    if avoid: guide_rect(s, *avoid, "avatar overlap")
    # text block, right-aligned (Arabic reading start), sized to the safe height
    ar, en = line
    room_w = sw * (0.62 if logo else 0.9)
    big = min(sh * 0.30, 150)
    while len(wrap(ar, room_w, "ar", 800, big)) > 1 and big > 24: big *= 0.94
    en_s = big * 0.42; d_s = big * 0.26
    block = big * 1.1 + en_s * 1.5 + d_s * 1.9
    y = sy + (sh - block) / 2
    xr = sx + sw - sw * 0.04
    s.text(xr, y + big, ar, big, "ar", 800, "#FFFFFF", ident="slogan-ar")
    s.text(xr, y + big * 1.1 + en_s * 1.2, en, en_s, "display", 700, c["bright"], anchor="end", ident="slogan-en", lang="en")
    s.text(xr, y + block, f"{DESCRIPTOR[1]}  ·  {WEB}", d_s, "body", 500, c["n300"], anchor="end", ident="descriptor", lang="en")
    if logo:
        lw = min(sw * 0.26, sh * 0.62 * 1.43)
        s.logo(sx + sw * 0.04, sy + (sh - logo_h(lw)) / 2, lw, "reversed")
    return s

def highlight(key, ar, en, glyph):
    """Instagram highlight cover: 1080x1920, the circle crop shows only the centre."""
    c = colors()
    s = Svg(f"salis-auto_ig-highlight_{key}", 1080, 1920, unit="px", title=f"Instagram highlight — {en}")
    s.rect(0, 0, 1080, 1920, c["navy"], "background", ident="bg")
    s.add("artwork", f'<circle cx="540" cy="960" r="300" fill="{c["blue"]}" opacity="0.35"/>'
                     f'<circle cx="540" cy="960" r="300" fill="none" stroke="{c["bright"]}" stroke-width="10"/>')
    if glyph == "invoice":  # drawn: the riyal character falls back to a ligature in most fonts
        s.add("artwork", '<rect x="455" y="830" width="170" height="230" rx="14" fill="none" stroke="#FFFFFF" stroke-width="16"/>'
                         + "".join(f'<line x1="490" y1="{y}" x2="{x2}" y2="{y}" stroke="#FFFFFF" stroke-width="14" stroke-linecap="round"/>'
                                   for y, x2 in ((885, 590), (935, 590), (985, 550))))
    else:
        s.text(540, 960 + 70, glyph, 200, "body", 700, "#FFFFFF", anchor="middle", ident="glyph", lang="en")
    s.text(540, 1400, ar, 64, "ar", 800, "#FFFFFF", anchor="middle", ident="label-ar")
    s.text(540, 1480, en, 40, "display", 700, c["bright"], anchor="middle", ident="label-en", lang="en")
    s.add("guides", '<circle cx="540" cy="960" r="420" fill="none" stroke="#FF00FF" stroke-width="3" stroke-dasharray="12 8"/>')
    return s

def share_image():
    c = colors()
    s = Svg("salis-auto_share_website_1200x630", 1200, 630, unit="px", title="Website share image (Open Graph)")
    backdrop(s, 1200, 630)
    s.logo(1200 - 80 - 220, 70, 220, "reversed")
    s.text(1120, 380, PRODUCT[0], 66, "ar", 800, "#FFFFFF", ident="ar", max_w=1040)
    s.text(1120, 450, PRODUCT[1], 32, "display", 700, c["bright"], anchor="end", ident="en", lang="en")
    s.text(1120, 560, f"{WEB}  ·  {MASTER[1]}", 26, "body", 500, c["n300"], anchor="end", ident="web", lang="en")
    return s

# platform -> (W, H, safe, avoid, line, logo)
COVERS = {
    # LinkedIn company page: 1128x191; logo overlaps lower left on desktop, mobile crops the sides
    "linkedin-company_1128x191": (1128, 191, (260, 20, 800, 151), (0, 90, 250, 101), PRODUCT, False),
    # LinkedIn founder profile: 1584x396; photo sits lower left
    "linkedin-founder_1584x396": (1584, 396, (520, 40, 1000, 316), (0, 180, 500, 216), PRODUCT, True),
    # X header: 1500x500; avatar lower left, mobile trims top and bottom ~60 px
    "x_1500x500": (1500, 500, (420, 70, 1020, 360), (0, 300, 400, 200), PROCESS, True),
    # Facebook page: 1640x624; mobile shows the centre ~1190 px, profile picture lower left on desktop
    "facebook_1640x624": (1640, 624, (225, 90, 1190, 444), (0, 400, 220, 224), MASTER, True),
    # YouTube channel art: 2560x1440; only 1546x423 in the centre shows on every device
    "youtube_2560x1440": (2560, 1440, (507, 508, 1546, 423), None, PROCESS, True),
    # Google Business Profile cover: 1080x608 (16:9), cropped centrally
    "google-business_1080x608": (1080, 608, (80, 120, 920, 368), None, MASTER, True),
    # WhatsApp Business cover photo: shown 16:9-ish behind the round profile picture; keep the centre band
    "whatsapp-business_1920x1080": (1920, 1080, (240, 300, 1440, 480), None, MASTER, True),
}
HIGHLIGHTS = [("demo", "العرض", "Demo", "▶"), ("features", "المزايا", "Features", "★"), ("tips", "نصائح", "Tips", "✓"),
              ("invoicing", "الفوترة", "Invoicing", "invoice"), ("faq", "أسئلة", "FAQ", "?"), ("contact", "تواصل", "Contact", "@")]

def main():
    out_svg, out_png = HERE / "svg", HERE / "png"; out_svg.mkdir(exist_ok=True); out_png.mkdir(exist_ok=True)
    docs = [avatar("navy"), avatar("white", dark=False)]
    docs += [cover(k, *v) for k, v in COVERS.items()]
    docs += [highlight(*h) for h in HIGHLIGHTS] + [share_image()]
    jobs = []
    for s in docs:
        p = out_svg / f"{s.name}.svg"; s.save(p)
        jobs.append({"svg": str(p), "png": str(out_png / f"{s.name}.png")})
        jobs.append({"svg": str(p), "preview": str(HERE / "qa" / f"{s.name}_guides.png"), "previewPx": 900})
    (HERE / "qa").mkdir(exist_ok=True)
    jf = HERE / "_jobs.json"; jf.write_text(json.dumps(jobs))
    subprocess.run(["node", str(BC / "scripts/render.mjs"), str(jf)], check=True, cwd=BC); jf.unlink()
    # small avatar exports some platforms ask for
    big = Image.open(out_png / "salis-auto_avatar_navy.png")
    for px in (400, 800):
        big.resize((px, px), Image.LANCZOS).save(out_png / f"salis-auto_avatar_navy_{px}.png")
    print("identity files:", len(docs))

if __name__ == "__main__":
    main()
