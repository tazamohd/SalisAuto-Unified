# Tutorial — Technician Mobile Day One

| | |
|---|---|
| **Audience** | Workshop technicians (role TECHNICIAN) working from a phone or tablet; shop supervisors coaching them |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | `01_tutorial_index.md`, `02_tutorial_service_advisor_day_one.md`, `../../salisauto_Training_Academy_Bundle16/02_curriculum_map.md` |

## Summary

Most of a technician's day happens on the mobile portal, so this tutorial is mobile-first: sign in, set availability, clock in with Face ID and GPS, work an assigned job with the built-in timer, document it with photos and notes, request parts, run the pre-handover quality check, and see how completed work builds badges. It condenses Training Track 02 (Technician) and manual chapter 15 (Technician Portal). Plan about 1.5 hours including practice on a test job.

## 1. Before you start

- You need a TECHNICIAN account, a smartphone or tablet with camera and GPS, and browser permissions for **location** and **camera** granted. Attendance is GPS-verified, so location permission is not optional.
- Two portals exist. **Desktop**: `/technician-portal` with a left menu for My Jobs, Time Clock, Parts, Documentation, Attendance, Guides, and Profile. **Mobile**: the tabbed `/technician-mobile` app (a compact variant lives under `/technician-app/*`). This tutorial follows the mobile portal and notes the desktop equivalent where useful.
- Ask your supervisor which job is a test job before pressing any button on a live job card.

## 2. Step 1 — Sign in and read your home screen (5 minutes)

1. Sign in and open `/technician-mobile`.
2. The blue header shows your name, level badge (Junior to Master), and specialty, plus four stat tiles: **Today**, **Active**, **Done**, **Efficiency**.
3. Below the header is a scrollable tab bar: Home, Jobs, Clock, Pay, Leave, Learn, Skills, Field, Extra, Loan, HR, Calendar. The fixed bottom bar gives shortcuts to Home, Jobs, Clock, Pay, and Learn.
4. Tap **Home** and find the Quick Access grid, Recent Achievements, and your specialty bars.

Check: read your four stat tiles aloud to your supervisor.

## 3. Step 2 — Set your availability (2 minutes)

1. Find the **Available / Busy** switch at the top right of the blue header.
2. On means available for jobs; off tells the workshop you cannot take new work.
3. The same switch appears on the **Calendar** tab as "Available for Jobs".

Toggle it on, off, and on again; the label next to the switch should change each time.

## 4. Step 3 — Clock in with Face ID and GPS (5 minutes)

1. Tap the **Clock** tab (scan icon). The card shows live time and today's date.
2. Tap **Clock In with Face ID**. The app verifies your face, then captures your GPS location. Grant the location prompt if asked.
3. After clock-in the card shows "Clocked in at HH:MM" and your captured coordinates.
4. At the end of the shift tap **Clock Out** (the orange button), then scroll to **This Week's Attendance** to see each day's time window and hours badge.

Desktop equivalent: **Attendance** (`/technician-portal/attendance`). Your recorded hours feed the Pay and HR tabs.

## 5. Step 4 — Read your job list (5 minutes)

1. Tap **Jobs**. Jobs are grouped into **Active Jobs** (in progress) and **Assigned Jobs**.
2. Each card shows the job number, service type, a status badge, and, for assigned jobs, the estimated hours. Urgent jobs carry an **Urgent** badge.
3. On desktop, **My Jobs** (`/technician-portal/my-jobs`) adds a search box, a status filter (All / In Progress / Completed), and Assigned / In Progress / Completed tabs.

Count your assigned versus active jobs and spot any urgent one.

## 6. Step 5 — Check the vehicle history (3 minutes)

1. On an active job card tap **Vehicle History**.
2. The dialog lists past services with service type, amount, date, and the technician who did the work. If there is none you will see "No service history".

Read the most recent entry before you touch the vehicle; it often explains the current fault.

## 7. Step 6 — Do the digital walkaround (10 minutes)

1. Before work starts, photograph each side of the vehicle, any existing damage, dashboard warning lights, and the odometer.
2. Open **Job Documentation** (desktop `/technician-portal/documentation`; the mobile Jobs tab shows a Notes / No Notes indicator per job). Under **Select Active Job** tap the job first; uploads are rejected until a job is selected.
3. Use **Capture with Camera** to shoot directly, or **Upload Photos** (JPG, PNG, GIF) and **Upload Videos** (MP4, MOV, AVI). The upload toast names the job.
4. Write a one-line progress note describing what you found.

Why it matters: a timestamped walkaround protects you and the garage from later damage disputes, and advisors and managers see your notes live.

## 8. Step 7 — Start, pause, and complete the job (10 minutes)

1. On an **Assigned** job tap **Start Job**. The job becomes `in_progress` and the work timer starts.
2. On the **Active** card the timer runs live. Tap **Pause** to hold it (for a break or while waiting for parts) and **Play** to resume.
3. Update progress as milestones complete: diagnosis done, parts fitted, road test complete.
4. When finished tap **Done** (check icon). The app records total work time and sets the job to `completed`. Note the total-time toast.

Desktop equivalent: **Start Job** and **Complete** buttons on My Jobs. Pause holds the timer; Done ends the job. Do not tap Done until the quality check in Step 9 is finished.

## 9. Step 8 — Look up and request parts (5 minutes)

1. Open **Parts Lookup** (desktop `/technician-portal/parts`; the mobile portal has a Lookup screen). Search by **name, SKU, or category**; results are cards showing name, category, and SKU.
2. From your job, submit a **parts request** naming the job, the exact SKU copied from Parts Lookup, and the quantity. The parts team fulfils it and the request attaches to the job card.

Ask your supervisor before submitting a request on a live job.

## 10. Step 9 — Quality check before handover (5 minutes)

1. Confirm the fault is fixed, torque and fluids are correct, no warning lights remain, and the work area and vehicle are clean.
2. Attach "after" photos in Job Documentation and finalise your progress notes.
3. Tap **Done**. A **manager signs off Quality Control**; approving QC is a manager-only step, so your photos and notes are what make that sign-off possible.

## 11. Step 10 — Guides, knowledge base, and badges (5 minutes)

- **Service Guides** (desktop `/technician-portal/guides`) are typed manual, guide, bulletin, or video and grouped by category (Maintenance, Brakes, Electrical, HVAC, Workshop Manual). Read any Technical Service Bulletin for the vehicle before starting a repair.
- **Knowledge base**: browse categories, then search articles; opening an article raises its view count.
- **Skills** tab: achievements show as bronze, silver, gold, and platinum badges, each tied to a category and a job count (for example "Brake Specialist, platinum, 200 jobs"). **Technician Leaderboards** (`/technician-leaderboards`) rank technicians by points; use it to pick the next badge to chase.

## 12. Day-one checklist

- [ ] Signed in on mobile and read the four stat tiles.
- [ ] Set Available / Busy.
- [ ] Clocked in with Face ID and GPS; clocked out; reviewed weekly attendance.
- [ ] Found assigned versus active jobs and any urgent job.
- [ ] Opened a vehicle's service history from a job.
- [ ] Selected a job and captured at least one photo with the camera.
- [ ] Did a four-side plus odometer walkaround and wrote a progress note.
- [ ] Started, paused, resumed, and completed a test job with the timer.
- [ ] Searched Parts Lookup and drafted a parts request with a SKU.
- [ ] Ran the pre-handover quality check and attached an "after" photo.
- [ ] Found your badge level and your leaderboard position.

The full Track 02 runs about 4 hours across 8 modules; supervised practice on live job cards comes after this checklist.

## 13. Troubleshooting

| Problem | Likely cause | What to do |
|---|---|---|
| Clock-in fails | Location or camera permission denied | Enable both in browser settings and retry |
| Upload rejected | No job selected | Tap the job under Select Active Job first |
| Job missing from Jobs tab | Not assigned to you yet | Ask the advisor or manager to assign the task |
| Timer keeps running during a break | Forgot Pause | Pause, then Play when you resume |
| Cannot approve QC | Manager-only action | Complete the job and notify the manager |

## Open items

- Confirm whether Face ID clock-in is required on every tenant or configurable per garage `[to confirm]`.
- Confirm the exact mobile screen name for the parts request action `[to confirm]`.
