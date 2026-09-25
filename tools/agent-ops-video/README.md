# Agent Ops product video

Renders the SalisAuto Agent Ops dashboard headless with seeded data and assembles a
bilingual (Arabic-first, then English) product video in 16:9 (1920×1080) and 9:16 (1080×1920).

| File | Role |
|---|---|
| `dashboard.html` | Snapshot of the published Agent Ops artifact (the real UI) |
| `mock.js` | Mock `window.claude` runtime: seeded agent states, outputs, activity, posts, SAHEL chat, automation = every 4h |
| `cards.html` | Branded intro / payoff / outro cards (`?card=intro|payoff|outro`) |
| `scenes.json` | Storyboard: 9 scenes with AR + EN narration lines |
| `render.mjs` | Playwright capture: brand theme override, tab clicks, bilingual lower-third, 2× stills per shape |
| `tts.py` | edge-tts wrapper (ar-SA-HamedNeural, en-US-GuyNeural) that trusts the proxy CA bundle |
| `build.py` | Voiceover per scene, Ken Burns (zoompan), 0.7s xfade crossfades, fade in/out, mux → `out/*.mp4` |

```bash
pip install edge-tts imageio-ffmpeg
# fonts: IBM Plex Sans Arabic, IBM Plex Mono, Inter installed locally (~/.fonts)
node render.mjs          # → shots/{wide,tall}_s1..s9.png
python3 build.py         # → out/SalisAuto_AgentOps_SAHEL_{16x9,9x16}.mp4
```

Scene length follows the narration (AR line, short pause, EN line), with a 7s minimum.
Generated `shots/`, `audio/` and `out/` are git-ignored.
