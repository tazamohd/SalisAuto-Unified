# Saudi events calendar for SALIS AUTO, 12 months

What matters to car workshops and B2B buyers in the Kingdom, and what we do for each. The plan is
undated, so every event carries its **real recurring timing** and, for placement in
`MASTER_CALENDAR.csv`, its plan month under the **reference start Month 1 = November** (see
`README.md`). If Month 1 starts in another month, shift by the difference.

Checked on 2026-10-17. Anything marked **`[confirm date]`** has to be checked against the
organiser or the official calendar before anything is booked, designed or announced. Hijri dates
depend on the moon sighting and the Umm al-Qura calendar; every Hijri event **moves about 11 days
earlier each Gregorian year**.

## 1. Rules that apply to every event

**Religious occasions (Ramadan, Eid al-Fitr, Hajj, Eid al-Adha, Hijri New Year)**
- Greetings are warm and short. **No selling**: no offer, no demo link, no "Ramadan special", no
  countdown, in the greeting itself or on the same day.
- During Ramadan daytime, no food or drink imagery. No music under greeting videos.
- Hajj: no images of pilgrims or the Holy Mosques in our brand content.

**National occasions (Founding Day, Flag Day, National Day)**
- The Saudi flag carries the Shahada. It is **never placed on the ground, never altered, never
  printed on products and never used in commercial advertising**, and it does not sit next to our
  logo or a sales message. The national emblem (palm and swords) is not used either.
- Follow the official identity and usage guidance published for that year by the issuing
  authority `[confirm issuer each year]`. Use the year's official theme line only if the guidance
  allows businesses to.
- **Palette conflict to raise with the owner:** the official identities use green (National Day)
  and their own palettes (Founding Day). Our brand allows **blue and orange only**. Default: a
  type-only greeting in brand colours with no official mark. Using an official identity would be
  a brand exception for the owner to decide, and such an asset must never land in `app/`, where
  `app/scripts/check-tokens.mjs` fails the build on forbidden hues.
- No "National Day offer". Greetings only, plus content that is useful in its own right.

**Industry events**
- We attend **as a visitor** through Month 12. Exhibiting is reconsidered only after production
  deployment and owner approval of a budget: a stand reads as a launch, and we have none to show.
- Bring printed one-pagers with the WhatsApp QR and Snapcode (A-10). Say the status in the first
  minute: «مبني ومختبَر — قبل الإطلاق».
- Photos of people or stands only with consent. No partner or exhibitor brand logos in our posts.
- After each event: every conversation into the lead sheet within 48 hours, a follow-up within
  the working week (`WHATSAPP_AND_SCRIPTS.md` `/thanks` + demo link).

## 2. Overview

| Event | Real timing | Plan month (ref. M1 = Nov) | Relevance | Lead time |
|---|---|---|---|---|
| Biban (Monsha'at SME forum) | Usually early November, Riyadh. 2025: 5–8 Nov, Riyadh Front. 2026: listed 5–8 Nov by a third party **`[confirm date]`** | M1 (W1–W2) | High: owners are SMEs | 6–8 weeks |
| EV Auto Show Riyadh (optional) | 2026 edition listed 9–11 Nov, RICEC **`[confirm date]`** | M1 (W2) | Low–medium | 4 weeks |
| Riyadh Season | Opens in October each year (2026: 21 Oct, about 10 weeks) | M1–M2 | Low (traffic, city mood) | 2 weeks |
| White Friday / year-end sales | Late November (around the last Friday); sales run into December | M1 (W4) – M2 | Low for us (we run no offers); workshops run their own | 3 weeks |
| Rainy season | Varies by region: often November–January in the west and centre, with spring showers March–April; Jeddah flash-flood risk | M2–M3, M5–M6 | High (wipers, brakes, tyres, electrics) | 3 weeks |
| Winter desert-trip season (kashta) | Roughly November–February; official camping periods set locally **`[confirm]`** | M2–M4 | High (4×4, tyres, recovery, cooling) | 3 weeks |
| Year-end close | 31 December; many firms close their financial year | M2 (W8) | Medium (accountants) | 3 weeks |
| Automechanika Riyadh | **Next edition: 11–13 January 2027, Riyadh Front Exhibition & Conference Center**, moved from 4–6 May 2026 (organiser announcement, 22 Apr 2026). Reconfirm before booking; timing after 2027 **`[confirm date]`** | M3 (W10) | Very high: the aftermarket trade show | 8–10 weeks |
| Ramadan | 9th Hijri month, 29–30 days. 2027: expected to begin about 8 Feb **`[confirm date]`**. Moves ~11 days earlier each year | M4 (W15) – M5 (W18) | Very high (workshop hours, night work, pre-Eid travel checks) | 6 weeks |
| Founding Day (يوم التأسيس) | **22 February** (fixed) | M4 (W17). Falls inside Ramadan in 2027 | Medium | 6 weeks |
| Eid al-Fitr | 1 Shawwal. 2027: about 9 Mar **`[confirm date]`**. Moves ~11 days earlier | M5 (W19) | High (holiday travel checks; holiday closure) | 4 weeks |
| Flag Day (يوم العلم) | **11 March** (fixed) | M5 (W19). Falls in the Eid al-Fitr holiday in 2027 | Low–medium (sensitive) | 4 weeks |
| Quarter-end (accountants) | End of March, June, September, December | M2, M5, M8, M11 | Medium | 2 weeks |
| Unified GCC Traffic Week | Yearly; timing has varied (March in earlier years, April–May in 2025) **`[confirm date]`** | M5–M7 | Medium (road safety tips) | 3 weeks |
| LEAP (Riyadh tech conference) | Has run between February and April. 2027 listed 12–15 Apr, RECC Malham **`[confirm date]`** | M6 (W23) | Medium (tech partners, investors, hosting providers) | 8 weeks |
| UN Global Road Safety Week | Every two years, usually May; 2027 edition **`[confirm date]`** | M7 | Low–medium | 3 weeks |
| Hajj season | 8–13 Dhu al-Hijjah. 2027: about mid-May **`[confirm date]`**. Moves ~11 days earlier | M7 (W28–W29) | Medium (road travel to Makkah and family trips; workshop closures) | 4 weeks |
| Eid al-Adha | 10 Dhu al-Hijjah. 2027: about 16 May **`[confirm date]`** | M7 (W29) | High (holiday travel checks; closure) | 4 weeks |
| Hijri New Year | 1 Muharram. 1449: about 6 Jun 2027 **`[confirm date]`** | M8 (W31) | Low | 2 weeks |
| Summer heat | June–September, peak July–August | M8–M11 | Very high (AC, cooling, tyres, batteries) | 4 weeks |
| Summer holidays and road trips | Late June–August (school year ends late June) | M8–M10 | High (pre-trip checks) | 3 weeks |
| Back to school | Late August. 1448: 23 Aug 2026; 1449 expected about 22 Aug 2027 **`[confirm date]`** with the Ministry of Education | M10 (W43) | Medium (pre-term checks, family cars) | 3 weeks |
| World Car-Free Day | **22 September** (fixed) | M11 (W47) | Low; the eve of National Day. **Skip** | — |
| Saudi National Day (اليوم الوطني) | **23 September** (fixed) | M11 (W47) | Medium (national mood; holiday) | 6 weeks |
| Saudi International Motor Show / Riyadh and Jeddah motor shows | No confirmed 2026–27 edition found. Jeddah International Motor Show was listed for 29 Oct–2 Nov 2024 **`[confirm whether an edition exists]`** | — | Low (consumer shows) | 4 weeks |
| ZATCA Fatoora integration waves | General topic only. ZATCA announces waves and notifies taxpayers; **no wave dates are stated in this plan** | Any, after G5 | High for accountants, but sensitive | When announced, plus tax-adviser review |
| Riyadh Season (next) and Biban (next) | October and November of the following year | M12 | Prep for year 2 | 8 weeks |

## 3. Event by event: our participation

Platform shorthand: **LI** LinkedIn · **X** · **IG/FB** Instagram with Facebook cross-post ·
**TT/SC** TikTok and Snapchat · **YT** YouTube · **WA** WhatsApp Status or opted-in broadcast ·
**Web** website or guide.

### National

**Founding Day: 22 February**
- Relevance: a national day of pride. In 2027 it falls in Ramadan, so the greeting also respects
  the month.
- Posts: LI and X: a type-only greeting «يوم التأسيس · ٢٢ فبراير» plus one line on building
  something here for the long run, without product claims. IG/FB, SC: the same card; a Story.
  TT, YT: none, or a 5 s motion greeting. WA: Status only. Web: none.
- Design (A-09): type-only, blue and orange, no flag, no emblem, no official logo unless the owner
  approves the exception.
- Attend: no. Networking: none.
- Lead time: 6 weeks (design, Arabic read-aloud, check that year's guidance).

**Flag Day: 11 March**
- Relevance: entirely about the flag, so it is the most sensitive of the three. In 2027 it falls
  in the Eid al-Fitr holiday.
- Posts: LI and X only: a short respectful text, no graphic. Example:
  «في يوم العلم، نعتز برايتنا ورمزيتها.» / "On Flag Day, we honour our flag and what it stands
  for." Nothing on IG, TT, SC, YT, WA or the website.
- Design: none (text only, on purpose).
- Lead time: 4 weeks (text approval).

**Saudi National Day: 23 September**
- Relevance: national holiday; workshops may close for the day; national mood is strong.
- Posts: LI and X: greeting + one line about building for Saudi workshops. IG/FB, SC, TT: a 6–8 s
  type-and-motion greeting (no flag, no emblem), with the master slogan only in the end frame and
  no CTA. YT: the same as a Short. WA: Status. Web: none.
- Design (A-09): type and motion in brand colours. If the owner wants the year's official identity,
  it is an exception for the owner to decide (see §1).
- Attend: no. Networking: send a greeting by WhatsApp to every warm contact (one message,
  no link).
- Lead time: 6 weeks.

### Hijri (moves about 11 days earlier every Gregorian year)

**Ramadan**
- Relevance: the biggest change of rhythm in the year. Many workshops shorten day hours and work
  late after taraweeh. Owners and staff are on their phones after iftar.
- Our changes: posting window 21:30–01:00 on all platforms; nothing from an hour before Maghrib
  to an hour after; cadence cut by about half in the last ten nights; WhatsApp hours and away
  message updated.
- Posts: first evening, a greeting on every Tier 1 platform (type-only card, A-09), with no link.
  Through the month: useful content only, for example LI: «جدول ورديات رمضان: كيف توزع الفنيين
  بين الصباح وبعد التراويح» / "A Ramadan shift plan: splitting technicians between morning and
  after taraweeh" (a management tip, no product pitch). X: question «ورشتك في رمضان: تفتح الصباح
  ولا بعد التراويح؟». IG/FB, SC, TT: «الورشة بعد التراويح» moments (consent), pre-Eid travel
  checks (tyres, coolant, battery). YT: a calm walkthrough video fits the long nights. WA: Status
  only; no broadcast except the greeting. Web: keep the guide schedule.
- Design: greeting card set (square, story, vertical), plus a pre-Eid checklist tip card.
- Attend: no events. Networking: an iftar or suhoor invitation from an owner is worth more than
  any post; accept, do not pitch.
- Lead time: 6 weeks (batch the month's content before it starts).

**Eid al-Fitr**
- Relevance: holiday travel; many workshops close for several days; the days before are busy with
  pre-trip checks.
- Posts: the week before, a pre-trip check tip (tip-19–21 safety set, adapted). Eid morning: a
  greeting on every Tier 1 platform «عيدكم مبارك، وكل عام وأنتم بخير» / "Eid Mubarak", no link. Then
  pause publishing for the holiday; answer messages once a day.
- Design: Eid greeting card set.
- Lead time: 4 weeks.

**Hajj season**
- Relevance: road travel towards Makkah and family trips; some workshops near the routes are
  busier; others close for Eid al-Adha.
- Posts: LI, X: none beyond the Eid greeting. IG/FB, SC, TT: a long-trip check tip (tyres, AC,
  cooling, spare). No pilgrim imagery.
- Lead time: 4 weeks.

**Eid al-Adha**
- As Eid al-Fitr: pre-trip tip the week before, a greeting on Eid morning «عيد أضحى مبارك», no link,
  pause for the holiday.
- Lead time: 4 weeks.

**Hijri New Year (1 Muharram)**
- Relevance: low. Optional one-line greeting on LI and X «عام هجري سعيد» and nothing else.
- Lead time: 2 weeks.

### Seasonal

**Summer heat (June–September)**
- Relevance: the busiest workshop season for AC, cooling systems, tyres and batteries.
- Posts: LI: «موسم المكيفات: كيف تبني عرض سعر واضح لشغل التكييف» / "AC season: writing a clear
  estimate for air-conditioning work" (estimate lines, photos of findings). X: question «وش أكثر
  شغلة تدخل ورشتك في الصيف؟». IG/FB, SC, TT: heat tips (tyre pressure in heat, battery checks,
  coolant), each with the short that matches (02 estimate approval; 08 parts and stock). YT: a
  Short series «صيف الورشة». WA: Status tips. Web: a new guide in M8–M9 on estimates for AC and
  cooling jobs (general practice, no figures).
- Design: 4 seasonal tip cards (new, from the tip template).
- Lead time: 4 weeks.

**Summer holidays and road trips (late June–August)**
- Posts: pre-trip checklist carousel (new, 8 pages from the carousel template): tyres, spare,
  coolant, AC, battery, wipers, lights, documents. On IG/FB, SC, TT, LI (as advice workshops can
  share with their customers).
- Lead time: 3 weeks.

**Back to school (late August)**
- Posts: IG/FB, SC: «قبل الدوام: فحص سريع لسيارة المشاوير» (tyres, brakes, AC). X: question for
  owners about how they plan the week the schools open. LI: none.
- Lead time: 3 weeks.

**Rainy season (regional; often November–January, spring showers March–April)**
- Posts: IG/FB, SC, TT: wipers, brakes, tyres, electrics after flooding; X: a question about the
  first rainy week in the workshop. LI: «أول أسبوع مطر: كيف تستقبل سيارات كثيرة بدون ما تضيع
  البطاقات» (job-card management tip). No flood drama; no photos of damaged cars with plates.
- Lead time: 3 weeks; watch the National Center for Meteorology forecasts and post when rain
  actually arrives in a region.

**Winter desert-trip season (roughly November–February)**
- Posts: IG/FB, SC, TT: 4×4 checks before a kashta (tyres and pressure, cooling, recovery kit,
  battery). X: question «كشتة الويكند: وش تفحص قبل تطلع؟».
- Lead time: 3 weeks.

**Riyadh Season (from October, about ten weeks)**
- Relevance: low. Busy Riyadh evenings. One light X or SC post at most; no Season branding.

**White Friday and year-end sales (late November–December)**
- Relevance: workshops and parts sellers run promotions; **we do not**.
- Posts: LI: «قبل نهاية السنة: جرد القطع» / "Before year-end: count your parts" (tip-07–09). X:
  none. IG/FB: the stock-count tip. No discount language anywhere.
- Lead time: 3 weeks.

**Year-end close and quarter-ends (accountants)**
- Posts: LI only: accountant-focused posts on credit and debit notes, journals and halalas
  (tip-16–18, short 18). General practice only: no tax advice, no filing dates stated.
- Lead time: 2–3 weeks.

### Industry and B2B

**Automechanika Riyadh (next: 11–13 January 2027, Riyadh Front Exhibition & Conference Center; reconfirm)**
- Relevance: the aftermarket trade show. Parts distributors, equipment suppliers, workshop chains
  and trade press in one place.
- Participation: **attend as visitors** (founder + marketing, two days). Do not exhibit in this
  plan year.
- Before (8–10 weeks): register as visitors; read the exhibitor list and pick 20 stands to visit
  (distributors, equipment, training providers, workshop chains); request 5–8 meetings by
  LinkedIn; print one-pagers (A-10).
- Posts: LI: a "we'll be at Automechanika Riyadh as visitors; message us to meet" post 1 week
  before, and a "what we heard" post after (no names without consent). X: live notes from the
  floor, 2–3 posts. IG/FB, SC: Story set from the visit (consent for people, no exhibitor logos).
  TT: one short "a day at the show". YT: none. WA: opted-in broadcast to warm contacts in Riyadh
  inviting them to meet. Web: none.
- Networking action: 20 stand conversations logged; every distributor asked "which workshops do
  you supply that run on paper?" (a referral path, terms only in writing via `partners.html`).
- Design: none beyond one-pagers and a "meet us" LinkedIn image.

**Biban (Monsha'at SME forum, usually November, Riyadh)**
- Relevance: workshop owners are SMEs; Monsha'at programmes, SME financiers and accelerators are
  here. Also a place to learn which SME support programmes owners use.
- Participation: attend as a visitor (founder). In the reference calendar it falls in M1, during
  setup: accounts may be new, so keep posting to the founder's LinkedIn.
- Before (6–8 weeks): register; list Monsha'at and financier sessions relevant to SMEs and
  digitisation.
- Posts: LI (founder): before and after posts. X: one or two notes. Others: none.
- Networking action: 10 conversations with SME programmes and financiers, logged. No claims of
  partnership afterwards.

**LEAP (Riyadh, has run February–April; 2027 listed 12–15 April, confirm)**
- Relevance: tech partners, cloud and hosting providers (the production host is still to be
  chosen), messaging and payment providers (planned integrations), investors.
- Participation: founder attends as a visitor, one or two days.
- Posts: LI (founder) only. Never imply an integration or partnership from a conversation.
- Networking action: meetings with 3–5 providers relevant to open decisions (hosting, SMS,
  WhatsApp Business Platform, payments), logged as research.
- Lead time: 8 weeks.

**Saudi International Motor Show and the Riyadh and Jeddah motor shows**
- No confirmed 2026–27 edition. If one is announced, a half-day visit to see dealer after-sales
  stands is optional; no posts beyond an X note. **`[confirm whether an edition exists]`**

**Unified GCC Traffic Week and UN Global Road Safety Week**
- Relevance: road-safety content workshops can share with their customers.
- Posts: IG/FB, SC, TT: tyres, brakes, lights, seatbelt-reminder checks (tip-19–21). X: one post.
  No traffic-authority logos.
- Lead time: 3 weeks once dates are confirmed.

**ZATCA Fatoora integration waves (general topic, no dates)**
- Relevance: accountants and owners hear about waves through ZATCA notifications. It is the
  topic most likely to tempt fear marketing, which this plan rules out (`LAUNCH_PLAN.md` §6).
- Participation: only after G5 (tax-adviser sign-off). LI: the e-invoicing guide
  (`preparing-for-e-invoicing`) and `carousel-02-zatca`. X: replies with the §3 sentence only when
  asked. Web: the e-invoicing page and guide. Never: wave dates, penalty amounts, "are you ready?",
  "compliant".
- Networking action: the walkthrough offer for accountants («جولة: من الفاتورة للقيد») when they ask.

**World Car-Free Day (22 September)**
- Skip. It falls on the eve of National Day and has little to do with workshops.

## 4. Year-2 preparation (Months 11–12)

- Confirm the next Automechanika Riyadh, Biban and LEAP dates; decide visitor or exhibitor
  (exhibiting only after production deployment and an approved budget).
- Recompute Hijri dates for the next year (about 11 days earlier).
- Refresh the greeting card set (A-09).

## Sources

- Automechanika Riyadh postponement and new dates: [TradeArabia, "Automechanika Riyadh postponed to 2027" (8 Apr 2026)](https://www.tradearabia.com/News/413778/Automechanika-Riyadh-postponed-to-2027); [Arab News, "Automechanika Riyadh announces new date after 2026 event postponement"](https://www.arabnews.com/node/2640869/); [Zawya, "Automechanika Riyadh confirms new venue and January dates for 2027 edition"](https://www.zawya.com/en/press-release/events-and-conferences/automechanika-riyadh-confirms-new-venue-and-january-dates-for-2027-edition-kph09gqu); [Messe Frankfurt press release, 22 Apr 2026](https://automechanika-riyadh.ksa.messefrankfurt.com/riyadh/en/press/press-releases/2026/22042026.html) (the organiser site returned HTTP 503 when fetched on 2026-10-17)
- Biban: [Salla seasons calendar, Biban 2026](https://salla.com/en/tools/seasons-calendar/events/biban-2026); [Motaded, Biban 2026](https://motaded.com.sa/index.php/events/biban-2026); [Mubasher, Biban 25 in Riyadh in November](https://en.sharikatmubasher.com/media-hub/news/21508868/biban-25-to-welcome-1k-exhibitors-200-speakers-in-riyadh-this-november?lang=en)
- LEAP 2027: [BERI, LEAP 2027](https://www.beri.net/events/leap-2027); [GCC Business News, LEAP 2027 April dates](https://www.gccbusinessnews.com/tag/leap-2027-april-dates/); [Motaded, LEAP 2027](https://motaded.com.sa/ar/events/leap-2027)
- Riyadh Season 2026: [Gulf News, "Riyadh Season 2026 to begin on October 21"](https://gulfnews.com/world/gulf/saudi/riyadh-season-2026-to-begin-on-october-21-with-10-weeks-of-entertainment-1.500689955); [TradeArabia, Riyadh Season 2026 to open on October 21](https://www.tradearabia.com/News/486894/Riyadh-Season-2026-to-open-on-October-21)
- Motor shows: [Eye of Riyadh, EV Auto Show Riyadh 2026](https://www.eyeofriyadh.com/events/new/eventdetail.php?eveid=9480); [Fact Magazines, Jeddah International Motor Show](https://www.factmagazines.com/motoring/jeddah-international-motor-show-revs-to-the-red-sea-city); [Neventum, automobile trade shows in Saudi Arabia](https://www.neventum.com/tradeshows/automobile/saudi-arabia)
- Ramadan and Eid al-Fitr 2027: [Wego, "When is Ramadan 2027?"](https://blog.wego.com/ramadan-2027/); [Jordan News, first day of Ramadan 2027 by astronomical calculation](https://www.jordannews.jo/Section-20/Middle%20East/Date-of-the-First-Day-of-Ramadan-2027-According-to-Astronomical-Calculations-52316). Eid al-Adha and Hijri New Year 2027 are estimated from the Hijri month sequence and must be confirmed against the Umm al-Qura calendar
- School calendar: [mdares.ai, Saudi Academic Calendar 1448 H](https://mdares.ai/sa-en/calendar); [Schoolvoice, when 1448 starts](https://www.schoolvoice.com/en/blog/saudi-arabia-returns-to-two-semester-school-system-starting-1447-ah-2025-2026)
- GCC Traffic Week timing: [WAM, 38th Unified GCC Traffic Week](https://www.wam.ae/en/article/bj5ovg8-thirty-eighth-unified-gcc-traffic-week-kicks-off); [Oman Observer, 38th Gulf Traffic Week](https://www.omanobserver.om/article/1188856/oman/38th-gulf-traffic-week-kicks-off-on-may-3); [Gulf Times, Traffic week from March 18–24](https://gulf-times.com/story/585172/traffic-week-from-march-18-24)
