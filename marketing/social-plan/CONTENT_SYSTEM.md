# Daily content system

This sits on top of the platform plans in `platforms/`. Where cadence differs, this file wins. It turns the
plan into a daily rhythm: **two core posts a day (morning and night)**, each reshaped for every platform,
plus daily Status and Stories, and Reels/shorts most days. Every post belongs to one **stream**. The streams
rotate so every platform carries all of them every week.

Copy rules never change: `brand-completion/handoff/CLAIMS_EVIDENCE.md`. That means pre-launch wording, no
results, prices, testimonials or dates, and messaging, payments and AI described only as planned.

## 1. The streams

| # | Stream | Job | Example | Frequency |
|---|---|---|---|---|
| S1 | **Awareness** | Who we are and the problem we solve | «وين سيارتي؟» — the call every workshop gets | 3/week |
| S2 | **Features** | One product mechanism per post, real screens on demo data | Estimates above a role's SAR ceiling wait for approval | 3/week |
| S3 | **Tips** | Useful workshop know-how, product tie-in optional | Photograph the car at check-in | 3/week |
| S4 | **Industry brands heads-up** | Neutral notes on brands, parts and vehicles workshops deal with | A new model's service interval explained | 1/week |
| S5 | **Industry news** | Saudi automotive and aftermarket news, with a "what it means for workshops" line | Fatoora rollout explained in general terms | 2/week |
| S6 | **New versions** | Real product changes ("built and tested in this version") | The VIN decoder works offline | every 2 weeks |
| S7 | **Updates** | Company and building-in-public updates | "This week we recorded the technician walkthrough" | 1/week |
| S8 | **Coming soon** | Planned features and launches, **never with a date** | Customer messaging is planned | 1/week |
| S9 | **Interaction** | Questions, polls, "this or that", fill-in-the-blank | «أصعب سؤال يسأله العميل عند الكاونتر؟» | daily (night) |
| S10 | **Competition** | Weekly prize-free challenge; a monthly prize competition **marked needs_permit** | «خمّن العطل» — guess the fault from three clues | weekly + monthly |

**Guardrails per stream**
- **S4:** facts about public products only, with the source named. No logos, and no wording that suggests a partnership, endorsement or comparison claim. Never "better than X".
- **S5:** every news post needs a source link checked on the day it is posted. The bank holds evergreen explainers plus **news slots** (a template card and a checklist) to fill with that week's news. Never invent news.
- **S6 and S7:** only changes that exist in the product (check `CLAIMS_EVIDENCE.md` or the release notes). Wording is "built and tested", never "now live for customers".
- **S8:** "planned", "we are working on". No dates, no promises.
- **S10 prize-free:** the reward is recognition (a shout-out, a pinned reply, the "خبير الأسبوع" badge card). **Prize competitions** (`needs_permit: true`): post only after a Ministry of Commerce permit is in place, with written terms, the draw method and the winner announcement published. No purchase required, ever.

## 2. Daily rhythm (Saudi time, AST)

Working days run Sunday–Thursday. The weekend is Friday–Saturday: post later and lighter (Friday after 16:00).

| Slot | Time | What goes out |
|---|---|---|
| Morning core | 08:30–10:00 (LinkedIn 09:00–10:00) | The day's morning post: S1, S2, S3, S5 or S6 |
| Midday Status/Story | 12:30–13:30 | WhatsApp Status and Snapchat or Instagram Story: a snippet of the morning post or a poll |
| Evening Reel/short | 18:00–19:30 | Short or Reel (TikTok, Instagram Reels, YouTube Shorts, Snapchat Spotlight, Facebook Reels) |
| Night core | 21:00–23:00 | The day's night post: S9, S10, S4, S7 or S8 |
| Night Status/Story | 22:30–23:30 | Answer, reveal or quiz result |

**Ramadan:** morning core moves to 11:00–12:00 and night core to 21:30–00:30; drop the midday slot.
**Eid days:** greeting only, no selling.

## 3. Weekly shape

| Day | Morning (stream) | Night (stream) | Reel/short |
|---|---|---|---|
| Sun | S2 Feature | S9 Question of the week | ✓ |
| Mon | S3 Tip | S10 Weekly challenge opens («خمّن العطل») | ✓ |
| Tue | S5 Industry news | S4 Brands heads-up | ✓ |
| Wed | S1 Awareness | S9 Poll | ✓ |
| Thu | S2 Feature or S6 New version | S10 Challenge answer + shout-out | ✓ |
| Fri | S3 Tip (light, after 16:00) | S7 Update / building in public | — |
| Sat | S1 Awareness or S5 News | S8 Coming soon | ✓ |

**Weekly big idea:** each week has one theme (from `MASTER_CALENDAR.csv`). The Sunday feature opens it, and
the other posts that week come back to it. **Small ideas every 2–3 days:** a tip, poll or reel that is a
variation on the big idea, so the week tells one story.

## 4. One core post, many platforms

Make each core post once (AR + EN copy plus one design or video), then adapt it:

| Platform | Adaptation |
|---|---|
| LinkedIn | Morning core only; professional register; English the same day; carousel or document when there is one |
| X | Both cores; short dialect; polls native; the link goes in the reply |
| Instagram | Feed: morning core (design or carousel). Night: Story (question sticker, quiz sticker). Reel daily |
| Facebook | Cross-post the Instagram feed + Reel; questions also go to Groups as discussion (no links) |
| TikTok | The daily reel; photo-mode carousels for tips; reply-with-video to comments |
| Snapchat | 2–4 Story snaps a day from both cores; the reel to Spotlight |
| YouTube | Shorts daily; one long video a fortnight (walkthroughs, explainers) |
| WhatsApp Business | Status 2–3 a day (morning snippet, reel, night question); broadcasts only to opted-in contacts, at most 2 a month |
| Website | S3, S5 and S6 posts link to a guide or the "What's new" page. One guide a month, a changelog entry each version |

## 5. Post record (the schema each month file uses)

`posts/month-NN.json` is a list of days. Each day has `morning` and `night` core posts plus `reel` and `status`:

```json
{"day": 1, "week": 1, "weekday": "Sun", "theme": "…",
 "morning": {"id": "M02-D01-AM", "stream": "S2", "format": "design|text|video|carousel",
             "design": {"template": "feature|tip|news|brand|version|update|coming-soon|question|poll|quiz|challenge|answer|competition|greeting|awareness",
                        "ar": {"kicker": "", "title": "", "body": ""}, "en": {"kicker": "", "title": "", "body": ""}},
             "video": "short id from shorts.json, or a new script id",
             "copy": {"ar": "caption", "en": "caption"},
             "platforms": {"linkedin": "", "x": "", "instagram": "", "facebook": "", "tiktok": "", "snapchat": "", "youtube": "", "whatsapp": "", "website": ""},
             "hashtags": {"ar": "", "en": ""}, "evidence": "CE row or source", "hold": "", "needs_permit": false},
 "night": {"…": "same shape"},
 "reel": "short id or new script id",
 "status": ["midday snippet", "night snippet"]}
```

`platforms` values are the platform-specific text, or `"same"` (use the copy as is), or `"skip"`.
Templates render with `render_posts.py`, one design per core post in AR and EN, square and story size.
