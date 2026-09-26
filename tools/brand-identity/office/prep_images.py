"""Build office/img/: logo PNGs, icon PNGs and backgrounds used by deck.js and docs.js.

Run after templates/ has rendered 00_foundations (for the pattern backgrounds):
    python3 prep_images.py
"""
import os, cairosvg
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
A = os.path.join(HERE, "..", "templates", "assets")
OUT = os.path.join(HERE, "img"); os.makedirs(OUT, exist_ok=True)
PAT = os.path.join(HERE, "..", "logo", "kit", "foundations", "pattern", "background")

for lang in ("en", "ar"):
    for way in ("full-colour", "reversed", "mono-white"):
        cairosvg.svg2png(url=f"{A}/logo/logo_{lang}_{way}.svg", write_to=f"{OUT}/logo_{lang}_{way}.png", output_width=1600)
for name in ["receipt-text", "file-check-2", "wrench", "layers", "building-2", "shield-check", "users", "smartphone", "car",
             "calendar-check", "message-square-quote", "sparkles", "phone", "mail", "globe", "map-pin"]:
    svg = open(f"{A}/icons/{name}.svg").read()
    for col, tag in (("#FFFFFF", "w"), ("#0A5ED7", "b")):
        cairosvg.svg2png(bytestring=svg.replace("currentColor", col).encode(), write_to=f"{OUT}/ic_{name}_{tag}.png", output_width=256)
for way in ("navy", "blue"):   # pattern backgrounds from logo/sheets.py
    Image.open(f"{PAT}/salis-auto_pattern_{way}_3840x2160.png").convert("RGB").resize((1920, 1080)).save(f"{OUT}/bg_{way}.jpg", quality=88)
print("img ready")
