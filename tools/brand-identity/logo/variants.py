"""SALIS AUTO logo system: lockups x colourways -> SVG masters."""
import math, os, json
import pathops
from pathops import Path, LineCap, LineJoin
import logo_geom as G

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "kit")

NAVY, BLUE, BRIGHT, ORANGE, WHITE, BLACK = "#0B1F3B", "#0A5ED7", "#0BB3FF", "#F97316", "#FFFFFF", "#000000"

# colourway -> (trace fill, accent fill, word fill, background or None)
COLOURWAYS = {
    "full-colour":   ("grad", ORANGE, NAVY, None),
    "reversed":      ("grad", ORANGE, WHITE, NAVY),
    "flat-colour":   (BLUE, ORANGE, NAVY, None),      # spot colour / embroidery / vinyl
    "mono-navy":     (NAVY, NAVY, NAVY, None),
    "mono-white":    (WHITE, WHITE, WHITE, NAVY),
    "mono-black":    (BLACK, BLACK, BLACK, None),
    "mono-blue":     (BLUE, BLUE, BLUE, None),
}

# ------------------------------------------------------------------ text -> path
def text_path(text, font, size, x, y, anchor="start", tracking=0.0, skew=False):
    """Shape with HarfBuzz and return outlined Path. (x,y) = baseline origin."""
    import uharfbuzz as hb
    from fontTools.ttLib import TTFont
    from fontTools.pens.recordingPen import DecomposingRecordingPen as _DRP
    blob = hb.Blob.from_file_path(font); face = hb.Face(blob); f = hb.Font(face)
    buf = hb.Buffer(); buf.add_str(text); buf.guess_segment_properties(); hb.shape(f, buf, {})
    tt = TTFont(font); gs = tt.getGlyphSet(); order = tt.getGlyphOrder(); upm = tt["head"].unitsPerEm
    s = size / upm; track = tracking * upm
    glyphs, adv = [], 0
    for info, pos in zip(buf.glyph_infos, buf.glyph_positions):
        pen = _DRP(gs); gs[order[info.codepoint]].draw(pen)
        glyphs.append((pen.value, adv + pos.x_offset, pos.y_offset)); adv += pos.x_advance + track
    adv -= track
    ox = x - (adv * s if anchor == "end" else adv * s / 2 if anchor == "middle" else 0)
    def tf(px, py):
        X, Y = ox + px * s, y - py * s
        return G.X((X, Y)) if skew else (X, Y)
    p = Path()
    for val, gx, gy in glyphs:
        for op, args in val:
            pts = [tf(px + gx, py + gy) for px, py in args]
            if op == "moveTo": p.moveTo(*pts[0])
            elif op == "lineTo": p.lineTo(*pts[0])
            elif op == "qCurveTo":
                for i in range(len(pts) - 1):
                    end = pts[i + 1] if i == len(pts) - 2 else ((pts[i][0] + pts[i + 1][0]) / 2, (pts[i][1] + pts[i + 1][1]) / 2)
                    p.quadTo(*pts[i], *end)
            elif op == "curveTo": p.cubicTo(*pts[0], *pts[1], *pts[2])
            elif op in ("closePath", "endPath"): p.close()
    return pathops.simplify(p, fix_winding=True)

FONT = os.environ.get("BRAND_FONTS", os.path.expanduser("~/.fonts")) + "/"
MONT_SB, MONT_B = FONT + "Montserrat_3.ttf", FONT + "Montserrat_4.ttf"
NOTO_SB, NOTO_B = FONT + "NotoSansArabic_3.ttf", FONT + "NotoSansArabic_4.ttf"

# ------------------------------------------------------------------ parts
def compact_pill():
    """Pill only: closed top, signature orange split bottom-left."""
    PT, PB_, R, L, Rc = G.PILL_T, G.PILL_B, G.R, G.PC_L, G.PC_R
    blue = G.PB().M((L[0], PT)).L((Rc[0], PT)).arc(Rc, R, 270, 450).L((272, PB_))
    blue_l = G.PB().M((L[0], PT)).arc(L, R, 270, 213)
    orange = G.PB().M((259, PB_)).L((L[0], PB_)).arc(L, R, 90, 203)
    return G.union([G.stroke(blue.p), G.stroke(blue_l.p)]), G.stroke(orange.p)

def icon_parts(simple=False):
    """Monogram: S + Lambda-A inside a short pill; optional circuit traces."""
    y0, y1 = G.PILL_T, G.PILL_B
    R = (y1 - y0) / 2; cl, cr = (222.0, (y0 + y1) / 2), (278.0, (y0 + y1) / 2)
    blue = [G.stroke(G.PB().M((cl[0], y0)).arc(cl, R, 270, 213).p),
            G.stroke(G.PB().M((cl[0], y0)).L((cr[0], y0)).arc(cr, R, 270, 450).L((251, y1)).p)]
    orange = [G.stroke(G.PB().M((238, y1)).L((cl[0], y1)).arc(cl, R, 90, 203).p)]
    if not simple:
        blue += [G.poly([(270, y0 + 4.5), (270, 176)]), G.pad((270, 163.4), G.PAD_L)]
        orange += [G.poly([(230, y1 - 4.5), (230, 322.5)]), G.pad((230, 335.6), G.PAD_L)]
    word = G.union([G.S_glyph(212), G.A_glyph(250.5)])
    return G.union(blue), G.union(orange), word

# ------------------------------------------------------------------ svg assembly
def d(p): return G.svg_d(p, 3)

def bbox(paths):
    bs = [p.bounds for p in paths if p.bounds != (0, 0, 0, 0)]
    return (min(b[0] for b in bs), min(b[1] for b in bs), max(b[2] for b in bs), max(b[3] for b in bs))

def grad_def(b, gid="salis-trace"):
    return (f'<linearGradient id="{gid}" gradientUnits="userSpaceOnUse" x1="{b[0]:.2f}" y1="{b[3]:.2f}" '
            f'x2="{b[2]:.2f}" y2="{b[1]:.2f}"><stop offset="0" stop-color="{BLUE}"/><stop offset="1" stop-color="{BRIGHT}"/></linearGradient>')

def svg_doc(layers, title, pad_frac=0.0, bg=None, square=False, bg_radius=0, extra_paths=None):
    """layers: list of (role, Path) where role in trace/accent/word/tag."""
    paths = [p for _, p in layers]
    b = bbox(paths)
    w, h = b[2] - b[0], b[3] - b[1]
    pad = pad_frac * max(w, h) if not square else 0
    x0, y0, W_, H_ = b[0] - pad, b[1] - pad, w + 2 * pad, h + 2 * pad
    if square:
        side = max(w, h) * (1 + 2 * pad_frac)
        x0, y0, W_, H_ = (b[0] + b[2]) / 2 - side / 2, (b[1] + b[3]) / 2 - side / 2, side, side
    return b, (x0, y0, W_, H_)

def render(layers, colourway, title, pad_frac=0.0, square=False, bg_override=None, radius=0.0, keep_bg=False):
    trace, accent, word, bg = COLOURWAYS[colourway]
    if bg_override is not None: bg = bg_override
    b, (x0, y0, W_, H_) = svg_doc(layers, title, pad_frac, square=square)
    fills = {"trace": "url(#salis-trace)" if trace == "grad" else trace, "accent": accent, "word": word, "tag": word}
    defs = f"<defs>{grad_def(b)}</defs>" if trace == "grad" else ""
    body = []
    if bg and keep_bg:
        rx = f' rx="{radius * W_:.2f}"' if radius else ""
        body.append(f'<rect x="{x0:.2f}" y="{y0:.2f}" width="{W_:.2f}" height="{H_:.2f}"{rx} fill="{bg}"/>')
    for role, p in layers:
        body.append(f'<path id="{role}-{len(body)}" fill="{fills[role]}" fill-rule="nonzero" d="{d(p)}"/>')
    vb = f"{x0:.2f} {y0:.2f} {W_:.2f} {H_:.2f}"
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{vb}" width="{W_:.2f}" height="{H_:.2f}" role="img" aria-label="{title}">'
            f'<title>{title}</title>{defs}' + "".join(body) + "</svg>")

def build_lockups():
    g = G.build()
    cb, co = compact_pill()
    ib, io, iw = icon_parts()
    sb, so, sw = icon_parts(simple=True)
    L = {}
    L["primary_en"] = [("trace", g["blue"]), ("accent", g["orange"]), ("word", g["latin"])]
    L["primary_ar"] = [("trace", g["blue"]), ("accent", g["orange"]), ("word", g["arabic"])]
    L["compact_en"] = [("trace", cb), ("accent", co), ("word", g["latin"])]
    L["compact_ar"] = [("trace", cb), ("accent", co), ("word", g["arabic"])]
    L["wordmark_en"] = [("word", g["latin"])]
    L["wordmark_ar"] = [("word", g["arabic"])]
    L["icon"] = [("trace", ib), ("accent", io), ("word", iw)]
    L["icon-simple"] = [("trace", sb), ("accent", so), ("word", sw)]
    # horizontal: badge + divider + bilingual tagline block
    bb = bbox([g["blue"], g["orange"], g["latin"]])
    tx = bb[2] + 52; cy = (bb[1] + bb[3]) / 2
    en1 = text_path("Workshop Management.", MONT_B, 40, tx, cy - 30)
    en2 = text_path("Saudi Standard.", MONT_B, 40, tx, cy + 18)
    arabic = "إدارة ورش السيارات. معيار سعودي."
    ar0 = text_path(arabic, NOTO_SB, 37, 0, 0)
    ar = text_path(arabic, NOTO_SB, 37, tx + (ar0.bounds[2] - ar0.bounds[0]), cy + 76, anchor="end")
    tb = bbox([en1, en2, ar])
    div = Path(); dx = bb[2] + 28
    div.moveTo(dx, tb[1] - 4); div.lineTo(dx + 2.2, tb[1] - 4); div.lineTo(dx + 2.2, tb[3] + 4); div.lineTo(dx, tb[3] + 4); div.close()
    tag = G.union([en1, en2, ar])
    L["horizontal_en"] = [("trace", g["blue"]), ("accent", g["orange"]), ("word", g["latin"]), ("accent", div), ("tag", tag)]
    return L

TITLES = {"primary_en": "SALIS AUTO", "primary_ar": "سلس اوتو", "compact_en": "SALIS AUTO", "compact_ar": "سلس اوتو",
          "wordmark_en": "SALIS AUTO", "wordmark_ar": "سلس اوتو", "icon": "SALIS AUTO", "icon-simple": "SALIS AUTO", "horizontal_en": "SALIS AUTO — Workshop Management. Saudi Standard."}

def main():
    L = build_lockups()
    os.makedirs(OUT, exist_ok=True)
    index = []
    for name, layers in L.items():
        for cw in COLOURWAYS:
            if name.startswith("wordmark") and cw in ("flat-colour", "full-colour"):
                continue  # wordmark is single-colour by nature; navy covers it
            roles = {r for r, _ in layers}
            if roles == {"word"} and cw == "reversed":
                continue
            for bgmode in ("transparent", "background") if COLOURWAYS[cw][3] else ("transparent",):
                keep = bgmode == "background"
                fn = f"salis-auto_logo_{name}_{cw}{'_on-navy' if keep else ''}.svg"
                svg = render(layers, cw, TITLES[name], pad_frac=0.0, keep_bg=keep)
                if keep:  # backgrounds get clear space = 1/4 of the height
                    sq = name.startswith("icon")
                    svg = render(layers, cw, TITLES[name], pad_frac=0.16 if sq else 0.12, keep_bg=True, square=sq)
                os.makedirs(f"{OUT}/logo/{name}/svg", exist_ok=True)
                open(f"{OUT}/logo/{name}/svg/{fn}", "w").write(svg)
                index.append(f"logo/{name}/svg/{fn}")
    json.dump(index, open(f"{OUT}/logo_index.json", "w"), indent=1)
    print(len(index), "svgs")

if __name__ == "__main__":
    main()
