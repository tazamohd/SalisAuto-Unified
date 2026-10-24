# Andon and Visual Management: Real-Time Problem Signalling on the SalisAuto Shop Floor

## Executive Summary

Andon (アンドン), borrowed from the Toyota Production System, is the practice of making problems visible the moment they occur so that work stops, attention arrives, and root cause is removed — not hidden. For SalisAuto, andon means a workshop where a technician facing a parts shortage, diagnostic mystery, or quality concern can signal it in seconds, where a supervisor sees it in seconds, and where the cumulative pattern of signals tells the operations team what to fix this week. This document specifies the SalisAuto andon system: physical and digital signalling, escalation tiers, integration with SLIS-GMS RTO workflow, KPI dashboards, the cultural commitment that makes andon work, and pitfalls (false-alarm fatigue, signal punishment, abandoned signals).

## Table of Contents

1. What Andon Is and Is Not
2. Physical and Digital Signalling
3. Escalation Tiers and Response
4. SLIS-GMS Integration
5. Visual Management Beyond Andon
6. Culture: Making Andon Stick
7. Use Cases, Related Topics, Sources, Audiences

---

## 1. What Andon Is and Is Not

Andon is a system to **stop the line** the instant a problem appears and to **summon help** to that point. It is built on a profound cultural insight from Toyota: small problems that are surfaced and fixed don't become big problems that hide and damage the customer.

Andon is **not** an alarm system, a complaint mechanism, or a way to call the manager. It is a defined protocol:

- Technician detects an abnormal condition.
- Technician pulls the andon (signal sent).
- Work continues only if the supervisor can resolve in the takt-cycle; otherwise stops.
- Supervisor and supporting roles converge within seconds.
- Cause is removed; signal is cleared.
- Aggregated signals drive weekly kaizen.

For SalisAuto, the equivalent of "stop the line" is **stop the bay** — finish the current safe action, then hold work until the issue is resolved or the job is replanned. The customer benefit is enormous: the defect doesn't ship.

## 2. Physical and Digital Signalling

### Bay-level signalling

Each bay has a **light tower** at eye level above the bay column, visible across the workshop. Three colors:

- **Green:** working normally.
- **Yellow:** assistance needed within 5 minutes (e.g., a non-standard part, a torque-spec question).
- **Red:** stop-the-bay; problem requires supervisor + possibly specialist.

In addition, each bay has a **digital tablet** running the SLIS-GMS Technician app. The same signal can be raised from the tablet — useful when the technician's hands are dirty or in the engine bay.

### Workshop-level signalling

A central **andon board** (large monitor) sits in line-of-sight of the supervisor desk. It shows:

- All bays, color-coded.
- Active signals with elapsed-since-pull.
- Acknowledged signals (supervisor en route).
- Resolved-today count.

```
   +---------- Workshop Andon Board ----------+
   |  Bay1  Bay2  Bay3  Bay4  Bay5  Bay6     |
   |   G     Y     G     R     G     G        |
   |   -    1:42   -    0:38   -     -        |
   +-------------------------------------------+
   |   Open signals: 2                         |
   |   Mean time to acknowledge: 0:48          |
   |   Today: 14 signals, 13 resolved          |
   +-------------------------------------------+
```

### Audio

A discreet chime sounds at first pull; escalates if not acknowledged in 60 seconds. Audio is on supervisor's wireless earpiece — not loud workshop-wide klaxon. The goal is calm, fast response, not panic.

### Mobile

Supervisors, parts manager, master technician on duty, and shift lead receive push notifications and can acknowledge from a mobile.

## 3. Escalation Tiers and Response

### Tier 1 — Yellow

- Pulled by technician.
- Acknowledged within 2 minutes by supervisor.
- Resolution target: 5 minutes.
- Examples: non-standard part request, brief clarification, second-set-of-eyes on a torque sequence.

### Tier 2 — Red, no escalation

- Pulled by technician (or auto-pulled by SLIS-GMS — e.g., a quality gate failed).
- Acknowledged within 1 minute by supervisor.
- Resolution target: 15 minutes.
- Examples: missing part with no workshop stock, diagnostic step beyond technician's certification, customer-approved scope change.

### Tier 3 — Red, escalated

- After 10 minutes of unresolved red, automatic escalation to workshop manager.
- After 20 minutes, escalation to operations director (network level).
- Examples: vehicle damage discovered, customer dispute, safety incident, equipment failure.

```
   T0    technician pulls red
   T+1m  supervisor acknowledges
   T+10m if unresolved -> workshop manager paged
   T+20m if unresolved -> ops director paged + on-call regional
```

### Response routing

The signal carries context: bay, RTO id, vehicle, technician, optional category (parts, diagnostic, quality, safety, customer). Routing logic in SLIS-GMS sends the signal to the right role:

- Parts category → parts manager joins
- Diagnostic → master technician
- Quality → quality lead
- Safety → safety officer + manager
- Customer → service advisor + manager

## 4. SLIS-GMS Integration

### Signal lifecycle

Every andon signal is a record in SLIS-GMS:

```
{
  id: andon-2026-04-12-rgyhxxx,
  workshop: RYD-01, bay: 3, rto: RTO-44872,
  pulled_by: tech-127, pulled_at: 2026-04-12T10:14:00,
  level: red, category: parts,
  acknowledged_by: sup-12, acknowledged_at: 2026-04-12T10:14:42,
  resolved_by: parts-manager-3, resolved_at: 2026-04-12T10:21:33,
  resolution: "Part RP-901 substituted with equivalent OEM cross from local stock.",
  root_cause_tag: parts_master_data_gap
}
```

### Auto-pulls

Some signals fire automatically:

- **Quality gate failure:** torque verification failed → red.
- **Cycle time overrun:** technician 50% over std time → yellow auto, red if no ack in 5 min.
- **DTC reappearance:** post-repair re-scan shows the cleared DTC re-appeared → red.
- **Stop sale:** customer-cancelled job mid-repair → yellow.

### Dashboards

- Real-time: workshop andon board.
- Daily: signals by category, mean time to resolve.
- Weekly: root-cause Pareto for kaizen.
- Monthly: network-wide comparison; shops with most signals get more kaizen support — **not** punishment.

### Reporting discipline

Each signal must close with a root-cause tag from a controlled list (parts gap, training, equipment, process, customer, supplier, etc.). The Pareto of those tags is the kaizen agenda.

## 5. Visual Management Beyond Andon

Andon is one piece of a larger visual-management system. SalisAuto's standard:

### Bay status board

Each bay has a small whiteboard or digital display showing:

- Current RTO id, customer name (first name only for privacy), vehicle.
- Planned start / planned end.
- Status (in progress, waiting parts, waiting customer approval, QA).
- Next-up RTO.

### Shop floor KPI board

A central display showing:

- Today's planned vs actual completed RTOs.
- Bay utilisation (%).
- First-time-right rate.
- Customer wait times.
- Andon signals today.

### 5S compliance

Daily 5S audit (sort, set, shine, standardise, sustain). Score posted. Each bay has shadow boards for tools; missing tools immediately visible.

### Skills matrix

A printed skills matrix at the supervisor station shows which technicians are certified for which work. Color-coded; expiring certifications stand out.

```
       BMW  MB   Toyota  EV   ADAS
 T-1   G    G    G       Y    -
 T-2   G    -    G       -    -
 T-3   G    G    G       G    G     <- master
 T-4   -    -    Y       -    -
 ...
```

### Customer-facing visual

Customers in waiting area can see (anonymised) status of all active jobs on a kiosk — "Mr A: 70%, on time", "Mr B: 30%, waiting parts". Transparency builds trust.

## 6. Culture: Making Andon Stick

The hardest part of andon is not the lights — it is the **culture**. Three failure modes are common:

### Failure 1 — Signals are punished

If pulling andon gets you scolded, no one will pull it. Toyota's rule: the supervisor thanks the technician for pulling. SalisAuto policy:

- "Andon pulls" are not in any individual KPI (technician's own count, ever).
- "Andon pulls per shift" *is* a workshop-level health indicator — high is healthy.

### Failure 2 — Signals are ignored

If the supervisor doesn't come, technicians stop pulling. The acknowledgment SLA (1-2 min) is monitored; supervisors who consistently miss it are coached.

### Failure 3 — Signals are theatre

Pulls happen but nothing changes. Weekly root-cause kaizen — and visible removal of recurring causes — is the antidote. The board shows last week's top-3 causes and what was done about them.

### Onboarding

New technicians are trained in andon in week 1. They do supervised pulls (low-stakes simulations) in week 2. A new technician's first real pull is celebrated.

### Leadership

The workshop manager walks the floor at shift start and shift end. They look at the board, ask about open or recently-closed signals, and praise the act of signalling. This is gemba: the supervisor going to the place of work.

## 7. Use Cases, Related Topics, Sources, Audiences

### Use cases

**Use case 1 — Parts gap caught early.** Technician opens an engine job. Required gasket is shown in SLIS-GMS as on-shelf, but the bin is empty. Tech pulls yellow. Parts manager arrives in 90 seconds, locates the gasket (mis-binned in the adjacent slot), updates the master record. RTO loses 4 minutes instead of 40. Root cause tagged "parts_location_master_data" — Pareto'd, leading to a re-bin project the next month.

**Use case 2 — Diagnostic mystery resolved.** Tech-4 (Silver-cert) is stuck on an intermittent fault on a BMW. Yellow pull. Master tech (Platinum) arrives, suggests an ISTA test plan branch. Issue isolated. The interaction is logged; the master tech later writes a one-page knowledge article (`theme_15_documentation_km/16_docs_branding_marketing.md`). Future similar faults are resolved faster.

**Use case 3 — Quality gate stop.** A vehicle finishes its repair; QA re-scan reveals a different DTC than expected. Red auto-pull. Supervisor halts hand-off, investigates with the technician, finds a connector partially seated. Re-seat, re-scan, clean. The vehicle that would have come back the next week didn't — saving an apology, a tow, and an NPS hit.

### Related topics

- `17_kpi_dashboard_design.md` — Andon feeds the operational KPI tree.
- `18_standard_work_documentation.md` — Standard work is the baseline andon protects.
- `20_capacity_planning_workshop.md` — Andon data informs bottleneck analysis.
- `theme_13_hardware_infrastructure/18_workshop_lighting_design.md` — Light tower spec.

### Sources

- Liker, *The Toyota Way*, 2nd ed.
- Ohno, *Toyota Production System: Beyond Large-Scale Production*.
- Spear & Bowen, *Decoding the DNA of the Toyota Production System*.
- Rother, *Toyota Kata*.
- SalisAuto Workshop Operating System v3.0.

### Audiences

- Workshop managers and supervisors
- Master technicians and quality leads
- Operations directors
- SLIS-GMS engineering team
- Training and L&D
