"""Shared design layer for every SALIS AUTO identity template.

Assets are exact-size HTML pages. Print pieces are sized in mm with bleed;
digital pieces in px. render.mjs turns the manifest into PDF/PNG.
"""
import json, os, re

ROOT = os.path.dirname(os.path.abspath(__file__))
HTML = os.path.join(ROOT, "html")
MANIFEST = []

CO = {  # facts from the repo (sites/salisauto/config.mjs, press kit); unknowns stay bracketed
    "brand_en": "SALIS AUTO", "brand_ar": "سلس اوتو",
    "tag_en": "Workshop Management. Saudi Standard.", "tag_ar": "إدارة ورش السيارات. معيار سعودي.",
    "web": "salisauto.app", "mail": "info@salisauto.app", "phone": "+966 59 020 6646",
    "city_en": "Riyadh, Kingdom of Saudi Arabia", "city_ar": "الرياض، المملكة العربية السعودية",
    "cr": "[CR No.]", "vat": "[VAT No.]",
}

CSS = r"""
:root{--navy:#0B1F3B;--navy2:#1E3A5F;--blue:#0A5ED7;--bright:#0BB3FF;--orange:#F97316;--ring:#D7E5FA;
--ink:#0B1F3B;--muted:#516079;--line:#DEE6F0;--paper:#FFFFFF;--mist:#F3F6FB;
--grad:linear-gradient(135deg,#0A5ED7 0%,#0BB3FF 100%);
--fd:'Montserrat','Noto Sans Arabic',sans-serif;--fb:'Inter','Noto Sans Arabic',sans-serif;
--fa:'Noto Sans Arabic','Inter',sans-serif;--fm:'JetBrains Mono',monospace;--lean:-12deg}
*{box-sizing:border-box;margin:0;padding:0}
html,body{width:var(--W);height:var(--H);overflow:hidden;background:var(--paper)}
body{font-family:var(--fb);color:var(--ink);-webkit-font-smoothing:antialiased;position:relative}
[dir=rtl],[lang=ar]{font-family:var(--fa)}
.abs{position:absolute}.fill{position:absolute;inset:0}
.navy{background:var(--navy);color:#fff}.grad{background:var(--grad);color:#fff}.mist{background:var(--mist)}
.disp{font-family:var(--fd);font-weight:800;letter-spacing:-.02em;line-height:1.05}
[dir=rtl] .disp,.ar.disp{font-family:var(--fa);font-weight:800;letter-spacing:0;line-height:1.3}
.mono{font-family:var(--fm)}
.eyebrow{font-family:var(--fm);text-transform:uppercase;letter-spacing:.16em;font-weight:500}
[dir=rtl] .eyebrow{letter-spacing:0;text-transform:none;font-family:var(--fa);font-weight:600}
.gtext{background:var(--grad);-webkit-background-clip:text;background-clip:text;color:transparent}
.o{color:var(--orange)}.b{color:var(--blue)}.br{color:var(--bright)}.mu{color:var(--muted)}
.logo{display:block}
.pattern{position:absolute;inset:0;background-repeat:repeat;pointer-events:none}
/* the lean: accent bars share the badge's 12 degree shear */
.lean{transform:skewY(var(--lean));transform-origin:0 0}
.bar{position:absolute;height:var(--bh,6px);background:var(--grad)}
.bar.o{background:var(--orange)}
.pill{display:inline-flex;align-items:center;gap:.5em;border-radius:999px;padding:.35em .9em;font-weight:600}
.ico{display:inline-block;width:1em;height:1em;background:currentColor;-webkit-mask:var(--i) center/contain no-repeat;mask:var(--i) center/contain no-repeat;vertical-align:-.12em}
.row{display:flex;align-items:center}.col{display:flex;flex-direction:column}
.ltr{direction:ltr;unicode-bidi:isolate}
"""

def logo(lang="en", way="full-colour", css=""):
    return f'<img class="logo" src="../../assets/logo/logo_{lang}_{way}.svg" style="flex:none;height:auto;{css}" alt="SALIS AUTO">'

LOGO_RATIO = 397.75 / 278.5     # cropped original artwork, width / height

def icon(name, css=""):
    svg = open(os.path.join(ROOT, "assets", "icons", name + ".svg")).read()
    svg = re.sub(r'<!--.*?-->', '', svg, flags=re.S)
    svg = re.sub(r'\swidth="24"', ' width="1em"', svg, count=1)
    svg = re.sub(r'\sheight="24"', ' height="1em"', svg, count=1)
    return f'<span style="display:inline-flex;vertical-align:-.14em;{css}">{svg}</span>'

def pattern(way="navy-subtle", size="600px", opacity=1.0, css=""):
    return (f'<div class="pattern" style="background-image:url(../../assets/pattern/salis-auto_pattern-tile_{way}.svg);'
            f'background-size:{size};opacity:{opacity};transform:skewY(var(--lean));transform-origin:0 0;inset:-40% 0 -40% 0;{css}"></div>')

def lean_bar(x, y, w, h, cls="", css=""):
    return f'<div class="bar {cls}" style="left:{x};top:{y};width:{w};--bh:{h};transform:skewY(var(--lean));transform-origin:0 50%;{css}"></div>'

def page(cat, name, w, h, body, unit="px", bleed=0.0, lang="en", dpi=300, formats=("pdf", "png"), scale=None, extra_css=""):
    """Register one asset. For mm assets w/h are trim size; the page includes bleed."""
    W, H = (w + 2 * bleed, h + 2 * bleed) if unit == "mm" else (w, h)
    dirattr = ' dir="rtl" lang="ar"' if lang == "ar" else ' lang="en"'
    html = (f'<!doctype html><html{dirattr}><head><meta charset="utf-8"><title>{name}</title>'
            f'<style>{CSS}:root{{--W:{W}{unit};--H:{H}{unit};--bleed:{bleed}{unit}}}{extra_css}</style></head>'
            f'<body>{body}</body></html>')
    rel = f"{cat}/{name}.html"
    p = os.path.join(HTML, rel); os.makedirs(os.path.dirname(p), exist_ok=True)
    open(p, "w").write(html)
    MANIFEST.append({"html": rel, "cat": cat, "name": name, "w": W, "h": H, "unit": unit, "bleed": bleed,
                     "dpi": dpi, "formats": list(formats), "scale": scale})

def save_manifest():
    json.dump(MANIFEST, open(os.path.join(ROOT, "manifest.json"), "w"), indent=1, ensure_ascii=False)
