# Lean Workshop Design: Layout, 5S, Kanban, and Standard Work

## Executive Summary

Lean thinking attacks waste in flow. In the automotive workshop the targets are obvious once you look: technicians walking long distances for parts, tools shared across distant bays, work-in-progress vehicles parked awaiting decisions, parts stockpiles sized to mask supplier unreliability, and bays laid out as they were the day the workshop opened ten years ago. Lean Workshop Design is the discipline of redesigning the physical and informational environment so flow is fast, visible, and self-correcting. This document walks through the full Lean toolkit as adapted by SalisAuto for Saudi garages: the eight wastes and how each manifests in a service bay, bay layout optimization with adjacency analysis and spaghetti diagrams, the 5S workplace standard executed Arabic-context-aware, kanban systems for parts replenishment that respect Saudi supplier reality, visual management boards that make abnormal status instantly visible, standard work definition for repeated jobs, and value-stream mapping at the workshop level. We close with the economic case: an honest Lean implementation typically delivers 15-30% labor productivity gain, 30-50% reduction in parts stock-out events, and a 10-20% reduction in customer wait time within the first six months.

## Table of Contents

1. The Lean Mindset for Service
2. The Eight Wastes (DOWNTIME) in the Workshop
3. Value-Stream Mapping
4. Bay Layout Optimization
5. The 5S Standard in a Saudi Garage
6. Kanban for Parts Replenishment
7. Visual Management
8. Standard Work
9. Mistake-Proofing (Poka-Yoke)
10. Implementation Sequencing
11. Use Cases
12. Related Topics
13. Sources
14. Audiences

---

## 1. The Lean Mindset for Service

Lean originated at Toyota and was formalized for the Western audience by Womack and Jones. The core insight: value is defined by the customer, and everything else is waste. The work of leadership is to *see waste*, design it out, and build a culture where the people closest to the work see it too and remove it continuously.

Most workshop owners cannot see waste. They see normal. The Lean diagnosis begins with a deliberate exercise of new eyes: a senior consultant walks the floor and tags every observed waste with a colored sticker. The first such walk in a 12-bay Saudi garage typically generates 80-140 sticker tags. The owner is invariably surprised — *that's how it has always been done*.

The mindset can be summarized in five propositions:

1. **Value flows when work is pulled by demand, not pushed by schedule.** A bay full of half-finished vehicles waiting for decisions is not productive; it is congested.
2. **Inventory hides problems.** Carrying twenty filters because the supplier is unreliable masks the supplier problem instead of solving it.
3. **Defects compound downstream.** A missed step in inspection costs ten times more to detect at delivery and one hundred times more after a comeback.
4. **Respect for the person at the work.** The technician knows the bay better than the manager; improvement ideas must be invited, not commanded.
5. **Standardization is the ground of improvement.** You cannot improve a process that has no standard, because there is nothing to compare against.

## 2. The Eight Wastes (DOWNTIME) in the Workshop

The mnemonic DOWNTIME captures the eight wastes Lean targets: Defects, Overproduction, Waiting, Non-utilized talent, Transport, Inventory, Motion, Extra-processing.

### 2.1 Defects

A vehicle delivered with the wrong wheel weights, a bolt under-torqued, an interior left dirty, a quote that omits a line. Defects cost rework, customer trust, and warranty. In Saudi garages, defects are commonly tracked only when the customer complains — meaning the iceberg of *internal* defects (caught and silently re-done before delivery) goes uncounted.

### 2.2 Overproduction

In service overproduction looks like jobs scheduled before the parts arrive, or vehicles brought into a bay before a technician is available. The vehicle becomes WIP that occupies a bay slot without progressing.

### 2.3 Waiting

The biggest workshop waste. Technicians wait for the parts clerk; the parts clerk waits for the supplier; the customer waits for the advisor; the advisor waits for the workshop manager's approval on a quote variance. Each wait is invisible individually and devastating in aggregate.

### 2.4 Non-utilized Talent

A Master Technician changing oil because the apprentice is busy. A bilingual advisor working only on Arabic-speaking customers when the English-only bay is queued. A trained electrical specialist assigned to brake jobs because the rota was set by seniority not skill.

### 2.5 Transport

Vehicles moved between bays mid-job because the right bay was occupied. Parts trolleyed across the workshop because the parts counter is far from where parts are used.

### 2.6 Inventory

Parts piles in corners. Tools stocked in duplicate because no one knows where the first one went. Open orders that nobody is tracking. Saudi garages frequently carry 90-180 days of parts inventory in the back room — eight to fifteen times what a Lean operation would carry.

### 2.7 Motion

Technicians walking. Bending. Searching. Climbing onto lifts to reach tools that should be at waist height. The Lean target is to ensure that anything a technician needs is within arm's reach during the standard work cycle.

### 2.8 Extra-Processing

The advisor types the same data into three systems because the integrations are missing. The technician fills both a paper job card and a digital one. The customer re-explains the complaint three times.

```
Waste sticker walk — sample 12-bay garage, 2 hours

Defects             : 14 stickers   (mostly internal rework)
Overproduction      :  8 stickers
Waiting             : 37 stickers   ← largest category
Non-utilized talent :  9 stickers
Transport           : 12 stickers
Inventory           : 23 stickers
Motion              : 19 stickers
Extra-processing    : 11 stickers
                     ────────
Total                : 133 stickers
```

## 3. Value-Stream Mapping

A value-stream map (VSM) is a one-page picture of the entire flow from customer request to customer delivery, with process times, wait times, information flows, and inventories overlaid. The VSM exposes where time is actually spent.

### 3.1 Current State

For a typical retail service flow the current-state VSM might show: 12 minutes of actual customer-reception work, 35 minutes wait for bay assignment, 28 minutes diagnostic work, 65 minutes wait for parts confirmation, 18 minutes for advisor to call customer for approval, 42 minutes wait for customer callback, 95 minutes actual repair work, 22 minutes inspection and cleanup, 14 minutes invoicing, and 18 minutes wait at delivery for the advisor to free up. Process time: 219 minutes. Wait time: 160 minutes. Total lead time: 379 minutes. Process-cycle efficiency: 58%.

### 3.2 Future State

The future-state map shows what the flow *should* look like after waste removal. Targets are usually a 30-50% reduction in lead time and a process-cycle efficiency above 75%. The future state becomes the operational target the team executes toward.

### 3.3 Implementation Plan

The gap between current and future state is decomposed into 4-8 improvement kaizen events or DMAIC projects, sequenced in a 6-12 month roadmap. SalisAuto's VSM tool produces both current and future state diagrams and auto-generates the implementation register.

## 4. Bay Layout Optimization

Most Saudi garage layouts are accidental — driven by where the original lift was installed and propagated as the business grew. A deliberate layout can deliver 12-22% throughput improvement without spending on equipment.

### 4.1 Adjacency Analysis

The adjacency matrix lists every workstation (reception, parts counter, diagnostic bay, light-mechanical bay, heavy-mechanical bay, electrical bay, wheel alignment, paint prep, wash bay, delivery yard) and scores how often material or people move between each pair. High-adjacency pairs should be physically close. A typical finding: parts counter is 35 meters from the highest-volume mechanical bays, generating 60-90 trips per day per bay.

### 4.2 Spaghetti Diagrams

A spaghetti diagram is a tracing of every movement of a technician (or vehicle, or part) over a fixed observation window. The result is dense lines crossing the workshop. Re-tracing the spaghetti after a layout change shows whether motion has actually been reduced. SalisAuto's mobile time-and-motion tool uses Bluetooth tags worn by technicians to auto-generate spaghetti diagrams without manual observation.

### 4.3 Cell Design

The Lean ideal is to organize the workshop into cells — bays grouped by job family (light service, mechanical repair, electrical diagnostics, body and paint) with parts, tools, and equipment co-located inside the cell. A vehicle entering a cell completes its work without leaving the cell except for delivery. Cells reduce transport, simplify supervisor visibility, and allow cross-training within a cell rather than across the whole shop.

```
Traditional layout (linear bays):

Reception → Bay 1 → Bay 2 → Bay 3 → Bay 4 → Bay 5 → Bay 6 → Delivery
[Parts counter at far end] [Tool room in middle] [Wash at the corner]

Cell layout (job-family clusters):

           ┌─ Light Service Cell ──┐    ┌─ Diag/Electrical Cell ─┐
Reception ─┤  Bays L1 L2 L3        ├──→ │  Bays D1 D2            │
           │  Parts: oil, filters  │    │  Parts: sensors, fuses │
           │  Tools: standard      │    │  Tools: scan, multimeter│
           └───────────────────────┘    └─────────────────────────┘
                       │                            │
                       └────────┬───────────────────┘
                                ↓
                            Delivery
```

### 4.4 Bay Slot Standardization

Within each bay, every consumable, tool, and document has a defined place. The bay is photographed in its "standard state" and the photograph is laminated and posted at the bay entrance. Any deviation from the photograph is visible immediately. This is the floor-level expression of 5S, addressed in detail in section 5.

## 5. The 5S Standard in a Saudi Garage

5S is the foundation Lean practice. It is simple, cheap, and surprisingly transformative.

### 5.1 The Five S's

The Japanese terms and their workshop translation:

1. **Seiri (Sort)** — remove what does not belong. Tools not used in the last 90 days are tagged; if untouched after 30 more days they leave the bay.
2. **Seiton (Set in order)** — every item has a defined location, labeled and outlined. The wrench drawer has cut foam with wrench-shaped pockets.
3. **Seiso (Shine)** — daily cleaning to a defined standard. Cleaning surfaces also exposes leaks, cracks, and other emerging defects.
4. **Seiketsu (Standardize)** — the first three S's are documented and the standard is posted.
5. **Shitsuke (Sustain)** — audits, training, and recognition keep the standard alive.

### 5.2 The Audit

A 12-point audit checklist is walked monthly by the supervisor. Each item scores 0-3. The total is graphed on a public board. Below 75% triggers a corrective-action plan; above 90% triggers public recognition. SalisAuto's mobile 5S app completes a bay audit in 90 seconds, including photographs of any non-conformance.

### 5.3 Cultural Adaptation for the Saudi Workshop

Three adaptations matter. First, the Sort phase often unearths deeply sentimental items — tools inherited from a senior technician's father, prayer mats stored in tool drawers, personal effects. The facilitator must approach these with respect, not bureaucratic insistence. Second, the Shine phase must be physically feasible in summer when bay temperatures exceed 45°C; cleaning schedules are anchored to cooler periods of the day. Third, recognition rituals work — a public board, a Friday gathering, a small bonus tied to audit score, framed photos of best-performing bays — when delivered with the right warmth and manager attendance.

### 5.4 Common Failure

5S fails when management treats it as a one-time event ("we did 5S last spring"). Sustaining it requires the audit cadence to be inviolable, the manager to walk the floor visibly with the checklist, and the standard photographs to be updated when legitimate changes occur. Without sustainment, every 5S program reverts within 6-12 months.

## 6. Kanban for Parts Replenishment

Kanban is the visual signal that pulls replenishment when stock falls below a threshold. The original Toyota kanban was a card; the modern equivalent in a SalisAuto workshop is a digital trigger.

### 6.1 The Two-Bin System

For high-volume consumables (oil, filters, common gaskets, brake pads in popular sizes), the two-bin system is simplest. Each SKU lives in two bins. When the first empties, it is moved to a reorder queue; the second bin is used while replenishment arrives. The replenishment quantity is sized so that the second bin lasts the supplier's lead time plus a safety buffer.

### 6.2 Sizing the Kanban

The kanban size formula is straightforward:

```
Kanban quantity = (average daily usage × supplier lead time × (1 + safety factor))
```

For a SKU with 8 units/day usage, 4-day lead time, and 30% safety factor: 8 × 4 × 1.3 = 42 units per bin. The two-bin total carries 84 units — approximately 10 days of cover. This is significantly leaner than the typical Saudi garage's 60-90 days of cover.

### 6.3 Supplier Reliability and Lead-Time Variation

The Lean ideal is short, stable supplier lead times. In KSA, lead times are often longer and noisier than in mature markets. SalisAuto's parts module tracks per-SKU per-supplier lead-time distribution and surfaces volatility. Suppliers in the top quartile of volatility are flagged for negotiation or substitution.

### 6.4 The ABC Classification

SKUs are classified as A (top 10% by movement, accounting for ~70% of consumption), B (next 20% accounting for ~20%), and C (bottom 70% accounting for ~10%). A-items run on tight kanban with high replenishment frequency. C-items can run on simple min-max with infrequent replenishment.

### 6.5 Digital Kanban in SalisAuto

SalisAuto's kanban module replaces physical cards with digital triggers. The supervisor's screen shows a wall of tiles: green (above kanban), yellow (between kanban and reorder point), red (at reorder, replenishment triggered automatically). Suppliers receive the order through whatever integration is in place — email, EDI, or supplier portal. The lead-time clock starts when the order is acknowledged.

## 7. Visual Management

Visual management makes the abnormal visible at a glance.

### 7.1 The Workshop Board

A physical board near the supervisor's desk shows: today's job slate, each job's status (waiting / in-progress / awaiting parts / awaiting customer / ready), expected delivery time, any abnormal flags (red sticker = customer escalation, blue sticker = warranty/comeback, yellow sticker = waiting for approval). The board is updated by the technicians themselves, not the supervisor — it is *their* board.

### 7.2 Andon

Andon is the signal that summons help when a problem appears. A simple version: each bay has a colored stick that the technician flips up when blocked. The supervisor circulates every 15 minutes to clear flipped sticks. Modern andon in SalisAuto is a digital "Help Required" button on the technician's mobile job card; the supervisor's dashboard alerts within 30 seconds.

### 7.3 The Performance Board

A weekly performance board shows the workshop's KPIs: first-time-fix rate, comeback rate, bay utilization, average customer wait, NPS. Trends are graphed; targets are shown; status (green / yellow / red) is color-coded. The board is updated every Monday morning and walked through with the team for 5-10 minutes.

```
Workshop Board — Sample Layout

┌──────────────────────────────────────────────────────────┐
│ TODAY: 28 May 2026                          Shift: 1 of 2 │
├──────────────────────────────────────────────────────────┤
│ Bay │ Job#   │ Make    │ Service        │ Status   │ ETA  │
├─────┼────────┼─────────┼────────────────┼──────────┼──────┤
│ L1  │ 24317  │ Toyota  │ 10K Service    │ ●Active  │14:00 │
│ L2  │ 24318  │ Hyundai │ Battery+Brakes │ ●Waiting │14:30 │
│ L3  │ 24320  │ Nissan  │ Oil+Filter     │ ●Active  │13:30 │
│ D1  │ 24319  │ Lexus   │ Diag - elect   │ ●Parts   │16:00 │
│ D2  │ 24321  │ GMC     │ Diag - engine  │ ●Active  │15:30 │
└─────┴────────┴─────────┴────────────────┴──────────┴──────┘
   [Red flags: 1 (Bay L2 - parts ETA uncertain)]
   [Blue flags: 0]
   [Yellow flags: 1 (Bay D1 - awaiting customer approval SAR 1,820)]
```

## 8. Standard Work

Standard work is the documented, agreed best-known method for performing a job. Standard work makes performance comparable, training reliable, and continuous improvement possible (because there is something to improve from).

### 8.1 The Three Elements

Each standard work document defines: the takt time (how often a unit must be completed to meet demand), the work sequence (the ordered steps), and the standard work-in-process (the minimum WIP needed to maintain flow).

### 8.2 Building the Standard

The standard is built by observing the best practitioner and documenting their method, not by writing what management thinks the method should be. Three observations on three different days, plus interviews with two other practitioners, typically produce a robust draft. The draft is reviewed with all practitioners; objections are heard and incorporated where valid.

### 8.3 The SalisAuto Standard Work Library

SalisAuto ships a starter library of 47 standard work documents covering common service jobs (oil change, brake replacement, battery service, AC service, fluid flush, alignment, tire change, etc.). Each customer adapts these to their own conditions and adds workshop-specific procedures. The library is versioned; expired versions are archived; training-completion is tracked per technician per document.

### 8.4 Standard Work Is the Floor, Not the Ceiling

The biggest misunderstanding of standard work is that it suppresses improvement. In fact it enables improvement: a technician who finds a better way submits a variance proposal, which is tested in a controlled pilot, and if successful the standard is updated. Without a standard, "improvements" are individual deviations that drift the operation toward chaos.

## 9. Mistake-Proofing (Poka-Yoke)

Poka-yoke is the design of work so that mistakes are impossible or instantly detected.

### 9.1 Examples in the Workshop

- A torque wrench set color-coded by spec; the wrong wrench cannot be silently used.
- A parts kit packed by the parts clerk and verified by photograph; missing items are caught before the technician begins work.
- A SalisAuto job-card workflow that will not progress to "delivered" until a road-test confirmation has been logged.
- An oil drain pan with sensors that block the bay-completion signal until the drain is verified empty.
- A wheel torque indicator that physically blocks the lift-down lever until all four wheels are confirmed torqued.

### 9.2 Designing the Solution

Good poka-yoke design follows three principles: the device must be simpler than the error it prevents; it must operate at the point of risk, not after; and it must be impossible (or very obvious) to bypass.

## 10. Implementation Sequencing

A typical Lean implementation in a Saudi garage follows this 12-month sequence.

| Month | Focus | Deliverable |
|------:|-------|-------------|
| 1 | Waste walk + VSM current state | Sticker map, lead-time map |
| 2 | 5S launch in pilot bay | Audit cadence established |
| 3 | 5S rollout to all bays | Workshop-wide compliance |
| 4 | Workshop board and andon | Visual management live |
| 5 | Standard work for top-10 jobs | Library docs published |
| 6 | Bay layout redesign | Cell layout implemented |
| 7 | Kanban for A-items | Two-bin system live |
| 8 | Kanban extended to B-items | Full digital kanban |
| 9 | Standard work training, full staff | Training-completion 100% |
| 10 | Performance board cadence | Weekly review embedded |
| 11 | Kaizen event on top remaining waste | Targeted project |
| 12 | VSM future state achieved | Audit, recognize, plan year 2 |

The investment is moderate: SAR 35,000-90,000 in physical changes (shadow boards, parts bins, layout adjustments, signage), 40-80 hours of management time, and the Excellence subscription. The return is typically 4-8x in the first year.

## 11. Use Cases

**Case 11.1 — Riyadh 10-bay garage Lean transformation.** 9-month engagement. Outcomes: 5S audit 91%; bay utilization 49% → 71%; customer wait 38 → 14 minutes; revenue +28% year-over-year with no headcount increase.

**Case 11.2 — Dammam fleet workshop kanban rollout.** Migrated from 90-day to 14-day average parts cover. Released SAR 480,000 of working capital. Stock-out events reduced from 38/month to 5/month.

**Case 11.3 — Jeddah branded service center cell layout.** Reconfigured into four cells (light, mechanical, electrical/diag, body). Spaghetti diagram of technician movement reduced from 2.4 km/day average to 0.9 km/day. Throughput per technician +18%.

**Case 11.4 — Two-bay independent on a Lean budget.** Adopted 5S, workshop board, and standard work only. Investment SAR 4,200. Owner-reported lead-time reduction 22%; CSAT up 11 points.

**Case 11.5 — Multi-country layout replication.** A KSA chain opening in Oman replicated the proven cell layout in 4 weeks using SalisAuto's standard layout templates and the parent workshop's measured benefits as the planning baseline.

## 12. Related Topics

- Theme 14 / 01 — Six Sigma (complementary methodology)
- Theme 14 / 03 — Kaizen Events
- Theme 14 / 06 — First-Time-Fix Rate Optimization
- Topic 15 — Core Service Operations Workflows
- Theme 13 — Hardware Infrastructure (bay sensors, andon hardware)

## 13. Sources

- Womack and Jones, *Lean Thinking* (1996, 2003 ed.)
- Liker, *The Toyota Way* (2nd ed., 2020)
- Rother and Shook, *Learning to See* (1998)
- Hirano, *5 Pillars of the Visual Workplace* (1995)
- Shingo, *A Study of the Toyota Production System* (1989)
- ANSI/ISO Lean standards (ISO 22468)
- SalisAuto field observations 2023-2025

## 14. Audiences

- Workshop Managers and Supervisors
- Lead Technicians
- Parts Managers
- Facility Planners
- SalisAuto Industrial Engineering and Customer Success
- Quality and Lean consultants serving the Saudi market
