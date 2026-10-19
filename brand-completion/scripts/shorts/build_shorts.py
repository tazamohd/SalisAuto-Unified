"""Build the 9:16 shorts: timeline -> frames -> audio mix -> MP4.

    python3 scripts/shorts/build_shorts.py --rec <recordings> --voice <tts dir> --sound <sfx dir> \
        [--only 01-one-job-card] [--lang ar] [--out exports/video/shorts]

Inputs
  editable/motion/shorts/shorts.json   copy, clip order, voices (edit this)
  editable/motion/shorts/short.html    the compositor (window.seek(t))
  <rec>/<lang>/<clip>/f0000.jpg …      screen recordings from scripts/shorts/record.mjs
  <voice>/voice.json + MP3s            from scripts/shorts/tts.py
  <sound>/music_40s.wav, sfx_*.wav     from scripts/shorts/sound.py
Output
  exports/video/shorts/salis-auto_short_<id>_<lang>_1080x1920.mp4 (+ _cover.jpg)
"""
import argparse, json, subprocess, shutil
from pathlib import Path
import imageio_ffmpeg

ROOT = Path(__file__).resolve().parents[2]
CFG = json.loads((ROOT / "editable/motion/shorts/shorts.json").read_text())
FFMPEG = imageio_ffmpeg.get_ffmpeg_exe()
FPS = 30

TAGS = {"jobcards": ("بطاقات العمل", "Job cards"), "jobdetail": ("بطاقة العمل", "Job card"), "qc": ("فحص الجودة", "Quality control"),
        "approval": ("جوال العميل", "Customer's phone"), "apphome": ("تطبيق العميل", "Customer app"), "tracking": ("تطبيق العميل", "Customer app"),
        "calendar": ("تقويم الورشة", "Workshop calendar"), "dashboard": ("لوحة التحكم", "Dashboard"),
        "invoices": ("الفواتير", "Invoices"), "invoicedetail": ("الفاتورة", "Invoice"), "inventory": ("المخزون", "Inventory"),
        "custportal": ("بوابة العميل", "Customer portal"), "custappts": ("حجوزات العميل", "Customer bookings"),
        "techportal": ("جوال الفني", "Technician's phone"), "vehicles": ("المركبات", "Vehicles"), "customers": ("العملاء", "Customers"),
        "roles": ("الأدوار والصلاحيات", "Roles & permissions"), "vin": ("فك رقم الهيكل", "VIN decoder"),
        "kiosk": ("الاستقبال الذاتي", "Self check-in"), "journal": ("القيود اليومية", "Journal entries"),
        "bays": ("منصات الخدمة", "Service bays"), "purchaseorders": ("أوامر الشراء", "Purchase orders")}

def timeline(short, lang, voice, rec):
    items = voice[f"{short['id']}_{lang}"]
    hook, lines = items[0], items[1:]
    t_hook = 0.35
    phone_in = max(t_hook + hook["dur"] + 0.3, 1.7)
    out_lines, t = [], phone_in + 0.55
    for it in lines:
        out_lines.append({"key": it["key"], "start": round(t, 3), "end": round(t + it["dur"], 3), "words": it["words"], "mp3": it["mp3"]})
        t += it["dur"] + 0.45
    end_at = out_lines[-1]["end"] + 0.7
    total = end_at + 3.6
    # clips: split the lines evenly across the clips
    refs = short["clips"]; n = len(refs); per = len(out_lines) / n
    clips = []
    for i, ref in enumerate(refs):
        cid, _, clang = ref.partition("@"); clang = clang or lang
        frames = sorted((rec / clang / cid).glob("f*.jpg"))
        if not frames: raise SystemExit(f"no frames for {clang}/{cid}")
        first_line = out_lines[min(len(out_lines) - 1, int(i * per))]
        start = phone_in if i == 0 else first_line["start"] - 0.1
        tag = TAGS[cid][0 if lang == "ar" else 1]
        if short["id"] == "04-arabic-first": tag = ("بالعربي", "In Arabic")[0 if lang == "ar" else 1] if clang == "ar" else ("بالإنجليزي", "In English")[0 if lang == "ar" else 1]
        clips.append({"id": cid, "lang": clang, "start": round(start, 3), "tag": tag, "frames": [f.as_uri() for f in frames]})
    for i, c in enumerate(clips): c["end"] = clips[i + 1]["start"] if i + 1 < len(clips) else end_at
    return {"lang": lang, "kicker": "سلس أوتو" if lang == "ar" else "SALIS AUTO",
            "hook": {"lines": short[lang]["hook"], "start": 0.25, "mp3": hook["mp3"], "voice_at": t_hook},
            "phoneIn": round(phone_in, 3), "lines": out_lines, "clips": clips, "endAt": round(end_at, 3), "total": round(total, 3),
            "end": CFG["endcard"][lang]}

def mix_audio(tl, voice_dir, sound_dir, wav_out):
    ins, filt, vlabels = ["-i", str(sound_dir / "music_40s.wav")], [], []
    def add(path): ins.extend(["-i", str(path)]); return len(ins) // 2 - 1
    events = [(tl["hook"]["mp3"], tl["hook"]["voice_at"])] + [(l["mp3"], l["start"]) for l in tl["lines"]]
    for k, (mp3, at) in enumerate(events):
        i = add(voice_dir / mp3); ms = int(at * 1000)
        filt.append(f"[{i}:a]aresample=44100,aformat=channel_layouts=stereo,adelay={ms}|{ms},volume=1.0[v{k}]"); vlabels.append(f"[v{k}]")
    sfx = [("sfx_whoosh.wav", tl["phoneIn"] - 0.15, 0.55)] + [("sfx_whoosh.wav", c["start"] - 0.4, 0.4) for c in tl["clips"][1:]] \
        + [("sfx_tick.wav", tl["hook"]["start"] + 0.11 * j, 0.5) for j in range(sum(len(l.split()) for l in tl["hook"]["lines"]))] \
        + [("sfx_rise.wav", tl["endAt"] - 0.9, 0.6), ("sfx_chime.wav", tl["endAt"] + 0.25, 0.8)]
    slabels = []
    for k, (f, at, vol) in enumerate(sfx):
        i = add(sound_dir / f); ms = max(0, int(at * 1000))
        filt.append(f"[{i}:a]adelay={ms}|{ms},volume={vol}[s{k}]"); slabels.append(f"[s{k}]")
    T = tl["total"]
    filt.append(f"{''.join(vlabels)}amix=inputs={len(vlabels)}:normalize=0,apad,atrim=0:{T},asplit=2[vox][key]")
    filt.append(f"[0:a]atrim=0:{T},afade=t=out:st={T-1.2}:d=1.2,volume=0.55[mus]")
    filt.append("[mus][key]sidechaincompress=threshold=0.03:ratio=8:attack=20:release=350[duck]")
    filt.append(f"{''.join(slabels)}amix=inputs={len(slabels)}:normalize=0,apad,atrim=0:{T}[fx]")
    filt.append("[duck][vox][fx]amix=inputs=3:normalize=0,loudnorm=I=-14:TP=-1.5:LRA=9[out]")
    subprocess.run([FFMPEG, "-y", "-v", "error", *ins, "-filter_complex", ";".join(filt), "-map", "[out]", "-ar", "44100", "-ac", "2", str(wav_out)], check=True)

def reveal(words, start, step):
    return [{"w": w, "t": round(start + i * step, 3), "d": step} for i, w in enumerate(words)]

def timeline_bi(short, rec):
    """Text-only bilingual cut: no voice. Arabic leads, English follows; each line is held long
    enough to read both (about 0.17 s per Arabic word + 0.12 s per English word + 1.5 s hold)."""
    ar, en = short["ar"], short["en"]
    hook_ar = " ".join(ar["hook"]).split(); hook_en = " ".join(en["hook"]).split()
    phone_in = max(1.0 + 0.11 * (len(hook_ar) + len(hook_en)) + 1.3, 2.6)
    lines, t = [], phone_in + 0.6
    for i, (la, le) in enumerate(zip(ar["lines"], en["lines"])):
        wa, we = la.split(), le.split()
        a = reveal(wa, 0.0, 0.17); e = reveal(we, len(wa) * 0.17 + 0.15, 0.12)
        dur = len(wa) * 0.17 + 0.15 + len(we) * 0.12 + 1.5
        lines.append({"key": f"line{i+1}", "start": round(t, 3), "end": round(t + dur, 3), "words": a, "en": e})
        t += dur + 0.45
    end_at = lines[-1]["end"] + 0.6
    clips = []
    refs = short["clips"]; n = len(refs); per = len(lines) / n
    for i, ref in enumerate(refs):
        cid, _, clang = ref.partition("@"); clang = clang or "ar"
        frames = sorted((rec / clang / cid).glob("f*.jpg"))
        if not frames: raise SystemExit(f"no frames for {clang}/{cid}")
        first = lines[min(len(lines) - 1, int(i * per))]
        start = phone_in if i == 0 else first["start"] - 0.1
        tag = f"{TAGS[cid][0]} · {TAGS[cid][1]}"
        if short["id"] == "04-arabic-first": tag = "بالعربي · In Arabic" if clang == "ar" else "بالإنجليزي · In English"
        clips.append({"id": cid, "lang": clang, "start": round(start, 3), "tag": tag, "frames": [f.as_uri() for f in frames]})
    for i, c in enumerate(clips): c["end"] = clips[i + 1]["start"] if i + 1 < len(clips) else end_at
    ea, ee = CFG["endcard"]["ar"], CFG["endcard"]["en"]
    return {"lang": "bi", "kicker": "سلس أوتو · SALIS AUTO",
            "hook": {"lines": ar["hook"], "en": " ".join(en["hook"]), "start": 0.25},
            "phoneIn": round(phone_in, 3), "lines": lines, "clips": clips, "endAt": round(end_at, 3), "total": round(end_at + 3.8, 3),
            "end": {"cta": ea["cta"], "cta2": ee["cta"], "url": ea["url"], "note": ea["note"], "note2": ee["note"]}}

def mix_music_only(tl, sound_dir, wav_out):
    ins, filt, labels = ["-i", str(sound_dir / "music_40s.wav")], [], []
    hook_words = sum(len(l.split()) for l in tl["hook"]["lines"])
    sfx = [("sfx_whoosh.wav", tl["phoneIn"] - 0.15, 0.6)] + [("sfx_whoosh.wav", c["start"] - 0.4, 0.45) for c in tl["clips"][1:]] \
        + [("sfx_tick.wav", tl["hook"]["start"] + 0.11 * j, 0.45) for j in range(hook_words)] \
        + [("sfx_tick.wav", l["start"], 0.35) for l in tl["lines"]] \
        + [("sfx_rise.wav", tl["endAt"] - 0.9, 0.6), ("sfx_chime.wav", tl["endAt"] + 0.25, 0.85)]
    for k, (f, at, vol) in enumerate(sfx):
        ins.extend(["-i", str(sound_dir / f)]); i = len(ins) // 2 - 1; ms = max(0, int(at * 1000))
        filt.append(f"[{i}:a]adelay={ms}|{ms},volume={vol}[s{k}]"); labels.append(f"[s{k}]")
    T = tl["total"]
    filt.append(f"[0:a]atrim=0:{T},afade=t=out:st={T-1.4}:d=1.4,volume=0.9[mus]")
    filt.append(f"[mus]{''.join(labels)}amix=inputs={len(labels)+1}:normalize=0,apad,atrim=0:{T},loudnorm=I=-14:TP=-1.5:LRA=9[out]")
    subprocess.run([FFMPEG, "-y", "-v", "error", *ins, "-filter_complex", ";".join(filt), "-map", "[out]", "-ar", "44100", "-ac", "2", str(wav_out)], check=True)

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--rec", required=True); ap.add_argument("--voice", default=""); ap.add_argument("--sound", required=True)
    ap.add_argument("--only"); ap.add_argument("--lang"); ap.add_argument("--out", default=str(ROOT / "exports/video/shorts"))
    ap.add_argument("--work", default=str(ROOT / "qa/shorts_work"))
    ap.add_argument("--bilingual", action="store_true", help="text-only AR+EN cut, no voice (voice/tts not needed)")
    a = ap.parse_args()
    rec, voice_dir, sound_dir, out, work = map(Path, (a.rec, a.voice, a.sound, a.out, a.work))
    out.mkdir(parents=True, exist_ok=True); work.mkdir(parents=True, exist_ok=True)
    voice = {} if a.bilingual else json.loads((voice_dir / "voice.json").read_text())
    lottie = json.loads((ROOT / "exports/lottie/salis-auto_logo-intro_reversed.json").read_text())
    for short in CFG["shorts"]:
        if a.only and short["id"] not in a.only.split(","): continue
        for lang in (("bi",) if a.bilingual else ("ar", "en")):
            if a.lang and lang != a.lang: continue
            tl = timeline_bi(short, rec) if lang == "bi" else timeline(short, lang, voice, rec); tl["lottie"] = lottie
            name = f"salis-auto_short_{short['id']}_{lang}_1080x1920"
            fdir = work / name; shutil.rmtree(fdir, ignore_errors=True); fdir.mkdir(parents=True)
            (work / f"{name}.json").write_text(json.dumps(tl, ensure_ascii=False))
            subprocess.run(["node", str(Path(__file__).parent / "render_short.mjs"), str(ROOT / "editable/motion/shorts/short.html"),
                            str(work / f"{name}.json"), str(fdir), str(FPS)], check=True)
            wav = work / f"{name}.wav"
            mix_music_only(tl, sound_dir, wav) if lang == "bi" else mix_audio(tl, voice_dir, sound_dir, wav)
            mp4 = out / f"{name}.mp4"
            subprocess.run([FFMPEG, "-y", "-v", "error", "-framerate", str(FPS), "-i", str(fdir / "f%05d.jpg"), "-i", str(wav),
                            "-c:v", "libx264", "-preset", "slow", "-crf", "18", "-pix_fmt", "yuv420p", "-profile:v", "high",
                            "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart", "-shortest", str(mp4)], check=True)
            cover = int((tl["phoneIn"] + 1.6) * FPS)
            shutil.copy(fdir / f"f{cover:05d}.jpg", out / f"{name}_cover.jpg")
            print("wrote", mp4.name, round(tl["total"], 1), "s")

if __name__ == "__main__":
    main()
