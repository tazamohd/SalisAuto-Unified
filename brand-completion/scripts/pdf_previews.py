"""Rasterise PDF pages into previews/<category>/ for visual QA and the preview index.
   python3 scripts/pdf_previews.py <pdf dir or glob> <category> [dpi] [max_pages]"""
import sys, glob, os
import pymupdf
src, cat = sys.argv[1], sys.argv[2]
dpi = int(sys.argv[3]) if len(sys.argv) > 3 else 60
maxp = int(sys.argv[4]) if len(sys.argv) > 4 else 99
root = os.path.join(os.path.dirname(__file__), "..")
files = sorted(glob.glob(os.path.join(src, "*.pdf"))) if os.path.isdir(src) else sorted(glob.glob(src))
os.makedirs(os.path.join(root, "previews", cat), exist_ok=True)
n = 0
for f in files:
    d = pymupdf.open(f)
    for i, page in enumerate(d):
        if i >= maxp: break
        pix = page.get_pixmap(dpi=dpi)
        pix.save(os.path.join(root, "previews", cat, f"{os.path.splitext(os.path.basename(f))[0]}_p{i+1}.png")); n += 1
print(cat, len(files), "pdfs,", n, "pages")
