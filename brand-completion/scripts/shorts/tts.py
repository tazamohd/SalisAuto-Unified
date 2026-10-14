"""Voice-over for the shorts: one MP3 per hook/line with word timings.

    python3 scripts/shorts/tts.py <out_dir> [short_id]

Providers
  edge (default)  edge-tts neural voices; SHORTS_VOICE_AR / SHORTS_VOICE_EN override the
                  voices in editable/motion/shorts/shorts.json, SHORTS_RATE / SHORTS_PITCH the delivery.
  elevenlabs      used when ELEVENLABS_API_KEY is set; ELEVENLABS_VOICE_ID_AR and
                  ELEVENLABS_VOICE_ID_EN pick the voices (choose a Saudi voice from the
                  ElevenLabs voice library), ELEVENLABS_MODEL defaults to eleven_multilingual_v2.
Word timings drive the karaoke captions. In a proxied sandbox, point certifi at the
proxy CA with SHORTS_CA_BUNDLE.
"""
import asyncio, base64, json, os, sys, urllib.request
from pathlib import Path
if os.environ.get("SHORTS_CA_BUNDLE"):
    import certifi; certifi.where = lambda: os.environ["SHORTS_CA_BUNDLE"]
import edge_tts

ROOT = Path(__file__).resolve().parents[2]
CFG = json.loads((ROOT / "editable/motion/shorts/shorts.json").read_text())

async def speak(text, voice, mp3, rate="+0%", pitch="+0Hz"):
    words, audio = [], bytearray()
    com = edge_tts.Communicate(text, voice, rate=rate, pitch=pitch, boundary="WordBoundary")
    async for ch in com.stream():
        if ch["type"] == "audio": audio += ch["data"]
        elif ch["type"] == "WordBoundary":
            words.append({"w": ch["text"], "t": ch["offset"] / 1e7, "d": ch["duration"] / 1e7})
    Path(mp3).write_bytes(bytes(audio))
    return words

def eleven(text, voice_id, mp3):
    """ElevenLabs text-to-speech with character timestamps, folded into word timings."""
    body = json.dumps({"text": text, "model_id": os.environ.get("ELEVENLABS_MODEL", "eleven_multilingual_v2"),
                       "voice_settings": {"stability": 0.4, "similarity_boost": 0.8, "style": 0.35, "use_speaker_boost": True}}).encode()
    req = urllib.request.Request(f"https://api.elevenlabs.io/v1/text-to-speech/{voice_id}/with-timestamps", data=body,
                                 headers={"xi-api-key": os.environ["ELEVENLABS_API_KEY"], "Content-Type": "application/json"})
    with urllib.request.urlopen(req, timeout=120) as r:
        res = json.loads(r.read())
    Path(mp3).write_bytes(base64.b64decode(res["audio_base64"]))
    al = res["alignment"]; words, cur, t0, t1 = [], "", None, 0.0
    for ch, a, b in zip(al["characters"], al["character_start_times_seconds"], al["character_end_times_seconds"]):
        if ch.isspace():
            if cur: words.append({"w": cur, "t": t0, "d": t1 - t0}); cur = ""
            continue
        if not cur: t0 = a
        cur += ch; t1 = b
    if cur: words.append({"w": cur, "t": t0, "d": t1 - t0})
    return words

async def main(out, only=None):
    out = Path(out); out.mkdir(parents=True, exist_ok=True)
    index = {}
    for s in CFG["shorts"]:
        if only and s["id"] != only: continue
        for lang in ("ar", "en"):
            voice = os.environ.get(f"SHORTS_VOICE_{lang.upper()}", CFG["voices"][lang]); items = []
            eleven_voice = os.environ.get(f"ELEVENLABS_VOICE_ID_{lang.upper()}") if os.environ.get("ELEVENLABS_API_KEY") else None
            parts = [("hook", " ".join(s[lang]["hook"]))] + [(f"line{i+1}", l) for i, l in enumerate(s[lang]["lines"])]
            for key, text in parts:
                mp3 = out / f"{s['id']}_{lang}_{key}.mp3"
                if eleven_voice:
                    words = eleven(text, eleven_voice, mp3)
                else:
                    words = await speak(text, voice, mp3, rate=os.environ.get("SHORTS_RATE", "+4%" if lang == "ar" else "+0%"),
                                        pitch=os.environ.get("SHORTS_PITCH", "+2Hz" if lang == "ar" else "+0Hz"))
                end = (words[-1]["t"] + words[-1]["d"]) if words else 0
                items.append({"key": key, "text": text, "mp3": mp3.name, "words": words, "dur": round(end, 3)})
                print(s["id"], lang, key, round(end, 2), "s", len(words), "words")
            index[f"{s['id']}_{lang}"] = items
    p = out / "voice.json"
    old = json.loads(p.read_text()) if p.exists() else {}
    old.update(index); p.write_text(json.dumps(old, ensure_ascii=False, indent=1))

if __name__ == "__main__":
    asyncio.run(main(sys.argv[1], sys.argv[2] if len(sys.argv) > 2 else None))
