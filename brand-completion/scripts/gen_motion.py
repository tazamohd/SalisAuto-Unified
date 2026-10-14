"""Motion: logo intro (Lottie → MP4/GIF), reel and short-video templates (+ rendered samples).

Sources (editable):  exports/lottie/*.json (vector Lottie, built by motion/lottie_logo.py)
                     editable/motion/reel.html + reel.*.json configs + media/
Render command:      python3 scripts/build.py --only motion
No music is included: no licensed track is available. Add licensed audio in your editor.
"""
from __future__ import annotations
import json, shutil, subprocess, sys
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont
from lib.brand import ROOT, colors

HERE = Path(__file__).parent

REEL = {
 "en": {"dir": "ltr", "kicker": "SALIS AUTO · pre-launch", "hook": 'Where is my car?<br><span class="hl">Every customer asks.</span>',
        "c1": "Every vehicle on one job card", "c2": "Customers approve the estimate on their phone", "c3": "The customer app shows the job's stage",
        "cta": "See it on your own workflow", "btn": "Talk to sales", "note": "Real product screens · demo data · pre-launch",
        "small": "Pre-launch product · sample contact details",
        "s_hook": 'Estimates your<br><span class="hl">customer approves</span>', "s_c1": "Work starts after a yes"},
 "ar": {"dir": "rtl", "kicker": "سلس أوتو · قبل الإطلاق", "hook": 'وين سيارتي؟<br><span class="hl">يسألها كل عميل.</span>',
        "c1": "كل مركبة على بطاقة عمل واحدة", "c2": "يعتمد العميل التقدير من جواله", "c3": "تطبيق العميل يعرض مرحلة العمل",
        "cta": "شاهده على سير عملك", "btn": "تحدّث مع المبيعات", "note": "شاشات حقيقية · بيانات تجريبية · قبل الإطلاق",
        "small": "منتج قبل الإطلاق · بيانات تواصل تجريبية",
        "s_hook": 'تقديرات<br><span class="hl">يعتمدها عميلك</span>', "s_c1": "لا يبدأ العمل إلا بعد الموافقة"},
}

def placeholder_media(path: Path):
    c = colors()
    im = Image.new("RGB", (1170, 2532), c["page"]); d = ImageDraw.Draw(im)
    f = ImageFont.truetype(str(HERE.parent / "brand" / "fonts" / "Inter-SemiBold.ttf"), 64)
    d.rectangle([60, 60, 1110, 2472], outline=c["n300"], width=6)
    for i, t in enumerate(("REPLACE WITH", "YOUR SCREEN", "OR VIDEO FRAME", "1170 × 2532 px")):
        d.text((585, 1100 + i * 100), t, fill=c["muted"], font=f, anchor="mm")
    im.save(path)

def configs(reg, data):
    mdir = reg.p("editable", "motion", "media", "x").parent
    sh = ROOT / "brand" / "screenshots"
    for f in ("job-cards", "customer-approval", "customer-app-home"):
        for l in ("en", "ar"):
            shutil.copy(sh / f"{f}_{l}_mobile.png", mdir / f"{f}_{l}_mobile.png")
    shutil.copy(reg.out / "editable" / "office" / "assets" / "logo_reversed-white.png", mdir / "logo_reversed-white.png")
    placeholder_media(mdir / "placeholder_screen.png")
    web = data["company"]["contact"]["website"]
    out = {}
    for lang, t in REEL.items():
        reel = {"width": 1080, "height": 1920, "fps": 30, "lang": lang, "dir": t["dir"], "hookSize": 92, "captionSize": 46, "mediaNote": t["note"],
                "segments": [
                    {"type": "hook", "start": 0, "end": 3.0, "kicker": t["kicker"], "text": t["hook"]},
                    {"type": "media", "start": 2.7, "end": 6.8, "image": f"media/job-cards_{lang}_mobile.png", "caption": t["c1"], "pan": 260},
                    {"type": "media", "start": 6.5, "end": 10.6, "image": f"media/customer-approval_{lang}_mobile.png", "caption": t["c2"], "pan": 520},
                    {"type": "media", "start": 10.3, "end": 13.6, "image": f"media/customer-app-home_{lang}_mobile.png", "caption": t["c3"], "pan": 120},
                    {"type": "cta", "start": 13.3, "end": 15.8, "text": t["cta"], "button": t["btn"]},
                    {"type": "end", "start": 15.5, "end": 18.0, "web": web, "small": t["small"]}]}
        short = {"width": 1080, "height": 1080, "fps": 30, "lang": lang, "dir": t["dir"], "hookSize": 88, "captionSize": 40, "mediaNote": t["note"],
                 "segments": [
                     {"type": "hook", "start": 0, "end": 2.6, "text": t["s_hook"]},
                     {"type": "media", "start": 2.3, "end": 6.4, "image": f"media/customer-approval_{lang}_mobile.png", "caption": t["s_c1"], "pan": 420},
                     {"type": "end", "start": 6.1, "end": 8.5, "web": web, "small": t["small"]}]}
        for kind, cfg in (("reel", reel), ("short", short)):
            f = reg.p("editable", "motion", f"{kind}.sample.{lang}.json")
            f.write_text(json.dumps(cfg, ensure_ascii=False, indent=1), encoding="utf-8"); out[(kind, lang)] = f
            f.with_suffix(".js").write_text("window.CONFIG = " + json.dumps(cfg, ensure_ascii=False, indent=1) + ";\n", encoding="utf-8")
    tpl = {"width": 1080, "height": 1920, "fps": 30, "lang": "en", "dir": "ltr", "hookSize": 92, "captionSize": 46, "mediaNote": "[Media note — e.g. 'Real product screens · demo data']",
           "_help": "Edit text and timings (seconds). Segment types: hook, media (image, caption, pan px), cta (text, button), end (web, small). Set lang 'ar' and dir 'rtl' for Arabic. For a 1:1 short use width=height=1080.",
           "segments": [{"type": "hook", "start": 0, "end": 3, "kicker": "[Kicker]", "text": "[Opening hook — one question or claim you can prove]"},
                        {"type": "media", "start": 2.7, "end": 7, "image": "media/placeholder_screen.png", "caption": "[Caption 1]", "pan": 200},
                        {"type": "media", "start": 6.7, "end": 11, "image": "media/placeholder_screen.png", "caption": "[Caption 2]", "pan": 200},
                        {"type": "cta", "start": 10.7, "end": 13.2, "text": "[CTA headline]", "button": "[Button]"},
                        {"type": "end", "start": 12.9, "end": 15.5, "web": "[website]", "small": "[Small print]"}]}
    f = reg.p("editable", "motion", "reel.template.json"); f.write_text(json.dumps(tpl, ensure_ascii=False, indent=1), encoding="utf-8")
    f.with_suffix(".js").write_text("window.CONFIG = " + json.dumps(tpl, ensure_ascii=False, indent=1) + ";\n", encoding="utf-8")
    out[("template", "en")] = f
    return out

def build(reg, data):
    subprocess.run([sys.executable, str(HERE / "motion" / "lottie_logo.py")], check=True)
    cfgs = configs(reg, data)
    vid = reg.p("exports", "video", "x").parent
    prev = reg.p("previews", "motion", "x").parent
    lot = reg.out / "exports" / "lottie"
    html = reg.out / "editable" / "motion" / "reel.html"
    jobs = [
        {"kind": "lottie", "json": str(lot / "salis-auto_logo-intro_reversed.json"), "width": 1920, "height": 1080, "bg": colors()["navy"], "scale": 1.2, "hold": 1.0,
         "out_mp4": str(vid / "salis-auto_logo-intro_1920x1080_navy.mp4"), "out_gif": str(vid / "salis-auto_logo-intro_640_navy.gif"), "gif_width": 640,
         "poster": str(prev / "logo-intro_navy_poster.png"), "contact": {"at": [0.05, 0.25, 0.45, 0.98], "prefix": str(prev / "logo-intro_navy")}},
        {"kind": "lottie", "json": str(lot / "salis-auto_logo-intro_full-colour.json"), "width": 1080, "height": 1080, "bg": "#FFFFFF", "scale": 0.95, "hold": 1.0,
         "out_mp4": str(vid / "salis-auto_logo-intro_1080x1080_white.mp4"), "out_gif": str(vid / "salis-auto_logo-intro_540_white.gif"), "gif_width": 540,
         "poster": str(prev / "logo-intro_white_poster.png")},
    ]
    for (kind, lang), f in cfgs.items():
        if kind == "template":
            continue
        cfg = json.loads(f.read_text())
        jobs.append({"kind": "scene", "html": str(html), "config": str(f), "width": cfg["width"], "height": cfg["height"],
                     "out_mp4": str(vid / f"{kind}_sample_{lang}_{cfg['width']}x{cfg['height']}.mp4"),
                     "contact": {"at": [0.08, 0.3, 0.5, 0.7, 0.82, 0.95], "prefix": str(prev / f"{kind}_sample_{lang}")}})
    jobs.append({"kind": "scene", "html": str(html), "config": str(cfgs[("template", "en")]), "width": 1080, "height": 1920,
                 "out_mp4": str(vid / "reel_template-preview_1080x1920.mp4"), "contact": {"at": [0.1, 0.4, 0.9], "prefix": str(prev / "reel_template")}})
    jf = reg.p("qa", "motion-jobs.json"); jf.write_text(json.dumps(jobs, indent=1), encoding="utf-8")
    subprocess.run(["node", str(HERE / "motion" / "render_motion.mjs"), str(jf)], check=True)
    R = reg.row
    R(asset="Animated logo introduction — Lottie (vector)", category="motion", language="—", dimensions="1000×700, 30 fps, 2.5 s",
      editable_source="scripts/motion/lottie_logo.py", exports=[lot / "salis-auto_logo-intro_full-colour.json", lot / "salis-auto_logo-intro_reversed.json"],
      status="Complete — tested in lottie-web", notes="Vector shapes from the original paths; final frame matches the original logo (see QA_REPORT).")
    R(asset="Animated logo introduction — MP4 / GIF", category="motion", language="—", dimensions="1920×1080 navy; 1080×1080 white; GIF 640/540 px",
      editable_source="exports/lottie/*.json; scripts/motion/render_motion.mjs",
      exports=[vid / "salis-auto_logo-intro_1920x1080_navy.mp4", vid / "salis-auto_logo-intro_1080x1080_white.mp4", vid / "salis-auto_logo-intro_640_navy.gif", vid / "salis-auto_logo-intro_540_white.gif"],
      status="Complete", notes="Silent.")
    for lang in ("en", "ar"):
        R(asset=f"Reel sample — {lang.upper()} (18 s, 9:16)", category="motion", language=lang.upper(), dimensions="1080×1920, 30 fps",
          editable_source=f"editable/motion/reel.html; editable/motion/reel.sample.{lang}.json", exports=[vid / f"reel_sample_{lang}_1080x1920.mp4"],
          status="Complete — sample", notes="Real product screens on demo data; no music (no licensed track).")
        R(asset=f"Short-video sample — {lang.upper()} (8.5 s, 1:1)", category="motion", language=lang.upper(), dimensions="1080×1080, 30 fps",
          editable_source=f"editable/motion/reel.html; editable/motion/short.sample.{lang}.json", exports=[vid / f"short_sample_{lang}_1080x1080.mp4"],
          status="Complete — sample", notes="No music.")
    R(asset="Reel / short-video template (blank)", category="motion", language="AR/EN (set in config)", dimensions="1080×1920 or 1080×1080",
      editable_source="editable/motion/reel.html; editable/motion/reel.template.json", exports=[vid / "reel_template-preview_1080x1920.mp4"],
      status="Complete — template", notes="Hook, media area, captions, CTA, end card; timings in seconds.")
