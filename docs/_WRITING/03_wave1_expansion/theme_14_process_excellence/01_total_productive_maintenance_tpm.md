# Total Productive Maintenance (TPM) for the Saudi Workshop: Eight Pillars, OEE, and Operator-Driven Care

## Executive Summary

Total Productive Maintenance (TPM) extends quality and reliability discipline into the equipment layer of the workshop — the lifts, alignment machines, OBD scanners, tyre changers, air compressors, and diagnostic stations that determine whether jobs flow or stall. Born at Nippondenso in 1971 and codified by the Japan Institute of Plant Maintenance (JIPM), TPM rests on eight pillars and one master metric: Overall Equipment Effectiveness (OEE). For SalisAuto's SLIS-GMS customers, TPM converts "equipment breakdowns" from an unbudgeted disruption into a managed risk, transfers routine maintenance to operators who use the equipment daily, and lifts effective bay capacity 15-25% without capital expenditure. This document presents the full TPM curriculum for Saudi garages: the eight pillars adapted to service environments, the OEE measurement and calculation, autonomous maintenance routines for lifts and scanners, the planned-maintenance calendar, focused-improvement events, early-equipment-management for new tooling, training-and-skills development, safety integration, and a maturity model for rolling TPM across a multi-site network.

## Table of Contents

1. Foundations: Why TPM Belongs in the Workshop
2. The Eight Pillars of TPM
3. Overall Equipment Effectiveness (OEE)
4. Pillar 1 — Autonomous Maintenance (Jishu Hozen)
5. Pillar 2 — Planned Maintenance
6. Pillar 3 — Focused Improvement (Kobetsu Kaizen)
7. Pillar 4 — Early Equipment Management
8. Pillars 5-8 — Quality, Training, Safety, Office TPM
9. The TPM Roll-Out Sequence
10. Use Cases
11. Related Topics
12. Sources
13. Audiences

---

## 1. Foundations: Why TPM Belongs in the Workshop

A workshop is, in maintenance terms, a factory whose product is repaired vehicles and whose primary production assets are lifts, alignment rigs, scanners, and bays. When a four-post lift goes down, two bays die. When the alignment machine is mis-calibrated, every aligned vehicle becomes a future comeback. When the diagnostic scanner battery is flat at 0800, the first three jobs of the day slip by 45 minutes. These are not "maintenance issues" sitting in a backroom — they are revenue and customer-experience events on the front line.

Most Saudi workshops manage equipment reactively. A lift breaks; a contractor is called; SAR 3,800 is paid for the repair; revenue lost over the 36-hour downtime is unmeasured but real. The scanner is sent for calibration when someone notices a fault. Air compressor filters are changed when pressure visibly drops. This reactive posture treats equipment as a free input and the maintenance budget as a residual expense.

TPM rejects this posture. It treats equipment as a managed asset, breakdowns as preventable events, and the operators who use the equipment as the first-line maintainers. Three convictions underpin the philosophy. First, *zero breakdowns is the aspirational target* — not because it is fully achievable, but because tolerating breakdowns guarantees them. Second, *the operator knows the equipment best* — the technician using the lift hears the unusual hydraulic noise before any maintenance contractor will. Third, *maintenance is a profit center, not a cost center* — every hour of avoided downtime is recoverable revenue at full labor rate.

For a 10-bay Saudi garage running SAR 18-26M of revenue, equipment availability sits at a typical 78-86%. Moving that to 92-95% is worth SAR 1.4-2.6M per year in capacity unlocked. TPM is the discipline that closes that gap.

## 2. The Eight Pillars of TPM

The JIPM model rests on eight pillars resting on a foundation of 5S workplace organization. Each pillar addresses a distinct dimension of equipment effectiveness.

```
                  ZERO BREAKDOWNS / ZERO DEFECTS / ZERO ACCIDENTS
   ═══════════════════════════════════════════════════════════════
    1     2      3       4       5       6       7       8
   AM    PM   Focused  Early   Quality Educat  Safety  Office
        Plan   Kaizen  Equip    Mgmt  Train   Health  TPM
  ───────────────────────────────────────────────────────────────
                          5S Foundation
                  Sort/Set/Shine/Standardize/Sustain
```

| # | Pillar | Workshop focus | Typical KPI |
|---|--------|----------------|-------------|
| 1 | Autonomous Maintenance (Jishu Hozen) | Operator-led cleaning, inspection, lubrication | Routine adherence % |
| 2 | Planned Maintenance | Scheduled PM by maintenance team | PM compliance %, MTBF |
| 3 | Focused Improvement (Kobetsu Kaizen) | Loss-elimination projects | OEE delta per project |
| 4 | Early Equipment Management | Specification and commissioning of new tools | Time-to-stable-OEE |
| 5 | Quality Maintenance | Eliminate quality defects from equipment causes | Equipment-caused defect rate |
| 6 | Education and Training | Build maintenance and operator skills | Skill matrix coverage % |
| 7 | Safety, Health, Environment | Zero accidents, zero environmental incidents | LTI rate, near-miss reports |
| 8 | Office TPM | Apply TPM logic to administrative processes | Office process cycle time |

The eight pillars are not pursued in parallel from day one. The standard SalisAuto roll-out sequences them: 5S and Pillars 1-2 first, then Pillar 3, with the others following over an 18-30 month maturity arc.

## 3. Overall Equipment Effectiveness (OEE)

OEE is the master metric of TPM. It compresses three losses — Availability, Performance, and Quality — into a single percentage.

```
        OEE  =  Availability  ×  Performance  ×  Quality

  Availability  =  Operating Time / Planned Production Time
  Performance   =  (Ideal Cycle × Output) / Operating Time
  Quality       =  Good Output / Total Output
```

### 3.1 Worked Example: A Four-Post Lift

Planned production time per shift: 8 hours (480 min). Breakdowns + setup + tea breaks took 72 minutes, so Operating Time = 408 minutes. The lift handled 9 vehicles; ideal cycle (drive on, raise, work, lower, drive off, average) is 40 minutes, so ideal output for 408 minutes is 10.2. Performance = 9 / 10.2 = 88.2%. Of the 9 jobs, one needed re-lifting because torque was wrong on first pass; Quality = 8/9 = 88.9%.

```
   Availability   408 / 480  =  85.0%
   Performance   9 / 10.2    =  88.2%
   Quality        8 / 9       =  88.9%
   ─────────────────────────────────
   OEE           0.85 × 0.882 × 0.889  =  66.6%
```

World-class manufacturing OEE is 85%+. For a Saudi workshop lift, 70-75% is a realistic mature target; baselines often sit at 50-58%.

### 3.2 The Six Big Losses

OEE decomposes into six big losses that map cleanly to workshop diagnosis:

| # | Loss | OEE component | Workshop example |
|---|------|---------------|-------------------|
| 1 | Equipment failure / breakdown | Availability | Hydraulic lift fault |
| 2 | Setup and adjustment | Availability | Alignment machine recalibration |
| 3 | Minor stops and idling | Performance | Scanner pairing failure, retry |
| 4 | Reduced speed | Performance | Old compressor under-pressuring tools |
| 5 | Defects and rework | Quality | Wrong torque, repeat job |
| 6 | Start-up losses | Quality | First job of day requires recheck |

SalisAuto's BI module logs each loss against the asset that caused it; supervisors see weekly OEE reports per equipment item with Pareto breakdowns by loss category.

### 3.3 OEE Tracking Cadence

OEE is calculated daily per major asset, displayed on the workshop tier-1 board, summarized weekly at tier-2, and trended monthly at tier-3. The discipline is not the calculation — it is the response when OEE drops below the running mean by more than one standard deviation: a 24-hour root-cause request to the asset owner.

## 4. Pillar 1 — Autonomous Maintenance (Jishu Hozen)

Autonomous Maintenance transfers routine inspection, cleaning, and lubrication from the maintenance contractor to the equipment operator. The principle is that the operator becomes the equipment's primary nurse. This is the most counter-cultural element of TPM in Saudi workshops, where technicians traditionally view maintenance as "not my job."

### 4.1 The Seven Steps of Jishu Hozen

JIPM specifies a seven-step progression for operators to take ownership of equipment:

```
   Step 1   Initial cleaning to find abnormalities
   Step 2   Eliminate sources of contamination and inaccessible spots
   Step 3   Establish cleaning, lubrication, inspection standards
   Step 4   General inspection training
   Step 5   Autonomous inspection
   Step 6   Workplace standardization and visual controls
   Step 7   Full autonomous management
```

A workshop typically takes 12-18 months to move a single equipment class through all seven steps with one operator generation. The early steps are the hardest because they confront years of accumulated neglect — the dirt on the lift hydraulics that nobody has cleaned, the alignment turntable that has not been calibrated since installation.

### 4.2 The Standard Daily Routine

For a four-post lift, a typical operator daily routine takes 8-12 minutes per shift:

| Frequency | Action | Time | Pass/Fail criterion |
|-----------|--------|------|---------------------|
| Start of shift | Visual check hydraulic hoses | 1 min | No visible leak or wear |
| Start of shift | Check fluid level via sight glass | 30 sec | Above MIN marker |
| Start of shift | Test safety locks at empty + low height | 1 min | Both locks engage with click |
| End of shift | Wipe down posts and ramps | 5 min | No oil residue, no debris |
| Weekly | Grease points per chart | 5 min | Six points completed |
| Weekly | Photograph submitted to SalisAuto | 1 min | Upload confirmed |

The photograph requirement is critical: it converts a tick-box exercise into a verifiable artifact. Supervisors review photos weekly; missing or perfunctory photos trigger a coaching conversation.

### 4.3 The Operator Activity Board

Each major asset has a visible board next to it showing: the operator-of-record, the daily checklist signed off, the planned next PM date, the open issues list, and the asset's running OEE for the week.

### 4.4 Skills Transfer

The maintenance contractor or in-house engineer trains the operator in basic inspection and lubrication on the equipment. SalisAuto Academy supplies pictorial standard work cards (laminated, in Arabic and English) for the top 20 workshop assets. After training, the operator demonstrates competence via a checklist signed by the supervisor.

## 5. Pillar 2 — Planned Maintenance

While operators handle daily care, scheduled maintenance for deeper work — annual hydraulic-fluid changes, calibration audits, motor bearing replacement — remains with trained maintenance staff or external contractors. Planned Maintenance is the discipline of doing this work *before* failure, on a calendar, with the equipment available rather than at random.

### 5.1 The PM Calendar

Each asset has a PM calendar with three frequencies:

```
   Daily / Weekly       Operator (Pillar 1)
   Monthly / Quarterly  Trained workshop maintainer
   Annual / Major       External contractor or OEM service
```

SalisAuto's PM module schedules each task, alerts the owner 72 hours before due date, blocks the bay for the duration in the bay calendar, and records completion with attached evidence (invoice, calibration certificate, photograph).

### 5.2 Mean Time Between Failures (MTBF)

For each major asset, MTBF is tracked. A rising MTBF indicates PM effectiveness; a falling MTBF triggers investigation. A typical four-post lift on disciplined PM should achieve MTBF of 9-14 months between unplanned interventions; baselines without PM are commonly 3-5 months.

### 5.3 Mean Time To Repair (MTTR)

When failures occur, MTTR measures the response speed. Targets are tightened over time as spares stocks, repair playbooks, and contractor SLAs mature. A target MTTR of 4 hours for a lift hydraulic failure is achievable with a stocked seal kit, a documented procedure, and a contractor on a 2-hour response SLA.

### 5.4 Spares Strategy

Critical spares — hydraulic seals, scanner batteries, alignment-head ribbon cables — are stocked on the basis of usage rate and lead time. SalisAuto's parts module flags critical spares separately from sale stock and prevents accidental sale to customers.

## 6. Pillar 3 — Focused Improvement (Kobetsu Kaizen)

Focused Improvement runs targeted projects to eliminate specific equipment losses. Unlike Six Sigma DMAIC projects (which span any service process), Kobetsu Kaizen projects are tightly focused on a single equipment item and a single loss category.

### 6.1 Project Selection

The OEE Pareto identifies the asset and loss type contributing the most to the workshop's effectiveness gap. A project is chartered with a Black-Belt-style discipline: baseline, target, root cause, countermeasure, validation.

### 6.2 Why-Why Analysis for Equipment

The five-whys discipline applied to equipment:

```
   Defect:  Scanner repeatedly disconnects mid-diagnosis
   Why 1?   Bluetooth pairing drops
   Why 2?   Interference from compressor frequency
   Why 3?   Scanner positioned within 3m of compressor
   Why 4?   No designated scanner station
   Why 5?   Bay layout never considered RF environment

   Countermeasure: designated shielded scanner station, 6m
   from compressor, with charging dock and tested signal.
```

### 6.3 Loss Cost Quantification

Every Kobetsu Kaizen project requires a financial estimate. SalisAuto's BI module computes loss cost from logged downtime × loaded hourly bay rate, supplemented by an estimate of customer-experience drag for downtime affecting promised delivery times.

## 7. Pillar 4 — Early Equipment Management

Equipment specified and commissioned without TPM thinking becomes a maintenance liability for its entire life. Early Equipment Management embeds maintainability into purchase and commissioning decisions.

### 7.1 The Specification Checklist

Before a new lift, scanner, or alignment machine is ordered, the operations manager reviews a checklist with the supplier covering: standard parts availability in KSA, English/Arabic documentation, local service contractor coverage, MTBF data from comparable installations, calibration interval and cost, software update commitments and cost, training included for two operators, warranty coverage.

### 7.2 The Commissioning Protocol

On delivery, a structured commissioning runs: physical inspection against spec, operator training delivered and recorded, initial calibration certificate filed, Pillar 1 routine documented, asset added to SalisAuto PM module, six-week post-commissioning review.

### 7.3 Vertical Start-Up

The aspiration is "vertical start-up" — the new asset achieves target OEE within four weeks of installation rather than the typical 12-26 week ramp. The discipline is in the upfront preparation, not in post-installation firefighting.

## 8. Pillars 5-8 — Quality, Training, Safety, Office TPM

### 8.1 Quality Maintenance

The connection between equipment condition and service quality is direct. A worn alignment-head sensor produces alignment results within tolerance on the report but outside tolerance in fact, generating comebacks. Quality Maintenance identifies and eliminates equipment-caused defects: every comeback or rework is investigated to determine whether equipment condition was a contributing cause; equipment failure modes that produce quality defects are prioritized in PM scheduling.

### 8.2 Education and Training

The TPM skills matrix tracks each operator against each major asset on a 0-4 scale (0 = no exposure, 4 = can train others). Targets are set per role; gaps drive training plans. SalisAuto Academy supplies asset-specific training modules; in-house experts deliver workshop-specific sessions.

### 8.3 Safety, Health, Environment

Equipment safety incidents — a lift collapse, an alignment-head injury, a compressor over-pressure — are the catastrophic version of equipment failure. The Safety pillar integrates near-miss reporting, monthly safety inspections, mandatory PPE protocols, and zero-tolerance escalation for safety-critical PM lapses.

### 8.4 Office TPM

Administrative processes — quotation, invoicing, parts ordering, claim filing — have their own losses that can be addressed with TPM-style discipline. Office TPM is the lowest-priority pillar to introduce, typically year three or later.

## 9. The TPM Roll-Out Sequence

A typical SalisAuto roll-out across a single garage runs 18-30 months.

```
  Month 1-3     Foundation
                5S workplace organization, asset register, baseline OEE per asset

  Month 4-9     Pillar 1 + 2 launch
                Autonomous maintenance for top 5 assets, PM calendar live

  Month 10-15   Pillar 3 (Kobetsu Kaizen)
                4-6 focused-improvement projects on Pareto losses

  Month 16-21   Pillar 4-6
                EEM for new asset purchases, Quality maintenance, training matrix

  Month 22-30   Pillar 7-8 + Maturity
                Safety integration, Office TPM, JIPM-style internal audit
```

### 9.1 The TPM Steering Committee

The garage operations manager chairs a monthly TPM steering committee with: maintenance lead, two operator representatives, parts manager, SalisAuto Customer Success contact. The committee reviews OEE trends, approves new projects, allocates budget, and removes blockers.

### 9.2 Maturity Model

```
   Level 1   Reactive   No PM calendar; OEE not measured
   Level 2   Defined    PM calendar exists; OEE measured but not used
   Level 3   Managed    Operators trained; OEE drives action; projects active
   Level 4   Predictive Condition-based monitoring; trending failures pre-empted
   Level 5   World-Class JIPM-style awards-level practice; mentor for network
```

Most SalisAuto customers reach Level 3 within 24 months; Level 4-5 requires multi-year investment and is typically pursued only by large multi-site groups.

## 10. Use Cases

**Case 10.1 — Four-Post Lift OEE, Riyadh, 16-week project.** Baseline OEE 58%. Root cause analysis identified that the lift was unavailable 22% of shift time due to undocumented PM, hose leaks, and a shared scanner that required relocation mid-job. Countermeasures: operator daily checklist, hydraulic-hose replacement schedule, dedicated scanner cart. Post-project OEE 76%; annualized capacity recovery worth SAR 162,000.

**Case 10.2 — Alignment Machine Calibration Drift, Jeddah.** Customer comebacks for "pulling" after alignment were running at 8.4%. Quality Maintenance investigation revealed calibration drift: the machine was certified annually but drifted by month six. Countermeasure: quarterly internal calibration check using a calibration plate, with annual external re-certification. Comebacks dropped to 1.9% within four months. Saved labor cost: SAR 96,000/year; saved customer churn modeled at SAR 240,000/year.

**Case 10.3 — Scanner Battery Fleet, Dammam.** Three OBD scanners on the floor; first job of day frequently delayed because scanner not charged. Operator routine added scanner docking as end-of-shift mandatory step; charging dock relocated to high-visibility wall mount. First-job delay incidents dropped from 14/month to 1/month.

## 11. Related Topics

- Theme 14 / 01 — Six Sigma DMAIC (complementary improvement methodology)
- Theme 14 / 02 — Lean Workshop Design (5S foundation)
- Theme 14 / 03 — Kaizen Events (rapid-cycle improvement bursts)
- Theme 14 / 05 — Daily Management System (huddle integration)
- Topic 18 — Reporting and BI (OEE dashboards)
- Theme 09 — HR Talent Strategy (skills matrix administration)

## 12. Sources

- Nakajima, *Introduction to TPM: Total Productive Maintenance* (1988)
- JIPM, *TPM in Process Industries* (2017 edition)
- Suzuki, *TPM in Process Industries* (1994)
- Wireman, *Total Productive Maintenance* (2nd ed., 2004)
- ISO 55000:2014 Asset management — Overview, principles, and terminology
- SAE J2735 (relevant standards for diagnostic tool interoperability)
- SalisAuto OEE Database — 47 customer assets benchmarked 2024-2025

## 13. Audiences

- Operations Managers and General Managers
- Maintenance Engineers and Technicians
- Service Supervisors
- Equipment Operators (lift, alignment, scanner specialists)
- Procurement teams specifying new workshop equipment
- SalisAuto Customer Success and Industrial Engineering
