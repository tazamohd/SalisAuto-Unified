# Technician Mobile App Basics

| | |
|---|---|
| **Audience** | Technicians; managers who onboard technicians |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | [02_creating_and_managing_a_job_card.md](02_creating_and_managing_a_job_card.md) · [04_managing_inventory_and_reorders.md](04_managing_inventory_and_reorders.md) · [../../User Documentation/03_user_guide_portals.md](../../User%20Documentation/03_user_guide_portals.md) |

## Summary

Most of a technician's day happens on a phone. The mobile portal (`/technician-mobile`) is a single phone-optimised screen for clocking in, starting and finishing jobs with a timer, documenting work with photos, looking up and requesting parts, and following service guides. This article covers the essentials for day one. The desktop portal (`/technician-portal`) offers the same tasks as separate pages on a workshop PC or tablet.

## Before you start

- A TECHNICIAN account with login details.
- A smartphone or tablet with camera, GPS, and a browser.
- Location and camera permissions enabled in the browser.

## The mobile screen

`[Screenshot: mobile portal header — name, level badge and speciality, Available/Busy toggle, counters Today / Active / Done / Efficiency]`

- A blue header shows your name, **level** badge, speciality, and an **Available / Busy** toggle.
- Four live counters: **Today**, **Active**, **Done**, **Efficiency**.
- A horizontally scrolling tab bar: **Home, Jobs, Clock, Pay, Leave, Learn, Skills, Field, Extra, Loan, HR, Calendar**.
- **Home** has a Quick Access grid, a Specialty & Expertise card with skill progress bars, and Recent Achievements (bronze, silver, gold, platinum badges).

## Step 1 — Clock in

1. Open the **Clock** tab. A large live clock shows the time and date.
2. Tap **Clock In with Face ID**. The app verifies your face and captures your GPS location.
3. Once in, the screen shows "Clocked in at HH:MM" and a **Clock Out** button. **This Week's Attendance** lists your daily hours.
4. Tap **Clock Out** when you leave.

On the desktop portal, **Attendance** checks that you are within range of a garage before enabling **Check In**; outside range the button is disabled with "You must be at the garage to check in/out." **Time Clock** is a simpler clock without GPS. Use whichever your garage asks for.

## Step 2 — Work a job

1. Open the **Jobs** tab. It splits into **Active Jobs** and **Assigned Jobs**. Urgent jobs carry a red **Urgent** badge.
2. On an assigned job, tap **Start Job**. It moves to Active, a work timer starts, and the job card status becomes In Progress.
3. Tap **pause** to hold the timer (a parts wait, a break) and **play** to resume.
4. Tap **Vehicle History** on a job to see prior work on that vehicle before you begin.
5. When finished, tap **Done**. A message reports your total work time and the job card is marked Completed.

`[Screenshot: Jobs tab — an active job with running timer, pause and Done buttons]`

If you have nothing assigned you will see "No active jobs at the moment." Ask your advisor or manager.

## Step 3 — Document your work

1. On the desktop portal open **Job Photos** (`/technician-portal/documentation`); on mobile use the documentation action on the job.
2. Under **Select Active Job**, tap the job. Only assigned and in-progress jobs are listed.
3. In **Upload Media**: **Upload Photos** (JPG, PNG, GIF), **Upload Videos** (MP4, MOV, AVI), or **Capture with Camera**.
4. Uploads collect under **Recent Uploads** and attach to the job and the vehicle's history.

If you try to upload without selecting a job you will get a "No Job Selected" warning. Take before and after photos on every job; they protect you and the customer.

## Step 4 — Look up and request parts

1. **Parts Lookup**: type a name, SKU, or category. Matching parts appear as cards with name, category, and SKU, and the result count shows above the grid.
2. **Request parts** for a job from the mobile portal's parts request. If your build does not show a parts button, look the part up and ask your advisor to add it to the job card.

## Step 5 — Follow a service guide

Open **Service Guides** for manuals, guides, and bulletins, and the **Knowledge Base** for how-to articles. Follow the procedure step by step and complete the quality checklist before handover where your garage uses one.

## Other tabs

| Tab | What it shows |
|---|---|
| **Pay** | Current month earnings: base, commission, overtime, deductions; contract details; **Request Loan** |
| **Leave** | Balance (Available / Used / Total) and **Request Leave** |
| **Learn** | Current course with progress, courses to **Enroll** in, certificates |
| **Skills** | Achievements and skill levels |
| **Field** | Nearby field jobs you can **Accept** |
| **Extra** | Part-time job offers you can **Apply** to |
| **HR** | Contact cards for HR, Admin, and your manager |
| **Calendar** | Your schedule |

Pay, Leave, Field, Extra, Loan, and achievement figures show sample values for layout in the current build. Your **jobs**, **timers**, and **status updates** are live.

## Your profile

**My Profile** shows your name, email, level, speciality, experience, job capacity, rating, qualifications, certifications, and skills. It is read-only for you. Ask your manager to change level, rate, speciality, or certifications; they edit it from Technician Management.

## Tips

- Set yourself **Busy** when you are on a long job so the scheduler does not stack work on you.
- Use the timer honestly; it feeds your Efficiency counter and the garage's estimates.
- Check **Vehicle History** before diagnosing; comebacks are easier to spot.

## Troubleshooting

| Problem | Likely cause | Fix |
|---|---|---|
| Check In disabled | Outside garage range | Move to the garage location and tap **Refresh Location** |
| Face ID verification fails | Camera permission off or poor light | Allow camera access, retry in better light |
| No jobs listed | Nothing assigned to you | Ask your advisor or manager |
| Cannot upload | No job selected | Select the job first |
| Cannot edit profile | Read-only for technicians | Ask your manager |
| Offline | No offline mode in the current build | Reconnect and retry |

## Related articles

- [Creating and managing a job card](02_creating_and_managing_a_job_card.md)
- [Managing inventory and reorders](04_managing_inventory_and_reorders.md)

## Open items

- Confirm whether a native iOS/Android app or an installable PWA is the supported mobile packaging at launch.
- Confirm the parts-request button placement in the current mobile build.
