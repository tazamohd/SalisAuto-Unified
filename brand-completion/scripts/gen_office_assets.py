"""Raster assets embedded in the Word/PowerPoint sources: logo PNGs, the SAMPLE watermark,
and the vehicle damage diagram (blank and with sample marks). SVG sources are kept next to them."""
from __future__ import annotations
import re
from pathlib import Path
import cairosvg
from lib.brand import Svg, colors, LOGO_DIR, LOGO_FILES, LOGO_VIEWBOX, esc, FAMILIES

def logo_png(variant: str, out: Path, width=1600):
    s = (LOGO_DIR / LOGO_FILES[variant]).read_text(encoding="utf-8")
    s = re.sub(r'viewBox="[^"]*" width="500" height="500"', f'viewBox="{LOGO_VIEWBOX}" width="397.75" height="278.5"', s, 1)
    out.parent.mkdir(parents=True, exist_ok=True)
    cairosvg.svg2png(bytestring=s.encode(), write_to=str(out), output_width=width)

def car_diagram(marks: list | None, name: str, reg) -> Path:
    """Five-view vehicle outline (front, rear, left, right, top) for marking existing damage."""
    c = colors()
    s = Svg(name, 1600, 900, unit="px", title="Vehicle damage diagram",
            note="Mark existing damage with numbered circles; list them in the legend on the form.")
    s.rect(0, 0, 1600, 900, "#FFFFFF", "background", ident="bg")
    ink, lw = c["navy"], 4
    def side(x, y, flip=False, label=""):
        tr = f' transform="translate({x+620},{y}) scale(-1,1)"' if flip else f' transform="translate({x},{y})"'
        s.add("artwork", f'<g{tr}><path d="M20 160 L40 110 Q60 80 120 75 L210 70 Q260 30 330 28 L420 28 Q480 30 520 70 L580 80 Q610 90 610 120 L612 160 Z" fill="none" stroke="{ink}" stroke-width="{lw}" stroke-linejoin="round"/>'
              f'<path d="M225 72 Q265 40 330 38 L370 38 L370 72 Z M385 38 L420 38 Q470 40 505 72 L385 72 Z" fill="none" stroke="{ink}" stroke-width="3"/>'
              f'<circle cx="150" cy="165" r="38" fill="#FFFFFF" stroke="{ink}" stroke-width="{lw}"/><circle cx="480" cy="165" r="38" fill="#FFFFFF" stroke="{ink}" stroke-width="{lw}"/>'
              f'<circle cx="150" cy="165" r="14" fill="none" stroke="{ink}" stroke-width="3"/><circle cx="480" cy="165" r="14" fill="none" stroke="{ink}" stroke-width="3"/></g>')
        s.text(x + 310, y + 235, label, 26, "body", 600, c["muted"], anchor="middle", ident="label")
    def end(x, y, label):
        s.add("artwork", f'<g transform="translate({x},{y})"><path d="M30 190 L30 90 Q40 40 90 30 L230 30 Q280 40 290 90 L290 190 Z" fill="none" stroke="{ink}" stroke-width="{lw}" stroke-linejoin="round"/>'
              f'<path d="M60 95 Q70 55 100 50 L220 50 Q250 55 260 95 Z" fill="none" stroke="{ink}" stroke-width="3"/>'
              f'<rect x="45" y="120" width="50" height="22" rx="6" fill="none" stroke="{ink}" stroke-width="3"/><rect x="225" y="120" width="50" height="22" rx="6" fill="none" stroke="{ink}" stroke-width="3"/>'
              f'<rect x="20" y="190" width="45" height="30" rx="6" fill="{ink}"/><rect x="255" y="190" width="45" height="30" rx="6" fill="{ink}"/></g>')
        s.text(x + 160, y + 262, label, 26, "body", 600, c["muted"], anchor="middle", ident="label")
    def top(x, y, label):
        s.add("artwork", f'<g transform="translate({x},{y})"><rect x="0" y="0" width="560" height="230" rx="80" fill="none" stroke="{ink}" stroke-width="{lw}"/>'
              f'<path d="M150 25 Q170 115 150 205 M400 25 Q380 115 400 205" fill="none" stroke="{ink}" stroke-width="3"/>'
              f'<rect x="165" y="35" width="220" height="160" rx="20" fill="none" stroke="{ink}" stroke-width="3"/></g>')
        s.text(x + 280, y + 270, label, 26, "body", 600, c["muted"], anchor="middle", ident="label")
    views = {"left": (60, 40), "right": (900, 40), "front": (120, 380), "rear": (460, 380), "top": (900, 400)}
    side(*views["left"], label="Left · يسار")
    side(*views["right"], flip=True, label="Right · يمين")
    end(*views["front"], "Front · أمام")
    end(*views["rear"], "Rear · خلف")
    top(*views["top"], "Top · أعلى")
    s.text(800, 870, "Mark existing damage with a numbered circle · ضع دائرة مرقّمة على الضرر الموجود", 24, "body", 500, c["muted"], anchor="middle", ident="instruction")
    boxes = {"left": (60, 40, 620, 210), "right": (900, 40, 620, 210), "front": (120, 380, 320, 220),
             "rear": (460, 380, 320, 220), "top": (900, 400, 560, 230)}
    for k, m in enumerate(marks or [], 1):
        bx, by, bw, bh = boxes[m["view"]]
        cx, cy = bx + m["x"] * bw, by + m["y"] * bh
        s.add("artwork", f'<g id="damage-mark-{k}"><circle cx="{cx:.0f}" cy="{cy:.0f}" r="22" fill="{c["orange"]}"/>'
              f'<text x="{cx:.0f}" y="{cy+9:.0f}" font-family="Inter" font-size="26" font-weight="700" fill="#FFFFFF" text-anchor="middle">{k}</text></g>')
    p = reg.p("editable", "office", "assets", f"{name}.svg"); s.save(p)
    png = reg.p("editable", "office", "assets", f"{name}.png")
    reg.jobs.append({"svg": str(p), "png": str(png), "scale": 1})
    return png

def watermark(reg, lang_pair=True):
    """Diagonal 'SAMPLE — NOT FOR ISSUE' watermark for sample documents (transparent PNG)."""
    c = colors()
    s = Svg("watermark_sample-not-for-issue", 1600, 2260, unit="px", title="SAMPLE watermark")
    s.add("text", f'<g transform="rotate(-38 800 1130)" opacity="0.13">'
          f'<text x="800" y="1080" font-family="Montserrat" font-size="150" font-weight="800" fill="{c["orange"]}" text-anchor="middle">SAMPLE — NOT FOR ISSUE</text>'
          f'<text x="800" y="1290" font-family="Noto Sans Arabic" font-size="140" font-weight="800" fill="{c["orange"]}" text-anchor="middle" direction="rtl">عيّنة — غير صالحة للإصدار</text></g>')
    p = reg.p("editable", "office", "assets", "watermark_sample-not-for-issue.svg"); s.save(p)
    png = reg.p("editable", "office", "assets", "watermark_sample-not-for-issue.png")
    reg.jobs.append({"svg": str(p), "png": str(png), "scale": 1, "transparent": True})
    return png

def build(reg, data):
    a = reg.p("editable", "office", "assets", "x").parent
    logo_png("full-colour", a / "logo_full-colour.png")
    logo_png("reversed", a / "logo_reversed-white.png")
    logo_png("mono-navy", a / "logo_mono-navy.png")
    car_diagram(None, "vehicle-damage-diagram_blank", reg)
    car_diagram(data["docs"]["damage_marks"], "vehicle-damage-diagram_sample", reg)
    watermark(reg)
