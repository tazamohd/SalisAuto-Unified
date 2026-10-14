"""Shared brand library for the SALIS AUTO brand-completion package.

Everything generated in this package reads from two places only:
  * data/          the editable sample data (company, staff, hours, ...)
  * brand tokens   colour values parsed from the product's own token file
                   (app/src/styles/tokens/colors.css) with brand/tokens.json as the
                   offline copy when the package is used outside the repository.

The logo is never redrawn: `logo()` nests the original SVG artwork unchanged inside
a document, only cropping the viewBox to the artwork bounds.
"""
from __future__ import annotations

import csv
import functools
import html
import json
import os
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]          # brand-completion/
REPO = ROOT.parent
FONT_DIR = ROOT / "brand" / "fonts"
LOGO_DIR = ROOT / "brand" / "logo"

# ----------------------------------------------------------------------------- data
def load_data(data_dir: str | os.PathLike | None = None) -> dict:
    d = Path(data_dir) if data_dir else ROOT / "data"
    def j(name):
        return json.loads((d / name).read_text(encoding="utf-8"))
    def c(name):
        with open(d / name, encoding="utf-8", newline="") as f:
            return list(csv.DictReader(f))
    return {
        "company": j("company.sample.json"),
        "staff": c("staff.sample.csv"),
        "hours": j("business-hours.sample.json"),
        "testimonials": j("testimonials.sample.json"),
        "results": c("results.sample.csv"),
        "printer": j("printer-assumptions.json"),
        "docs": j("documents.sample.json"),
        "_dir": str(d),
    }

# ----------------------------------------------------------------------------- tokens
TOKEN_FILE = REPO / "app" / "src" / "styles" / "tokens" / "colors.css"
TOKEN_COPY = ROOT / "brand" / "tokens.json"

@functools.lru_cache(None)
def tokens() -> dict:
    """Colour tokens read from the product's token file (source of truth)."""
    if TOKEN_FILE.exists():
        css = TOKEN_FILE.read_text(encoding="utf-8")
        root = css.split(".dark")[0]
        vals = dict(re.findall(r"--([a-z0-9-]+):\s*(#[0-9A-Fa-f]{6})", root))
        out = {"_source": str(TOKEN_FILE.relative_to(REPO)), **{k: v.upper() for k, v in vals.items()}}
        TOKEN_COPY.parent.mkdir(parents=True, exist_ok=True)
        TOKEN_COPY.write_text(json.dumps(out, indent=2) + "\n", encoding="utf-8")
        return out
    return json.loads(TOKEN_COPY.read_text(encoding="utf-8"))

def C(name: str) -> str:
    return tokens()[name]

NAVY, BLUE, BRIGHT, ORANGE = "salis-navy", "salis-blue", "salis-blue-bright", "salis-orange"
WHITE = "#FFFFFF"

def colors() -> dict:
    t = tokens()
    return {
        "navy": t["salis-navy"], "blue": t["salis-blue"], "bright": t["salis-blue-bright"],
        "orange": t["salis-orange"], "page": t["bg-page"], "border": t["border-default"],
        "heading": t["text-heading"], "body": t["text-body"], "muted": t["text-muted"],
        "faint": t["text-faint"], "white": WHITE, "navy_dark": t["navy-dark"],
        "ring": t["ring-light"], "n300": t["neutral-300"],
    }

# ----------------------------------------------------------------------------- fonts
FAMILIES = {
    # role -> (css family list, file stem for measurement)
    "display": ("Montserrat, 'Noto Sans Arabic', sans-serif", "Montserrat"),
    "body":    ("Inter, 'Noto Sans Arabic', sans-serif", "Inter"),
    "ar":      ("'Noto Sans Arabic', Inter, sans-serif", "NotoSansArabic"),
    "mono":    ("'JetBrains Mono', 'Noto Sans Arabic', monospace", "JetBrainsMono"),
}
WEIGHT_NAMES = {400: "Regular", 500: "Medium", 600: "SemiBold", 700: "Bold", 800: "ExtraBold"}

@functools.lru_cache(None)
def _font(stem: str, weight: int):
    import uharfbuzz as hb
    from fontTools.ttLib import TTFont
    w = weight
    for cand in (w, 700 if w > 700 else w, 600, 400, 500):
        p = FONT_DIR / f"{stem}-{WEIGHT_NAMES.get(cand, 'Regular')}.ttf"
        if p.exists():
            break
    blob = hb.Blob.from_file_path(str(p))
    face = hb.Face(blob)
    font = hb.Font(face)
    cmap = TTFont(str(p))["cmap"].getBestCmap()
    return font, face.upem, set(cmap)

def _runs(text: str, stems: list[str], weight: int):
    """Split text into runs by the first font (in fallback order) that has each char."""
    runs, cur, cur_stem = [], "", None
    for ch in text:
        stem = next((s for s in stems if ord(ch) in _font(s, weight)[2] or ch.isspace()), stems[0])
        if ch.isspace() and cur_stem:
            stem = cur_stem
        if stem != cur_stem and cur:
            runs.append((cur_stem, cur)); cur = ""
        cur_stem = stem; cur += ch
    if cur:
        runs.append((cur_stem, cur))
    return runs

def measure(text: str, role: str = "body", weight: int = 400, size: float = 10.0) -> float:
    """Advance width of `text` at `size` (same unit as size), shaped with HarfBuzz."""
    import uharfbuzz as hb
    stems = [FAMILIES[role][1]] + [s for s in ("NotoSansArabic", "Inter") if s != FAMILIES[role][1]]
    total = 0.0
    for stem, run in _runs(text, stems, weight):
        font, upem, _ = _font(stem, weight)
        buf = hb.Buffer(); buf.add_str(run); buf.guess_segment_properties()
        hb.shape(font, buf, {})
        total += sum(p.x_advance for p in buf.glyph_positions) / upem * size
    return total

def wrap(text: str, max_w: float, role="body", weight=400, size=10.0) -> list[str]:
    lines, cur = [], ""
    for word in text.split():
        trial = (cur + " " + word).strip()
        if cur and measure(trial, role, weight, size) > max_w:
            lines.append(cur); cur = word
        else:
            cur = trial
    if cur:
        lines.append(cur)
    return lines or [""]

def fit_size(text: str, max_w: float, role="body", weight=400, size=10.0, min_size=5.0) -> float:
    s = size
    while s > min_size and measure(text, role, weight, s) > max_w:
        s -= 0.25
    return s

def is_ar(s: str) -> bool:
    return bool(re.search(r"[؀-ۿ]", s or ""))

_LTR_RUN = re.compile(r"[+(]?[A-Za-z0-9][A-Za-z0-9 .,@_/:+#()\-]*[A-Za-z0-9)]|[A-Za-z0-9]")

def isolate(s: str) -> str:
    """Wrap Latin/digit runs inside Arabic text in LRI…PDI so phone numbers, IDs, e-mails
    and VINs keep their order (Unicode bidi isolates; supported by Chromium, Pango, Word)."""
    if not is_ar(s):
        return s
    return _LTR_RUN.sub(lambda m: "\u2066" + m.group(0) + "\u2069", s)

def esc(s) -> str:
    return html.escape(str(s), quote=True)

# ----------------------------------------------------------------------------- logo
LOGO_VIEWBOX = "62.25 106.5 397.75 278.5"          # artwork bounds of the 500×500 masters
LOGO_RATIO = 397.75 / 278.5
LOGO_FILES = {
    "full-colour": "salis-auto_logo_full-colour.svg",
    "reversed": "salis-auto_logo_reversed-white.svg",
    "mono-navy": "salis-auto_logo_mono-navy.svg",
    "mono-white": "salis-auto_logo_mono-white.svg",
    "mono-black": "salis-auto_logo_mono-black.svg",
    "mono-blue": "salis-auto_logo_mono-blue.svg",
}
_logo_n = [0]

@functools.lru_cache(None)
def _logo_inner(variant: str) -> str:
    s = (LOGO_DIR / LOGO_FILES[variant]).read_text(encoding="utf-8")
    inner = re.search(r"<svg[^>]*>(.*)</svg>", s, re.S).group(1)
    inner = re.sub(r"<title>.*?</title>", "", inner, flags=re.S)
    return inner

def logo(x: float, y: float, w: float, variant: str = "full-colour", ident: str = "logo") -> str:
    """Original logo artwork, unchanged geometry, placed at (x, y) with width w."""
    _logo_n[0] += 1
    n = _logo_n[0]
    inner = _logo_inner(variant)
    ids = set(re.findall(r'id="([^"]+)"', inner))
    for i in ids:  # unique ids so several logos can share one document
        inner = inner.replace(f'id="{i}"', f'id="{i}-{n}"').replace(f"url(#{i})", f"url(#{i}-{n})")
    h = w / LOGO_RATIO
    return (f'<svg id="{ident}-{n}" x="{x:.3f}" y="{y:.3f}" width="{w:.3f}" height="{h:.3f}" '
            f'viewBox="{LOGO_VIEWBOX}" preserveAspectRatio="xMidYMid meet" '
            f'inkscape:label="Logo — original artwork, do not edit" sodipodi:insensitive="true">{inner}</svg>')

def logo_h(w: float) -> float:
    return w / LOGO_RATIO

@functools.lru_cache(None)
def salisco_wordmark_inner() -> str:
    s = (LOGO_DIR / "salisco_wordmark.svg").read_text(encoding="utf-8")
    return re.search(r"<svg[^>]*>(.*)</svg>", s, re.S).group(1)

# ----------------------------------------------------------------------------- SVG document
NS = ('xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" '
      'xmlns:inkscape="http://www.inkscape.org/namespaces/inkscape" '
      'xmlns:sodipodi="http://sodipodi.sourceforge.net/DTD/sodipodi-0.dtd"')

GUIDE = {"trim": "#000000", "bleed": "#9BA4B0", "safe": "#0BB3FF", "cut": "#FF00FF",
         "fold": "#00A0E0", "glue": "#94A3B8", "window": "#FF00FF", "perf": "#FF00FF"}

class Svg:
    """A layered, editable SVG master in millimetres (or px for digital pieces).

    Layers (Inkscape/Illustrator layers): Background, Artwork, Text, Guides.
    The Guides layer holds trim/bleed/safe/die-lines and is hidden in print exports.
    """
    def __init__(self, name: str, w: float, h: float, unit: str = "mm", bleed: float = 0,
                 title: str = "", note: str = "", lang: str = "en"):
        self.name, self.w, self.h, self.unit, self.bleed = name, w, h, unit, bleed
        self.title, self.note, self.lang = title or name, note, lang
        self.layers = {"background": [], "artwork": [], "text": [], "guides": []}
        self.defs: list[str] = []
        self.ids: dict[str, int] = {}

    # page geometry: (0,0) is the bleed corner; trim starts at (bleed, bleed)
    @property
    def W(self): return self.w + 2 * self.bleed
    @property
    def H(self): return self.h + 2 * self.bleed
    def X(self, v): return self.bleed + v
    def Y(self, v): return self.bleed + v

    def uid(self, base: str) -> str:
        base = re.sub(r"[^a-zA-Z0-9_-]+", "-", base).strip("-") or "el"
        n = self.ids.get(base, 0); self.ids[base] = n + 1
        return base if n == 0 else f"{base}-{n+1}"

    def add(self, layer: str, markup: str):
        self.layers[layer].append(markup); return self

    def rect(self, x, y, w, h, fill, layer="artwork", rx=0, stroke=None, sw=0, ident=None, opacity=None, extra=""):
        a = f' rx="{rx}"' if rx else ""
        s = f' stroke="{stroke}" stroke-width="{sw}"' if stroke else ""
        o = f' opacity="{opacity}"' if opacity is not None else ""
        i = f' id="{self.uid(ident)}"' if ident else ""
        return self.add(layer, f'<rect{i} x="{x:.3f}" y="{y:.3f}" width="{w:.3f}" height="{h:.3f}" fill="{fill}"{a}{s}{o}{extra}/>')

    def line(self, x1, y1, x2, y2, stroke, sw=0.3, layer="artwork", dash=None, ident=None):
        d = f' stroke-dasharray="{dash}"' if dash else ""
        i = f' id="{self.uid(ident)}"' if ident else ""
        return self.add(layer, f'<line{i} x1="{x1:.3f}" y1="{y1:.3f}" x2="{x2:.3f}" y2="{y2:.3f}" stroke="{stroke}" stroke-width="{sw}"{d}/>')

    def text(self, x, y, s, size, role="body", weight=400, fill="#0B1F3B", anchor=None,
             ident=None, lang=None, max_w=None, leading=1.3, layer="text", spacing=None,
             italic=False, min_size=None):
        """Editable live text. Arabic uses direction=rtl + text-anchor=start at the right edge.

        anchor: 'start' (reading start: left for EN, right for AR), 'middle', 'end'.
        If max_w is set the text wraps on word boundaries (multi-line <tspan>s)."""
        s = "" if s is None else str(s)
        m = re.search(r"[A-Za-z\u0600-\u06FF]", s)       # first strong character decides direction
        ar = lang == "ar" if lang else bool(m and "\u0600" <= m.group(0) <= "\u06FF")
        if ar and role in ("body", "display"):
            role = "ar"
        fam = FAMILIES[role][0]
        if min_size and max_w:
            size = fit_size(s, max_w, role, weight, size, min_size)
            lines = [s]
        elif max_w:
            lines = wrap(s, max_w, role, weight, size)
        else:
            lines = [s]
        anchor = anchor or "start"
        attrs = (f'font-family="{esc(fam)}" font-size="{size:.2f}" font-weight="{weight}" fill="{fill}"'
                 f' text-anchor="{anchor}"')
        if ar:
            attrs += ' direction="rtl" xml:lang="ar"'
        else:
            attrs += ' xml:lang="en"'
        if spacing:
            attrs += f' letter-spacing="{spacing}"'
        if italic:
            attrs += ' font-style="italic"'
        i = self.uid(ident or ("t-" + (s[:18] if not ar else "ar")))
        if ar:
            lines = [isolate(t) for t in lines]
        if len(lines) == 1:
            body = esc(lines[0])
        else:
            body = "".join(f'<tspan x="{x:.3f}" dy="{0 if k == 0 else size * leading:.3f}">{esc(t)}</tspan>'
                           for k, t in enumerate(lines))
        self.add(layer, f'<text id="{i}" x="{x:.3f}" y="{y:.3f}" {attrs}>{body}</text>')
        return len(lines) * size * leading  # height used

    def logo(self, x, y, w, variant="full-colour", layer="artwork"):
        return self.add(layer, logo(x, y, w, variant))

    # ---- guides
    def guides_basic(self, safe: float):
        b = self.bleed
        if b:
            self.add("guides", f'<rect id="bleed-edge" x="0" y="0" width="{self.W:.3f}" height="{self.H:.3f}" fill="none" stroke="{GUIDE["bleed"]}" stroke-width="0.2" stroke-dasharray="1 1"/>')
        self.add("guides", f'<rect id="trim" x="{b:.3f}" y="{b:.3f}" width="{self.w:.3f}" height="{self.h:.3f}" fill="none" stroke="{GUIDE["trim"]}" stroke-width="0.25"/>')
        if safe:
            self.add("guides", f'<rect id="safe-area" x="{b+safe:.3f}" y="{b+safe:.3f}" width="{self.w-2*safe:.3f}" height="{self.h-2*safe:.3f}" fill="none" stroke="{GUIDE["safe"]}" stroke-width="0.25" stroke-dasharray="2 1"/>')
        return self

    def guide_label(self, x, y, s, size=None):
        size = size or max(1.6, min(self.w, self.h) / 45)
        self.add("guides", f'<text x="{x:.2f}" y="{y:.2f}" font-family="Inter, sans-serif" font-size="{size:.2f}" fill="{GUIDE["cut"]}">{esc(s)}</text>')

    def svg(self) -> str:
        u = self.unit
        def layer(key, label, extra=""):
            return (f'<g id="layer-{key}" inkscape:groupmode="layer" inkscape:label="{label}"{extra}>'
                    + "\n".join(self.layers[key]) + "</g>")
        meta = (f"<title>{esc(self.title)}</title><desc>{esc(self.note)} | Generated by "
                f"brand-completion/scripts. Units: {u}. Trim {self.w}×{self.h} {u}, bleed {self.bleed} {u}. "
                f"Text is live and editable; the logo is the original artwork (locked).</desc>")
        return (f'<?xml version="1.0" encoding="UTF-8"?>\n'
                f'<svg {NS} width="{self.W:g}{u if u == "mm" else ""}" height="{self.H:g}{u if u == "mm" else ""}" '
                f'viewBox="0 0 {self.W:g} {self.H:g}" data-trim="{self.w}x{self.h}" data-bleed="{self.bleed}" data-unit="{u}">\n'
                f"{meta}<defs>{''.join(self.defs)}</defs>\n"
                + layer("background", "Background") + "\n"
                + layer("artwork", "Artwork") + "\n"
                + layer("text", "Text (editable)") + "\n"
                + layer("guides", "Guides — do not print", ' sodipodi:insensitive="true"') + "\n</svg>\n")

    def save(self, path: Path) -> Path:
        path = Path(path); path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(self.svg(), encoding="utf-8")
        return path

# ----------------------------------------------------------------------------- money
from decimal import Decimal, ROUND_HALF_UP

def halalas(v) -> int:
    return int((Decimal(str(v)) * 100).quantize(Decimal("1"), rounding=ROUND_HALF_UP))

def sar(h: int) -> str:
    sign = "-" if h < 0 else ""
    h = abs(h)
    return f"{sign}{h // 100:,}.{h % 100:02d}"

def totals(lines: list[dict], vat_rate: float, extra_discount="0") -> dict:
    """Line, subtotal, VAT and total in integer halalas. VAT is computed on the
    discounted subtotal and rounded half-up to the halala once, at document level."""
    rows, sub = [], 0
    for ln in lines:
        gross = halalas(ln["unit_price"]) * int(ln["qty"])
        disc = halalas(ln.get("discount", "0"))
        net = gross - disc
        rows.append({**ln, "gross": gross, "disc": disc, "net": net})
        sub += net
    doc_disc = halalas(extra_discount)
    taxable = sub - doc_disc
    vat = int((Decimal(taxable) * Decimal(str(vat_rate))).quantize(Decimal("1"), rounding=ROUND_HALF_UP))
    return {"rows": rows, "subtotal": sub, "doc_discount": doc_disc, "taxable": taxable,
            "vat": vat, "total": taxable + vat,
            "line_discounts": sum(r["disc"] for r in rows)}

AR_DIGITS = str.maketrans("0123456789", "٠١٢٣٤٥٦٧٨٩")
