"""WhatsApp Business catalogue cards for SALIS AUTO's own account (launch kit, row 2026-10-19).

    python3 marketing/launch-kit/whatsapp/make_cards.py

Three cards x AR/EN, 1080x1080, built with the brand-package components (same fonts, colours,
layers and logo as the catalogue template). Writes layered SVGs next to this script and PNGs
into ./png via brand-completion/scripts/render.mjs. No prices: the price field stays empty in
WhatsApp, and the cards never say "free".
"""
import json, subprocess, sys
from pathlib import Path
HERE = Path(__file__).resolve().parent
BC = HERE.parents[2] / "brand-completion"
sys.path.insert(0, str(BC / "scripts"))
from lib.brand import Svg, colors          # noqa: E402
from gen_social import Post                # noqa: E402

CARDS = [
    ("01-demo", {"ar": ("العرض التجريبي", "جرّب أدوار الورشة على بيانات تجريبية، بدون تسجيل.", "app.salisauto.app/login"),
                 "en": ("Try the demo", "Every workshop role on demo data, no sign-up.", "app.salisauto.app/login")}),
    ("02-walkthrough", {"ar": ("جولة تعريفية", "عشرون دقيقة على بطاقة عمل من ورشتك، بالعربي أو الإنجليزي.", "راسلنا هنا لترتيب الموعد"),
                        "en": ("Walkthrough", "20 minutes on a job card from your floor, in Arabic or English.", "Message us here to arrange it")}),
    ("03-founding", {"ar": ("الورش المؤسِّسة", "قائمة اهتمام لبرنامج تجربة مبدئي. الشروط لم تُعتمد بعد، ولا التزام.", "salisauto.app/founding-workshops.html"),
                     "en": ("Founding workshops", "Interest list for a draft pilot programme. Terms not yet approved; no obligation.", "salisauto.app/founding-workshops.html")}),
]

def card(cid, lang, title, desc, action):
    c = colors(); ar = lang == "ar"
    s = Svg(f"salis-auto_whatsapp-catalogue_{cid}_{lang}", 1080, 1080, unit="px", lang=lang, title="WhatsApp Business catalogue image")
    s.rect(0, 0, 1080, 1080, c["white"], "background", ident="bg")
    s.rect(0, 0, 1080, 360, c["navy"], ident="top")
    s.add("artwork", f'<circle cx="{120 if ar else 960}" cy="90" r="230" fill="{c["blue"]}" opacity="0.5"/>')
    s.logo(1080 - 84 - 170 if ar else 84, 80, 170, "reversed")
    p = Post(s, lang, 80, 1000); p.y = 430
    p.txt("قبل الإطلاق" if ar else "Pre-launch", 30, "body", 700, c["orange"], gap=18)
    p.txt(title, 78, "display", 800, c["navy"], gap=28)
    p.txt(desc, 38, "body", 400, c["body"], gap=48, leading=1.45)
    p.txt(action, 34, "body", 700, c["blue"], gap=0)
    s.rect(0, 960, 1080, 120, c["page"], ident="footer")
    s.text(p.x0(), 1030, "salisauto.app", 30, "body", 600, c["muted"], ident="web", anchor="end" if ar else "start", lang="en")
    path = HERE / f"{s.name}.svg"; s.save(path); return path

if __name__ == "__main__":
    (HERE / "png").mkdir(exist_ok=True); jobs = []
    for cid, langs in CARDS:
        for lang, (t, d, a) in langs.items():
            svg = card(cid, lang, t, d, a)
            jobs.append({"svg": str(svg), "png": str(HERE / "png" / (svg.stem + ".png"))})
    jf = HERE / "png" / "_jobs.json"; jf.write_text(json.dumps(jobs))
    subprocess.run(["node", str(BC / "scripts/render.mjs"), str(jf)], check=True, cwd=BC); jf.unlink()
    print("cards:", len(jobs))
