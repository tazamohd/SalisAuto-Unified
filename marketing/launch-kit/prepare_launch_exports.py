"""Rebuild the social designs with launch contacts instead of the package's sample data.

    python3 marketing/launch-kit/prepare_launch_exports.py <work_dir>

Copies brand-completion/data, sets the published web contacts (salisauto.app,
info@salisauto.app, @salisauto — the ones sites/salisauto already shows), rebuilds the
social module into <work_dir>/out, and rewrites carousel page 8 to the pre-launch CTA
("Try the demo", no SAMPLE flag). Pass <work_dir>/out to build_kit.py --launch-exports.
Domain salisauto.app and inbox info@salisauto.app confirmed by the owner on 2026-10-04.
"""
import json, shutil, subprocess, sys
from pathlib import Path

REPO = Path(__file__).resolve().parents[2]; BC = REPO / "brand-completion"
work = Path(sys.argv[1]); data = work / "data"; out = work / "out"
shutil.rmtree(data, ignore_errors=True); shutil.copytree(BC / "data", data)
p = data / "company.sample.json"; c = json.loads(p.read_text())
c["contact"].update(website="salisauto.app", email="info@salisauto.app", sales_email="info@salisauto.app", social_handle="@salisauto")
p.write_text(json.dumps(c, ensure_ascii=False, indent=1))
subprocess.run([sys.executable, str(BC / "scripts/build.py"), "--data", str(data), "--out", str(out), "--only", "social"], check=True)
P8 = {"ar": [(">تحدّث مع المبيعات<", ">جرّب العرض التجريبي<"), (">شاهده على سير عملك.<", ">شاشات حقيقية على بيانات تجريبية · قبل الإطلاق<"),
             (">salisauto.app<", ">app.salisauto.app<"), (">بيانات التواصل تجريبية<", "><")],
      "en": [(">Talk to sales<", ">Try the demo<"), (">See it on your own workflow.<", ">Real screens on demo data · pre-launch<"),
             (">salisauto.app<", ">app.salisauto.app<"), (">Contact details are SAMPLE data<", "><")]}
jobs = []
for l, reps in P8.items():
    svg = out / f"editable/social/linkedin-carousel/{l}/linkedin-carousel_{l}_p08.svg"; s = svg.read_text()
    for a, b in reps: s = s.replace(a, b)
    svg.write_text(s); jobs.append({"svg": str(svg), "png": str(out / f"exports/png/linkedin/linkedin-carousel_{l}_p08.png")})
(work / "p8jobs.json").write_text(json.dumps(jobs))
subprocess.run(["node", str(BC / "scripts/render.mjs"), str(work / "p8jobs.json")], check=True, cwd=BC)
print("launch exports in", out)
