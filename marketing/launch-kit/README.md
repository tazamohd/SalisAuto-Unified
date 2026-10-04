# Social launch kit — 4 weeks from Sunday 11 October 2026

Ready-to-post packs built from `marketing/prelaunch/content-calendar.csv`, the bilingual
shorts and the brand-package post designs.

## Build

    python3 marketing/launch-kit/prepare_launch_exports.py <work>      # designs with launch contacts
    python3 marketing/launch-kit/build_kit.py --launch-exports <work>/out

Needs the bilingual shorts first (`brand-completion/scripts/shorts/build_shorts.py --bilingual`).
Output goes to `marketing/launch-kit/dist/` (not committed).

## What is in `dist/`

| Path | Contents |
|---|---|
| `W<n>_<date>_<day>/<nn>_<platform>_<lang>/` | the media to upload, `caption.txt` (paste as is), `POST.md` (time, format, hook, CTA, notes) |
| `HOLD_…` folders | posts waiting on a dependency: D7 tax-adviser sign-off on the e-invoicing wording, D5 waitlist form |
| `bank/` | bilingual shorts the calendar does not use yet, each with an AR+EN caption — optional extra posts |
| `tracker.xlsx` / `tracker.csv` | one row per post: Saudi time, status, folder, media; fill in `posted_on`, `post_link`, `owner` |

Posting times are recommendations in Saudi time (AST): LinkedIn 09:30, YouTube Shorts 18:00,
Instagram 20:30, X 21:00, TikTok/Snapchat 21:30. Adjust after two weeks of real data.

## Before the first post

- Confirmed 2026-10-04: the domain is `salisauto.app` and `info@salisauto.app` is monitored.
- A native Saudi reader checks the Arabic captions and shorts once.
- Bio links: `app.salisauto.app/login` with UTM tags per platform.
- Nothing on hold is posted until its dependency is met; testimonial, results and offer posts stay blocked.
