# WhatsApp Business

Tier 1 (100%). Identity: number `[WHATSAPP_NUMBER — to register]`, display name **سلس أوتو · SALIS AUTO**.
WhatsApp has no handle today; if usernames become available in KSA while this plan runs, reserve
`salisauto` `[confirm availability]`.
Slogans: descriptor + master slogan, in that order (`SLOGANS.md`).

**Keep two things apart.** This is *our* sales and support line. The product's own WhatsApp
messaging to a workshop's customers is **planned, with a mock adapter only**. No post, Status,
catalogue card or reply may suggest that SALIS AUTO sends WhatsApp messages today.

## 1. Role in the funnel and audience

**Role:** where conversations close. Every other platform ends in "message us" or "try the demo".
Here an owner asks his real question, gets the demo link, books a 20-minute walkthrough, or joins
the founding-workshops list. Field visits end here too: the QR code on the printed one-pager opens
this chat.

| | Persona | What they need here |
|---|---|---|
| **Primary** | 4.1 Independent owner | A quick, polite reply in dialect, the demo link, a walkthrough time |
| **Primary** | 4.2 Multi-branch operator (often the owner or his operations manager) | Walkthrough on his branch structure; a one-pager PDF |
| **Secondary** | 4.3 Accountant, 4.4 Fleet manager | The right one-pager; the ZATCA answer (`/zatca`) after G5; a session with the founder |

## 2. Voice and register

Polite Saudi dialect, short messages, one question at a time. Greet by name when you know it.
No voice notes from us that carry facts (they cannot be checked against `CLAIMS_EVIDENCE.md` and
get forwarded out of context). Written answers only for status, ZATCA, price, data and dates.

### Do

| | AR | EN |
|---|---|---|
| 1 · One question at a time | هلا أبو فيصل، حياك. كم رافعة عندك تقريباً؟ عشان نجهز الجولة على حجم ورشتك. | Hello Abu Faisal. Roughly how many bays do you have? So we can fit the walkthrough to your workshop. |
| 2 · Send the demo with its warning | العرض هنا: app.salisauto.app/login — اختر الدور وادخل بضغطة. البيانات تجريبية، فلا تدخل بيانات عملاء حقيقيين. | The demo is here: app.salisauto.app/login — pick a role and sign in with one click. It's demo data, so please don't enter real customer details. |
| 3 · Say "I'll check" instead of guessing | سؤالك في محله. خلني أتأكد وأرد عليك كتابةً اليوم. | Good question. Let me check and reply in writing today. |

### Don't

| | Don't | Why | Do instead |
|---|---|---|---|
| 1 | Add people to a broadcast list or group from a bought, scraped or shared list | Consent; WhatsApp policy; Saudi personal data rules `[counsel to confirm wording]` | Broadcast only to contacts who said yes, labelled `opt-in` |
| 2 | «إن شاء الله ننزل الشهر الجاي» / "We should launch next month" | No dates until we can keep them | «ما عندنا موعد نقدر نلتزم فيه للحين، وأول ما يتحدد نبلغك.» / "We don't have a date we can commit to yet. We'll tell you as soon as we do." |
| 3 | «النظام يرسل لعملائك واتساب تلقائي» / "The system texts your customers on WhatsApp automatically" | Messaging is planned, not connected | `/sms` quick reply from `WHATSAPP_AND_SCRIPTS.md` |

## 3. Content pillars and formats

WhatsApp is mostly one-to-one. The "content" is the profile, the catalogue, quick replies, Status
and an occasional broadcast to opted-in contacts.

| Pillar | Mix (of outbound items) | What it looks like here |
|---|---|---|
| Conversation replies | (most of the time) | Quick replies from `WHATSAPP_AND_SCRIPTS.md` §1, adjusted to the person |
| Status updates | 60% of outbound | Shorts (9:16), tip cards (story size), greetings |
| Catalogue | 20% | Three cards: demo · walkthrough · founding workshops. **No prices** in the price field |
| Broadcasts to opted-in contacts | 20% | At most 2/month: a new article, a founding-workshops update when terms are approved, an event visit |

| Format | Spec | Use |
|---|---|---|
| Status | 9:16 image or video, 1080×1920; video up to about 60 s `[check in-app]`; visible 24 h | Shorts, tip story cards, greetings |
| Catalogue item | Image 1:1 (1080×1080), name, description, link; leave price empty | `marketing/launch-kit/whatsapp/png/` cards 01–03 |
| Broadcast | Up to 256 recipients per list; delivered **only to contacts who saved our number** | Opted-in updates |
| Quick replies | Up to 50 shortcuts | `/demo` `/walk` `/status` `/zatca` `/price` `/app` `/sms` `/pay` `/data` `/founding` `/check` `/thanks` |
| Labels | Up to 20 | `demo` · `walkthrough` · `waitlist` · `opt-in` · `question-open` · `not-now` · `field-visit` · source labels `src-li` `src-x` `src-ig` `src-tt` `src-sc` `src-yt` `src-fb` `src-web` |
| Click-to-chat | `wa.me/[WHATSAPP_NUMBER]` and a QR code | Bios, website, one-pagers, event badges |
| Channel (optional, M7+) | One-way updates | Only if the opted-in list outgrows broadcasts |

## 4. Cadence and timing (AST, UTC+3)

| Item | M1 | M2–M3 | M4–M12 |
|---|---|---|---|
| Replies | From G2 | Same working day, every chat | Same working day |
| Status | 2 in W4 | 3/week | 3–4/week |
| Broadcast (opted-in) | — | 1/month at most | Up to 2/month |
| Catalogue | Built in W2 | Review monthly | Review monthly |

| Slot | When | Why |
|---|---|---|
| Business hours | `[HOURS — proposed Sun–Thu 09:00–13:00 and 16:30–21:00]` | Matches the split shift many workshops keep; owners message after the evening rush |
| Status | 08:00 and 21:00 | Owners check Status first thing and after dinner |
| Broadcast | Sun–Tue 20:30–21:30 | Not at the start of the week's busiest morning; not Thursday night |
| Weekend | Fri–Sat: away message on; one check a day for walkthrough requests | Saudi weekend |

**Ramadan:** change hours and the away message, for example `[11:00–15:00 and 21:30–00:30]`. No
broadcasts except one Ramadan greeting (no offer, no link). **Eid:** greeting Status on Eid
morning; away message says when we are back.

## 5. Profile setup checklist

| Field | Value | Count / limit |
|---|---|---|
| App | WhatsApp Business app (not the API) on one phone, linked devices for founder and marketing | |
| Display name | سلس أوتو · SALIS AUTO | Must match the brand used elsewhere |
| Category | Software / Business service `[pick nearest]` | |
| About | إدارة ورش السيارات، مصمَّمة للورش السعودية. خلّ ورشتك سلسة | 58 / 139 |
| Description (AR + EN) | See below | about 294 / 512 |
| Address | Only if there is an office customers can visit `[confirm]`; otherwise leave empty | |
| Hours | `[HOURS]` | |
| Email | info@salisauto.app | |
| Websites (2) | `https://salisauto.app` (after G6) · `https://app.salisauto.app/login` | |
| Profile photo | A-01, 640×640 | |
| Greeting message | `WHATSAPP_AND_SCRIPTS.md` §1, with «خلّ ورشتك سلسة» / "Run your workshop smoothly." as the last line | |
| Away message | `WHATSAPP_AND_SCRIPTS.md` §1 | |
| Quick replies and labels | §3 | |
| Catalogue | Three cards from `marketing/launch-kit/whatsapp/png/`; price field empty | |
| Short link + QR | `wa.me/[WHATSAPP_NUMBER]` and the QR in Business tools | |
| Verification | Meta Verified for WhatsApp business (paid; availability `[confirm for KSA]`). Not needed pre-launch | |
| Opt-in record | Label `opt-in` + date in the lead sheet; "إيقاف / STOP" honoured the same day | |

**Description:**
> إدارة ورش السيارات، مصمَّمة للورش السعودية. خلّ ورشتك سلسة.
> نظام بالعربي أولاً، مبني ومختبَر — قبل الإطلاق. جرّب العرض التجريبي على بيانات تجريبية.
> Workshop management, built for Saudi workshops. Run your workshop smoothly. Arabic first. Built and tested — pre-launch. Try the demo on demo data.

This replaces the description in `WHATSAPP_AND_SCRIPTS.md` §1 so that the slogan system applies.

## 6. Twelve-month roadmap (activity goals only)

| Phase | Focus | Activity goals |
|---|---|---|
| **M1 · Setup** | Number, profile, quick replies, labels, catalogue, QR | Profile complete (G2). All 12 quick replies loaded. QR printed on one-pagers (A-10). Test chat from three phones |
| **M2–M3 · Launch quarter** | Every inbound chat labelled with a source and a next step | Every chat answered the same working day. Every walkthrough request booked or declined in writing. Founding-workshops link sent only after G4. Field-visit chats labelled `field-visit` |
| **M4–M6 · Proof and education** | Status series: one short or tip per working day in some weeks | 12–16 Status posts/month. First opted-in broadcast with the newest article |
| **M7–M9 · Community and partnerships** | Opted-in "دفتر الورشة" digest; partner intros by referral | Up to 2 broadcasts/month. Decide on a WhatsApp Channel if the opted-in list is larger than one broadcast list |
| **M10–M12 · Scale** | Review whether volume needs the WhatsApp Business Platform (API) through a provider | Written review in M10: chats per week, response time, hours spent. The API means cost and message templates; it is a decision for the owner, not a default |

## 7. Jobs and tasks

| Task | Frequency | Owner | Time / week | Tool or asset |
|---|---|---|---|---|
| Answer chats, label, log next step | Daily | Sales (founder); Marketing covers | 3 h | Quick replies; lead sheet |
| Book and hold walkthroughs | As booked | Sales | (field time, not counted) | `WHATSAPP_AND_SCRIPTS.md` §3 |
| Status posts | 3–4/week | Marketing | 0.5 h | Shorts, `designs/tips/<id>/` story PNGs |
| Broadcast to opted-in | 1–2/month | Marketing drafts, founder approves | 0.25 h | Article links; greeting cards (A-09) |
| Catalogue and profile review | Monthly | Marketing | 0.1 h | `launch-kit/whatsapp/` |
| Weekly label count | Thursday | Marketing | 0.25 h | Labels → lead sheet |
| **Total** | | | **about 4 h** | |

## 8. KPIs to track

| Measure | Where to find it |
|---|---|
| Conversations started, by source label | Label counts, weekly |
| First-response time (median), checked by hand on a sample | Chat timestamps; Thursday log |
| Walkthroughs booked, held, no-show | Lead sheet |
| Founding-workshops signups that came through WhatsApp | Form source field |
| Opt-ins, opt-outs | Labels |
| Status views | Status viewer list |
| Broadcast reads | Message info on each broadcast |
| Questions we could not answer | Running list, read on Thursday |

## 9. Content-bank items used here

| Item | Use |
|---|---|
| Scripts | `marketing/prelaunch/WHATSAPP_AND_SCRIPTS.md` §1–§3 (greeting, away, quick replies, pitch, walkthrough) |
| Catalogue cards | `marketing/launch-kit/whatsapp/png/salis-auto_whatsapp-catalogue_01-demo`, `02-walkthrough`, `03-founding` (AR, EN) |
| One-pagers | All five PDFs, sent by persona (`onepager-accountant` after G5) |
| Tips | Story-size PNGs `designs/tips/<id>/` for Status |
| Shorts | 01–18 for Status (corrected 02 and 03) |
| Articles | Links in opted-in broadcasts once they are on the website |
