# Video Caption & Subtitle Discipline: Arabic + English Workflow

## Executive Summary

SalisAuto and SLIS-GMS produce hundreds of training videos, product demos, technician how-tos, customer onboarding clips, and marketing assets every year. Without disciplined captioning and subtitling, every video is partially broken: inaccessible to deaf and hard-of-hearing viewers, useless in sound-off environments (workshop floor, mobile feeds), unsearchable, and a non-compliance risk against accessibility expectations. Doing it well in *both Arabic and English* — RTL/LTR mixing, dialect choice, technical terminology consistency — is harder than it looks. This document covers the caption strategy, production workflow, tooling, quality bar, terminology management, and rollout.

## Table of Contents

1. Captions vs. Subtitles vs. Transcripts
2. Why Captioning Matters at SalisAuto
3. The Bilingual Production Workflow
4. Tooling: ASR, Editors, Players
5. Style Guide and Quality Bar
6. Terminology Management and Glossary Sync
7. Governance, Metrics, and Rollout
8. Use Cases, Sources, Audiences

## 1. Captions vs. Subtitles vs. Transcripts

Common confusion clarified:

| Artifact | Audience | Includes |
|---|---|---|
| Captions (CC) | Deaf / hard-of-hearing, sound-off viewers | Spoken dialogue + sound cues + speaker IDs |
| Subtitles | Translation target language readers | Translated dialogue only |
| Open captions | Burned-in on video | Same as captions, cannot be hidden |
| Closed captions | Toggleable .vtt / .srt sidecar | Same content |
| Forced narrative subtitles | Mixed-language original | Translate only foreign-language segments |
| Transcript | Searchable text alongside video | Full text, often time-stamped |

For SalisAuto we produce **all four**:

- Captions (in spoken language: ar-SA or en-US).
- Subtitles in the other language.
- Burned-in captions for short social clips where toggleability is impossible.
- Transcripts for KB / search indexing.

## 2. Why Captioning Matters at SalisAuto

Five concrete reasons:

1. **Accessibility**: SDAIA and emerging KSA accessibility regulations expect digital content reasonable for disabled users; an explicit "Disabled Persons" agenda is national policy.
2. **Workshop floor sound-off**: technicians watching how-to videos on rugged tablets cannot use audio; captions are the channel.
3. **Bilingual workforce + customers**: subtitles let the same video serve Arabic and English audiences.
4. **Searchability**: transcripts make video content discoverable in the KB.
5. **Marketing reach**: silent-autoplay social video (LinkedIn, Instagram) is the dominant consumption mode; captions are required.

```
+---- Caption ROI Drivers ----+
|                             |
|  Accessibility compliance   |
|  Sound-off comprehension    |
|  Bilingual reach            |
|  Searchability              |
|  Watch-time uplift (proven) |
|                             |
+-----------------------------+
```

## 3. The Bilingual Production Workflow

```
+----- Bilingual Video Production -----+
|                                      |
|  Brief & Script                      |
|     | (script reviewed bilingual)    |
|     v                                |
|  Production (shoot/record)           |
|     | (audio quality SLA)            |
|     v                                |
|  Edit (locked cut)                   |
|     | (timecode locked)              |
|     v                                |
|  ASR transcript (source language)    |
|     | (Whisper / Azure / local)      |
|     v                                |
|  Human caption edit + speaker IDs    |
|     | (in tool like Reduct/Descript) |
|     v                                |
|  Translation to second language      |
|     | (qualified bilingual editor)   |
|     v                                |
|  Review: bilingual SME + style       |
|     | (QA per checklist)             |
|     v                                |
|  Package: .vtt + .srt + burned-in    |
|     | (filenames per convention)     |
|     v                                |
|  Publish + register in KB            |
|                                      |
+--------------------------------------+
```

Roles:

- **Script reviewer (bilingual)**: catches terms that are hard to translate or pronounce.
- **Caption editor**: produces source-language captions; checks against audio.
- **Translator**: produces second-language subtitles; can be human-only or hybrid (MT + post-edit).
- **SME reviewer**: subject-matter expert verifies technical accuracy in both languages.
- **Style reviewer**: enforces brand voice and accessibility standards.

## 4. Tooling: ASR, Editors, Players

ASR (Automatic Speech Recognition) options:

| Tool | ar-SA Quality | en-US Quality | Notes |
|---|---|---|---|
| OpenAI Whisper (large-v3) | Good | Excellent | Open-source, run locally |
| Azure Speech | Very Good | Excellent | Cloud, KSA region |
| Google Speech-to-Text | Good | Excellent | Cloud |
| AWS Transcribe | Fair-Good | Excellent | Cloud |
| ElevenLabs Scribe | Good | Excellent | Newer, fast |

For Arabic we run a comparison every quarter; Modern Standard Arabic transcribes well across tools, Khaleeji and Najdi dialects are harder.

Caption editor tools:

- **Descript / Reduct**: text-as-timeline editing, fast for monolingual.
- **Subtitle Edit (free)**: full subtitle workflow, .vtt/.srt export.
- **Aegisub**: power user, styling control.
- **CaptionHub / Trint**: enterprise translation workflow with glossary sync.

Players: HTML5 video + VTT works everywhere. For our LMS and marketing we ensure caption toggle visible and keyboard accessible. For mobile-first social we burn in captions.

## 5. Style Guide and Quality Bar

A documented style guide prevents drift across teams. Key rules:

**Universal**

- Reading speed cap: 17 char/sec (CC) / 21 char/sec (subtitles).
- Max 2 lines per caption.
- Max 42 characters per line (English) / 38 (Arabic, denser).
- Minimum on-screen time: 1.0 second.
- Maximum on-screen time: 7.0 seconds.
- No overlap with shot changes by >2 frames.
- Speaker IDs in brackets when more than one speaker.
- Non-speech cues in brackets: `[engine starts]`, `[hammering]`.

**Arabic-specific**

- Default to **Modern Standard Arabic (Fusha)** in training and corporate content; use **Khaleeji** in conversational marketing where it lands better.
- RTL rendering tested in every player; embedded English (brand names, model codes) must not break direction.
- Avoid line-final punctuation ambiguity (RTL/LTR boundary rules).
- Numerals: use Western (1,2,3) for technical specs (consistent across languages); Eastern Arabic numerals are acceptable in cultural/corporate content but pick one and stay consistent in a given video.
- Tashkeel (diacritics) only when ambiguity demands.

**English-specific**

- US English spelling by default (color, organize).
- Title case for headlines, sentence case for captions.
- Technical units consistent (SI primary; imperial in parentheses when relevant).

```
+--- Caption Quality Bar ---+
|                           |
| Accuracy: 99%+ on words   |
| Timing: ±0.2 s            |
| Reading speed: under cap  |
| Style: per guide          |
| Accessibility: WCAG 2.1AA |
| Terminology: glossary-true|
|                           |
+---------------------------+
```

## 6. Terminology Management and Glossary Sync

Inconsistent technical terminology is the failure mode. "ECU" in one video, "engine control unit" in another, "وحدة التحكم في المحرك" sometimes, "كمبيوتر السيارة" elsewhere — viewers (and search) suffer.

Solution: a **bilingual glossary** synced across captioning tools, translation memory, and the broader knowledge base.

Glossary architecture:

```
+----- Terminology Stack -----+
|                             |
|  Source of truth:           |
|    Termbase (TBX format)    |
|       in shared repo        |
|                             |
|  Consumers:                 |
|    Caption editor plug-in   |
|    Translation memory       |
|    KB CMS                   |
|    Internal style guide doc |
|                             |
|  Governance:                |
|    Term board (Q monthly)   |
|    Adds/changes via PR      |
|                             |
+-----------------------------+
```

The Termbase entry: term (en), term (ar), definition (en), definition (ar), domain, status, example sentence, do-not-use synonyms.

Translation memory (MemoQ / Trados / open-source matecat) lets us reuse approved bilingual segments across videos, KB articles, and product UI.

## 7. Governance, Metrics, and Rollout

Governance:

- **Documentation Lead** owns the caption program.
- **Localization Lead** owns translation quality and TM.
- **Accessibility Lead** owns WCAG compliance.
- Quarterly review of metrics and exception rate.

Metrics:

| Metric | Target |
|---|---|
| % videos with both language captions | 100% (training), 95% (marketing) |
| Caption accuracy (WER) | < 1.5% |
| Time to publish post-edit lock | < 5 BDs |
| Glossary terms used outside glossary | < 1% |
| Accessibility complaints | 0 |
| Subtitle reading speed cap violations | < 2% |

Rollout phases:

```
Q1: Workflow piloted on 5 training videos
Q2: Backlog scrub — top 50 videos captioned
Q3: All new production gates through workflow
Q4: Glossary rollout + retroactive QA sweep
Y2: Localization expanded to 3rd languages (e.g., Urdu, Tagalog) for SLIS-GMS multinational workforce
```

## Three Use Cases

**Use Case A: Workshop How-To Library.** A series of 40 technician training videos receives bilingual captions; tech comprehension test scores rise; the videos become searchable in the KB; sound-off viewing on the workshop floor becomes routine.

**Use Case B: LinkedIn Brand Video Campaign.** A 60-second LinkedIn brand spot is published with burned-in Arabic + English captions, sized for vertical and square; sound-off view-through rate climbs from 38% to 71%; lead form fills up.

**Use Case C: Accessibility Audit.** A government-affiliated customer requests evidence that our training portal meets accessibility expectations for their employees. Our caption coverage report + WCAG 2.1 AA attestation closes the request in days.

## Related Topics

- `theme_15_documentation_km/02_video_strategy_for_docs.md`
- `theme_15_documentation_km/10_glossary_terminology_management.md`
- `theme_15_documentation_km/06_kb_taxonomy_information_architecture.md`

## Sources

- W3C WCAG 2.1 AA guidelines (captions, transcripts)
- BBC Subtitle Guidelines
- Netflix Timed Text Style Guide (general)
- OpenAI Whisper paper
- ISO 30042 TBX (TermBase eXchange)
- Saudi accessibility roadmap (SDAIA)

## Audiences

- Documentation and L&D leadership (primary)
- Marketing and brand
- Localization team
- Training designers
- Accessibility lead
