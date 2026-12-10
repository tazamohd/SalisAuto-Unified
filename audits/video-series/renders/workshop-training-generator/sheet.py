"""Contact sheet of captured shots with their highlight boxes drawn (for checking).  python sheet.py en [scene,...]"""
import json, sys, glob, os
from PIL import Image, ImageDraw
lang = sys.argv[1]; only = sys.argv[2].split(',') if len(sys.argv) > 2 else None
m = json.load(open('shots/shots.json', encoding='utf-8'))
keys = sorted(k for k in m if k.startswith(lang + '-') and (not only or k.split('-')[1][1:].lstrip('0') in only or k.split('-')[1][1:] in only))
W, H = 640, 360; cols = 3
sh = Image.new('RGB', (W * cols, H * ((len(keys) + cols - 1) // cols)), 'white')
for i, k in enumerate(keys):
    im = Image.open(f'shots/{k}.jpg').convert('RGB'); d = ImageDraw.Draw(im)
    if m[k]['rect']:
        x, y, w, h = m[k]['rect']; d.rectangle([x, y, x + w, y + h], outline=(255, 0, 80), width=8)
    d.text((20, 20), k, fill=(255, 0, 80))
    sh.paste(im.resize((W, H)), ((i % cols) * W, (i // cols) * H))
sh.save(f'shots/_sheet-{lang}.jpg', quality=82); print(len(keys))
