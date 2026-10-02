"""Contact sheets of rendered previews for visual QA: python3 scripts/contact_sheet.py <dir|glob> out.jpg [cols] [cell]"""
import sys, glob, os
from PIL import Image, ImageDraw, ImageFont
src, out = sys.argv[1], sys.argv[2]
cols = int(sys.argv[3]) if len(sys.argv) > 3 else 4
cell = int(sys.argv[4]) if len(sys.argv) > 4 else 420
files = sorted(glob.glob(os.path.join(src, "**", "*.png"), recursive=True)) if os.path.isdir(src) else sorted(glob.glob(src))
rows = (len(files) + cols - 1) // cols
font = ImageFont.truetype(os.path.join(os.path.dirname(__file__), "..", "brand", "fonts", "Inter-Medium.ttf"), 13)
sheet = Image.new("RGB", (cols * cell, rows * (cell + 22)), "#E6E9ED")
d = ImageDraw.Draw(sheet)
for i, f in enumerate(files):
    im = Image.open(f).convert("RGBA"); im.thumbnail((cell - 12, cell - 12))
    bg = Image.new("RGBA", im.size, "#FFFFFF"); bg.alpha_composite(im)
    x, y = (i % cols) * cell, (i // cols) * (cell + 22)
    sheet.paste(bg.convert("RGB"), (x + (cell - im.width) // 2, y + 6 + (cell - 12 - im.height) // 2))
    d.text((x + 6, y + cell - 4), os.path.basename(f)[:58], fill="#0B1F3B", font=font)
sheet.save(out, quality=88)
print(out, len(files))
