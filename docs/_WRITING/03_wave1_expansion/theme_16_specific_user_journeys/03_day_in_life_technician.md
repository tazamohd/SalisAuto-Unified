# A Day in the Life — Fatimah Al-Qahtani, Senior Technician

## Executive Summary

Fatimah Al-Qahtani is thirty-three years old, ASE-certified, the senior diagnostic technician at Jeddah Premier Motors on Tahlia Street, and one of a still-small but growing cohort of Saudi women working in the workshop trades. She came up through the brakes-and-suspension specialty, moved into electronics and diagnostics during the Premier's modernization push in 2024, and is the technician dealer-grade customers are most likely to ask for by name. This document is her Tuesday shift — six in the morning until four in the afternoon — rendered with the same cinematic detail as Ahmed's service-advisor day, but viewed from the bay floor rather than the front desk. The journey moves through the morning huddle (where the team picks up the day's queue), the rhythm of job-card pickup on the mobile app (which she uses constantly with one hand while holding a torque wrench in the other), the voice-command flows that let her capture diagnostic notes without putting down her tools, the mid-day Dhuhr break, the afternoon's hardest job (a 2018 Mercedes E-Class with an intermittent electrical fault that takes her four hours and ends in a quiet personal triumph), and the end-of-day handover. It shows where the platform makes her work faster, where it stays out of her way, and where the mobile-app design specifically respects the physical reality that she is wearing gloves and her hands are oily for most of the day.

## Table of Contents

1. 06:00 — The Pre-Dawn Arrival
2. 07:00 — The Morning Huddle
3. 07:30 — First Job of the Day
4. 09:00 — The Voice-Command Workflow
5. 10:30 — A Parts Request That Stalls
6. 12:00 — Dhuhr Break
7. 13:00 — The Mercedes E-Class
8. 15:30 — The Quiet Triumph
9. 16:00 — End-of-Day Handoff
10. Use Case Variants
11. Related Topics and Sources

---

## 1. 06:00 — The Pre-Dawn Arrival

Fatimah arrives at Jeddah Premier Motors at 05:58 on Tuesday. The bay is dark; the air is still cool with the night that has not quite finished. She is the second person on site — the security guard is the first; the workshop manager, Eng. Mohammed Bin Saeed, will arrive at 06:15. She likes this hour. The bay smells of clean concrete and lingering brake-cleaner from yesterday's late jobs. The fluorescent lights buzz to life as she swipes her access card.

Her station is bay 7, the diagnostic bay, on the south wall. She keeps it slightly tidier than the other technicians keep theirs, partly because she finds it easier to work that way and partly because she has noticed, over the years, that customers who are shown into the bay (a privilege Premier offers to brand-loyal Mercedes and BMW customers) form a faster opinion of the workshop based on what they see at her station than what they see anywhere else.

She unlocks her tool chest. She pulls on the technician's polo shirt over her abaya — Premier's dress code, designed by the HR director to be respectful and practical. She straps her phone into the chest-pocket holster she sewed herself last year so that the SalisAuto mobile app is always reachable but never in danger of slipping into an engine bay. She picks up her iPad from the charging dock and walks to the morning-coffee counter.

## 2. 07:00 — The Morning Huddle

| Time | Activity | Surface |
|---|---|---|
| 07:00 | Huddle begins | Conference area |
| 07:02 | Manager opens dashboard on the wall display | Wall-mounted dashboard |
| 07:05 | Yesterday's carry-overs reviewed | `/job-cards?status=in-progress` |
| 07:10 | Today's appointments assigned | `/dashboard/dispatch` |
| 07:18 | Special notes (VIP arrivals, warranty cases) | Verbal + chat |
| 07:25 | Safety reminder, dismissal | — |

The morning huddle is a thirty-minute ritual that Eng. Mohammed runs every morning at 07:00. Today the team is full: twelve technicians, two body-shop specialists, three apprentices, four service advisors, two parts agents, the manager, and the customer-lounge concierge. They gather in the conference area at the front of the bay around a 75-inch wall display that mirrors the central dispatch dashboard.

Mohammed begins by reviewing yesterday's carry-overs. There are five vehicles still on-site: a 2017 BMW 5 Series waiting for a coolant-system part, a 2020 Mercedes GLC mid-way through a transmission service, a 2019 Lexus LX580 in for a full inspection, a 2021 Audi Q7 with a warranty claim that is waiting on regional approval from Audi Middle East, and a 2018 Mercedes E-Class that arrived yesterday afternoon with an intermittent electrical fault. The last one is the one that will become Fatimah's afternoon.

Mohammed moves to today's appointments. There are eighteen scheduled, plus the expected six to eight walk-ins. He assigns the morning's first jobs by tapping the dispatch screen — each tap sends a notification to the corresponding technician's iPad. Fatimah's first job is a 2019 BMW X3 in for a routine diagnostic — a customer who called yesterday saying *"the car feels different when I brake."* It is not urgent but it is the kind of vague complaint that Fatimah is specifically good at translating into a concrete diagnosis. She accepts the assignment with a tap.

Mohammed also flags two special notes. The first: a VIP customer, Dr. Nawal Al-Faisal, is bringing in her S-Class at 11:30 and has asked specifically for Fatimah. Fatimah nods. The second: the 2018 Mercedes E-Class with the intermittent fault has been re-assigned from yesterday's technician (Hisham, who tried and failed to reproduce the fault) to Fatimah for the afternoon. Mohammed says, *"Fatimah, take the BMW first, the S-Class at 11:30, and then the E-Class after Dhuhr. If you finish the E-Class today I will buy you all a tray of kunafa tomorrow."*

The huddle dismisses at 07:25. Fatimah walks back to bay 7.

## 3. 07:30 — First Job of the Day

The BMW X3 is already in the customer lot. Fatimah opens the SalisAuto mobile app on her phone — the app is a Progressive Web App, installed to her home screen, that runs offline-tolerant against the central platform. She taps **My Queue**. The X3 is at the top with the customer's name, the complaint, and the assigned bay (bay 7).

She walks to the lot, drives the X3 into bay 7, scans the QR code on the job-card sheet that the service advisor printed last night, and the job card opens on her phone. The header shows: customer Mr. Tariq Al-Hejailan, vehicle 2019 BMW X3 xDrive 30i, complaint *"feels different when I brake"*, prior visits two (both for routine service), no warranty case open.

She taps **Start Work**. The system writes a timestamp — `07:32:18` — and begins time-tracking. The job card moves on the central dashboard from *Assigned* to *In Progress*. Ahmed-equivalent in the front-of-house here, a service advisor named Reem, sees the status change in real time and updates the customer-portal status to *In Progress*.

Fatimah does the diagnostic the way she always does. She drives the X3 around the back lot for two minutes, applying various brake-pressure patterns. She feels what the customer felt — a slight pulse through the brake pedal at moderate pressure, consistent with a warped front rotor. She returns to bay 7, puts the X3 on the lift, and visually inspects the front rotors. The right-front shows clear thermal blueing. The left-front is fine.

She taps the job card. She uses the **Voice Note** feature — a button at the bottom of the job-card screen — and dictates: *"Right-front rotor thermal blueing, consistent with binding caliper. Pedal pulse reproducible at 60 km/h moderate braking. Recommend right-front rotor and pad replacement, caliper rebuild or replacement, left-side inspection."* The voice note is transcribed by the platform's speech-to-text in Arabic-and-English (Fatimah dictates in English by habit) and attached to the job card.

She also takes three photos: the right-front rotor, the left-front rotor for comparison, and a wider shot of the brake assembly. The mobile app's camera flow is one of Fatimah's favourite features: when she taps the photo button from inside a job card, the photo is automatically tagged with the job card, the timestamp, the bay, and the technician. No file management. No manual upload.

She steps to the front desk and tells Reem what she found. Reem updates the estimate, increases it from the placeholder 200 SAR diagnostic to a 1,840 SAR repair, and sends it to Mr. Tariq via SMS. Mr. Tariq is at his office; he reads it in three minutes, calls Reem directly to ask one question (will the right caliper be rebuilt or new — Reem checks with Fatimah, Fatimah says rebuilt is fine for this vehicle), then approves through the link.

By 08:45 Fatimah is doing the repair. By 10:50 it is done and the X3 is on the test drive. By 11:15 it is back, signed off, in the *QC* column, and Mr. Tariq is on his way. The total time on the job card from start to QC is three hours and forty-three minutes; the system shows this against the standard book time (3.5 hours) with a small green tick — Fatimah is on pace.

## 4. 09:00 — The Voice-Command Workflow

Throughout the BMW job, Fatimah used the platform's voice-command system without ever once putting down a tool. This is the workflow detail the product team is proudest of, because it was designed in the field with feedback from technicians who told the product manager, in plain words, *"I cannot pick up my phone with hands like this."*

The mobile app's voice mode is invoked by a long-press on the home-screen widget or a wake-word (*"Hey SalisAuto"* — the wake word is configurable, and Fatimah set hers to *"Yalla"* because it is what she says anyway). Voice mode supports a small but high-value set of commands:

- *"Yalla, log time on the X3."* — toggles the time-tracking on or off for the active job card.
- *"Yalla, add part: brake pads BMW X3 front."* — adds a part-request line to the active job card; the parts agent sees it within seconds.
- *"Yalla, voice note."* — opens a voice-note dictation that attaches to the active job card.
- *"Yalla, photo."* — triggers the camera with the active job card pre-tagged.
- *"Yalla, status update."* — opens a customer-update template that the service advisor will review before sending.
- *"Yalla, help."* — sends a help-request to the nearest available senior technician or to Eng. Mohammed.

The active job card is the one Fatimah most recently started; the system infers context. She can switch active job cards by saying *"Yalla, switch to job card 4-3-7-1"* — the four-digit short code printed on each job-card QR sheet.

The voice mode is, in Fatimah's view, the single most important feature of the mobile app. She uses it approximately eighteen times an hour during active work. Her colleague Hisham — who is older, more set in his ways — uses it three or four times a day. Both numbers are visible in the platform's *Feature Adoption* widget that Eng. Mohammed reviews weekly.

## 5. 10:30 — A Parts Request That Stalls

Between the BMW finishing and the S-Class arriving, Fatimah picks up a smaller job: a 2020 Audi Q5 that needs a cabin-air-filter replacement, brought in by the customer's driver. It is a fifteen-minute job — the filter is in stock, the cabin filter is one of the easiest replacements on the Q5 — and she expects to be done by 11:15.

She is not done by 11:15. Here is why.

When she scans the job card and taps **Start Work** at 11:01, the parts module surfaces an alert: *"Part SKU 4M0-819-439 (cabin filter, Audi Q5) — last known stock: 2. Last validated: 8 days ago."* The alert is the system's gentle way of telling her that the inventory count may be stale. She walks to the parts counter to verify. The parts agent, Yousef, checks the shelf. There are zero filters on the shelf. Two filters were issued last week to a different Q5 job that Yousef forgot to deduct from the inventory.

The parts module has caught a discrepancy. Fatimah taps **Out of Stock — Request** on the job card. The system asks her: *"Would you like to (a) order from the supplier (ETA estimate: 2 days), (b) check sister branches, or (c) substitute?"* She taps (b). The platform pings the inventory across Premier's three sister locations — Premier Riyadh, Premier Dammam, and Premier Madinah. Premier Madinah has four in stock. The system offers to **request inter-branch transfer** with same-day courier (Premier has a daily 14:00 courier between branches).

Fatimah accepts. The transfer is logged. The Madinah branch's parts agent gets the request on his iPad and sets the filter aside for the courier. Yousef updates the customer's job-card estimate to reflect that the work will not be done until tomorrow morning. He sends an SMS to the customer's driver: *"Mr. Sami, the Q5 needs a part that arrives tomorrow morning. We can have the vehicle ready by 11:00 tomorrow. Would you like to leave the vehicle overnight or come back tomorrow?"* The driver replies: *"Leave overnight."*

Fatimah taps the job card and moves it to *Waiting for Parts*. The system writes the audit-log entry. Yousef closes the parts-request loop by reconciling the on-shelf inventory to zero and writing a brief note in the inventory-audit log: *"Discrepancy resolved: 2 filters were issued without deduction on 18 Mar."* This last action is what allows the system to learn — the audit log feeds the inventory-accuracy widget Eng. Mohammed reviews each Friday, and the weekly trend will eventually surface that Yousef's deduction discipline needs gentle coaching.

Fatimah moves on. The Audi episode has cost her twenty-three minutes. She does not love losing twenty-three minutes, but she recognizes that the system caught a problem her own habits would have missed — six months ago, before SalisAuto, she would have started the job, discovered the filter was missing, walked back to the parts counter, and lost the same time without the system having any record of why.

## 6. 12:00 — Dhuhr Break

The Dhuhr prayer call sounds at 12:14 from the small mosque next to Premier. The bay's overhead speakers carry it through the building. Fatimah is in the middle of the S-Class job — Dr. Nawal Al-Faisal arrived at 11:32 (two minutes late, with apologies), the S-Class is on the lift, Fatimah has just finished the visual inspection. She taps **Pause Work** on the job card. The system writes the timestamp. The active time-tracking pauses cleanly.

She walks to the women's prayer room at the back of the building — a quiet, carpeted space the manager added during the modernization push. She prays. She returns to the bay at 12:45. She taps **Resume Work** on the S-Class job card. The system writes the new timestamp. The break is recorded as 31 minutes; the labour-time calculation excludes it.

The break-handling is one of the small details that matters disproportionately. In her old workshop — a small independent garage where she worked before joining Premier — there was no time-tracking, and her perceived productivity was always under-counted because her breaks went unrecorded. At Premier, the break-handling lets her honest-day work look like honest-day work.

She eats a date and a cup of laban from the technicians' fridge during the break. She does not eat much; she eats properly at 16:30 when she goes home.

## 7. 13:00 — The Mercedes E-Class

The S-Class is done at 12:58 — a clean diagnostic, no work needed, Dr. Nawal pays for the inspection (320 SAR) and leaves at 13:08 with the easy chemistry of a customer who trusts her technician. Fatimah cleans bay 7 in five minutes. At 13:15 the 2018 Mercedes E-Class — the carry-over from yesterday — rolls into bay 7 on the platform's automatic tug.

The job-card history shows everything Hisham did yesterday. He ran the OBD-II scan; he got two stored codes but they cleared and did not return; he drove the vehicle for thirty minutes and could not reproduce the fault the customer described (*"sometimes the dashboard goes dark and the steering feels heavy, for maybe five seconds, then everything comes back"*); he flagged it for senior diagnostic review. The customer, Mr. Faisal Al-Sudairy, is a regular and has agreed to leave the car for as long as it takes.

Fatimah reads Hisham's notes carefully. She watches the dashboard-cam footage Hisham captured — Premier has installed in-bay GoPros that auto-attach footage to job cards as an optional add-on — and she pays close attention to a single moment at 14:23 yesterday when, for half a second, the OBD scanner's connection blinks. Hisham did not notice it because he was looking at the dashboard. Fatimah notices it because she is looking at the OBD trace.

She pulls up the platform's **Similar Cases** widget on the job card. The widget surfaces, across all anonymized SalisAuto-network cases, vehicles with similar symptom keywords. There are seventeen matches. She filters to Mercedes E-Class 2017-2019. There are four. Three of the four were eventually traced to a faulty ground strap between the battery negative terminal and the chassis. The fourth was a faulty BCM (Body Control Module).

The ground strap is a five-minute check. She pops the hood, locates the strap, and finds that it is loose at the chassis bolt — not visibly corroded, just under-torqued, possibly since the last service. She tightens it to spec, then runs a full OBD scan with the engine idling and the dashboard simulator running through a load cycle. No anomalies. She takes the car for a thirty-minute test drive and intentionally drives over rough pavement, which is the kind of vibration that would shake a loose ground connection. No fault.

She returns at 15:18. The fault has not appeared. She is not certain it is fixed — an intermittent that takes hours to reproduce is, by definition, hard to declare resolved — but she is reasonably confident.

She dictates a voice note: *"Located loose ground strap at chassis bolt, position B12. Re-torqued to 22 Nm. Cleaned contact face. Test drive 30 minutes, no fault reproduced. Recommendation: hold vehicle 24 hours for extended verification before release. Customer has agreed."* She attaches three photos (the strap before, the strap after, the torque-wrench reading), tags the job card with the *intermittent-resolved-pending-verification* tag, and changes the status to *Awaiting Verification*.

## 8. 15:30 — The Quiet Triumph

Eng. Mohammed comes to bay 7 at 15:32. He has, on his own dashboard, seen Fatimah's status change. He stands looking at the E-Class for a moment, then says, *"You found it?"* Fatimah says, *"Probably. Ground strap at B12. I want twenty-four more hours before we tell the customer it's solved."* Mohammed nods. *"Hisham missed it?"* Fatimah says, *"Hisham did not have the Similar Cases widget set up on his mobile. He was looking at the OBD trace on the laptop. I had the widget open."*

Mohammed makes a note. The note will become, the next morning, a team-wide message: *"Reminder — the Similar Cases widget on the mobile app is the single most useful diagnostic shortcut we have. If you haven't pinned it to your job-card view, do it today."* Eight technicians will pin it within forty-eight hours.

Fatimah is, internally, more pleased than she will show. The E-Class case is the kind of intermittent fault that, in her old workshop, would have been declared *"customer cannot reproduce"* and sent back. Here she had the historical data, the photo trail, the network-wide similar cases, and the time. The platform has not solved the case for her — she solved it — but it has given her every tool she needed.

She uses the remaining thirty minutes to clean her bay, log the day's parts consumption, and prepare for tomorrow.

## 9. 16:00 — End-of-Day Handoff

At 15:55, Fatimah opens her end-of-day checklist on the mobile app. She has six active job cards in her queue:

| Job | Status | Notes for tomorrow |
|---|---|---|
| BMW X3 (Tariq) | Closed | — |
| Audi Q5 (Sami's driver) | Waiting for parts | Filter arrives 09:30 |
| Mercedes S-Class (Dr. Nawal) | Closed | — |
| Mercedes E-Class (Faisal) | Awaiting verification | Test drive tomorrow 13:00 |
| Volvo XC60 (carried from queue) | Not started | Assigned to me tomorrow |
| Apprentice mentoring (Riyad) | Ongoing | Tomorrow afternoon |

She taps **Submit End of Day**. The system generates her personal end-of-day summary: time logged 7.2 hours, jobs touched 4, completion rate 75% (3 of 4 closed cleanly), voice-command uses 142, photos captured 28, parts requests 6 (1 stalled — recovered via inter-branch transfer). The summary is sent to Mohammed and stored in her individual productivity history.

She also writes a brief team-chat handover note for the morning shift: *"E-Class B12 ground strap — hold for verification 24h. Customer informed. If fault reappears overnight (security camera + OBD log will catch it), please escalate to me first thing."* The note posts to the team channel.

She unstraps her phone holster, hangs the polo shirt back in her locker, washes her hands at the technicians' sink (where the soap is industrial but the towels are clean — another small modernization decision Mohammed made last year), and walks out into the late afternoon Jeddah heat. Her shift has lasted ten hours. The dashboard's *Feature Adoption* tile, if she had checked it, would show her in the top three across the company.

## 10. Use Case Variants

**Variant A — Apprentice Technician.** Riyad, the apprentice Fatimah is mentoring, has a different version of the mobile app — *Apprentice Mode* — which adds a senior-review step on every job-card completion. Every voice note he dictates is reviewed by Fatimah before being attached to the customer-facing job card. Every photo is screened. The apprentice's day is similar in shape but the platform's guard-rails are higher.

**Variant B — Body-Shop Specialist.** Hamdi at Wasl Auto Care lives in long-running job cards — three-day repaints, multi-week structural repairs. His day uses the same mobile app but with a different status taxonomy (*panel-prep → primer → base → clear → cure*) and the time-tracking handles long-running sub-jobs with explicit hand-offs.

**Variant C — A Mobile / Field Technician.** A field technician who does roadside service (a small but growing service line at Premier) uses the same app from a vehicle with a cellular hotspot. The offline-tolerance is critical: the app caches the next three jobs, syncs when in range, and queues photos and voice notes for upload.

**Variant D — A Senior Technician at a Solo-Bay Garage.** A solo-bay garage might have one technician doing everything. The platform's role-flexibility lets that technician switch from *Technician* to *Service Advisor* mode in two taps when a customer arrives. The workflow is compressed but the same.

**Variant E — A Diagnostic Day with the AI Assistant Down.** Once a quarter the AI assistant has a degraded mode (planned or unplanned). Fatimah's day on those days is harder but workable: the Similar Cases widget falls back to a keyword search rather than embedding-based, and the voice-note transcription falls back to a queue that processes later. The fallback is good enough that most technicians barely notice.

## 11. Related Topics and Sources

**Related Topics**

- File 02 in this theme — Day in Life: Service Advisor, the front-desk counterpart.
- File 05 — Reluctant User, where Fatimah's cousin Mohammed is the protagonist who resists the mobile app.
- `_TOPIC_FULL/11_mobile_apps.md` — The mobile app architecture and offline behaviour.
- `_TOPIC_FULL/14_user_workflows_and_scenarios.md` — Scenarios `T-01` through `T-05`.
- `_TOPIC_FULL/07_ai_and_automation.md` — The AI assistant and Similar Cases widget.

**Sources**

- The mobile-app screen reference and the voice-command vocabulary.
- Field shadowing notes from Premier and two other dealer-grade workshops.
- The technician productivity widget specification.

**Audiences**

- Sales engineers showing prospects what dealer-grade technician workflows look like.
- Product designers reasoning about mobile-app and voice-mode design.
- Customer-success managers running technician onboarding sessions.
- Marketing for video adaptation and shop-floor testimonials.
