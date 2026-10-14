"""Build a genuine vector Lottie of the SALIS AUTO logo intro from the ORIGINAL SVG paths.

Every subpath of the three logo groups (traces, dots, wordmark) is converted 1:1 to Lottie
bezier shapes (svgelements parses the path data; quadratics are raised to cubics exactly).
Fill rule even-odd and the trace gradient are preserved. Only opacity, scale and position
are animated; the final frame is the logo exactly as supplied.

    python3 scripts/motion/lottie_logo.py            # writes exports/lottie/*.json
"""
from __future__ import annotations
import json, re, sys
from pathlib import Path
from svgelements import Path as SPath, Move, Line, CubicBezier, QuadraticBezier, Close, Arc

ROOT = Path(__file__).resolve().parents[2]
VB = (62.25, 106.5, 397.75, 278.5)            # artwork bounds in the 500×500 master
FPS, OUT_FRAME = 30, 75                      # 2.5 s

def hexrgb(h):
    h = h.lstrip("#"); return [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]

def subpaths(d: str):
    """Yield lists of (vertex, in_tangent, out_tangent) per closed/open subpath."""
    p = SPath(d)
    cur, closed = [], False
    out = []
    def flush():
        nonlocal cur, closed
        if cur:
            # merge duplicated closing vertex
            if len(cur) > 1 and abs(cur[0][0][0] - cur[-1][0][0]) < 1e-6 and abs(cur[0][0][1] - cur[-1][0][1]) < 1e-6:
                cur[0][1] = cur[-1][1]; cur.pop()
            out.append((cur, closed))
        cur, closed = [], False
    for seg in p.segments():
        if isinstance(seg, Move):
            flush(); cur = [[(seg.end.x, seg.end.y), (0, 0), (0, 0)]]
        elif isinstance(seg, Line):
            cur.append([(seg.end.x, seg.end.y), (0, 0), (0, 0)])
        elif isinstance(seg, (CubicBezier, QuadraticBezier)):
            if isinstance(seg, QuadraticBezier):
                s0, c, e = seg.start, seg.control, seg.end
                c1 = (s0.x + 2 / 3 * (c.x - s0.x), s0.y + 2 / 3 * (c.y - s0.y)); c2 = (e.x + 2 / 3 * (c.x - e.x), e.y + 2 / 3 * (c.y - e.y))
            else:
                c1 = (seg.control1.x, seg.control1.y); c2 = (seg.control2.x, seg.control2.y)
            prev = cur[-1]
            prev[2] = (c1[0] - prev[0][0], c1[1] - prev[0][1])
            cur.append([(seg.end.x, seg.end.y), (c2[0] - seg.end.x, c2[1] - seg.end.y), (0, 0)])
        elif isinstance(seg, Close):
            closed = True
        elif isinstance(seg, Arc):
            raise ValueError("arcs are not expected in the logo master")
    flush()
    return out

def shape_items(d):
    items = []
    for verts, closed in subpaths(d):
        items.append({"ty": "sh", "ks": {"a": 0, "k": {"c": closed,
                      "v": [[round(v[0][0], 3), round(v[0][1], 3)] for v in verts],
                      "i": [[round(v[1][0], 3), round(v[1][1], 3)] for v in verts],
                      "o": [[round(v[2][0], 3), round(v[2][1], 3)] for v in verts]}}})
    return items

EASE_OUT = {"i": {"x": [0.2], "y": [1]}, "o": {"x": [0.3], "y": [0]}}
def kf(t0, t1, v0, v1):
    return {"a": 1, "k": [{"t": t0, "s": v0, **EASE_OUT}, {"t": t1, "s": v1}]}

def layer(name, ind, shapes, op, sc, pos, comp, scale):
    cx, cy = VB[0] + VB[2] / 2, VB[1] + VB[3] / 2
    p0 = [comp[0] / 2, comp[1] / 2]
    pos_k = kf(pos[0], pos[1], [p0[0], p0[1] + pos[2]], p0) if pos else {"a": 0, "k": p0}
    return {"ddd": 0, "ind": ind, "ty": 4, "nm": name, "sr": 1, "ip": 0, "op": OUT_FRAME, "st": 0, "bm": 0,
            "ks": {"o": kf(op[0], op[1], [0], [100]), "r": {"a": 0, "k": 0}, "p": pos_k, "a": {"a": 0, "k": [cx, cy]},
                   "s": kf(sc[0], sc[1], [scale * sc[2], scale * sc[2]], [scale, scale]) if sc else {"a": 0, "k": [scale, scale]}},
            "ao": 0, "shapes": shapes}

def build(variant: str, comp=(1000, 700)):
    svg = (ROOT / "brand" / "logo" / {"full-colour": "salis-auto_logo_full-colour.svg", "reversed": "salis-auto_logo_reversed-white.svg"}[variant]).read_text()
    groups = {gid: (attrs, re.findall(r' d="([^"]+)"', body)) for gid, attrs, body in
              re.findall(r'<g id="(\w+)"([^>]*)>(.*?)</g>', svg, re.S)}
    stops = re.findall(r'<stop offset="([\d.]+)" stop-color="(#[0-9A-Fa-f]{6})"', svg)
    scale = min((comp[0] - 120) / VB[2], (comp[1] - 120) / VB[3]) * 100
    layers = []
    def group_shapes(gid, fill):
        items = []
        for d in groups[gid][1]:
            items += shape_items(d)
        return [{"ty": "gr", "nm": gid, "it": items + [fill, {"ty": "tr", "p": {"a": 0, "k": [0, 0]}, "a": {"a": 0, "k": [0, 0]},
                 "s": {"a": 0, "k": [100, 100]}, "r": {"a": 0, "k": 0}, "o": {"a": 0, "k": 100}, "sk": {"a": 0, "k": 0}, "sa": {"a": 0, "k": 0}}]}]
    # traces: linear gradient (objectBoundingBox x1=0 y1=1 → x2=1 y2=0) over the traces bounds
    allpts = [pt for d in groups["traces"][1] for vs, _ in subpaths(d) for pt in (v[0] for v in vs)]
    xs, ys = [p[0] for p in allpts], [p[1] for p in allpts]
    g = []
    for off, col in stops:
        g += [float(off)] + hexrgb(col)
    gfill = {"ty": "gf", "nm": "trace gradient", "o": {"a": 0, "k": 100}, "r": 2, "t": 1,
             "s": {"a": 0, "k": [min(xs), max(ys)]}, "e": {"a": 0, "k": [max(xs), min(ys)]}, "g": {"p": len(stops), "k": {"a": 0, "k": g}}}
    def solid(gid):
        col = re.search(r'fill="(#[0-9A-Fa-f]{6})"', groups[gid][0]).group(1)
        return {"ty": "fl", "nm": f"{gid} fill", "o": {"a": 0, "k": 100}, "r": 2, "c": {"a": 0, "k": hexrgb(col) + [1]}}
    # restrained reveal: traces (0–0.8 s), dots (0.6–1.1 s), wordmark (0.95–1.45 s); hold to 2.5 s
    layers.append(layer("wordmark", 1, group_shapes("wordmark", solid("wordmark")), (28, 43), None, (28, 44, 14), comp, scale))
    layers.append(layer("dots", 2, group_shapes("dots", solid("dots")), (18, 30), (18, 32, 0.9), None, comp, scale))
    layers.append(layer("traces", 3, group_shapes("traces", gfill), (0, 20), (0, 24, 0.94), None, comp, scale))
    return {"v": "5.12.2", "fr": FPS, "ip": 0, "op": OUT_FRAME, "w": comp[0], "h": comp[1], "nm": f"SALIS AUTO logo intro — {variant}",
            "ddd": 0, "assets": [], "layers": layers,
            "meta": {"g": "brand-completion/scripts/motion/lottie_logo.py", "a": "SALISCO", "d": "Vector shapes from the original logo SVG; final frame equals the logo."}}

if __name__ == "__main__":
    out = ROOT / "exports" / "lottie"; out.mkdir(parents=True, exist_ok=True)
    for v in ("full-colour", "reversed"):
        j = build(v)
        (out / f"salis-auto_logo-intro_{v}.json").write_text(json.dumps(j, separators=(",", ":")), encoding="utf-8")
        n = sum(len(gr["it"]) - 2 for L in j["layers"] for gr in L["shapes"])
        print(v, "layers", len(j["layers"]), "subpaths", n, "bytes", (out / f"salis-auto_logo-intro_{v}.json").stat().st_size)
