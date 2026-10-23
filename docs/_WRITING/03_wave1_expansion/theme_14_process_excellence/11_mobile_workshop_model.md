# Mobile Workshop Model: Van-Based Operating Playbook

## Executive Summary

A mobile workshop — a van outfitted as a self-contained service unit — extends SalisAuto's service reach to customer sites: fleet yards, corporate parking lots, residential locations, and remote installations. The economics work when transit time, on-site work fit, and inventory accuracy come together. This document defines van specification, inventory policy, dispatching algorithm, on-site work envelope, safety, customer experience, and the unit economics that decide whether a van is a profitable expansion or a vanity feature. The mobile model is also a key BCP capability for office/workshop loss scenarios.

## Table of Contents

1. The Mobile Workshop Value Proposition
2. Van Specification and Build-Out
3. On-Board Inventory Policy
4. Dispatching Algorithm
5. On-Site Work Envelope and Safety
6. Customer Experience and Pricing
7. Unit Economics and KPIs
8. Use Cases, Sources, Audiences

## 1. The Mobile Workshop Value Proposition

Why customers value mobile service:

- **Time saved**: no waiting in a workshop lounge, no return trip.
- **Productivity preserved**: corporate fleets keep vehicles in service through the workday.
- **Convenience for the fleet operator**: 20 vans in one place, served sequentially.
- **Emergency response**: roadside assistance, breakdowns, urgent fixes.
- **Premium experience**: residential customers (high-end) value at-home service.

Why we value mobile service:

- **Premium pricing** for the convenience component.
- **Fleet stickiness**: easier to retain a fleet customer who has on-site service.
- **BCP backup**: workshops down? Vans roll.
- **Geographic reach**: serve outskirts and regions without building a workshop.
- **Marketing surface**: branded vans are mobile billboards.

```
+----- Mobile vs Workshop Service -----+
|                                      |
|  Workshop: high tooling capability   |
|     low logistics, customer travels  |
|                                      |
|  Mobile: limited tooling, high      |
|     logistics, we travel             |
|                                      |
|  Sweet spot for mobile:              |
|   - <2 hr labor jobs                 |
|   - Common parts                     |
|   - Fleet density                    |
|   - Reachable in <60 min drive       |
|                                      |
+--------------------------------------+
```

## 2. Van Specification and Build-Out

Base vehicles considered:

| Make/Model | Cargo Vol | Payload | Notes |
|---|---|---|---|
| Mercedes Sprinter 314 CDI | 11 m3 | 1.5 t | Premium, modular |
| Ford Transit Custom | 6 m3 | 1.0 t | Cost-effective |
| Toyota HiAce | 6 m3 | 1.0 t | Reliability, parts |
| RAM ProMaster | 12 m3 | 1.8 t | Wide, low load floor |
| Hyundai H350 | 11 m3 | 1.5 t | Korea spec, KSA support |

Selection: **Toyota HiAce** as standard for serviceability and parts in KSA; **Mercedes Sprinter** for premium / high-spec units serving corporate fleets.

Standard build-out:

```
+------- Sprinter / HiAce Build -------+
|                                       |
|  Interior:                            |
|   - Sortimo / Bott modular shelving   |
|   - Workbench with vice               |
|   - Compressor (12V/24V) with reel    |
|   - 3kW inverter from house bank      |
|   - Lighting (LED strip + spot)       |
|   - A/C (cabin + work area)           |
|   - Refrigerated fluid storage        |
|                                       |
|  Tools (standard set):                |
|   - Diagnostic scanner (OBD-II + OEM) |
|   - Torque wrenches (set)             |
|   - Hydraulic floor jack (rated)      |
|   - Jack stands                       |
|   - Power tools (cordless system)     |
|   - Wheel handling cart               |
|                                       |
|  Electronics:                         |
|   - Toughbook G2 (mounted)            |
|   - 5G router (STC/Mobily/Zain)       |
|   - Mobile printer / receipt          |
|   - Body cam (optional)               |
|   - Dashcam (mandatory)               |
|                                       |
+---------------------------------------+
```

Build cost: SAR 180-260K above base van cost, depending on spec.

## 3. On-Board Inventory Policy

A van cannot carry every part. We use ABC stocking:

| Class | Definition | On-Van Policy |
|---|---|---|
| A (high turn, common) | Oils, filters, brake pads, wipers, basic fasteners | Always stocked, par-level managed |
| B (mid turn) | Specific batteries, common belts, hoses | Stocked by van profile |
| C (low turn) | Specialty parts | Just-in-time from central warehouse |

Replenishment: every van syncs with the WMS nightly; picker preps a tote at the warehouse; the van crew loads at start of shift. End-of-shift returns and reconciliation.

Inventory tooling: every part scanned in/out via the Zebra MC9300 mounted in the van; movements stream to WMS in real time over 5G.

Cycle counts: weekly mini-counts per van, full count monthly. Variance > 2% triggers investigation.

## 4. Dispatching Algorithm

The dispatcher is the brain of the operation. Inputs:

- Job queue: type, location, customer SLA, parts required.
- Van state: location, available crew, on-board parts, time-to-next-commitment.
- Travel time: real-time traffic from Google Maps / TomTom API.
- Driver hours: shift remaining, lunch needs.

Algorithm (simplified):

```
For each pending job:
  filter vans where:
    - parts on board OR parts can be picked en route
    - skill match (crew qualified)
    - SLA achievable (ETA + on-site time < SLA window)
  rank vans by:
    - travel time (lowest)
    - parts available on board (more = better)
    - SLA risk (tighter = preferred for already-on-route)
  assign top-ranked van; ping driver
  on driver accept, lock and notify customer
```

Two queues in practice: **scheduled** (booked appointments, planned route) and **on-demand / emergency** (interrupt-driven, breaks the route).

Dispatcher KPI: jobs per van per day, route efficiency, on-time arrival rate.

```
+----- Van Day (Scheduled) -----+
|                               |
|  07:00 Load + brief           |
|  07:30 Roll                   |
|  08:00 Job 1 (45 min)         |
|  08:45 Transit (20 min)       |
|  09:05 Job 2 (60 min)         |
|  10:05 Transit (15 min)       |
|  10:20 Job 3 (90 min)         |
|  ...                          |
|  16:30 Return + reconcile     |
|  17:00 Close                  |
|                               |
|  Target: 5-8 jobs/day         |
+-------------------------------+
```

## 5. On-Site Work Envelope and Safety

What we CAN do on-site:

- Oil and filter service
- Brake pad and rotor replacement
- Battery test and replacement
- Wiper, light bulb, fuse
- Diagnostic scan and minor ECU work
- Tire rotation, light tire repair
- Pre-purchase or fleet inspections
- Software updates (OEM-dependent)
- Air-con regas (with proper recovery)

What we CANNOT do on-site (refer to workshop):

- Major engine work
- Transmission work
- Body and paint
- Heavy welding
- Anything requiring a lift beyond our portable jack rating
- Hazardous fluid spills beyond our capture capacity
- Customer-property risk (e.g., residential driveway oil spill)

Safety baseline:

- Job hazard analysis before every on-site work.
- Cones, signage to mark work zone.
- PPE per task; eye protection always.
- Fire extinguisher + spill kit on board.
- Hot-weather hydration breaks (>40C ambient).
- Lone-worker check-in via smartwatch (every 60 min).
- Permit-to-work for any hot work.
- Customer-site rules followed (visitor pass, escort if required).

## 6. Customer Experience and Pricing

Customer journey:

```
Book online / phone -> Confirm scope, parts, time
   |
   v
Pre-arrival SMS with ETA + tech name + photo
   |
   v
Arrival; site induction (if needed)
   |
   v
Pre-work walkaround with customer (smart-glass video)
   |
   v
Work performed; live updates
   |
   v
Quality check; customer sign-off (digital)
   |
   v
Invoice (instant); payment digital
   |
   v
Follow-up survey at 24 hr
```

Pricing model:

- **Mobile premium**: 15-25% over equivalent workshop labor rate.
- **Travel fee**: waived if within service zone; tiered beyond.
- **Minimum charge**: covers minimum 1 hour of labor.
- **Parts**: same workshop pricing.
- **Fleet contracts**: volume discount, flat-rate options.

## 7. Unit Economics and KPIs

Annual P&L per van (illustrative, SAR):

| Line | Amount |
|---|---|
| Revenue (5 jobs/day x 240 days x avg SAR 800) | 960,000 |
| Direct labor (2 staff) | 360,000 |
| Parts COGS | 240,000 |
| Vehicle running (fuel, maint) | 60,000 |
| Vehicle depreciation | 80,000 |
| Tools depreciation | 25,000 |
| Phone/data/IT | 12,000 |
| Insurance | 18,000 |
| Allocated overhead | 80,000 |
| **Contribution / profit** | **~85,000** |

Margins are thin per van; scale + fleet customers + premium pricing make the unit work. Below 4 jobs/day average, the unit loses money; above 6 jobs/day it shines.

KPIs:

| KPI | Target |
|---|---|
| Jobs per van per day | 5-8 |
| On-time arrival | > 90% |
| Right-first-time | > 92% |
| Parts on-van fill rate | > 85% |
| Van utilization | > 75% |
| NPS (mobile customers) | > 60 |
| Safety incidents | 0 |

## Three Use Cases

**Use Case A: Corporate Fleet Yard Visit.** A 60-vehicle delivery-fleet customer schedules a monthly van visit; one van completes oil services, brake checks, and software updates across 20 vehicles in a day. No fleet downtime, fleet operator happy, contract renewed.

**Use Case B: Residential Premium Service.** A premium-segment customer in North Riyadh books at-home oil change + tire rotation on a Saturday morning. Sprinter arrives, tech completes in 75 minutes, customer pays digitally — never left the house. Customer becomes a repeat + referrer.

**Use Case C: BCP Backup.** Riyadh workshop loss event activates (see DR theme file #13). Five vans dispatch to handle priority customer jobs at their sites for the duration of the workshop outage; revenue continuity preserved.

## Related Topics

- `theme_14_process_excellence/05_daily_management_system.md`
- `theme_14_process_excellence/09_express_service_model.md`
- `theme_13_hardware_infrastructure/12_rugged_devices_for_field.md`
- `theme_12_dr_bcp_tabletop/13_full_office_loss_recovery.md`

## Sources

- Mercedes Sprinter and Toyota HiAce KSA spec sheets
- Sortimo / Bott modular fit-out catalogues
- Mobile workshop benchmarks (Asbury, AAA fleet ops)
- Internal SalisAuto pilot van data 2025
- Google Maps Distance Matrix API documentation

## Audiences

- Workshop operations leadership (primary)
- Fleet sales and SLIS-GMS BD
- Finance (unit economics, capex)
- Safety / HSE
- Dispatcher / customer service team
