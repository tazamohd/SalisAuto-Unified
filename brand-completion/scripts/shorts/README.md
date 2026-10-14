# Shorts pipeline

Five 9:16 shorts (Arabic and English) on real SALIS AUTO screens with demo data.
Copy lives in `editable/motion/shorts/shorts.json`; the look lives in
`editable/motion/shorts/short.html`. Every line follows `handoff/CLAIMS_EVIDENCE.md`.

| Step | Command | Output |
|---|---|---|
| 1. Run the demo app | `cd app && npx vite --port 5179` | demo build on demo data |
| 2. Record the screens | `node scripts/shorts/record.mjs <rec> ar` and `… en` | smooth-scroll frame sequences, 780×1688 |
| 3. Voice-over | `python3 scripts/shorts/tts.py <voice>` | MP3 per line + word timings (edge-tts neural voices) |
| 4. Music and effects | `python3 scripts/shorts/sound.py <sound>` | original bed and SFX, synthesised in code |
| 5. Build | `python3 scripts/shorts/build_shorts.py --rec <rec> --voice <voice> --sound <sound>` | `exports/video/shorts/*.mp4` + cover JPGs |

Behind a TLS-intercepting proxy, run step 3 with `SHORTS_CA_BUNDLE=<ca bundle>`.

What each short contains: a kinetic hook, the phone entering with a spring, the
recorded screens with a slow push-in and cross-dissolves, captions that light up
word by word with the voice, music that ducks under the voice, and an end card
with the animated logo (from the Lottie), the CTA and the pre-launch note.
Loudness is normalised to −14 LUFS for social platforms.

Not included: a human voice (the voice is neural TTS; swap in a recording by
replacing the MP3s and keeping the file names), and licensed music (the bed is
original and synthesised).
