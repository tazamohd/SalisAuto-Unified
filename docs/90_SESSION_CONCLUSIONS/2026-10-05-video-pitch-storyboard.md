---
session: SALIS AUTO video pitch storyboard
session_id: local_875d94e0-f245-4ce7-977d-d8c1f474f45f
date: 2026-10-05
project: SalisAuto-Unified
status: retro-concluded
---

# SALIS AUTO video pitch storyboard — Conclusion

## Where we were (before)
No automated video pitch capability. Investor presentations required manual production.

## What it achieved
Built a complete investor pitch video generator with 33 files committed as bfbe97ee8 on main (not yet pushed):
- Renderer engine and animatic template
- Build, capture, and voiceover generation scripts
- Scene text and fitted timings for 90-second film and social cut
- 24 voiceover mp3 files committed to avoid re-hitting TTS service
- Gitignored rendered films/WAVs/logs (~157MB, regenerable)

## Where we are (after)
- Production-ready generator with complete rebuild pipeline
- Rebuild order documented: vo.py wav → vo.py bed → vo.py social → node build.mjs → node capture.mjs (SOCIAL=1 for 9:16) → vo.py mux/muxsocial
- Deliverable exists on local disk and main branch; not yet pushed to origin

## Value to the project
- Investor pitch videos fully automated and reproducible
- No external TTS calls on rebuild (voiceovers pre-generated)
- Flexible output: 90s film and social cuts from single source

## Recommended next steps
- [P1] Push commit bfbe97ee8 or move it onto its own branch — a 33-file deliverable exists only on this disk; value: ensures work is in remote backup and visible to team
- [P2] Tighten estimated caption timings before any external showing — estimated captions drift visibly on a 90s film; value: reduces visible timing errors during investor presentations
- [P3] Document the rebuild command order in the repo README for that folder so anyone can regenerate the films; value: enables team self-service rebuilds without discovering the order by trial-and-error
