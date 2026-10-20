# Eid Al-Fitr and Eid Al-Adha Operating Journey

## Executive Summary

The two Eids — Al-Fitr (end of Ramadan) and Al-Adha (Day of Arafah) — reshape the operating week for every business in Saudi Arabia. For SalisAuto, Eid is simultaneously a demand surge (pre-Eid travel preparation), a labour discontinuity (5-10 day public holiday), a cultural moment (customer expectations differ), and an operational opportunity. Done well, Eid is a margin quarter, a customer-trust moment, and a story we tell in onboarding. Done badly, customers are stranded mid-journey, technicians return to chaos, and NPS takes a quarter to recover. This document specifies the SalisAuto Eid operating journey: pre-Eid demand surge planning, Ramadan operating model, Eid week skeleton service, post-Eid recovery, the customer journeys, and SLIS-GMS configurations that make it work.

## Table of Contents

1. The Two Eids and Ramadan Context
2. Pre-Eid Demand Surge
3. Ramadan Operating Model
4. Eid Week Skeleton Service
5. Post-Eid Recovery
6. Customer Journeys Through Eid
7. Use Cases, Related Topics, Sources, Audiences

---

## 1. The Two Eids and Ramadan Context

### Ramadan

The 9th Islamic-calendar month, ~30 days of fasting from dawn to sunset. Working hours are statutorily reduced (KSA labour law: max 6 hours/day for Muslim employees). Productivity patterns shift — peak productive window is morning and late evening; afternoons are low-energy.

### Eid Al-Fitr

Marks the end of Ramadan. Public holiday typically 4-7 days. Customers travel domestically (to family home regions) or internationally. Pre-Eid: clothing, gifts, vehicle preparation. Eid: prayers, family visits, gifts. Customers are not typically in the workshop on Eid days.

### Eid Al-Adha

Marks the Hajj (pilgrimage to Mecca). Public holiday typically 4-7 days. Includes Day of Arafah and Eid day proper. Specific customer behaviour: sacrifice of an animal (often by family), heavy domestic travel, large extended-family gatherings.

### Operational implications

| Phase | Demand | Workshop staffing | Customer mood |
|---|---|---|---|
| Pre-Eid (2-3 weeks) | Surge +50-65% | Full + extra shifts | Anxious, time-pressed |
| Ramadan (in general) | Slightly low (~-10%) | Reduced hours | Patient, slower pace |
| Eid week | Very low (-70 to -80%) | Skeleton | Family-focused, not commercial |
| Post-Eid | Bounce-back +10-20% | Full return | Recovery, post-travel issues |

## 2. Pre-Eid Demand Surge

### What customers want before Eid

- Vehicle ready for long-distance family travel (Riyadh to Najd, to Hijaz, to Asir, to Eastern coast).
- AC working (Eid Al-Adha falls in summer most years).
- Tires good, brake confidence.
- Cosmetic — washed, interior detailed for visiting family.
- For commercial fleets: settle invoices before holiday, no surprises.

### Forecast and planning

SLIS-GMS demand-forecast (see `theme_14_process_excellence/20_capacity_planning_workshop.md`) projects the Eid surge ~30 days out:

- Forecast capacity needed.
- Reserve appointment slots for "pre-Eid travel-prep" package.
- Order safety stock for high-demand items (tires, AC consumables, brake pads, oil filters).
- Schedule extra technician shifts (with overtime pay).

### Communication

- 3-4 weeks pre-Eid: customer email/SMS "Book your pre-Eid checkup".
- 2 weeks pre-Eid: SMS reminder; mobile app notification.
- 1 week pre-Eid: capacity limited; book now.

### Pricing

A specific bundle: "Eid Travel-Ready Service" — fixed-price, predictable. Customer prefers certainty in the busy week.

### Operational

- Extra shifts.
- Walk-in capacity reserved (KSA cultural reality).
- Loaner cars available; surge demand met by short-term rental partnership.
- Parts truck deliveries daily instead of every-other-day.

```
   T-30 days: Forecast surge; reserve slots
   T-21:      Marketing kickoff
   T-14:      Heavy booking
   T-7:       Last-call SMS; walk-in coordination
   T-1:       Final-day rush
   Eid day:   Closed
```

## 3. Ramadan Operating Model

### Working hours

- Standard: 09:00-15:00 (6 hours, statutory for Muslims; non-Muslim staff may work longer by mutual agreement).
- Extended evening: 21:00-24:00 (after Iftar, voluntary) for elective work or customer pickup.
- No work during call to prayer (~15 min) and during Iftar window (~30 min).

### Bay utilisation

Less ambient demand. Effective capacity drops ~30%. Plan accordingly. Some workshops re-allocate to maintenance projects (deep cleans, training, equipment service).

### Customer experience

- Iftar in waiting area: dates, water, light snacks offered to customers present at sunset.
- Prayer room availability emphasised in signage.
- Slower advisor conversation; patience is part of the cultural register.
- No high-pressure upsell — Ramadan is not the season.

### Staff

- Iftar provided to staff on duty during sunset.
- Working hours for non-fasting staff respected (where reasonable, they take afternoon break too).
- Productivity metrics during Ramadan are not compared to non-Ramadan months.

## 4. Eid Week Skeleton Service

### Closure

Most workshops close fully for the Eid public holiday. KSA legal requirement: Eid days are public holidays; employees are entitled to time off. SalisAuto treats this as inviolable.

### Skeleton service

A small subset (~25% of workshops, one per region) remains open with reduced staff for emergencies:

- Roadside breakdowns.
- Stranded travellers (broken vehicles en route to family).
- Fleet customers with contractual support obligations.

### Roadside emergency service

The most-valued Eid offering. SalisAuto's Eid Emergency Line is publicised:

- 24/7 phone + WhatsApp.
- Mobile technician dispatch with light repair capability.
- Towing partnership for non-repairable.
- Loaner / rental hand-over to keep family travel intact.

### Customer comms

- 1 week before Eid: notice "Most workshops closed; here's where to reach us in emergency".
- During Eid: only emergency comms, no marketing.
- Day after Eid: "Hope you had a blessed Eid; we're back tomorrow".

```
   Eid Day 1: Skeleton crews only. Phone line active.
   Eid Day 2-4: Same.
   Eid Day 5: Some workshops resume light operations (post-Eid travelers return).
   Eid Day 6-7: Full reopening rolling.
```

## 5. Post-Eid Recovery

### Demand

The week after Eid sees +10-20% demand vs baseline:

- Vehicles that broke down during travel.
- Service deferred during the holiday.
- Tire and brake wear from long-distance travel.
- AC issues from sustained operation.

### Operational

- Full staffing back from day 1.
- Walk-in tolerance high.
- Parts inventory pre-staged.
- Master techs aware of common post-Eid fault patterns (overheating from sustained AC, road damage, dust intrusion).

### Customer

- Welcome-back tone. Brief acknowledgement of Eid in greeting.
- Special slot for "post-Eid checkup" available without waiting list (within reason).

### Internal

- Team huddles to capture lessons:
  - What broke during Eid skeleton week? (Phones, tow partner reliability, etc.)
  - What customers most appreciated?
  - What did we get wrong?

Captured into next year's Eid playbook update.

## 6. Customer Journeys Through Eid

### Persona 1 — Suleiman, family man, Riyadh, owns a 2019 Camry

- T-21: receives SMS "Book your pre-Eid travel-ready service". Books online for next Tuesday.
- T-14: drops vehicle 08:00, advisor takes through 18-point inspection. Decision: replace front tires, AC service, brake pads.
- T-14 18:00: ready. SAR 1,840. Pays via app.
- T-7: drives Riyadh → Hail for family Eid. No issues.
- Day 4 of Eid: drives back.
- T+7: receives "How was your Eid trip?" survey. NPS 9.

### Persona 2 — Mohammed, fleet manager for a logistics co., 80 vehicles

- T-30: SalisAuto fleet account manager calls. Books 60 vehicle slots over 18 days.
- T-21 to T-3: vehicles cycled through. Pre-set price per service tier.
- T+3 (Eid): one vehicle breaks down on a highway. Driver calls SalisAuto Eid Emergency Line. Mobile tech arrives, diagnoses, replaces a sensor, returns to road in 95 minutes. Fleet contract covers it. SLA met.

### Persona 3 — Sarah, Aramco family, Dhahran to Riyadh for Eid

- Not a regular SalisAuto customer.
- T+1 (Eid day 1): vehicle overheats on highway en route. Local search finds SalisAuto roadside number.
- Mobile tech dispatched from Riyadh skeleton workshop. Diagnoses coolant leak; tops up; advises immediate workshop visit. Tows to nearest open workshop (Riyadh).
- Repaired by 14:00 Eid day 2.
- Sarah is now a customer. Becomes the family's primary workshop for the next 4 years.

```
   +----------------------------------------------+
   |  Eid Customer Journey                        |
   |                                              |
   |  Pre-Eid: anxious -> reassured by booking    |
   |  Travel: away from workshop                  |
   |  Emergency: rescued, loyalty built           |
   |  Return: post-Eid checkup                    |
   +----------------------------------------------+
```

## 7. Use Cases, Related Topics, Sources, Audiences

### Use cases

**Use case 1 — Eid 2025 surge handled.** SLIS-GMS forecast +63% surge. Operations responded: 20% more shifts pre-Eid, parts safety stock raised, slot pricing nudged early bookings. Result: NPS held 71, throughput +52% vs baseline, revenue +SAR 8.3M network-wide for the surge weeks.

**Use case 2 — Eid emergency line saves a family trip.** A family of 5 broke down 80 km outside Riyadh on Eid Al-Adha day 2. Roadside dispatch in 90 minutes; loaner SUV from rental partner; original repaired by post-Eid day 1. Family arrived at the gathering 3 hours late, not 3 days late. Story shared by the family on social — significant brand lift.

**Use case 3 — Post-Eid debrief improves next year.** 2025 debrief identified: tow partner SLA failure on Eid day 1 (3-hour response vs 45-min SLA); insufficient mobile-tech coverage in Jeddah; payment app reliability under load. Three concrete improvements committed for 2026 Eid.

### Related topics

- `theme_14_process_excellence/20_capacity_planning_workshop.md` — Surge planning.
- `17_reseller_onboarding_journey.md` — Reseller experience during holiday.
- `18_implementation_partner_engagement_journey.md` — Partner during holiday.
- `theme_17_founder_executive/19_exec_team_offsite_design.md` — Post-Eid offsite traditions.

### Sources

- KSA Labour Law on Ramadan and Eid public holidays.
- Saudi General Authority for Statistics — travel patterns during Eid.
- SalisAuto Eid Operations Playbook 2024 + 2025 debriefs.
- Cultural references: *العادات السعودية في الأعياد* (Saudi Eid customs).

### Audiences

- Workshop managers
- Operations directors
- Customer service leadership
- Fleet account managers
- Marketing (campaign timing)
