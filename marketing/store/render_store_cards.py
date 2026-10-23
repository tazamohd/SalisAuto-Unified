"""Render the store-launch designs from launch-posts.json.

    python3 marketing/store/render_store_cards.py

Writes PNGs (square + story, Arabic and English) into marketing/store/designs/,
plus a contact sheet. The card layout is the same one the social plan uses —
this script reuses marketing/social-plan/render_posts.py rather than a second
implementation of the same template.

Playwright is resolved from PLAYWRIGHT_MODULES, or from app/node_modules when
that is where it is installed. The brand fonts are inlined into the render, so
the machine does not need Montserrat, Inter or Noto Sans Arabic installed.
"""
from __future__ import annotations

import json
import os
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

HERE = Path(__file__).resolve().parent
REPO = HERE.parents[1]
BC = REPO / "brand-completion"
SOCIAL = REPO / "marketing" / "social-plan"

sys.path.insert(0, str(BC / "scripts"))
sys.path.insert(0, str(SOCIAL))

from render_posts import card, sheet  # noqa: E402

FONT_DIR = BC / "brand" / "fonts"

# family name used in the SVG -> the files that carry it
FONT_FAMILIES = {
    "Montserrat": ["Montserrat-Regular.ttf", "Montserrat-Medium.ttf",
                    "Montserrat-SemiBold.ttf", "Montserrat-Bold.ttf",
                    "Montserrat-ExtraBold.ttf"],
    "Inter": ["Inter-Regular.ttf", "Inter-Medium.ttf",
              "Inter-SemiBold.ttf", "Inter-Bold.ttf"],
    "Noto Sans Arabic": ["NotoSansArabic-Regular.ttf", "NotoSansArabic-Medium.ttf",
                         "NotoSansArabic-Bold.ttf"],
    "JetBrains Mono": ["JetBrainsMono-Regular.ttf", "JetBrainsMono-Medium.ttf"],
}
WEIGHTS = {"Regular": 400, "Medium": 500, "SemiBold": 600, "Bold": 700, "ExtraBold": 800}


def fonts():
    out = []
    for family, files in FONT_FAMILIES.items():
        for f in files:
            p = FONT_DIR / f
            if not p.exists():
                continue
            weight = WEIGHTS.get(p.stem.split("-", 1)[1], 400)
            out.append({"family": family, "file": str(p), "weight": weight})
    return out


def playwright_env():
    env = dict(os.environ)
    if not env.get("PLAYWRIGHT_MODULES"):
        cand = REPO / "app" / "node_modules"
        if (cand / "playwright").exists():
            env["PLAYWRIGHT_MODULES"] = str(cand)
    return env


def posts_of(data):
    """Every post with a design, in day order."""
    for day in data.get("days", []):
        for slot in ("morning", "night", "status"):
            p = day.get(slot)
            if p and p.get("design") and p["design"].get("ar") and p["design"].get("en"):
                yield p


def main():
    data = json.loads((HERE / "launch-posts.json").read_text(encoding="utf-8"))
    posts = list(posts_of(data))
    out = HERE / "designs"
    shutil.rmtree(out, ignore_errors=True)
    out.mkdir(parents=True)

    tmp = Path(tempfile.mkdtemp())
    jobs, squares = [], []
    font_list = fonts()
    for p in posts:
        tpl = p["design"].get("template", "awareness")
        for size in ("square", "story"):
            for lang in ("ar", "en"):
                s = card(p["id"], tpl, size, lang, p["design"][lang], hold=bool(p.get("hold")))
                svg = tmp / f"{s.name}.svg"
                s.save(svg)
                png = out / f"{s.name}.png"
                jobs.append({"svg": str(svg), "png": str(png), "fonts": font_list})
                if size == "square":
                    squares.append(png)

    jf = tmp / "jobs.json"
    jf.write_text(json.dumps(jobs), encoding="utf-8")
    subprocess.run(["node", str(BC / "scripts" / "render.mjs"), str(jf)],
                   check=True, cwd=BC, env=playwright_env())
    sheet(squares, HERE / "contact-sheet_store-launch.jpg")
    print(f"rendered {len(jobs)} designs for {len(posts)} posts into {out}")


if __name__ == "__main__":
    main()
