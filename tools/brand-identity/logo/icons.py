"""SALIS AUTO app icons & favicons, from the icon lockups."""
import io, json, os
import cairosvg
from PIL import Image
import variants as V

OUT = os.path.join(V.OUT, "icons")
NAVY, BLUE, BRIGHT, ORANGE, WHITE = V.NAVY, V.BLUE, V.BRIGHT, V.ORANGE, V.WHITE

L = V.build_lockups()
import logo_geom as G
def micro_mark():
    """16-32px mark: one heavy S inside a round split pill."""
    y0, y1 = G.PILL_T, G.PILL_B; R = (y1 - y0) / 2; c = (250.0, (y0 + y1) / 2)
    ring_w = 13.0
    blue = G.stroke(G.PB().arc(c, R, 213, 450 - 16).p, ring_w)
    orange = G.stroke(G.PB().arc(c, R, 90 + 16, 203).p, ring_w)
    G.WL, G.TOP, G.BASE = 12.5, c[1] - 24, c[1] + 24      # heavier, taller S for tiny sizes
    s_ = G.S_glyph(250 - 17, 34.0)
    G.WL, G.TOP, G.BASE = 9.6, 229.0, 270.0
    return [("trace", blue), ("accent", orange), ("word", s_)]
MARK = {"full": L["icon"], "simple": L["icon-simple"], "micro": micro_mark()}

THEMES = {  # name -> (bg, trace, accent, word)
    "navy":  (NAVY, "grad", ORANGE, WHITE),
    "light": (WHITE, "grad", ORANGE, NAVY),
    "blue":  ("bggrad", WHITE, ORANGE, WHITE),
}

def icon_svg(theme="navy", mark="full", size=1024, scale=0.64, radius=0.0, bg=True, mono=None):
    """Square icon. scale = mark's larger side as a fraction of the canvas."""
    layers = MARK[mark]
    b = V.bbox([p for _, p in layers])
    w, h = b[2] - b[0], b[3] - b[1]
    s = size * scale / max(w, h)
    tx, ty = size / 2 - (b[0] + w / 2) * s, size / 2 - (b[1] + h / 2) * s
    bgc, trace, accent, word = THEMES[theme]
    if mono: trace = accent = word = mono
    defs = ""
    if trace == "grad":
        defs += (f'<linearGradient id="t" gradientUnits="userSpaceOnUse" x1="{b[0]}" y1="{b[3]}" x2="{b[2]}" y2="{b[1]}">'
                 f'<stop offset="0" stop-color="{BLUE}"/><stop offset="1" stop-color="{BRIGHT}"/></linearGradient>')
    if bgc == "bggrad":
        defs += (f'<linearGradient id="bg" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stop-color="{BLUE}"/>'
                 f'<stop offset="1" stop-color="{BRIGHT}"/></linearGradient>')
    fills = {"trace": "url(#t)" if trace == "grad" else trace, "accent": accent, "word": word, "tag": word}
    rect = ""
    if bg:
        fill = "url(#bg)" if bgc == "bggrad" else bgc
        rx = f' rx="{radius * size:.2f}"' if radius else ""
        rect = f'<rect width="{size}" height="{size}"{rx} fill="{fill}"/>'
    paths = "".join(f'<path fill="{fills[r]}" d="{V.d(p)}"/>' for r, p in layers)
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {size} {size}" width="{size}" height="{size}">'
            f'<defs>{defs}</defs>{rect}<g transform="translate({tx:.3f} {ty:.3f}) scale({s:.5f})">{paths}</g></svg>')

def png(svg, px, path):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    cairosvg.svg2png(bytestring=svg.encode(), write_to=path, output_width=px, output_height=px)

def mark_for(px): return "full" if px >= 128 else "simple" if px > 40 else "micro"

def write(rel, text):
    p = f"{OUT}/{rel}"; os.makedirs(os.path.dirname(p), exist_ok=True); open(p, "w").write(text)

def main():
    # 1. masters — every theme, both marks, square + rounded, SVG + 4096 PNG
    for th in THEMES:
        for mk in ("full", "simple", "micro"):
            for shape, rad in (("square", 0), ("rounded", 0.2237)):
                svg = icon_svg(th, mk, 1024, scale=0.72 if mk == "full" else 0.70, radius=rad)
                write(f"master/svg/salis-auto_icon_{th}_{mk}_{shape}.svg", svg)
                png(svg, 4096, f"{OUT}/master/png/salis-auto_icon_{th}_{mk}_{shape}_4096px.png")
                png(svg, 1024, f"{OUT}/master/png/salis-auto_icon_{th}_{mk}_{shape}_1024px.png")

    # 2. iOS AppIcon.appiconset (full-bleed, no alpha; iOS applies its own mask)
    ios = [("iphone", 20, [2, 3]), ("iphone", 29, [2, 3]), ("iphone", 40, [2, 3]), ("iphone", 60, [2, 3]),
           ("ipad", 20, [1, 2]), ("ipad", 29, [1, 2]), ("ipad", 40, [1, 2]), ("ipad", 76, [1, 2]),
           ("ipad", 83.5, [2]), ("ios-marketing", 1024, [1])]
    images, done = [], set()
    for idiom, pt, scales in ios:
        for sc in scales:
            px = int(pt * sc); fn = f"AppIcon-{px}.png"
            if fn not in done:
                svg = icon_svg("navy", mark_for(px), 1024, scale=0.72 if px >= 128 else 0.78)
                png(svg, px, f"{OUT}/ios/AppIcon.appiconset/{fn}")
                im = Image.open(f"{OUT}/ios/AppIcon.appiconset/{fn}").convert("RGB"); im.save(f"{OUT}/ios/AppIcon.appiconset/{fn}")
                done.add(fn)
            images.append({"idiom": idiom, "size": f"{pt:g}x{pt:g}", "scale": f"{sc}x", "filename": fn})
    write("ios/AppIcon.appiconset/Contents.json", json.dumps({"images": images, "info": {"author": "salis-auto", "version": 1}}, indent=2))

    # 3. Android: legacy launcher (rounded square), adaptive layers, Play Store
    for dens, px in (("mdpi", 48), ("hdpi", 72), ("xhdpi", 96), ("xxhdpi", 144), ("xxxhdpi", 192)):
        svg = icon_svg("navy", mark_for(px), 1024, scale=0.62, radius=0.18)
        png(svg, px, f"{OUT}/android/res/mipmap-{dens}/ic_launcher.png")
        svg = icon_svg("navy", mark_for(px), 1024, scale=0.58, radius=0.5)
        png(svg, px, f"{OUT}/android/res/mipmap-{dens}/ic_launcher_round.png")
        ad = int(px * 108 / 48)  # adaptive layer is 108dp
        # foreground: mark inside the 66dp safe zone of the 108dp layer (~0.61), transparent
        png(icon_svg("navy", "full", 1024, scale=0.50, bg=False), ad, f"{OUT}/android/res/mipmap-{dens}/ic_launcher_foreground.png")
        png(icon_svg("navy", "full", 1024, scale=0.50, bg=False, mono=WHITE), ad, f"{OUT}/android/res/mipmap-{dens}/ic_launcher_monochrome.png")
        png(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><rect width="10" height="10" fill="{NAVY}"/></svg>', ad,
            f"{OUT}/android/res/mipmap-{dens}/ic_launcher_background.png")
    write("android/res/mipmap-anydpi-v26/ic_launcher.xml",
          '<?xml version="1.0" encoding="utf-8"?>\n<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">\n'
          '    <background android:drawable="@mipmap/ic_launcher_background"/>\n    <foreground android:drawable="@mipmap/ic_launcher_foreground"/>\n'
          '    <monochrome android:drawable="@mipmap/ic_launcher_monochrome"/>\n</adaptive-icon>\n')
    write("android/res/mipmap-anydpi-v26/ic_launcher_round.xml", open(f"{OUT}/android/res/mipmap-anydpi-v26/ic_launcher.xml").read())
    png(icon_svg("navy", "full", 1024, scale=0.64), 512, f"{OUT}/android/play-store-icon_512.png")

    # 4. PWA
    png(icon_svg("navy", "full", 1024, scale=0.64), 192, f"{OUT}/web/icon-192.png")
    png(icon_svg("navy", "full", 1024, scale=0.64), 512, f"{OUT}/web/icon-512.png")
    png(icon_svg("navy", "full", 1024, scale=0.52), 512, f"{OUT}/web/icon-maskable-512.png")   # 80% safe circle
    png(icon_svg("navy", "full", 1024, scale=0.52), 192, f"{OUT}/web/icon-maskable-192.png")
    write("web/site.webmanifest", json.dumps({
        "name": "SALIS AUTO", "short_name": "SALIS AUTO", "theme_color": NAVY, "background_color": NAVY, "display": "standalone",
        "icons": [{"src": "/icon-192.png", "sizes": "192x192", "type": "image/png"},
                  {"src": "/icon-512.png", "sizes": "512x512", "type": "image/png"},
                  {"src": "/icon-maskable-192.png", "sizes": "192x192", "type": "image/png", "purpose": "maskable"},
                  {"src": "/icon-maskable-512.png", "sizes": "512x512", "type": "image/png", "purpose": "maskable"}]}, indent=2))

    # 5. Favicons
    png(icon_svg("navy", "full", 1024, scale=0.66), 180, f"{OUT}/web/apple-touch-icon.png")
    Image.open(f"{OUT}/web/apple-touch-icon.png").convert("RGB").save(f"{OUT}/web/apple-touch-icon.png")
    for px in (16, 32, 48, 96):
        png(icon_svg("navy", "micro" if px <= 32 else "simple", 1024, scale=0.84 if px <= 32 else 0.86, radius=0.2), px, f"{OUT}/web/favicon-{px}.png")
    ims = [Image.open(f"{OUT}/web/favicon-{px}.png") for px in (16, 32, 48)]
    ims[2].save(f"{OUT}/web/favicon.ico", sizes=[(16, 16), (32, 32), (48, 48)], append_images=ims[:2])
    # adaptive SVG favicon: transparent, letters flip white in dark UI
    fav = icon_svg("light", "micro", 64, scale=0.94, bg=False)
    fav = fav.replace(f'fill="{NAVY}"', 'class="w" fill="' + NAVY + '"', 1)
    fav = fav.replace("<defs>", '<style>@media (prefers-color-scheme: dark){.w{fill:#FFFFFF}}</style><defs>', 1)
    write("web/favicon.svg", fav)
    write("web/safari-pinned-tab.svg", icon_svg("light", "micro", 64, scale=0.94, bg=False, mono="#000000"))
    for px, name in ((150, "mstile-150x150"), (310, "mstile-310x310")):
        png(icon_svg("navy", "full", 1024, scale=0.5), px, f"{OUT}/web/{name}.png")
    write("web/browserconfig.xml", f'<?xml version="1.0" encoding="utf-8"?>\n<browserconfig><msapplication><tile>'
          f'<square150x150logo src="/mstile-150x150.png"/><square310x310logo src="/mstile-310x310.png"/>'
          f'<TileColor>{NAVY}</TileColor></tile></msapplication></browserconfig>\n')
    write("web/head-snippet.html",
          '<link rel="icon" href="/favicon.ico" sizes="48x48">\n<link rel="icon" href="/favicon.svg" type="image/svg+xml">\n'
          '<link rel="apple-touch-icon" href="/apple-touch-icon.png">\n<link rel="mask-icon" href="/safari-pinned-tab.svg" color="#0B1F3B">\n'
          '<link rel="manifest" href="/site.webmanifest">\n<meta name="theme-color" content="#0B1F3B">\n'
          '<meta name="msapplication-config" content="/browserconfig.xml">\n')

    # 6. Social avatar (circle-safe) — every theme
    for th in THEMES:
        svg = icon_svg(th, "full", 1024, scale=0.58)
        write(f"social/svg/salis-auto_avatar_{th}.svg", svg)
        for px in (400, 1024, 2048):
            png(svg, px, f"{OUT}/social/png/salis-auto_avatar_{th}_{px}px.png")
    print("icons done")

if __name__ == "__main__":
    main()
