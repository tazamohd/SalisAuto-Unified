"""Voice-over for the shorts: one MP3 per hook/line with word timings.

    python3 scripts/shorts/tts.py <out_dir> [short_id]

Uses edge-tts neural voices (ar-SA-HamedNeural, en-US-AndrewNeural; set in
editable/motion/shorts/shorts.json). Word boundaries drive the karaoke captions.
In a proxied sandbox, point certifi at the proxy CA with SHORTS_CA_BUNDLE.
"""
import asyncio, json, os, sys
from pathlib import Path
if os.environ.get("SHORTS_CA_BUNDLE"):
    import certifi; certifi.where = lambda: os.environ["SHORTS_CA_BUNDLE"]
import edge_tts

ROOT = Path(__file__).resolve().parents[2]
CFG = json.loads((ROOT / "editable/motion/shorts/shorts.json").read_text())

async def speak(text, voice, mp3, rate="+0%"):
    words, audio = [], bytearray()
    com = edge_tts.Communicate(text, voice, rate=rate, boundary="WordBoundary")
    async for ch in com.stream():
        if ch["type"] == "audio": audio += ch["data"]
        elif ch["type"] == "WordBoundary":
            words.append({"w": ch["text"], "t": ch["offset"] / 1e7, "d": ch["duration"] / 1e7})
    Path(mp3).write_bytes(bytes(audio))
    return words

async def main(out, only=None):
    out = Path(out); out.mkdir(parents=True, exist_ok=True)
    index = {}
    for s in CFG["shorts"]:
        if only and s["id"] != only: continue
        for lang in ("ar", "en"):
            voice = CFG["voices"][lang]; items = []
            parts = [("hook", " ".join(s[lang]["hook"]))] + [(f"line{i+1}", l) for i, l in enumerate(s[lang]["lines"])]
            for key, text in parts:
                mp3 = out / f"{s['id']}_{lang}_{key}.mp3"
                words = await speak(text, voice, mp3, rate="-4%" if lang == "ar" else "+0%")
                end = (words[-1]["t"] + words[-1]["d"]) if words else 0
                items.append({"key": key, "text": text, "mp3": mp3.name, "words": words, "dur": round(end, 3)})
                print(s["id"], lang, key, round(end, 2), "s", len(words), "words")
            index[f"{s['id']}_{lang}"] = items
    p = out / "voice.json"
    old = json.loads(p.read_text()) if p.exists() else {}
    old.update(index); p.write_text(json.dumps(old, ensure_ascii=False, indent=1))

if __name__ == "__main__":
    asyncio.run(main(sys.argv[1], sys.argv[2] if len(sys.argv) > 2 else None))
