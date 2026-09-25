"""SALIS AUTO colour, type and pattern assets."""
import json, math, os, random, struct
import variants as V
import logo_geom as G

OUT = os.path.join(V.OUT, "foundations")

# Source of truth: app/src/styles/tokens/colors.css (documented in docs/brand-guidelines.md §4)
PALETTE = [
    ("Primary", [("SALIS Blue", "#0A5ED7", "salis-blue", "Primary actions, active state, success, progress"),
                 ("SALIS Blue Bright", "#0BB3FF", "salis-blue-bright", "Information, dark-mode success, focus ring"),
                 ("SALIS Navy", "#0B1F3B", "salis-navy", "Sidebar, dark surfaces, formal print, wordmark"),
                 ("SALIS Orange", "#F97316", "salis-orange", "Warnings and critical CTAs only")]),
    ("Interaction", [("Blue Hover", "#0952C0", "salis-blue-hover", "Hover on primary"),
                     ("Blue Bright Hover", "#0AA3EE", "salis-blue-bright-hover", "Hover on informational"),
                     ("Orange Hover", "#EA580C", "salis-orange-hover", "Hover on orange"),
                     ("Orange Light", "#FB923C", "orange-light", "Orange tint fills")]),
    ("Surfaces", [("Navy Dark", "#1E3A5F", "navy-dark", "Raised navy surfaces"),
                  ("Ring Light", "#D7E5FA", "ring-light", "Focus ring, light mode"),
                  ("Ring Dark", "#173963", "ring-dark", "Focus ring, dark mode"),
                  ("White", "#FFFFFF", "white", "Page, light mode")]),
    ("Neutrals", [("Neutral 300", "#CBD5E1", "neutral-300", "Dividers"),
                  ("Neutral 400", "#94A3B8", "neutral-400", "Muted text, light mode"),
                  ("Page Dark", "#0E1117", "page-dark", "Page, dark mode"),
                  ("Card Dark", "#151A23", "card-dark", "Card surface, dark mode"),
                  ("Border Dark", "#232A36", "border-dark", "Borders, dark mode"),
                  ("Body Dark", "#E6EAF0", "body-dark", "Body text, dark mode"),
                  ("Muted Dark", "#9BA4B0", "muted-dark", "Muted text, dark mode")]),
]
ALL = [c for _, grp in PALETTE for c in grp]

def rgb(h): h = h.lstrip("#"); return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))
def cmyk(h):
    r, g, b = (v / 255 for v in rgb(h)); k = 1 - max(r, g, b)
    if k >= 1: return (0, 0, 0, 100)
    return tuple(round(v * 100) for v in ((1 - r - k) / (1 - k), (1 - g - k) / (1 - k), (1 - b - k) / (1 - k), k))
def lum(h):
    def ch(c):
        c /= 255; return c / 12.92 if c <= 0.03928 else ((c + 0.055) / 1.055) ** 2.4
    r, g, b = rgb(h); return 0.2126 * ch(r) + 0.7152 * ch(g) + 0.0722 * ch(b)
def contrast(a, b):
    la, lb = sorted((lum(a), lum(b)), reverse=True); return (la + 0.05) / (lb + 0.05)

def w(rel, data, mode="w"):
    p = f"{OUT}/{rel}"; os.makedirs(os.path.dirname(p), exist_ok=True)
    with open(p, mode) as f: f.write(data)

# ------------------------------------------------------------------ swatch files
def swatches():
    w("colour/salis-auto_colours.json", json.dumps(
        {grp: [{"name": n, "token": f"--{t}", "hex": h, "rgb": rgb(h), "cmyk_approx": cmyk(h), "use": u} for n, h, t, u in cs]
         for grp, cs in PALETTE} | {"gradient": {"token": "--salis-gradient", "css": "linear-gradient(135deg,#0A5ED7 0%,#0BB3FF 100%)"}},
        indent=2, ensure_ascii=False))
    w("colour/salis-auto_colours.css", ":root{\n" + "".join(f"  --{t}:{h}; /* {n} — {u} */\n" for n, h, t, u in ALL)
      + "  --salis-gradient:linear-gradient(135deg,#0A5ED7 0%,#0BB3FF 100%);\n}\n")
    w("colour/salis-auto.gpl", "GIMP Palette\nName: SALIS AUTO\nColumns: 4\n#\n" +
      "".join(f"{r:3d} {g:3d} {b:3d}\t{n}\n" for n, h, _, _ in ALL for r, g, b in [rgb(h)]))
    # Adobe Swatch Exchange (ASE 1.0), one group per palette row
    blocks = b""
    def name_bytes(s): return struct.pack(">H", len(s) + 1) + (s + "\0").encode("utf-16-be")
    count = 0
    for grp, cs in PALETTE:
        nb = name_bytes(f"SALIS AUTO {grp}"); blocks += struct.pack(">HI", 0xC001, len(nb)) + nb; count += 1
        for n, h, _, _ in cs:
            nb = name_bytes(n); r, g, b = (v / 255 for v in rgb(h))
            body = nb + b"RGB " + struct.pack(">fff", r, g, b) + struct.pack(">H", 0 if grp == "Primary" else 2)
            blocks += struct.pack(">HI", 0x0001, len(body)) + body; count += 1
        blocks += struct.pack(">HI", 0xC002, 0); count += 1
    w("colour/salis-auto.ase", b"ASEF" + struct.pack(">HHI", 1, 0, count) + blocks, "wb")

# ------------------------------------------------------------------ pattern
def pattern(seed=11, tile=1200, step=24):
    """Seamless circuit-trace tile in design space (0/45/90 degree traces, pads)."""
    rnd = random.Random(seed)
    n = tile // step
    occ = set()
    dirs = [(1, 0), (1, 1), (0, 1), (-1, 1), (-1, 0), (-1, -1), (0, -1), (1, -1)]
    traces = []
    def free(c): return all(((c[0] + dx) % n, (c[1] + dy) % n) not in occ for dx in (-1, 0, 1) for dy in (-1, 0, 1))
    for _ in range(4000):
        if len(traces) >= 95: break
        c = (rnd.randrange(n), rnd.randrange(n))
        if not free(c): continue
        d = rnd.choice([0, 2, 4, 6]); pts = [c]; cells = {c}
        for _ in range(rnd.randint(3, 7)):
            seg = rnd.randint(2, 5); ok = True; path = []
            cur = pts[-1]
            for _ in range(seg):
                nxt = (cur[0] + dirs[d][0], cur[1] + dirs[d][1])
                key = (nxt[0] % n, nxt[1] % n)
                if key in occ or any(((key[0] + a) % n, (key[1] + b) % n) in occ for a in (-1, 0, 1) for b in (-1, 0, 1)) or key in cells:
                    ok = False; break
                path.append(nxt); cur = nxt
            if not ok or not path: break
            pts.append(path[-1]); cells.update((p[0] % n, p[1] % n) for p in path)
            d = (d + rnd.choice([-1, 1])) % 8
        if len(pts) < 3: continue
        # mark occupied (with the intermediate cells)
        full = [pts[0]]
        for a, b in zip(pts, pts[1:]):
            k = max(abs(b[0] - a[0]), abs(b[1] - a[1]))
            for i in range(1, k + 1): full.append((a[0] + (b[0] - a[0]) * i // k, a[1] + (b[1] - a[1]) * i // k))
        occ.update((p[0] % n, p[1] % n) for p in full)
        end = rnd.choice(["pad", "pad", "pad", "dot", "butt"])
        start = rnd.choice(["pad", "butt", "butt"])
        accent = rnd.random() < 0.07
        traces.append((pts, start, end, accent))
    return traces, tile, step

def pattern_svg(traces, tile, step, fg="#0A5ED7", accent="#F97316", bg=None, sw=7.5, opacity=1.0, size=None, skew=True, reps=None):
    """reps=None -> one seamless tile; else fill a canvas (size) with the pattern, skewed like the badge."""
    def el(pts, start, end, acc, ox, oy):
        P = [(x * step + ox, y * step + oy) for x, y in pts]
        col = accent if acc else fg
        d = "M" + " L".join(f"{x:.1f} {y:.1f}" for x, y in P)
        s = f'<path d="{d}" fill="none" stroke="{col}" stroke-width="{sw}" stroke-linejoin="round" stroke-linecap="butt"/>'
        for (x, y), kind in ((P[0], start), (P[-1], end)):
            if kind == "pad": s += f'<circle cx="{x}" cy="{y}" r="{sw * 1.05:.1f}" fill="none" stroke="{accent if acc else fg}" stroke-width="{sw * 0.8:.1f}"/>'
            elif kind == "dot": s += f'<circle cx="{x}" cy="{y}" r="{sw * 1.1:.1f}" fill="{accent if (acc or kind == "dot") else fg}"/>'
        return s
    body = "".join(el(p, s, e, a, ox, oy) for p, s, e, a in traces for ox in (-tile, 0, tile) for oy in (-tile, 0, tile))
    if size is None:
        bgr = f'<rect width="{tile}" height="{tile}" fill="{bg}"/>' if bg else ""
        return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {tile} {tile}" width="{tile}" height="{tile}">{bgr}'
                f'<g opacity="{opacity}">{body}</g></svg>')
    W_, H_ = size
    t = math.tan(math.radians(G.SKEW_DEG)) if skew else 0.0
    def sh(x, y): return (x, y - t * x + t * W_ / 2)      # shear about the canvas centre
    out = []
    rng = int(math.ceil((H_ + t * W_) / tile)) + 1
    for p, s_, e_, acc in traces:
        col = accent if acc else fg
        for i in range(-1, int(W_ / tile) + 2):
            for j in range(-rng, rng + 1):
                P = [sh(x * step + i * tile, y * step + j * tile) for x, y in p]
                xs, ys = [q[0] for q in P], [q[1] for q in P]
                if max(xs) < -20 or min(xs) > W_ + 20 or max(ys) < -20 or min(ys) > H_ + 20: continue
                out.append(f'<path d="M' + " L".join(f"{x:.1f} {y:.1f}" for x, y in P) +
                           f'" fill="none" stroke="{col}" stroke-width="{sw}" stroke-linejoin="round"/>')
                for (x, y), kind in ((P[0], s_), (P[-1], e_)):
                    if kind == "pad": out.append(f'<circle cx="{x:.1f}" cy="{y:.1f}" r="{sw * 1.05:.1f}" fill="none" stroke="{col}" stroke-width="{sw * 0.8:.1f}"/>')
                    elif kind == "dot": out.append(f'<circle cx="{x:.1f}" cy="{y:.1f}" r="{sw * 1.1:.1f}" fill="{accent}"/>')
    bgr = f'<rect width="{W_}" height="{H_}" fill="{bg}"/>' if bg else ""
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W_} {H_}" width="{W_}" height="{H_}">{bgr}'
            f'<g opacity="{opacity}">' + "".join(out) + "</g></svg>")

PATTERN_WAYS = {  # name -> fg, accent, bg, opacity
    "navy":        ("#0A5ED7", "#F97316", "#0B1F3B", 0.6),
    "navy-subtle": ("#1E3A5F", "#1E3A5F", "#0B1F3B", 1.0),
    "white":       ("#D7E5FA", "#FDBA8C", "#FFFFFF", 1.0),
    "blue":        ("#FFFFFF", "#FFFFFF", "#0A5ED7", 0.18),
    "transparent-blue": ("#0A5ED7", "#F97316", None, 1.0),
    "transparent-white": ("#FFFFFF", "#FFFFFF", None, 1.0),
}

def patterns():
    import cairosvg
    traces, tile, step = pattern()
    for name, (fg, ac, bg, op) in PATTERN_WAYS.items():
        svg = pattern_svg(traces, tile, step, fg, ac, bg, opacity=op)
        w(f"pattern/tile/salis-auto_pattern-tile_{name}.svg", svg)
        cairosvg.svg2png(bytestring=svg.encode(), write_to=f"{OUT}/pattern/tile/salis-auto_pattern-tile_{name}_2400px.png", output_width=2400)
        if bg:
            for label, sz in (("3840x2160", (3840, 2160)), ("2160x3840", (2160, 3840)), ("5000x5000", (5000, 5000))):
                big = pattern_svg(traces, tile, step, fg, ac, bg, opacity=op, size=sz)
                w(f"pattern/background/salis-auto_pattern_{name}_{label}.svg", big)
                cairosvg.svg2png(bytestring=big.encode(), write_to=f"{OUT}/pattern/background/salis-auto_pattern_{name}_{label}.png")
    return traces, tile, step

if __name__ == "__main__":
    swatches(); patterns(); print("ok")
