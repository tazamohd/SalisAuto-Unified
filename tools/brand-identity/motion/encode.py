"""Encode frames/<scene>/ to out/: MP4 (H.264) for opaque scenes, WebM VP9 + ProRes 4444 MOV
(alpha) for transparent ones, and a 15 fps GIF preview of the 16:9 intros and stings."""
import json, os, subprocess
HERE = os.path.dirname(os.path.abspath(__file__))
FF = os.environ.get("FFMPEG") or __import__("imageio_ffmpeg").get_ffmpeg_exe()
os.makedirs(f"{HERE}/out", exist_ok=True)
for s in json.load(open(f"{HERE}/scenes.json")):
    n = s["name"]; src = f"{HERE}/frames/{n}/f_%05d.png"; o = f"{HERE}/out/{n}"
    run = lambda a: subprocess.run([FF, "-loglevel", "error", "-y", "-framerate", "30", "-i", src] + a, check=True)
    if s["transparent"]:
        run(["-c:v", "libvpx-vp9", "-pix_fmt", "yuva420p", "-b:v", "0", "-crf", "30", "-auto-alt-ref", "0", o + ".webm"])
        run(["-c:v", "prores_ks", "-profile:v", "4444", "-pix_fmt", "yuva444p10le", o + ".mov"])
    else:
        run(["-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "18", "-preset", "slow", "-movflags", "+faststart", o + ".mp4"])
    if n.startswith(("logo-intro_16x9", "logo-sting_16x9")):
        run(["-vf", "fps=15,scale=800:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=128[p];[b][p]paletteuse=dither=bayer", o + ".gif"])
    print("encoded", n)
