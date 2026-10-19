"""Assemble the daily posting kit from posts/month-NN.json.

    python3 marketing/social-plan/build_daily_kit.py [--out marketing/social-plan/dist]

Output (not committed; media is large)
  dist/M01/D08_Sun/00_TODAY.md            the day at a glance: theme, slots and times, holds, tasks
  dist/M01/D08_Sun/AM_<stream>/<platform>.txt   text ready to paste for each platform (skipped platforms omitted)
  dist/M01/D08_Sun/AM_<stream>/*.png      the post's designs (square + story, AR + EN)
  dist/M01/D08_Sun/reel/*.mp4             the day's reel (bilingual, no voice) + cover
  dist/M01/D08_Sun/status.txt             midday and night Status/Story lines
  dist/tracker.xlsx and tracker.csv       one row per post x platform: month, day, slot, time, stream, status, posted, link
"""
import argparse, csv, json, re, shutil
from pathlib import Path

HERE = Path(__file__).resolve().parent
SHORTS = HERE.parents[1] / "brand-completion/exports/video/shorts"
PLATFORMS = ["linkedin", "x", "instagram", "facebook", "tiktok", "snapchat", "youtube", "whatsapp", "website"]
STREAMS = {"S1": "awareness", "S2": "feature", "S3": "tip", "S4": "brands", "S5": "news", "S6": "new-version",
           "S7": "update", "S8": "coming-soon", "S9": "interaction", "S10": "competition"}
# CONTENT_SYSTEM.md §2, Saudi time
TIME = {"AM": {"linkedin": "09:30", "default": "09:00", "weekend": "16:30"},
        "PM": {"default": "21:30", "weekend": "21:30"}}

def when(slot, platform, weekday):
    t = TIME[slot]
    if weekday == "Fri": return t["weekend"]
    return t.get(platform, t["default"])

def text_for(post, platform):
    v = (post.get("platforms") or {}).get(platform, "same")
    if isinstance(v, str) and v.strip().lower().startswith("skip"): return None
    cap = post.get("copy") or {}
    tags = post.get("hashtags") or {}
    base = f"{cap.get('ar', '').strip()}\n\n{cap.get('en', '').strip()}".strip()
    tagline = " ".join(x for x in (tags.get("ar", ""), tags.get("en", "")) if x).strip()
    if isinstance(v, str) and v.strip().lower().startswith("same"):
        note = v.strip()[4:].strip(" ()—-:")
        body = base + (f"\n\n{tagline}" if tagline and platform not in ("linkedin", "website") else "")
        return body + (f"\n\n[note: {note}]" if note else "")
    return str(v).strip()

def main():
    ap = argparse.ArgumentParser(); ap.add_argument("--out", default=str(HERE / "dist")); a = ap.parse_args()
    out = Path(a.out); shutil.rmtree(out, ignore_errors=True); out.mkdir(parents=True)
    rows, missing = [], set()
    for mf in sorted((HERE / "posts").glob("month-*.json")):
        data = json.loads(mf.read_text()); m = int(re.search(r"(\d+)", mf.stem).group(1))
        designs = HERE / "posts" / "designs" / mf.stem
        for day in data["days"]:
            dd = out / f"M{m:02d}" / f"D{day['day']:02d}_{day['weekday']}"; dd.mkdir(parents=True)
            lines = [f"# Month {m} · Day {day['day']} · {day['weekday']}", "", f"**Theme:** {day.get('theme', '')}", ""]
            if day.get("tasks"):
                lines += ["## Setup tasks", *[f"- [ ] {t}" for t in day["tasks"]], ""]
            for slot, key in (("AM", "morning"), ("PM", "night")):
                p = day.get(key)
                if not p: continue
                sd = dd / f"{slot}_{STREAMS.get(p.get('stream'), p.get('stream', 'post'))}"; sd.mkdir()
                for f in sorted(designs.glob(f"{p['id']}_*.png")): shutil.copy(f, sd / f.name)
                title = ((p.get("design") or {}).get("en") or {}).get("title", "")
                lines += [f"## {slot} · {p.get('stream')} {STREAMS.get(p.get('stream'), '')} · {title}", ""]
                if p.get("hold"): lines += [f"> **HOLD:** {p['hold']}", ""]
                if p.get("needs_permit"): lines += ["> **NEEDS PERMIT:** do not post without the Ministry of Commerce permit and published terms.", ""]
                for pf in PLATFORMS:
                    t = text_for(p, pf)
                    if t is None: continue
                    (sd / f"{pf}.txt").write_text(t + "\n", encoding="utf-8")
                    lines.append(f"- {when(slot, pf, day['weekday'])} · {pf}")
                    status = "hold" if p.get("hold") or p.get("needs_permit") else "ready"
                    rows.append({"month": m, "day": day["day"], "weekday": day["weekday"], "slot": slot,
                                 "time_ast": when(slot, pf, day["weekday"]), "platform": pf, "stream": p.get("stream", ""),
                                 "title": title, "status": status, "hold": p.get("hold", ""), "folder": f"{dd.relative_to(out)}/{sd.name}",
                                 "posted_on": "", "post_link": "", "owner": ""})
                lines.append("")
            reel = day.get("reel")
            if reel and isinstance(reel, str):
                rid = reel.split()[0].strip(" ,;")
                mp4 = SHORTS / f"salis-auto_short_{rid}_bi_1080x1920.mp4"
                if mp4.exists():
                    (dd / "reel").mkdir(); shutil.copy(mp4, dd / "reel" / mp4.name)
                    cov = mp4.with_name(mp4.stem + "_cover.jpg")
                    if cov.exists(): shutil.copy(cov, dd / "reel" / cov.name)
                else:
                    missing.add(rid)
                lines += [f"## Reel · 18:00–19:30", f"- {reel}", ""]
                rows.append({"month": m, "day": day["day"], "weekday": day["weekday"], "slot": "Reel", "time_ast": "18:30",
                             "platform": "instagram/tiktok/youtube/snapchat/facebook", "stream": "reel", "title": rid,
                             "status": "ready" if mp4.exists() else "needs video", "hold": "", "folder": f"{dd.relative_to(out)}/reel",
                             "posted_on": "", "post_link": "", "owner": ""})
            if day.get("status"):
                (dd / "status.txt").write_text("\n".join(day["status"]) + "\n", encoding="utf-8")
                lines += ["## Status / Stories", *[f"- {s}" for s in day["status"]], ""]
            (dd / "00_TODAY.md").write_text("\n".join(lines) + "\n", encoding="utf-8")
    cols = list(rows[0].keys())
    with (out / "tracker.csv").open("w", newline="", encoding="utf-8-sig") as fh:
        w = csv.DictWriter(fh, fieldnames=cols); w.writeheader(); w.writerows(rows)
    from openpyxl import Workbook
    from openpyxl.styles import Alignment, Font, PatternFill
    from openpyxl.worksheet.datavalidation import DataValidation
    wb = Workbook(); ws = wb.active; ws.title = "Posting tracker"; ws.append(cols)
    for r in rows: ws.append([r[c] for c in cols])
    for c in ws[1]: c.font = Font(bold=True, color="FFFFFF"); c.fill = PatternFill("solid", fgColor="0B1F3B")
    fills = {"ready": "E3EEFD", "hold": "FFF0E4", "needs": "F1F3F6"}
    for row in ws.iter_rows(min_row=2):
        st = str(row[cols.index("status")].value)
        for k, col in fills.items():
            if st.startswith(k):
                for c in row: c.fill = PatternFill("solid", fgColor=col)
        for c in row: c.alignment = Alignment(vertical="top", wrap_text=c.column_letter in ("H", "J"))
    for k, v in {"A": 7, "B": 6, "C": 8, "D": 6, "E": 9, "F": 20, "G": 8, "H": 44, "I": 10, "J": 40, "K": 30, "L": 12, "M": 30, "N": 12}.items():
        ws.column_dimensions[k].width = v
    ws.freeze_panes = "A2"; ws.auto_filter.ref = ws.dimensions
    dv = DataValidation(type="list", formula1='"ready,posted,hold,skipped"', allow_blank=True); ws.add_data_validation(dv)
    dv.add(f"I2:I{len(rows) + 1}")
    wb.save(out / "tracker.xlsx")
    print(f"{len(rows)} tracker rows · {sum(r['status'] == 'ready' for r in rows)} ready · reels missing: {sorted(missing) or 'none'}")

if __name__ == "__main__":
    main()
