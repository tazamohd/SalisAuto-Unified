"""Brand motion: animated logo intros and reel templates, as HTML scenes driven by CSS
animations. frames.mjs steps every animation to each frame time and screenshots it,
so output is deterministic; ffmpeg encodes MP4/WebM/MOV/GIF.

The logo is the ORIGINAL artwork, inlined unchanged. Motion only reveals its existing
groups (traces, dots, wordmark); the final frame is the logo exactly as supplied.
"""
import json, os, re
HERE = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(HERE, "..", "..", "..", "sites", "salisauto", "assets") + "/"
SCENES = []

def logo_svg(lang, word="#FFFFFF"):
    f = "logo-reversed-white.svg" if lang == "en" else "logo-arabic-reversed-white.svg"
    s = open(SRC + f).read()
    s = s.replace('<g id="wordmark" fill="#FFFFFF"', '<g id="wm" fill="#FFFFFF"')
    s = s.replace('<g fill="#FFFFFF" fill-rule="nonzero">', '<g id="wm" fill="#FFFFFF" fill-rule="nonzero">')
    if word != "#FFFFFF": s = s.replace('id="wm" fill="#FFFFFF"', f'id="wm" fill="{word}"')
    s = re.sub(r'viewBox="[^"]*" width="500" height="500"', 'viewBox="62.25 106.5 397.75 278.5" class="lg"', s)
    return s

BASE_CSS = """
*{margin:0;padding:0;box-sizing:border-box}html,body{width:100%;height:100%;overflow:hidden}
body{background:var(--bg,#0B1F3B);font-family:'Montserrat','Noto Sans Arabic',sans-serif;color:#fff}
.lg{display:block}
#traces{clip-path:circle(0% at 52% 50%);animation:reveal 1.25s cubic-bezier(.3,.7,.2,1) .25s forwards}
#dots{transform-box:fill-box;transform-origin:center;transform:scale(0);opacity:0;animation:pop .55s cubic-bezier(.34,1.56,.64,1) 1.0s forwards}
#wm{opacity:0;transform:translateY(10px);animation:rise .6s cubic-bezier(.2,.7,.2,1) 1.25s forwards}
@keyframes reveal{to{clip-path:circle(75% at 52% 50%)}}
@keyframes pop{to{transform:scale(1);opacity:1}}
@keyframes rise{to{opacity:1;transform:none}}
@keyframes fadein{from{opacity:0}to{opacity:1}}
@keyframes up{from{opacity:0;transform:translateY(40px)}to{opacity:1;transform:none}}
@keyframes wipe{from{clip-path:inset(0 100% 0 0)}to{clip-path:inset(0 0 0 0)}}
@keyframes out{to{opacity:0;transform:translateY(-30px)}}
.pat{position:absolute;inset:-30% 0;background:url(pattern.svg) 0 0/620px;opacity:.35;transform:skewY(-12deg)}
.glow{position:absolute;left:50%;top:50%;width:70vmin;height:70vmin;transform:translate(-50%,-50%);border-radius:50%;
 background:radial-gradient(circle,rgba(11,179,255,.28),rgba(11,31,59,0) 65%);opacity:0;animation:fadein 1.2s ease .3s forwards}
.center{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center}
.tag{opacity:0;animation:up .7s cubic-bezier(.2,.7,.2,1) 1.9s forwards;text-align:center;font-weight:800;letter-spacing:-.01em}
.tag .b{background:linear-gradient(90deg,#0A5ED7,#0BB3FF);-webkit-background-clip:text;background-clip:text;color:transparent}
.ar{font-family:'Noto Sans Arabic',sans-serif;letter-spacing:0}
.mono{font-family:'JetBrains Mono',monospace;font-weight:500}
"""

def scene(name, w, h, dur, body, css="", bg="#0B1F3B", transparent=False):
    html = (f'<!doctype html><html><head><meta charset="utf-8"><style>{BASE_CSS}:root{{--bg:{"transparent" if transparent else bg}}}{css}</style></head>'
            f'<body>{body}</body></html>')
    os.makedirs(f"{HERE}/html", exist_ok=True)
    open(f"{HERE}/html/{name}.html", "w").write(html)
    SCENES.append({"name": name, "w": w, "h": h, "dur": dur, "transparent": transparent})

TAG = {"en": ('Workshop Management.', 'Saudi Standard.'), "ar": ('إدارة ورش السيارات.', 'معيار سعودي.')}

def intros():
    for lang in ("en", "ar"):
        t1, t2 = TAG[lang]; cls = "ar" if lang == "ar" else ""
        for (w, h, tag) in ((1920, 1080, "16x9"), (1080, 1920, "9x16"), (1080, 1080, "1x1")):
            lw = min(w * .46, h * .46 * 1.43) if w >= h else w * .7
            fs = (w if w < h else h) * .052
            body = (f'<div class="pat"></div><div class="glow"></div><div class="center" style="gap:{fs * .9:.0f}px">'
                    f'<div style="width:{lw:.0f}px">{logo_svg(lang)}</div>'
                    f'<div class="tag {cls}" style="font-size:{fs:.0f}px;line-height:1.2">{t1} <span class="b">{t2}</span></div></div>')
            scene(f"logo-intro_{tag}_{lang}", w, h, 3.6, body)
        # clean logo sting (no tagline), and transparent version for editors
        body = f'<div class="glow"></div><div class="center"><div style="width:860px">{logo_svg(lang)}</div></div>'
        scene(f"logo-sting_16x9_{lang}", 1920, 1080, 2.6, body)
        body = f'<div class="center"><div style="width:1100px">{logo_svg(lang)}</div></div>'
        scene(f"logo-sting_alpha_{lang}", 1920, 1080, 2.6, body, transparent=True)

# ------------------------------------------------------------------ reel templates (1080x1920)
REELS = {
 "feature": dict(dur=9.0, en=("NEW FEATURE", "Estimates approved", "from the customer's phone.", "SMS-verified signature, saved to the job card."),
                 ar=("ميزة جديدة", "اعتماد التقديرات", "من هاتف العميل.", "توقيع موثّق برسالة نصية، محفوظ في بطاقة العمل.")),
 "tip":     dict(dur=9.0, en=("WORKSHOP TIP", "Photograph the odometer", "at check-in.", "It settles mileage questions before they start."),
                 ar=("نصيحة للورشة", "صوّر عداد المسافة", "عند الاستقبال.", "يحسم أسئلة المسافة قبل أن تبدأ.")),
 "zatca":   dict(dur=9.0, en=("COMPLIANCE", "ZATCA e-invoicing,", "from the job card.", "Phase 1 and 2 · QR · 15% VAT on every invoice."),
                 ar=("الامتثال", "فوترة إلكترونية متوافقة،", "من بطاقة العمل.", "المرحلتان الأولى والثانية · رمز الاستجابة · ضريبة ١٥٪")),
}

def reels():
    for key, r in REELS.items():
        for lang in ("en", "ar"):
            eb, h1, h2, sub = r[lang]; cls = "ar" if lang == "ar" else ""; d = "rtl" if lang == "ar" else "ltr"
            al = "right" if lang == "ar" else "left"
            css = f"""
.intro{{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;animation:out .5s ease 2.4s forwards}}
.txt{{position:absolute;left:90px;right:90px;top:430px;direction:{d};text-align:{al}}}
.eb{{font-family:'JetBrains Mono',monospace;font-size:34px;letter-spacing:.2em;color:#0BB3FF;opacity:0;animation:up .6s ease 2.9s forwards}}
.ar .eb,.eb.ar{{font-family:'Noto Sans Arabic';letter-spacing:0;font-weight:700}}
.h{{font-size:{84 if lang == 'en' else 82}px;font-weight:800;line-height:1.12;margin-top:30px}}
.h1{{opacity:0;animation:up .7s cubic-bezier(.2,.7,.2,1) 3.2s forwards}}
.h2{{opacity:0;animation:up .7s cubic-bezier(.2,.7,.2,1) 3.6s forwards;background:linear-gradient(90deg,#0A5ED7,#0BB3FF);-webkit-background-clip:text;background-clip:text;color:transparent}}
.sub{{font-size:44px;line-height:1.4;color:#C7D6EE;margin-top:50px;opacity:0;animation:up .7s ease 4.3s forwards}}
.bar{{height:10px;width:0;background:#F97316;border-radius:5px;margin-top:60px;animation:grow .9s cubic-bezier(.2,.7,.2,1) 4.8s forwards}}
@keyframes grow{{to{{width:260px}}}}
.end{{position:absolute;left:0;right:0;bottom:190px;display:flex;flex-direction:column;align-items:center;gap:26px;opacity:0;animation:up .7s ease 6.4s forwards}}
.url{{font-family:'JetBrains Mono',monospace;font-size:40px;color:#9DB4D6}}
.intro #traces{{animation-delay:.15s}}.intro #dots{{animation-delay:.9s}}.intro #wm{{animation-delay:1.1s}}
"""
            body = (f'<div class="pat"></div><div class="intro"><div style="width:760px">{logo_svg(lang)}</div></div>'
                    f'<div class="txt {cls}"><div class="eb {cls}">{eb}</div><div class="h {cls}"><div class="h1">{h1}</div><div class="h2">{h2}</div></div>'
                    f'<div class="sub {cls}">{sub}</div><div class="bar" style="{"margin-left:auto" if lang == "ar" else ""}"></div></div>'
                    f'<div class="end"><div style="width:330px">{logo_svg(lang).replace("id=", "data-id=")}</div><div class="url">salisauto.app</div></div>')
            scene(f"reel_{key}_1080x1920_{lang}", 1080, 1920, r["dur"], body, css)

if __name__ == "__main__":
    import shutil
    intros(); reels()
    shutil.copy(f"{HERE}/../templates/assets/pattern/salis-auto_pattern-tile_navy.svg", f"{HERE}/html/pattern.svg")
    json.dump(SCENES, open(f"{HERE}/scenes.json", "w"), indent=1)
    print(len(SCENES), "scenes")
