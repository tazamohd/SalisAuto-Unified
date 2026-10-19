# Workshop Capacity Planning: Bay Utilisation and Bottleneck Analysis

## Executive Summary

Workshop capacity planning answers a simple question with complex implications: how many jobs can this workshop do, today, this week, this quarter, and at what cost and quality? A SalisAuto workshop is a constrained system of bays, lifts, technicians, tools and parts. Misplanning either over-promises (customer disappointment, NPS drop) or under-promises (revenue left on the table). This document specifies the SalisAuto capacity-planning approach: theoretical vs effective capacity, demand forecasting, bay-utilisation measurement, technician-availability modelling, bottleneck analysis (Theory of Constraints), scheduling and slot-pricing, dynamic re-planning, and integration with SLIS-GMS' RTO booking system.

## Table of Contents

1. Capacity Vocabulary
2. Demand Forecasting
3. Measuring Bay Utilisation
4. Bottleneck Analysis (Theory of Constraints)
5. Scheduling, Pricing and the Booking System
6. Dynamic Re-planning and Disruption Response
7. Use Cases, Related Topics, Sources, Audiences

---

## 1. Capacity Vocabulary

Three distinct numbers:

- **Theoretical capacity:** if every bay ran every minute the workshop was open, with no breaks, no setups, no defects, no parts waits. Useful only as denominator.
- **Effective capacity:** realistic, planned-for capacity after deducting breaks, setups, training, certified-tech availability, prayer times, expected andon, and an honest first-time-right discount.
- **Actual throughput:** the number of completed RTOs in the period, measured from data.

The gap between theoretical and effective is **planning loss**; the gap between effective and actual is **execution loss**.

```
   Theoretical: 100% of open hours, 100% of bays
        |
        |  Planning losses: breaks, prayer, setups, training, certs
        v
   Effective:   ~ 72% of theoretical
        |
        |  Execution losses: parts waits, andon, FTR misses, no-shows
        v
   Actual:      ~ 84% of effective at well-run shops
                ~ 60% at poorly-run shops
```

The interesting management question is rarely "how do we increase theoretical?". It is: "where in the planning and execution losses do we extract the next 5%?"

## 2. Demand Forecasting

Demand has structure:

- **Seasonality:** AC service spikes April-June; new-vehicle PDI follows manufacturer launches.
- **Weekly cycle:** Sunday-Tuesday are peak in KSA; Thursday afternoon and Friday morning are quiet.
- **Holiday effects:** pre-Eid surge, post-Eid trough; school holidays bring family-vehicle service.
- **Weather:** sandstorm windscreens, summer AC.
- **Telematics-driven:** mileage triggers, DTC predictive flags.

The SalisAuto demand model (in SLIS-GMS Planning module) combines:

1. Historical weekly baseline by service category.
2. Seasonality coefficients.
3. Predictive triggers from telematics fleet.
4. Booked appointments (forward visibility).
5. Walk-in rate (history).

Output: expected RTOs by category by day for the next 14 days, with confidence interval.

```
   Sun  Mon  Tue  Wed  Thu  Fri  Sat
    52   48   54   46   30   18   24    <- forecast RTOs
    +/-5 +/-4 +/-5 +/-4 +/-3 +/-2 +/-2  <- 95% CI
```

### Eid and Ramadan

Forecasting must account for Eid and Ramadan rhythms (see `theme_16_specific_user_journeys/16_eid_operating_journey.md`). Pre-Eid surge is ~150% of baseline; mid-Eid drop is ~30%.

## 3. Measuring Bay Utilisation

Three utilisation metrics:

- **Bay occupancy:** % of open hours the bay had a vehicle on it.
- **Bay productive time:** % of open hours the bay had a vehicle and a technician working on it.
- **Bay revenue intensity:** SAR generated per bay-hour.

Target ranges, well-run SalisAuto workshop:

| Metric | Target |
|---|---|
| Bay occupancy | 75-85% |
| Bay productive time | 55-65% |
| Revenue intensity | SAR 380-450/hr |

Occupancy > 85% sounds great but usually masks queueing — customers wait for bays, NPS drops. The system runs hot.

Productive time of 55-65% is the realistic ceiling given the workshop must accept "wait for customer approval" pauses, parts pauses, andon, breaks, training etc.

### Measurement

SLIS-GMS captures bay occupancy from the lift sensor (vehicle on lift?) plus the RTO state (in progress?). The combination gives accurate occupancy/productive time without manual time-stamping.

```
   Bay 3 — today

   08-09  ##########   on lift, working  (productive)
   09-10  ##########   on lift, working  (productive)
   10-11  #####.....   on lift, waiting customer approval (occupied not productive)
   11-12  ##........   on lift, waiting part
   12-13  ..........   empty (lunch / prayer overlap)
   13-14  ##########
   ...
```

## 4. Bottleneck Analysis (Theory of Constraints)

Workshops are constrained. The throughput of the workshop is the throughput of the bottleneck. The Theory of Constraints (Goldratt) prescribes:

1. **Identify** the constraint.
2. **Exploit** the constraint (make it as productive as possible).
3. **Subordinate** everything else to the constraint.
4. **Elevate** the constraint (add capacity to it).
5. **Repeat** (the constraint moves).

### Identifying the constraint

In SalisAuto workshops, constraints rotate. Common patterns:

- **Lift:** 5 bays but only 3 lifts → 2 always idle.
- **Master tech:** 12 jobs need master sign-off; 1 master tech on shift → queue.
- **Diagnostic PC:** 4 BMW jobs queued for 1 ISTA station → queue.
- **Parts:** specific parts low; jobs wait.
- **Service advisor:** 1 advisor handling 30 customers → queue at write-up and hand-back.

### Identifying through data

SLIS-GMS Bottleneck module identifies the constraint by:

- Detecting where RTOs spend the most "waiting for resource X" time.
- Heat-mapping the queue.
- Flagging the resource that, if doubled, would shift the constraint.

### Exploit and elevate

- Lift constraint: extra mid-lift, schedule heavy jobs to lift hours.
- Master tech constraint: pre-empt them onto only the work they uniquely do; delegate the rest.
- Diagnostic PC: time-share schedule, queue-aware booking.
- Parts: safety stock for fast-movers.
- Advisor: kiosk for self-serve check-in / status (see `theme_13_hardware_infrastructure/16_workshop_signage_wayfinding.md`).

### Subordinate

A common error is to optimise the non-bottleneck. If lift is the constraint, hiring more technicians without lifts produces idle technicians, not throughput.

## 5. Scheduling, Pricing and the Booking System

### Booking slots

SalisAuto's booking system models the workshop as a series of slots per resource:

- Per bay, per hour: type of work that can be done (light, heavy, EV, body).
- Per advisor, per hour: write-up and hand-back capacity.
- Per master tech: complex job slots.

A booking succeeds only if all required resources are available for the job's expected duration.

### Slot pricing

Demand-based slot pricing — discreet, transparent — encourages customers into off-peak slots:

- Sunday 09-11 (peak): standard price.
- Wednesday 14-16 (medium): -5%.
- Thursday 11-13 (low): -10%.

This is not surge pricing (customers hate it); it is calibrated discounting that reveals capacity.

### Walk-in management

The booking system reserves ~15% of capacity for walk-ins (KSA market behavior is high walk-in). Walk-ins are estimated and either accepted (slot exists) or scheduled (next available).

```
   +-----------------------------+
   |  Slot table — Tuesday       |
   |  09  Booked  Booked  Avail  |
   |  10  Avail   Booked  Booked |
   |  11  Walk?   Avail   Booked |
   |  ...                        |
   +-----------------------------+
```

## 6. Dynamic Re-planning and Disruption Response

The plan rarely survives the day. Causes:

- Vehicle arrives later than booked.
- Job grows in scope ("while you're in there...").
- Part unexpectedly out of stock.
- Customer changes their mind.
- Technician sick.
- Andon causes hold.

### Re-planning

SLIS-GMS Re-planner runs every 15 minutes during shift. It:

- Re-projects each RTO's completion time.
- Identifies at-risk customer commitments.
- Suggests moves (swap bays, bring forward a quick job, push out a non-urgent).
- Surfaces to advisor for customer comms.

### Customer comms

When a commitment is at risk:

- > 30 min late, projected: SMS customer with revised ETA + reason.
- > 2h late: advisor call.
- Same-day no-finish: courtesy car offered or pickup re-scheduled.

The cost of timely comms is far less than the NPS cost of silence.

### Weekly post-mortem

Each Saturday, the workshop manager reviews:

- Plan vs actual throughput.
- Cause-of-variance Pareto.
- Repeating issues → kaizen.

## 7. Use Cases, Related Topics, Sources, Audiences

### Use cases

**Use case 1 — Lift bottleneck identified.** Riyadh Olaya workshop had 6 bays, 4 lifts, master tech bottleneck assumed. SLIS-GMS bottleneck module revealed lifts were the actual constraint. Adding 2 more 2-post lifts increased throughput 22%. Master tech was actually idle 30% of the time waiting for lifts.

**Use case 2 — Pre-Eid surge handled.** Forecast model flagged 165% surge 7 days before Eid Al-Adha. Operations ordered fast-moving parts in advance, advisors scheduled extra shifts, low-priority customers (annual service) offered a free post-Eid slot. Result: NPS held at 71 through Eid; revenue +50% vs baseline week.

**Use case 3 — Dynamic re-plan saves customer day.** A complex BMW transmission job ran 90 min over. The next-up Toyota service slot was at risk. Re-planner suggested swapping bays — the BMW remained on bay 3, the Toyota started on bay 5. Customer collected on time, didn't know.

### Related topics

- `17_kpi_dashboard_design.md` — Capacity metrics in Tier-2.
- `16_andon_visual_management.md` — Andon impacts plan execution.
- `18_standard_work_documentation.md` — Std work makes std times realistic.
- `theme_16_specific_user_journeys/16_eid_operating_journey.md` — Eid demand.

### Sources

- Goldratt, *The Goal* and *Theory of Constraints*.
- Hopp & Spearman, *Factory Physics*.
- Toyota Production System literature (Ohno).
- Demand-forecast literature (Hyndman, Athanasopoulos).
- SalisAuto Capacity Planning Manual v2.

### Audiences

- Workshop managers
- Operations directors
- Demand-planning team
- SLIS-GMS scheduling engineers
- CFO (revenue planning)
