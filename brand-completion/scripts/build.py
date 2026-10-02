"""Regenerate the brand-completion package from the shared data.

    python3 scripts/build.py                      # everything, from data/, into the package
    python3 scripts/build.py --only business      # one module
    python3 scripts/build.py --data /tmp/d --out /tmp/o   # test data, separate output
    python3 scripts/build.py --no-render          # write editable sources only

Modules write editable masters (SVG/DOCX/PPTX/HTML) and register render jobs;
scripts/render.mjs then produces PDFs/PNGs. See EDITING_GUIDE.md.
"""
import argparse, csv, json, os, subprocess, sys, time
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parent))
from lib.brand import load_data, ROOT, tokens
from lib.registry import Registry

MODULES = ["business", "customer", "event", "social", "office", "deck", "html", "motion", "guidelines"]

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--data", default=str(ROOT / "data"))
    ap.add_argument("--out", default=str(ROOT))
    ap.add_argument("--only", nargs="*", default=None)
    ap.add_argument("--no-render", action="store_true")
    a = ap.parse_args()
    out = Path(a.out); out.mkdir(parents=True, exist_ok=True)
    data = load_data(a.data); tokens()
    reg = Registry(out)
    mods = a.only or MODULES
    t0 = time.time()
    for m in mods:
        mod = __import__(f"gen_{m}" if m not in ("business",) else "gen_business_vector")
        mod.build(reg, data)
        print(f"[{m}] sources written ({time.time()-t0:.0f}s)")
    jobs = out / "qa" / f"render-jobs{'-' + '-'.join(mods) if a.only else ''}.json"
    jobs.parent.mkdir(parents=True, exist_ok=True)
    reg.save_jobs(jobs)
    rows = out / "qa" / f"deliverables{'-' + '-'.join(mods) if a.only else ''}.json"
    rows.write_text(json.dumps(reg.rows, indent=1, ensure_ascii=False), encoding="utf-8")
    if reg.jobs and not a.no_render:
        subprocess.run(["node", str(Path(__file__).parent / "render.mjs"), str(jobs)], check=True)
    for m in (mods if not a.no_render else []):
        mod = __import__(f"gen_{m}" if m != "business" else "gen_business_vector")
        if hasattr(mod, "post_render"):
            mod.post_render(reg)
    rows.write_text(json.dumps(reg.rows, indent=1, ensure_ascii=False), encoding="utf-8")
    print(f"done: {len(reg.rows)} deliverable rows, {len(reg.jobs)} render jobs, {time.time()-t0:.0f}s")

if __name__ == "__main__":
    main()
