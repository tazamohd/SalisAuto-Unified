# SALIS AUTO (سلس أوتو) social and channel plan, 12 months

Plan only. Nothing in this folder has been posted, scheduled, sent or committed.
Written on 2026-10-17 against `brand-completion/handoff/CLAIMS_EVIDENCE.md` (dated 2026-10-02) and
`marketing/prelaunch/POSITIONING.md`. Re-check both before each phase: the product moves.

Status wording, everywhere: **مبني ومختبَر — قبل الإطلاق / Built and tested — pre-launch.**
Links: website `https://salisauto.app` · demo `https://app.salisauto.app/login` · founding
workshops `https://salisauto.app/founding-workshops.html` · email `info@salisauto.app`.

## What is in this folder

| File | What it is |
|---|---|
| `README.md` | This index: tiers, handles, how the plan runs, team load, gates, shared asset tasks |
| `SLOGANS.md` | The four-line slogan system and which line goes where |
| `platforms/linkedin.md` | Company page + founder profile. Multi-branch, accountants, fleet |
| `platforms/x.md` | Short Saudi-dialect conversation with owners and the trade |
| `platforms/instagram.md` | Visual proof: real screens, tips, Reels, Stories |
| `platforms/whatsapp-business.md` | Where the conversations close: demo, walkthrough, founding list |
| `platforms/tiktok.md` | Technicians and young advisors; text-only shorts |
| `platforms/snapchat.md` | Owners and staff on Saudi Arabia's daily app; Stories + Spotlight |
| `platforms/youtube.md` | Searchable library: Shorts + role walkthrough videos |
| `platforms/website.md` | salisauto.app, SEO and Google Business Profile |
| `platforms/facebook.md` | Cross-posts from Instagram, plus Groups |
| `platforms/reserve-only.md` | Threads, Telegram, Pinterest: handle, bio, avatar, a pinned "find us on…" |
| `EVENTS.md` | Saudi events calendar for 12 months: national, Hijri, seasonal, industry |
| `MASTER_CALENDAR.csv` | Weeks 1–52, one row per week, every channel |

## Tiers

| Tier | Effort | Platforms | What that means |
|---|---|---|---|
| **1 · Full focus (100%)** | Own content, own cadence, answered daily | LinkedIn, X, Instagram, WhatsApp Business, TikTok, YouTube, Snapchat, Website (salisauto.app + SEO + Google Business Profile) | Platform-native versions, not copies. Comments and DMs answered the same working day |
| **2 · Supported (80%)** | Mostly cross-posted, some native work | Facebook | Instagram posts and Reels cross-posted through Meta Business Suite; native effort goes into Groups. No Marketplace listings |
| **3 · Reserve only** | Set up once, checked monthly | Threads, Telegram, Pinterest | Handle, bio, avatar, one pinned "find us on…" post. No posting. Messages checked once a month and pointed to WhatsApp or email |

## Handles

Owner decision: **@salisauto** everywhere. Fallbacks, in order: **@salisauto.sa**, then
**@salisauto_sa**. Some platforms do not allow a dot, so on those the first fallback is
skipped. Register all of them in the same session (Month 1, week 1), so nobody else takes one in
between.

| Platform | Rules for the handle (check in-app) | First choice | If taken | Then | Notes |
|---|---|---|---|---|---|
| LinkedIn (page URL) | letters, numbers, hyphens | linkedin.com/company/salisauto | `salisauto-sa` (no dot allowed) `[owner to approve]` | — | The page URL can be changed later, but old links break |
| X | letters, numbers, underscore; max 15 | @salisauto | (no dot allowed) | @salisauto_sa | |
| Instagram | letters, numbers, dot, underscore; max 30 | @salisauto | @salisauto.sa | @salisauto_sa | Threads takes the same handle automatically |
| Facebook (page username) | letters, numbers, dot; min 5 | @salisauto | @salisauto.sa | @salisautosa `[owner to approve]` (underscore not allowed) | |
| TikTok | letters, numbers, dot, underscore; max 24 | @salisauto | @salisauto.sa | @salisauto_sa | Username can be changed once every 30 days |
| YouTube | letters, numbers, dot, hyphen, underscore; 3–30 | @salisauto | @salisauto.sa | @salisauto_sa | |
| Snapchat | letters, numbers, `-` `_` `.`; 3–15 | salisauto | salisauto.sa | salisauto_sa | Snapchat allows a username change only about once a year: get it right first time |
| WhatsApp Business | phone number (no handle today) | `[WHATSAPP_NUMBER]` | — | — | If WhatsApp offers usernames in KSA while this plan runs, reserve `salisauto` `[confirm availability]` |
| Threads | inherits the Instagram handle | @salisauto | — | — | |
| Telegram | a–z, 0–9, underscore; min 5 | @salisauto | (no dot allowed) | @salisauto_sa | |
| Pinterest | letters, numbers, underscore; 3–30 | @salisauto | (no dot allowed) | @salisauto_sa | |
| Google Business Profile | no handle; business name must be the real-world name | SALIS AUTO سلس أوتو | — | — | Eligibility gate first, see `platforms/website.md` |

Record the final handle for every platform in one row of the lead sheet, and update
`sites/salisauto/config.mjs` (`contact` page) so the website lists exactly the accounts that
exist. Today it lists LinkedIn, X, Instagram and YouTube only.

## How the plan works

The calendar is **undated**. "Month 1" is the month the accounts are set up, whenever that is.

| Phase | Months | Weeks | What it is for |
|---|---|---|---|
| **Setup** | M1 | W1–W4 | Register handles, build profiles, load the content bank into the scheduler, fix the website claims, set up tracking. Soft start from W3: a few posts per platform so profiles are not empty when people arrive |
| **Launch quarter** | M2–M3 | W5–W13 | First full rhythm. The three pillars (one card, approvals, money) one after another, the founding-workshops list, field visits. Learn which posts send people to the demo |
| **Proof and education** | M4–M6 | W14–W26 | Tips, articles, role-by-role walkthroughs on YouTube, objections answered in public. New shorts batch (ids 19+) produced from what M2–M3 taught us |
| **Community and partnerships** | M7–M9 | W27–W39 | Questions and polls, Facebook and LinkedIn groups, accountant and trade-body conversations, events as a visitor. Partner conversations only through `sites/salisauto/partners.html` (terms in writing, never published) |
| **Scale** | M10–M12 | W40–W52 | Keep the formats that brought conversations, drop the rest. Review whether paid media is now allowed (only after production deployment and legal approval of any offer). Plan year 2 |

**Every goal in this plan is an activity goal** (posts published, conversations held, demo
visits tracked, walkthroughs booked). None is a promised result. Where a platform file names a
number of posts or conversations, it is a planned workload, not a forecast.

### Where events sit on an undated calendar

Events are named in `MASTER_CALENDAR.csv` (`event_hook`) by their real recurring timing. To put
them in a row at all, the CSV uses one **reference start: Month 1 = November** (the month after
the four-week pre-launch plan in `marketing/prelaunch/LAUNCH_PLAN.md` ends on 5 Nov 2026). If
Month 1 starts in another month, move each event by the difference. Hijri events also move about
11 days earlier every Gregorian year. `EVENTS.md` gives each event's timing and lead time.

### Language

Arabic first on every channel, with English beside it or in a paired post. Register by platform:

| Platform | Arabic register | English |
|---|---|---|
| LinkedIn | Professional Gulf Arabic, MSA-light | Plain professional |
| X | Short Saudi dialect | Short, plain |
| Instagram, Facebook | Warm Saudi white dialect in captions; clean MSA-light on graphics | Plain |
| TikTok, Snapchat | Casual dialect, workshop talk (كرت، رافعة، شاصي، القطعة خلصت) | Casual, short |
| YouTube | Titles as the question people search, in dialect; descriptions MSA-light | Plain, searchable |
| WhatsApp | Polite dialect, short, one question at a time | Polite, short |
| Website | MSA-light, readable by owners | Plain |

Every Arabic line is read aloud once by a native Saudi speaker before it goes out
(`marketing/content-bank/README.md`).

### Shorts have no voice

All short video is **bilingual on-screen text (AR + EN)** over real product screens on demo data,
with no voiceover. `shorts.json` still lists TTS voices (`voices`); render without a voice track
`[confirm the build_shorts.py option]`. Music: only tracks cleared for business use on each
platform (TikTok Commercial Music Library, Meta Sound Collection, YouTube Audio Library), or none.

## Team and weekly load

Assumed: one founder and at most one marketing person. Sales means the founder until a sales
hire exists.

| Who | Hours per week (planned) | What |
|---|---|---|
| Marketing | 26–30 | Scheduling, captions, community replies, design re-renders, analytics on Thursday |
| Founder | 6–8 on channels (plus field visits) | Founder LinkedIn posts and comments, X replies to owners, WhatsApp conversations and walkthroughs, approving every post against `CLAIMS_EVIDENCE.md` |

Per-platform hours are in each platform file. They add up to about 30–34 hours across both
people in M2–M3 and less once batching is in place. If there is no marketing person, run Tier 1
in this order and pause the rest: **WhatsApp → LinkedIn → Instagram (+Facebook cross-post) →
Snapchat → short video once a week to TikTok and YouTube → X**.

### The weekly rhythm (from `LAUNCH_PLAN.md`, kept)

| Day (Saudi week, Sun–Thu) | What happens |
|---|---|
| Sunday | Check the week's posts against `CLAIMS_EVIDENCE.md`; every asset final; schedule |
| Sunday–Thursday | Post per the calendar; answer every comment and DM the same working day |
| Wednesday | Mid-week check; move a weak post rather than boosting it |
| Thursday | Record the numbers per platform; read the "questions we could not answer" list; plan next week |
| Friday–Saturday | No B2B posts. Casual platforms (TikTok, Snapchat, Instagram Stories) may test one evening post from M4, after Friday prayer. Inbox checked once a day |

One cut, five places: each short is published to TikTok, Instagram Reels, Snapchat Spotlight,
YouTube Shorts and Facebook Reels, with a caption written for each platform. That is how two
people keep seven video surfaces fed.

## Gates (nothing is promoted until these are true)

From `LAUNCH_PLAN.md` §7, plus what this plan found:

| # | Gate | Blocks |
|---|---|---|
| G1 | Domain and demo resolve; `info@salisauto.app` monitored by a named person | Every link |
| G2 | WhatsApp Business number live, with greeting, away message and quick replies | Every "message us" CTA |
| G3 | Walkthrough booking reaches a person (D4) | "Book a walkthrough" CTAs. Until then, CTA = demo or WhatsApp |
| G4 | Founding-workshops form with consent and privacy link (D5) | Founding-workshops posts |
| G5 | Tax-adviser sign-off on the ZATCA sentence (D7) | `carousel-02-zatca`, `carousel-05-faq` slide 5, `preparing-for-e-invoicing`, `onepager-accountant`, any ZATCA post |
| G6 | **Website claims fixed** (list in `platforms/website.md` §2): home meta "Saudi standard … ZATCA e-invoicing built in", the pricing page with SAR figures and "most chosen", the fleet and spare-parts pages' "inside SALIS AUTO today", "six stages", "seven-year retention", "tenant isolation", the "Customer app" label | Every bio link to salisauto.app. Until fixed, bios link to the demo |
| G7 | Link-tracking tool chosen (D11), with one UTM per platform | Measuring demo visits by channel |
| G8 | **Done:** shorts.json updated and both bilingual cuts re-rendered. Two shorts reworded and re-rendered. **Short 03:** «من التطبيق» / "in the app" → «من بوابة العميل» / "in the customer portal" (the apps are not published). **Short 02:** hook «عرض السعر يوصل جوال العميل» / "goes to their phone" reads as if the system sends it, but SMS and WhatsApp delivery are planned. Use «العميل يوافق على عرض السعر من جواله» / "The customer approves the estimate from their phone" | Using shorts 02 and 03 again. Both were in the 2026 launch kit |

## Shared asset tasks

| Id | Task | Owner | When | Source |
|---|---|---|---|---|
| A-01 | Avatar: logo mark on navy, 1080×1080 master; exports per platform (circle-safe) | Marketing | M1 W1 | Logo from `brand-completion/exports/` (no avatar file exists yet) |
| A-02 | Cover set: LinkedIn 1128×191, X 1500×500, YouTube 2560×1440 (safe 1546×423), Facebook 1640×624 (mobile-safe centre) | Marketing | M1 W1–2 | Lines from `SLOGANS.md` |
| A-03 | Shorts end card: add process line + master slogan; render without voice; re-render 01–18 | Marketing | M1 W2–3 | `brand-completion/editable/motion/shorts/shorts.json` |
| A-04 | Instagram highlight covers (5): الديمو · البطاقة · الموافقة · الفاتورة · الورش المؤسِّسة | Marketing | M1 W2 | Brand icons, blue/orange only |
| A-05 | Pinned "who we are and where we stand" post per platform (AR + EN) | Marketing + Founder | M1 W3 | Texts in each platform file |
| A-06 | Replace sample contact details (`example.com`) in every template before use (D9) | Marketing | M1 W1 | `brand-completion/editable/social/posts/` |
| A-07 | Shorts batch 4 (ids 19–30): scripts in the `shorts.json` schema, recorded on demo data | Marketing | M4–M5 | Ideas in `platforms/tiktok.md` §8 |
| A-08 | YouTube role walkthroughs (owner, advisor, technician, accountant, QC): 4–8 min screen recordings, AR on-screen text + AR/EN captions | Founder records, Marketing edits | M4–M6 | `WHATSAPP_AND_SCRIPTS.md` §3 |
| A-09 | Event greeting cards (Founding Day, Ramadan, Eid al-Fitr, Flag Day, Eid al-Adha, Hijri New Year, National Day): type-only, blue/orange | Marketing | 4–6 weeks before each | `EVENTS.md` |
| A-10 | Printed one-pagers for field visits and events | Marketing | M2, reprint M7 | `marketing/content-bank/designs/one-pagers/` |

Never used anywhere in this plan: the `post_testimonial_*`, `post_results_*` and `post_offer_*`
templates in `brand-completion/editable/social/posts/` (fictional samples; no customers, no
results, no approved offers), the store screenshot templates (`social/store/`, apps not
published), and any partner brand logo.

## The parts-shop campaign

The retail parts shop (owner decision, 2026-10-21) runs its own launch week, in
`marketing/store/`: a hand-built BMW and Toyota catalogue for Riyadh, the published terms, the
tax-invoice gate, and nine posts over five days. It starts on the day the Salla storefront opens,
not on the calendar above, and every post holds until the storefront link is live. Its card
designs use the same templates and the same renderer as the posts in `posts/`, and the store page
is `sites/salisauto/store.html`.
