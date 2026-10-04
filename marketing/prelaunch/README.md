# SALIS AUTO (سلس أوتو) — pre-launch marketing kit

A SALISCO product. Prepared 2026-10-02 for the four weeks starting Sunday 2026-10-11.
Nothing in this folder has been published, sent or scheduled. Every piece is a draft for
the owner to approve.

## What is in the folder and how it fits

| File | What it is | Used by |
|---|---|---|
| `POSITIONING.md` | The positioning statement, the messaging house (one promise, three pillars, each with its evidence row), messages per persona, objection handling, and the words to use and avoid. **Read this first.** Every other file is written from it. | Everyone who writes or speaks for the product |
| `LAUNCH_PLAN.md` | The four-week pre-launch plan: goals and the indicators you can measure before launch, channels, weekly themes, risks, what not to do yet, and the dependencies that block each channel | Owner, marketing lead |
| `content-calendar.csv` | 30 dated rows (about five distinct pieces a week; EN counterparts and cross-posts are separate rows) across LinkedIn, X, Instagram, TikTok/Snapchat, YouTube Shorts and the WhatsApp catalogue, plus 3 unscheduled template rows (testimonial, results, offer). Ready-to-paste copy and the exact asset path in `brand-completion/`. Status values: `ready`, `needs asset`, `blocked until real data`, and `blocked until sign-off` (added for posts waiting on tax-adviser or legal approval). | Whoever posts |
| `EMAIL_SEQUENCE.md` | Five-email nurture for owners who tried the demo or joined the waitlist, plus a three-email cold sequence for multi-branch operators | Email / CRM owner |
| `WHATSAPP_AND_SCRIPTS.md` | WhatsApp Business greeting, away message and quick replies; a 60-second pitch (Saudi dialect and English); a 20-minute demo walkthrough on the job-card stage flow | Sales, field, WhatsApp desk |
| `SEO_AND_WEBSITE_COPY.md` | Arabic and English keywords, and claim-safe replacement copy for the website hero, stat strip, ZATCA section and customer-approval section | Website owner, SEO |

The order of work is: positioning, then website copy (the site is where every CTA lands),
then the calendar, email and WhatsApp material.

## The three calls to action, and where they point

| CTA | Arabic | Destination | State today |
|---|---|---|---|
| Try the demo | جرّب العرض التجريبي | `https://app.salisauto.app/login` — the sign-in screen with one-click demo role cards, running on demo data | Works on the deployed demo build. Domain `salisauto.app` confirmed 2026-10-04. |
| Book a walkthrough | احجز جولة تعريفية | `https://app.salisauto.app/public-portal/book-demo` | **Does not deliver leads yet.** On the demo build the form answers "Online requests have not launched for this site yet" and falls back to `info@salisauto.sa` / `+966 11 234 5678`, neither of which is confirmed as monitored (`LEGAL_REVIEW_REQUIRED.md` item 4). Until fixed, point this CTA at `[WALKTHROUGH_BOOKING_LINK — to set up]` or the confirmed WhatsApp Business number. |
| Join the founding-workshops list | انضم لقائمة الورش المؤسِّسة | `https://salisauto.app/founding-workshops.html` | Live after the next site deploy (2026-10-04). Interest list by email to info@salisauto.app, with a consent line and the privacy link; no backend. Replace with a real form once the API is in production. |

URLs come from `sites/salisauto/config.mjs` (`APP`, `DEMO`, `SIGNIN`, `SITE`).

## The claim rule in five lines

1. The authority is `brand-completion/handoff/CLAIMS_EVIDENCE.md`. If a line is not supported there, it does not go out.
2. Say **"Built and tested — pre-launch"** (مبني ومختبَر — قبل الإطلاق). Never "live", "deployed", "available now", "trusted by", or anything implying customers.
3. ZATCA: Phase 1 (QR, hash chain) implemented; Phase 2 built and tested against a local mock, pending Fatoora onboarding and tax-adviser sign-off. Nothing stronger, in either language.
4. No numbers that describe outcomes (time saved, throughput, ROI), no superlatives, no partner logos, no store badges, no hosting location, no payment brands. SMS, WhatsApp, email and payments are **planned**; AI is built but off by default.
5. Testimonial and results templates carry fictional sample content. They stay blocked until a real, consented customer story exists.

## Owner checklist before anything goes out

Tick every line. If one is open, the dependent posts stay in draft.

- [ ] **Domain.** `salisauto.app` and `app.salisauto.app` resolve and are owned. (The legal file still names `salisauto.sa`; pick one and use it everywhere.)
- [ ] **Mailbox.** `info@salisauto.app` (or the chosen address) exists, is monitored, and has a named person answering. Sender name and address for email filled in `EMAIL_SEQUENCE.md`.
- [ ] **WhatsApp Business number** registered, profile filled, greeting/away/quick replies from `WHATSAPP_AND_SCRIPTS.md` loaded. `[WHATSAPP_NUMBER — to set]`.
- [ ] **Walkthrough booking** reaches a person: either `/public-portal/book-demo` is connected to `POST /public/leads` in the deployed build, or the CTA points at a booking link you control.
- [ ] **Waitlist form** exists, records consent, and links to the privacy policy.
- [ ] **Pilot terms** — the founding-workshops programme is described everywhere as a draft. No price, discount, free period or deadline is published until legal has approved full written terms (`LEGAL_REVIEW_REQUIRED.md`, "Related: promotions").
- [ ] **ZATCA wording** — the sentence in `POSITIONING.md` §3 has been read and accepted by the tax adviser.
- [ ] **Assets** — every asset marked "needs asset" in the calendar has had `www.example.com` / `sales@example.com` replaced with the real address and has been re-exported. The rendered reels in `brand-completion/exports/video/` carry `www.example.com` on the end card and must be re-rendered from `brand-completion/editable/motion/*.json` first.
- [ ] **Testimonials / results** — none scheduled. Only after written consent from a real customer and figures they can stand behind.
- [ ] **Social handles** registered and consistent: `[LINKEDIN_PAGE]`, `[X_HANDLE]`, `[INSTAGRAM_HANDLE]`, `[TIKTOK_HANDLE]`, `[SNAPCHAT_HANDLE]`, `[YOUTUBE_CHANNEL]`.
- [ ] **Measurement** — tracked links (UTM) set up; if a web analytics tool is added, the Cookie Policy is updated the same day (`LEGAL_REVIEW_REQUIRED.md` item 6).
- [ ] **Re-check claims** against `CLAIMS_EVIDENCE.md` on the day of posting. The product moves.

## Existing material that conflicts with the claim rule (not edited here)

These were read while building the kit. They are listed so nobody copies from them.

**Update 2026-10-02:** the website items (`page-home.mjs`, `blocks.mjs`, `config.mjs`) are fixed in the site source and rebuilt. The press kit and the four older planning documents now open with a "Claims superseded" notice. The brand-package items (carousel stage count, example.com contact details in rendered media) are still open.

- `docs/marketing/press-kit.md` — boilerplates make compliance, AI, SMS-signature and superlative claims that `CLAIMS_EVIDENCE.md` prohibits; the proof-point table carries measured results that do not exist; the palette section lists green, amber and red, which the brand forbids. Do not hand this to press.
- `sites/salisauto/page-home.mjs` and `blocks.mjs` — the proof band ("Results from deployments", three before/after figures), the "What workshops report" quotes, the roadmap row marking ZATCA Phase 2 as "Shipping", and the FAQ line "Most workshops run their first job card within a day" all imply deployments. The FAQ also says credit and debit notes are planned, while `CLAIMS_EVIDENCE.md` lists them as implemented. Replacement copy is in `SEO_AND_WEBSITE_COPY.md`.
- `sites/salisauto/config.mjs` page descriptions — home (Arabic) describes the e-invoicing as conforming to the authority; `customer-app` promises a signature verified by text message; `security` lists SMS one-time codes as a present feature.
- `project/g/4-…/03_positioning_and_differentiation.md`, `project/g/6-…/01_marketing_plan_summary.md`, `03_content_and_campaign_calendar.md` — personas and channels reused; claims (superlatives, payment brands, hosting location, ROI and throughput figures, "ZATCA is here. Are you ready?" urgency) not reused.
- `brand-completion/editable/social/linkedin-carousel/*/…_p03.svg` says "seven stages" ending at invoice; the stage machine has eight (it ends at closed). Not wrong, but align it with the "8 stages" used in this kit, or keep "seven" and drop "closed" from our copy. This kit uses eight.
