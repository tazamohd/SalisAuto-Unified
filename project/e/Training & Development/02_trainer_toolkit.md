# Trainer Toolkit

| | |
|---|---|
| **Audience** | SALIS AUTO trainers, enterprise champions, reseller trainers, support agents who run onboarding sessions |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | [01_training_calendar_and_delivery.md](01_training_calendar_and_delivery.md) · [../Learning Center/02_lesson_plans_orientation.md](../Learning%20Center/02_lesson_plans_orientation.md) · [../Learning Center/03_lesson_plans_role_tracks.md](../Learning%20Center/03_lesson_plans_role_tracks.md) |

## Summary

Everything a trainer needs to deliver a SALIS AUTO course consistently: the session structure, the sandbox rules, facilitation techniques that work with garage staff, the demo data set, common questions with answers, the assessment procedure, and the after-session routine. It assumes the trainer has completed the track they teach and the Admin track.

## 1. Before you teach

- [ ] Completed the track you are teaching, plus Track 05 Modules 1 and 2 (tenant setup, users and roles).
- [ ] Practised every hands-on exercise on the current build within the last release cycle.
- [ ] Sandbox garage provisioned and refreshed; you know its refresh time.
- [ ] Manual chapters and help articles for the track open in tabs.
- [ ] Delivery language agreed (Arabic first; English available). Arabic on-screen demonstration flips the layout to RTL; practise in both.
- [ ] Trainee list with role badges; confirm each account works before the session.

## 2. Session structure (every lesson)

```
1. Objective (1 min)      — say what they will be able to do
2. Show (5 to 8 min)      — demonstrate on the sandbox with real menu paths
3. Do (10 to 15 min)      — trainees repeat on their own screens
4. Check (3 min)          — knowledge-check questions, answered aloud
5. Bridge (1 min)         — where this sits in Appointment → Estimate → Job Card → Invoice → Payment
```

Say menu paths out loud in the notation trainees will read later: "Operations, then Job Cards".

## 3. Sandbox rules to state at the start

1. Practise only in the sandbox or on clearly marked test customers.
2. Never create, edit, or delete a real customer invoice or job card during training.
3. The sandbox refreshes daily; your work will disappear, and that is fine.
4. Anything you see marked as sample data (Profit Analysis, Customer LTV, Heat Maps, BI Dashboard, Marketing Hub, technician Pay and Leave figures) is for layout only.
5. No integration keys or environment values are shown in training; integrations are referred to by name.

## 4. Facilitation techniques for garage teams

| Technique | Why it works |
|---|---|
| Start with the trainee's own day | "What happens when a car arrives?" maps their routine to the chain before any screen appears |
| One screen at a time | Advisors and technicians work under interruption; short loops beat long demos |
| Phone in hand for technicians | Teach the mobile portal on the trainee's own device on the floor |
| Numbers for managers and accountants | Show where the number lives (VAT summary, trial balance, turnover) before showing clicks |
| Repeat the search-first habit | Global search and Ctrl + K save the most time; reinforce every lesson |
| Arabic scripts | For advisor lessons, use the customer-message scripts ("Is my car ready?") in Saudi business register |
| Pair the quiet trainee | Pair with a confident colleague for the Do step, then swap |

## 5. Demo data set

Prepare in the sandbox before each cohort:

| Record | Suggested content |
|---|---|
| Garage | One demo garage with TRN set, VAT 15% enabled, plan at the tier the cohort uses |
| Customers | Five fictional customers with Saudi-format mobile numbers (`+966` E.164) |
| Vehicles | Five vehicles, at least two with valid 17-character VINs for VIN decode |
| Suppliers | Two suppliers so reorder exercises work ("No Supplier" otherwise) |
| Parts | Ten spare parts across Engine, Brakes, Electrical, Fluids, Filters; two below threshold |
| Technicians | Two technicians scoped to the demo garage |
| Job cards | Two open job cards for status and tracking exercises |
| Invoices | One Draft and one Paid invoice (for gate pass exercises) |

Never use real customer data, real plates, or real phone numbers.

## 6. Common questions and answers

| Question | Answer |
|---|---|
| "Why can't I see the Finance menu?" | Role or plan gate. Finance appears for ADMIN, MANAGER, ACCOUNTANT. |
| "Menus did not change after the upgrade." | Refresh the page. |
| "The technician list is empty." | Select the garage first; the list is scoped to it. |
| "ZATCA returned a stub result." | Live ZATCA credentials are not configured on this tenant; the administrator sets them by name. Clearance is still recorded. |
| "The customer's Pay Now shows a message." | Online card payment is rolling out; record the payment manually. |
| "Can technicians edit their profile?" | No; managers edit level, rate, speciality, and certifications from Technician Management. |
| "Is there an offline mode?" | Not in the current build. |
| "What is the VAT on SAR 300?" | SAR 45; total SAR 345. |
| "Do I have to acknowledge a stock alert to restock?" | No; acknowledging records that someone is handling it. Receiving a PO restocks. |
| "Where do I change my password?" | System & Settings → Profile. Resets are done by an admin. |

## 7. Running the assessment

1. **Quiz:** open book (manual and track allowed), time-boxed, randomised pool; pass at 80%.
2. **Capstone:** hands-on in the sandbox, observed. Use the track's scenario (for example "Close the month for one customer" or "Onboard a new garage end to end").
3. **Sign-off:** complete the trainer competency table: competency, observed date, trainer, result.
4. **Retry:** after the cooldown, with a harder pool. Note the gap that caused the retry and re-teach it.
5. **Badge:** issue the digital badge; record the 24-month expiry.

## 8. After the session

- [ ] Post-session survey sent (target 4.5 / 5)
- [ ] Questions you could not answer logged and routed to Product or Support; answers become KB articles
- [ ] Attendance and results recorded in the LMS
- [ ] Sandbox reset requested if you changed shared settings
- [ ] Lesson corrections (changed labels, moved routes) filed against the training source within the week

## 9. Trainer kit contents

| Item | Location |
|---|---|
| Course catalogue and lesson plans | `e/Learning Center` |
| Certification framework and paths | `e/Learning & Certification` |
| Help articles to hand out | `e/Help Center/Articles` |
| User manual chapters | Engineering docs, manual by menu area |
| Assessment pack | Training folder, assessments |
| Slide skeletons and screenshots | `[to confirm]` |

## Open items

- Confirm the location of the shared slide skeletons and screenshot library.
- Confirm whether trainers receive a permanent trainer sandbox or request one per cohort.
