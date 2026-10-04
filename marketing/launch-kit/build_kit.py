"""Assemble the 4-week social launch kit from the content calendar.

    python3 marketing/launch-kit/build_kit.py --launch-exports <dir> [--out marketing/launch-kit/dist]

Inputs
  marketing/prelaunch/content-calendar.csv          the plan (copy, hashtags, status, notes)
  brand-completion/exports/video/shorts/*_bi_*.mp4   bilingual text-only shorts (build_shorts.py --bilingual)
  brand-completion/exports/video/salis-auto_logo-intro_1920x1080_navy.mp4
  <launch-exports>/exports/png/...                   social designs rebuilt with launch contacts
                                                     (see README.md, step 1)
Output (not committed; media is large)
  dist/W<n>_<date>_<day>/<nn>_<platform>_<lang>/     media + caption.txt + POST.md, HOLD_ prefix when blocked
  dist/bank/                                         the shorts the calendar does not use yet, with captions
  dist/tracker.xlsx and tracker.csv                  one row per post: time, status, folder, posted, link
"""
import argparse, csv, json, re, shutil
from pathlib import Path
from PIL import Image

REPO = Path(__file__).resolve().parents[2]
BC = REPO / "brand-completion"
CAL = REPO / "marketing/prelaunch/content-calendar.csv"
SHORTS = BC / "exports/video/shorts"
SHORTS_CFG = json.loads((BC / "editable/motion/shorts/shorts.json").read_text())

# Recommended posting times, Saudi time (AST, UTC+3), for a B2B workshop audience.
TIME = {"linkedin": "09:30", "x": "21:00", "instagram": "20:30", "tiktok": "21:30", "youtube": "18:00", "whatsapp": "10:00"}
HASHTAGS_BANK = "#سلس_أوتو #ورش_السيارات #إدارة_الورش #SalisAuto #GarageManagement"

def short(sid):
    return SHORTS / f"salis-auto_short_{sid}_bi_1080x1920.mp4"

def launch_png(root, kind, name):
    return Path(root) / "exports/png" / kind / name

def media_for(i, row, launch):
    """Calendar row index -> (files, note). Indices follow content-calendar.csv order."""
    car = lambda l: [launch_png(launch, "linkedin", f"linkedin-carousel_{l}_p0{k}.png") for k in range(1, 9)]
    m = {
        0: ([BC / "exports/video/salis-auto_logo-intro_1920x1080_navy.mp4"], ""),
        1: ([BC / "exports/video/salis-auto_logo-intro_1920x1080_navy.mp4"], ""),
        3: (car("ar"), "Upload carousel.pdf as a LinkedIn document; the PNGs are the same pages."),
        4: (car("en"), "Upload carousel.pdf as a LinkedIn document; the PNGs are the same pages."),
        5: ([short("03-where-is-my-car")], "Bilingual short 03 replaces the old reel sample."),
        6: ([short("03-where-is-my-car")], "Same cut as Instagram; post as a Story on Snapchat."),
        7: ([short("03-where-is-my-car")], ""),
        8: ([launch_png(launch, "social", "post_feature_square_ar_sample.png")], "Re-exported with salisauto.app."),
        12: ([launch_png(launch, "social", "post_tip_square_ar_sample.png")], "Re-exported with salisauto.app."),
        13: ([short("02-approve-from-phone")], "Bilingual short 02 (9:16) replaces the old 1:1 sample; X plays 9:16."),
        14: ([short("02-approve-from-phone")], "Bilingual short 02 matches this hook."),
        11: (sorted((REPO / "marketing/launch-kit/whatsapp/png").glob("*.png")), "Upload each card as a catalogue item; leave the price empty."),
        15: ([launch_png(launch, "linkedin", "linkedin-carousel_ar_p05.png")], ""),
        16: ([launch_png(launch, "linkedin", "linkedin-carousel_en_p05.png")], ""),
        19: ([short("06-invoice-to-the-halala")], "FORMAT CHANGE: posted as a Reel with bilingual short 06 instead of a portrait image."),
        21: ([short("06-invoice-to-the-halala")], "Bilingual short 06 (invoice to the halala)."),
        24: ([short("09-technician-phone")], "Bilingual short 09 as the Story; the request-a-part line is not in it."),
        25: ([short("09-technician-phone")], "Bilingual short 09."),
        29: ([short("09-technician-phone")], "Bilingual short 09."),
    }
    return m.get(i, ([], ""))

def slug(s):
    return re.sub(r"[^A-Za-z0-9]+", "-", s).strip("-")[:28]

def platform_key(p):
    p = p.lower()
    for k in TIME:
        if k in p: return k
    return "x"

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--launch-exports", required=True)
    ap.add_argument("--out", default=str(REPO / "marketing/launch-kit/dist"))
    a = ap.parse_args()
    out = Path(a.out); shutil.rmtree(out, ignore_errors=True); out.mkdir(parents=True)
    rows = list(csv.DictReader(CAL.open(encoding="utf-8")))
    track, missing, used = [], [], set()
    per_day = {}
    for i, r in enumerate(rows):
        files, note = media_for(i, r, a.launch_exports)
        text_only = r["asset"].startswith("none")
        blocked = r["status"].startswith("blocked") or (r["status"] != "ready" and ("D7" in r["notes"] or ("D5" in r["notes"] and "interest list now exists" not in r["notes"])))
        have = all(Path(f).exists() for f in files)
        for f in files:
            if not Path(f).exists(): missing.append(str(f))
            if "shorts" in str(f): used.add(Path(f).name)
        if r["date"].startswith("not"):
            status = r["status"]; folder = ""
        else:
            status = "hold — " + ("sign-off (D7)" if "D7" in r["notes"] else "waitlist form (D5)" if "D5" in r["notes"] else r["status"]) if blocked \
                else ("ready" if (files and have) or text_only else "needs asset")
            day = per_day.setdefault(r["date"], 0) + 1; per_day[r["date"]] = day
            wk = r['week'].strip() or '?'; wk = wk if wk.upper().startswith('W') else 'W' + wk
            dname = f"{wk}_{r['date']}_{r['day'][:3]}"
            pname = f"{day:02d}_{slug(r['platform'])}_{slug(r['language'])}"
            if status.startswith("hold"): pname = "HOLD_" + pname
            d = out / dname / pname; d.mkdir(parents=True)
            for f in files:
                if Path(f).exists(): shutil.copy(f, d / Path(f).name.replace("_sample", ""))
            if i in (3, 4) and have:
                pages = [Image.open(f).convert("RGB") for f in files]
                pages[0].save(d / "carousel.pdf", save_all=True, append_images=pages[1:], resolution=144)
            caption = r["post_copy"].strip() + ("\n\n" + r["hashtags"].strip() if r["hashtags"].strip() else "")
            (d / "caption.txt").write_text(caption + "\n", encoding="utf-8")
            (d / "POST.md").write_text(
                f"# {r['date']} {r['day']} · {r['platform']} · {r['language']}\n\n"
                f"- **Post at:** {TIME[platform_key(r['platform'])]} Saudi time (AST)\n- **Format:** {r['format']}\n- **Status:** {status}\n"
                f"- **Hook:** {r['hook']}\n- **CTA:** {r['cta']}\n- **Media:** {', '.join(Path(f).name.replace('_sample','') for f in files) or 'text only'}\n\n"
                f"## Notes\n{r['notes']}\n" + (f"\n{note}\n" if note else "") + "\n## Caption\nSee caption.txt (paste as is).\n", encoding="utf-8")
            folder = f"{dname}/{pname}"
        track.append({"date": r["date"], "day": r["day"], "time_ast": "" if not folder else TIME[platform_key(r["platform"])],
                      "platform": r["platform"], "language": r["language"], "format": r["format"], "hook": r["hook"],
                      "status": status, "folder": folder, "media": "; ".join(Path(f).name.replace("_sample", "") for f in files),
                      "notes": (note + " " if note else "") + r["notes"], "posted_on": "", "post_link": "", "owner": ""})
    # bank: shorts not yet in the calendar
    bank = out / "bank"; bank.mkdir()
    for s in SHORTS_CFG["shorts"]:
        f = short(s["id"])
        if not f.exists() or f.name in used: continue
        d = bank / s["id"]; d.mkdir(); shutil.copy(f, d / f.name)
        cover = f.with_name(f.stem + "_cover.jpg")
        if cover.exists(): shutil.copy(cover, d / cover.name)
        ar, en = s["ar"], s["en"]
        cap = (f"{' '.join(ar['hook'])}\n{ar['lines'][0]}\nجرّب العرض التجريبي: app.salisauto.app\n\n"
               f"{' '.join(en['hook'])}\n{en['lines'][0]}\nTry the demo: app.salisauto.app\n\n{HASHTAGS_BANK}")
        (d / "caption.txt").write_text(cap + "\n", encoding="utf-8")
        track.append({"date": "bank", "day": "", "time_ast": "Reels/TikTok 20:30–21:30", "platform": "Instagram Reels / TikTok / YouTube Shorts",
                      "language": "AR + EN", "format": "Short 9:16 (bilingual text, no voice)", "hook": " ".join(ar["hook"]),
                      "status": "ready (optional extra)", "folder": f"bank/{s['id']}", "media": f.name, "notes": s.get("evidence", ""),
                      "posted_on": "", "post_link": "", "owner": ""})
    # tracker
    cols = list(track[0].keys())
    with (out / "tracker.csv").open("w", newline="", encoding="utf-8-sig") as fh:
        w = csv.DictWriter(fh, fieldnames=cols); w.writeheader(); w.writerows(track)
    from openpyxl import Workbook
    from openpyxl.styles import Alignment, Font, PatternFill
    from openpyxl.worksheet.datavalidation import DataValidation
    wb = Workbook(); ws = wb.active; ws.title = "Launch tracker"; ws.sheet_view.rightToLeft = False
    ws.append(cols)
    for t in track: ws.append([t[c] for c in cols])
    head = PatternFill("solid", fgColor="0B1F3B")
    for c in ws[1]: c.font = Font(bold=True, color="FFFFFF"); c.fill = head; c.alignment = Alignment(vertical="center")
    fills = {"ready": "E3EEFD", "hold": "FFF0E4", "needs": "F1F3F6", "blocked": "FFF0E4"}
    for row in ws.iter_rows(min_row=2):
        st = str(row[cols.index("status")].value)
        for k, col in fills.items():
            if st.startswith(k): [setattr(c, "fill", PatternFill("solid", fgColor=col)) for c in row]
        for c in row: c.alignment = Alignment(vertical="top", wrap_text=c.column_letter in ("G", "K"))
    widths = {"A": 12, "B": 10, "C": 9, "D": 22, "E": 14, "F": 24, "G": 40, "H": 22, "I": 44, "J": 46, "K": 60, "L": 12, "M": 30, "N": 14}
    for k, v in widths.items(): ws.column_dimensions[k].width = v
    ws.freeze_panes = "A2"; ws.auto_filter.ref = ws.dimensions
    dv = DataValidation(type="list", formula1='"ready,posted,hold,skipped"', allow_blank=True)
    ws.add_data_validation(dv)
    wb.save(out / "tracker.xlsx")
    n_ready = sum(1 for t in track if t["status"].startswith("ready"))
    print(f"{len(track)} posts · {n_ready} ready · missing media: {len(missing)}")
    for m in missing: print("  missing", m)

if __name__ == "__main__":
    main()
