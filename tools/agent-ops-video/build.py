"""Generate AR+EN voiceover per scene and assemble 16:9 and 9:16 MP4s with ffmpeg."""
import json, os, subprocess, sys
D = os.path.dirname(os.path.abspath(__file__))
FF = os.environ.get("FFMPEG") or __import__("imageio_ffmpeg").get_ffmpeg_exe()
scenes = json.load(open(os.path.join(D, "scenes.json")))
FPS, XF, GAP, LEAD, TAIL, MIN = 30, 0.7, 0.28, 0.35, 0.5, 7.0

def run(cmd):
    r = subprocess.run(cmd, capture_output=True, text=True)
    if r.returncode:
        print(r.stderr[-3000:]); sys.exit(1)
    return r

def dur(f):
    r = subprocess.run([FF, "-i", f], capture_output=True, text=True).stderr
    t = r.split("Duration: ")[1].split(",")[0].split(":")
    return int(t[0]) * 3600 + int(t[1]) * 60 + float(t[2])

# 1) voiceover: AR then EN per scene, rendered to one WAV per scene
A = os.path.join(D, "audio")
for sub in ("audio", "out"): os.makedirs(os.path.join(D, sub), exist_ok=True)
for s in scenes:
    for lang, voice in (("ar", "ar-SA-HamedNeural"), ("en", "en-US-GuyNeural")):
        mp3 = f"{A}/{s['id']}_{lang}.mp3"
        if not os.path.exists(mp3) or os.path.getsize(mp3) == 0:
            run(["python3", os.path.join(D, "tts.py"), voice, s[lang], mp3, "+10%"])
    wav = f"{A}/{s['id']}.wav"
    run([FF, "-y", "-i", f"{A}/{s['id']}_ar.mp3", "-i", f"{A}/{s['id']}_en.mp3", "-filter_complex",
         f"[0:a]aresample=48000,apad=pad_dur={GAP}[a];[1:a]aresample=48000[b];[a][b]concat=n=2:v=0:a=1,aformat=channel_layouts=stereo[o]",
         "-map", "[o]", wav])
    s["vo"] = dur(wav)
    s["dur"] = round(max(MIN, LEAD + s["vo"] + TAIL + XF), 2)
    print(s["id"], "vo", round(s["vo"], 2), "scene", s["dur"])

starts, t = [], 0.0
for s in scenes:
    starts.append(t); t += s["dur"] - XF
total = t + XF
print("total", round(total, 2))

# 2) full narration track aligned to scene starts
inputs, fl = [], []
for i, s in enumerate(scenes):
    inputs += ["-i", f"{A}/{s['id']}.wav"]
    ms = int((starts[i] + LEAD) * 1000)
    fl.append(f"[{i}:a]adelay={ms}|{ms}[a{i}]")
fl.append("".join(f"[a{i}]" for i in range(len(scenes))) + f"amix=inputs={len(scenes)}:normalize=0,apad,atrim=0:{total:.3f},afade=t=out:st={total-1.2:.3f}:d=1.2,loudnorm=I=-16:TP=-1.5[out]")
run([FF, "-y", *inputs, "-filter_complex", ";".join(fl), "-map", "[out]", "-ar", "48000", f"{A}/narration.wav"])

# 3) video per shape
for shape, (W, H) in {"wide": (1920, 1080), "tall": (1080, 1920)}.items():
    inputs, fl = [], []
    for i, s in enumerate(scenes):
        n = int(round(s["dur"] * FPS))
        inputs += ["-i", f"{D}/shots/{shape}_{s['id']}.png"]
        zin = i % 2 == 0  # alternate push-in / pull-out
        z = f"1+0.06*on/{n}" if zin else f"1.06-0.06*on/{n}"
        # gentle drift: pan a touch toward the top for UI scenes, centered for cards
        y = "ih/2-(ih/zoom/2)" if s["kind"] == "card" else "(ih-ih/zoom)*0.35"
        fl.append(f"[{i}:v]scale={W*2}:{H*2},zoompan=z='{z}':x='iw/2-(iw/zoom/2)':y='{y}':d={n}:s={W}x{H}:fps={FPS},setsar=1,format=yuv420p[v{i}]")
    prev, off = "v0", 0.0
    for i in range(1, len(scenes)):
        off += scenes[i-1]["dur"] - XF
        out = f"x{i}"
        fl.append(f"[{prev}][v{i}]xfade=transition=fade:duration={XF}:offset={off:.3f}[{out}]")
        prev = out
    fl.append(f"[{prev}]fade=t=in:st=0:d=0.8,fade=t=out:st={total-1.0:.3f}:d=1.0[vout]")
    out = f"{D}/out/SalisAuto_AgentOps_SAHEL_{'16x9_1920x1080' if shape=='wide' else '9x16_1080x1920'}.mp4"
    run([FF, "-y", *inputs, "-i", f"{A}/narration.wav", "-filter_complex", ";".join(fl),
         "-map", "[vout]", "-map", f"{len(scenes)}:a", "-c:v", "libx264", "-preset", "medium", "-crf", "18",
         "-pix_fmt", "yuv420p", "-r", str(FPS), "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart",
         "-t", f"{total:.3f}", out])
    print("wrote", out, round(dur(out), 2))
