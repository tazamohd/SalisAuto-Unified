"""SALIS AUTO logo — geometric master.

Everything is drawn on an orthogonal design grid (traces run at 0/45/90 degrees,
the pill is a stadium), then sheared with one exact affine transform so the
badge keeps its forward lean. Strokes are outlined and unioned with Skia
PathOps, so every export is clean filled paths with true curves.
"""
import math, os
import pathops
from pathops import Path, LineCap, LineJoin, PathOp

SKEW_DEG = 12.0          # forward lean of the badge
CX, CY = 250.0, 250.0    # shear origin (design centre)
DX, DY = 2.25, -1.25   # fitted to the approved artwork
W = 10.0                 # trace + pill stroke
WL = 9.6                 # letter stroke
T = math.tan(math.radians(SKEW_DEG))

def X(p):
    """Design space -> screen space (vertical lines stay vertical)."""
    x, y = p
    return (x + DX, y - T * (x - CX) + DY)

# ---------- path builders (design space in, screen-space Path out) ----------
class PB:
    def __init__(self):
        self.p = Path(); self.cur = None
    def M(self, pt):
        self.p.moveTo(*X(pt)); self.cur = pt; return self
    def L(self, pt):
        self.p.lineTo(*X(pt)); self.cur = pt; return self
    def C(self, c1, c2, pt):
        self.p.cubicTo(*X(c1), *X(c2), *X(pt)); self.cur = pt; return self
    def arc(self, c, r, a0, a1):
        """Circular arc in design space from angle a0 to a1 (deg, y-down)."""
        n = max(1, int(math.ceil(abs(a1 - a0) / 90.0)))
        da = (a1 - a0) / n
        for i in range(n):
            t0 = math.radians(a0 + i * da); t1 = math.radians(a0 + (i + 1) * da)
            k = 4 / 3 * math.tan((t1 - t0) / 4)
            p0 = (c[0] + r * math.cos(t0), c[1] + r * math.sin(t0))
            p3 = (c[0] + r * math.cos(t1), c[1] + r * math.sin(t1))
            c1 = (p0[0] - k * r * math.sin(t0), p0[1] + k * r * math.cos(t0))
            c2 = (p3[0] + k * r * math.sin(t1), p3[1] - k * r * math.cos(t1))
            if self.cur is None: self.M(p0)
            self.C(c1, c2, p3)
        return self
    def Z(self):
        self.p.close(); return self

def stroke(path, w=W, cap=LineCap.BUTT_CAP, join=LineJoin.ROUND_JOIN):
    p = Path(); p.addPath(path); p.stroke(w, cap, join, 4)
    p.convertConicsToQuads(0.0005)
    return p

def poly(pts, w=W, cap=LineCap.BUTT_CAP, join=LineJoin.ROUND_JOIN):
    b = PB().M(pts[0])
    for q in pts[1:]: b.L(q)
    return stroke(b.p, w, cap, join)

def circle_screen(c, r):
    """True circle, centred on the sheared design point."""
    x, y = X(c); k = 0.5522847498 * r
    p = Path(); p.moveTo(x + r, y)
    p.cubicTo(x + r, y + k, x + k, y + r, x, y + r)
    p.cubicTo(x - k, y + r, x - r, y + k, x - r, y)
    p.cubicTo(x - r, y - k, x - k, y - r, x, y - r)
    p.cubicTo(x + k, y - r, x + r, y - k, x + r, y)
    p.close(); return p

def ring(c, ro, ri):
    return pathops.op(circle_screen(c, ro), circle_screen(c, ri), PathOp.DIFFERENCE)

PAD_L = (13.0, 5.6)   # large pad: outer, hole
PAD_S = (10.6, 4.4)   # small pad

def pad(c, size): return ring(c, *size)

def trace_from_pad(c, size, pts):
    """Trace that leaves a pad along the first segment direction."""
    (x0, y0), (x1, y1) = c, pts[0]
    d = math.hypot(x1 - x0, y1 - y0); ux, uy = (x1 - x0) / d, (y1 - y0) / d
    start = (x0 + ux * (size[0] - 1.5), y0 + uy * (size[0] - 1.5))
    return poly([start] + pts)

def teardrop(c, r, hole, tip):
    cx, cy = X(c); tx, ty = X(tip)
    d = math.hypot(tx - cx, ty - cy); base = math.atan2(ty - cy, tx - cx)
    a = math.acos(r / d)
    p1 = (cx + r * math.cos(base + a), cy + r * math.sin(base + a))
    p2 = (cx + r * math.cos(base - a), cy + r * math.sin(base - a))
    tri = Path(); tri.moveTo(*p1); tri.lineTo(tx, ty); tri.lineTo(*p2); tri.lineTo(cx, cy); tri.close()
    body = union([circle_screen(c, r), tri])
    return pathops.op(body, circle_screen(c, hole), PathOp.DIFFERENCE)

def union(paths):
    out = Path(); pathops.union(paths, out.getPen()); return out

# ---------------------------------- geometry ----------------------------------
PILL_T, PILL_B = 208.5, 290.5
R = (PILL_B - PILL_T) / 2
PC_L, PC_R = (110.0, (PILL_T + PILL_B) / 2), (406.0, (PILL_T + PILL_B) / 2)

def blue_traces():
    s = []
    # pill: top-left run + left shoulder
    s.append(stroke(PB().M((236, PILL_T)).L((PC_L[0], PILL_T)).arc(PC_L, R, 270, 213).p))
    # pill: right run joined to the incoming trace (one continuous line)
    b = PB().M((257, 152)).L((275, 170)).L((275, PILL_T)).L((PC_R[0], PILL_T)).arc(PC_R, R, 270, 450).L((272, PILL_B))
    s.append(stroke(b.p))
    # upper traces
    s.append(poly([(167, 145.5), (190, 145.5), (230.5, 186), (230.5, 195)]))
    s.append(trace_from_pad((205.5, 116.5), PAD_S, [(250, 161), (250, 213.5)]))
    s.append(pad((205.5, 116.5), PAD_S))
    s.append(pad((121, 177), PAD_S))
    s.append(teardrop((157.5, 179), 12.6, 5.4, (190.5, 193.5)))
    tri = PB().M((202.5, 194.5)).L((208.5, 185)).L((214.5, 194.5)).Z().p
    s.append(stroke(tri, 1.6, LineCap.ROUND_CAP, LineJoin.ROUND_JOIN)); s.append(tri)
    s.append(poly([(300, 182), (300, 196)]))
    s.append(poly([(309, 141), (323, 155), (360, 155), (380, 175), (380, 193.5)]))
    s.append(poly([(271, 134), (313, 176), (350, 176), (361, 187), (361, 193.5)]))
    s.append(poly([(319, 193.5), (397, 193.5), (404, 200.5)]))
    # lower traces
    s.append(poly([(186, 305), (186, 345), (199, 358), (222, 358)]))
    s.append(poly([(208.5, 305), (208.5, 316)], w=10.5))
    s.append(poly([(231, 305), (231, 341)]))
    s.append(poly([(253, 305), (253, 322), (270, 339), (270, 350)]))
    s.append(poly([(276, 305), (276, 318), (292, 334), (292, 354)]))
    s.append(poly([(296, 305), (350, 359), (385, 359), (399, 345), (399, 322)]))
    s.append(poly([(326, 310), (349, 333), (381, 333)]))
    s.append(poly([(352, 306), (358, 312), (405, 312)]))
    s.append(pad((420, 322), PAD_S))
    s.append(pad((234, 364), PAD_S))
    s.append(pad((306, 380), PAD_S))
    return union(s)

def orange_traces():
    s = []
    s.append(stroke(PB().M((259, PILL_B)).L((PC_L[0], PILL_B)).arc(PC_L, R, 90, 203).p))
    s.append(trace_from_pad((117, 317.5), PAD_S, [(170, 317.5)]))
    s.append(pad((117, 317.5), PAD_S))
    s.append(pad((145, 141), PAD_L))
    s.append(pad((242, 126), PAD_L))
    s.append(pad((269, 375), PAD_L))
    s.append(circle_screen((297, 129), 8.2))
    return union(s)

# ------------------------------ Latin wordmark ------------------------------
TOP, BASE = 229.0, 270.0
h = WL / 2

def S_glyph(x0, w=32.0):
    yt, ym, yb = TOP + h, (TOP + BASE) / 2, BASE - h
    r = (ym - yt) / 2
    xl, xr = x0 + h + r, x0 + w - h - r
    b = PB().M((x0 + w, yt)).L((xl, yt)).arc((xl, yt + r), r, 270, 90).L((xr, ym)).arc((xr, ym + r), r, 270, 450).L((x0, yb))
    return stroke(b.p, WL, LineCap.BUTT_CAP, LineJoin.ROUND_JOIN)

def A_glyph(x0, w=38.0, apex_over=1.6):
    ax = x0 + w / 2; top = TOP - apex_over
    leg = 10.0                                  # horizontal leg width at baseline
    slope = (w / 2) / (BASE - top)              # dx per dy
    inner_top = BASE - (w / 2 - leg) / slope
    b = PB().M((x0, BASE)).L((ax, top)).L((x0 + w, BASE)).L((x0 + w - leg, BASE)).L((ax, inner_top)).L((x0 + leg, BASE)).Z()
    return b.p

def L_glyph(x0, w=32.0):
    return poly([(x0 + h, TOP), (x0 + h, BASE - h), (x0 + w, BASE - h)], WL, LineCap.BUTT_CAP, LineJoin.MITER_JOIN)

def I_glyph(x0):
    return poly([(x0 + h, TOP), (x0 + h, BASE)], WL)

def U_glyph(x0, w=34.0, rc=10.0):
    xl, xr, yb = x0 + h, x0 + w - h, BASE - h
    b = PB().M((xl, TOP)).L((xl, yb - rc)).arc((xl + rc, yb - rc), rc, 180, 90).L((xr - rc, yb)).arc((xr - rc, yb - rc), rc, 90, 0).L((xr, TOP))
    return stroke(b.p, WL)

def T_glyph(x0, w=36.0):
    bar = poly([(x0, TOP + h), (x0 + w, TOP + h)], WL)
    stem = poly([(x0 + w / 2, TOP), (x0 + w / 2, BASE)], WL)
    return union([bar, stem])

def O_glyph(x0, w=43.0, rc=12.5):
    xl, xr, yt, yb = x0 + h, x0 + w - h, TOP + h, BASE - h
    b = PB().M((xl + rc, yt)).L((xr - rc, yt)).arc((xr - rc, yt + rc), rc, 270, 360).L((xr, yb - rc)) \
        .arc((xr - rc, yb - rc), rc, 0, 90).L((xl + rc, yb)).arc((xl + rc, yb - rc), rc, 90, 180) \
        .L((xl, yt + rc)).arc((xl + rc, yt + rc), rc, 180, 270).Z()
    return stroke(b.p, WL)

LATIN = [(S_glyph, 95), (A_glyph, 131), (L_glyph, 175), (I_glyph, 212), (S_glyph, 227),
         (A_glyph, 263), (U_glyph, 306), (T_glyph, 344), (O_glyph, 385)]

def wordmark_latin():
    return union([f(x) for f, x in LATIN])

# ------------------------------ Arabic wordmark ------------------------------
def wordmark_arabic(text="سلس اوتو", font=None):
    import uharfbuzz as hb
    font = font or os.path.join(os.environ.get("BRAND_FONTS", os.path.expanduser("~/.fonts")), "NotoSansArabic_4.ttf")
    from fontTools.ttLib import TTFont
    from fontTools.pens.recordingPen import DecomposingRecordingPen as _DRP
    blob = hb.Blob.from_file_path(font); face = hb.Face(blob); hbfont = hb.Font(face)
    buf = hb.Buffer(); buf.add_str(text); buf.guess_segment_properties()
    hb.shape(hbfont, buf, {})
    tt = TTFont(font); gs = tt.getGlyphSet(); order = tt.getGlyphOrder(); upm = tt["head"].unitsPerEm
    recs, x = [], 0
    for info, pos in zip(buf.glyph_infos, buf.glyph_positions):
        pen = _DRP(gs); gs[order[info.codepoint]].draw(pen)
        recs.append((pen.value, x + pos.x_offset, pos.y_offset)); x += pos.x_advance
    # bounds in font units to fit the pill interior
    xs, ys = [], []
    for val, ox, oy in recs:
        for op, args in val:
            for (px, py) in args: xs.append(px + ox); ys.append(py + oy)
    fx0, fx1, fy0, fy1 = min(xs), max(xs), min(ys), max(ys)
    box_w, box_h = 318.0, 58.0             # target inside the pill (design units)
    s = min(box_w / (fx1 - fx0), box_h / (fy1 - fy0))
    cxd, cyd = 258.0, (PILL_T + PILL_B) / 2 + 1.5
    def tf(px, py): return (cxd + (px - (fx0 + fx1) / 2) * s, cyd - (py - (fy0 + fy1) / 2) * s)
    p = Path()
    for val, ox, oy in recs:
        start = None
        for op, args in val:
            pts = [X(tf(px + ox, py + oy)) for px, py in args]
            if op == "moveTo": p.moveTo(*pts[0]); start = pts[0]
            elif op == "lineTo": p.lineTo(*pts[0])
            elif op == "qCurveTo":
                # TrueType implied on-curve points
                q = pts
                for i in range(len(q) - 1):
                    c = q[i]
                    end = q[i + 1] if i == len(q) - 2 else ((q[i][0] + q[i + 1][0]) / 2, (q[i][1] + q[i + 1][1]) / 2)
                    p.quadTo(*c, *end)
            elif op == "curveTo": p.cubicTo(*pts[0], *pts[1], *pts[2])
            elif op in ("closePath", "endPath"): p.close()
    out = pathops.simplify(p, fix_winding=True)
    return out

def svg_d(path, prec=2):
    from fontTools.pens.svgPathPen import SVGPathPen
    class G(dict):
        def __missing__(self, k): return None
    pen = SVGPathPen(None, ntos=lambda v: ("%.*f" % (prec, v)).rstrip("0").rstrip("."))
    path.draw(pen)
    return pen.getCommands()

def bounds(*paths):
    b = [p.bounds for p in paths]
    return (min(x[0] for x in b), min(x[1] for x in b), max(x[2] for x in b), max(x[3] for x in b))

def build():
    return {"blue": blue_traces(), "orange": orange_traces(),
            "latin": wordmark_latin(), "arabic": wordmark_arabic()}

if __name__ == "__main__":
    import json, sys
    g = build()
    out = {k: svg_d(v) for k, v in g.items()}
    out["bounds_latin"] = bounds(g["blue"], g["orange"], g["latin"])
    json.dump(out, open(sys.argv[1], "w"))
    print("bounds", out["bounds_latin"], {k: len(v) for k, v in out.items() if k != "bounds_latin"})
