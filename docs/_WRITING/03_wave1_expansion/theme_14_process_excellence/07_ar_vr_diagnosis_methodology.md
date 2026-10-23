# AR/VR-Assisted Diagnosis: Hands-Free Repair Guidance, Remote Expert Consultation, and the Process Re-Engineering of Skilled Work

## Executive Summary

Augmented and Virtual Reality (AR/VR) for vehicle diagnosis transforms the most expensive minute in the workshop — the technician's diagnostic minute — by overlaying digital information directly onto the physical vehicle and by collapsing geography between front-line technicians and remote experts. Building on the Voice of Customer discipline established in `03_voc_voice_of_customer_listening.md` and the Daily Management cadence of `05_daily_management_system.md`, this document presents the full AR/VR methodology adapted for SalisAuto's SLIS-GMS customers: hands-free repair guidance via smart-glasses, remote expert consultation via tele-presence, immersive technician training via VR, the PDCA-anchored implementation roadmap, hardware/software stack selection, ROI economics, and the operational integration into existing workshop flow. Field deployments in European OEM networks show 28-42% diagnostic-time reduction and 18-30% first-time-fix rate improvement.

## Table of Contents

1. Why AR/VR in the Workshop: The Diagnostic-Minute Economics
2. AR vs VR vs MR: A Taxonomy for Workshop Use
3. Use Case 1: Hands-Free Repair Guidance
4. Use Case 2: Remote Expert Consultation
5. Use Case 3: VR-Based Technician Training
6. Hardware/Software Stack and Vendor Landscape
7. PDCA Implementation Roadmap
8. ROI Model and Operational Integration
9. Use Cases (Field)
10. Related Topics
11. Sources
12. Audiences

---

## 1. Why AR/VR in the Workshop: The Diagnostic-Minute Economics

A modern vehicle contains 70-150 electronic control units (ECUs), 80-200 sensors, 1-3 kilometres of wiring, and software stacks measured in hundreds of millions of lines of code. A 2024 fault in a BMW i7's regenerative braking system requires the technician to navigate three subsystems, six fault codes, and a service-manual procedure 47 pages long. The time spent *finding the right information* — flipping through PDFs on a remote desktop, climbing in and out from under the vehicle, calling the OEM hotline, waiting for callback — frequently exceeds the time spent *performing the repair*.

The economic shape is stark. A senior technician costs SAR 240-380/hour fully-loaded. A 90-minute diagnosis where 50 minutes is information-gathering destroys SAR 200-320 of bay productivity. Across a 10-bay workshop handling 18,000 jobs per year with average 22 minutes of "information friction" per job, the cumulative loss is 6,600 technician-hours — SAR 1.6-2.5M annually, hidden inside the labor utilization metric.

AR/VR attacks this loss directly. AR projects the right information onto the right component at the right moment. VR collapses expert-trainee geography. Mixed Reality (MR) does both — and on enterprise-grade hardware (HoloLens 2, Magic Leap 2, Apple Vision Pro) is now mature enough for daily workshop use.

```
                  WHERE THE DIAGNOSTIC MINUTE GOES
   ┌─────────────────────────────────────────────────────────────┐
   │ Physical inspection           ████████          22 min  29% │
   │ Manual/PDF navigation         ███████           18 min  24% │
   │ Movement to/from vehicle      █████             14 min  18% │
   │ Tool/equipment retrieval      ████              10 min  13% │
   │ Calls to OEM hotline          ████               9 min  12% │
   │ Documentation                 ██                 3 min   4% │
   └─────────────────────────────────────────────────────────────┘
                                  Total: 76 min  (typical complex diag)

         AR/VR addresses 24+18+12 = 54% of the diagnostic minute
```

## 2. AR vs VR vs MR: A Taxonomy for Workshop Use

| Modality | Definition | Workshop applications | Hardware exemplars |
|----------|------------|------------------------|--------------------|
| **AR** (Augmented Reality) | Digital overlay on physical world via transparent display or tablet | Hands-free service info, torque-spec overlay, wiring-diagram projection | RealWear Navigator 520, smart-glasses, iPad ARKit |
| **MR** (Mixed Reality) | Digital objects spatially anchored to physical world, interactive | 3D engine cutaways floating over actual engine, expert annotations persisting in space | Microsoft HoloLens 2, Magic Leap 2, Apple Vision Pro |
| **VR** (Virtual Reality) | Fully immersive synthetic environment | Technician training, dangerous-procedure rehearsal, new-model familiarization | Meta Quest 3, Pico 4 Enterprise, HTC Vive Focus 3 |

The right modality depends on the use case. For live diagnosis at the bay, AR (lightweight smart-glasses or MR (full spatial computing) wins. For training before the technician touches the customer car, VR wins. For remote expert support to a front-line tech, AR with two-way video wins. SalisAuto's reference stack uses RealWear for daily bay use (rugged, voice-controlled, ANSI-rated), HoloLens 2 for senior diagnosticians, and Meta Quest 3 for training rooms.

## 3. Use Case 1: Hands-Free Repair Guidance

The technician at the bay looks at the vehicle through smart-glasses. The current step of the service procedure floats in their peripheral vision. Torque specifications appear next to the bolts as they look at them. The wiring diagram for the harness they are tracing is overlaid on the actual harness, with the target wire highlighted in green. Voice commands ("next step", "show wiring", "call expert") navigate without the technician removing gloves or touching a tablet.

```
   ┌─────────────────────────────────────────────────────────────┐
   │  TECHNICIAN VIEW (through AR display)                       │
   │                                                             │
   │     [Step 7 of 14: Disconnect connector C231]               │
   │                                                             │
   │           ╔═══════════════╗                                 │
   │           ║   ENGINE BAY  ║                                 │
   │           ║               ║                                 │
   │           ║   ●────►  C231 connector                        │
   │           ║   ↑                                             │
   │           ║   release tab here                              │
   │           ╚═══════════════╝                                 │
   │                                                             │
   │  Torque next bolt: 22 Nm    [say "next" when complete]      │
   │  Time on step: 2:34         Expert available: Mohammed K.   │
   └─────────────────────────────────────────────────────────────┘
```

Operational impact:
- **Diagnostic time per job:** -28% (RealWear field data, 2023 European OEM rollout)
- **First-time-fix rate:** +18-30 percentage points on complex jobs
- **Comeback rate:** -22% (correct procedure followed in correct sequence)
- **Technician training time on new models:** -34% (overlay replaces manual study)
- **Documentation completeness:** +60% (auto-captured via the device)

The constraint is content. AR is only as useful as the content authored for it. SalisAuto's content library covers the top 200 procedures across the 12 brands the typical customer services, authored once and reused across the customer base — a defensible economic moat.

## 4. Use Case 2: Remote Expert Consultation

A junior technician at a Madinah workshop faces an intermittent fault on a 2024 Mercedes EQS regenerative brake system. Pre-AR, options are: phone the OEM hotline (45-minute wait, transferred twice), escalate to the dealer 380km away (lose the customer for 3 days), or guess. With AR, the technician taps "call expert" on the smart-glasses. Within 90 seconds, the senior diagnostician at SalisAuto's Riyadh Centre of Excellence is *seeing what the technician sees* and *drawing annotations onto the technician's field of view*. "Probe between pins 3 and 7 on connector C231 — measure resistance" — the words appear on the technician's display, the pins are circled in the technician's vision.

```
                          TWO-WAY TELE-PRESENCE
   ┌──────────────────────────┐         ┌──────────────────────────┐
   │  Junior Tech (Madinah)   │◄═══════►│  Senior Expert (Riyadh)  │
   │  RealWear smart-glasses  │ video + │  Desktop with tablet      │
   │  Hands-free, voice nav   │  annot. │  Live annotation pen     │
   └──────────────────────────┘         └──────────────────────────┘
        │                                       │
        │ Camera feed, voice                    │ Sees feed, draws
        │ ─────────────────────────────────────►│ onto technician's
        │                                       │ field of view
        │◄──────────────────────────────────────│
        │ Receives annotations, voice           │
        │ instructions                          │
```

Economic effect:
- One senior diagnostician at Riyadh CoE supports 12-18 junior technicians across the network simultaneously
- Hotline-substitution savings: SAR 88,000/year for a medium workshop (OEM hotline calls × callback cycles eliminated)
- Customer wait-time reduction: from 2.3 days to 4.1 hours on average for "send to dealer" scenarios
- Customer-loss avoidance: 14-22 retained jobs per quarter that would otherwise have been sent to dealer or competitor

## 5. Use Case 3: VR-Based Technician Training

VR training fundamentally changes the apprenticeship curve. A new technician hired to service Toyota hybrids historically requires 6-9 months of supervised exposure to enough fault scenarios to develop diagnostic intuition. A VR training module compresses this to 6-9 weeks by exposing the trainee to 200 fault scenarios in immersive simulation — each fault demanding the trainee perform the diagnostic procedure, with mistakes logged and graded.

```
   VR Training Curriculum (Toyota Hybrid Module — example)
   ──────────────────────────────────────────────────────
   Week 1   Vehicle familiarization (anatomy, safety, HV systems)
   Week 2   Common faults: P0A80, P3000, P0AA6 (battery, MIL, HV insulation)
   Week 3   Brake-regen system faults
   Week 4   Inverter and motor diagnostics
   Week 5   Hybrid-battery individual-cell testing
   Week 6   Multi-fault scenarios (compound diagnosis)
   Week 7   Customer-interaction simulation (advisor handoff)
   Week 8   Assessed practical exam in VR + live workshop
```

Hard-to-replicate-in-real-life scenarios become routine in VR: high-voltage isolation failures, battery thermal runaway response, complex CAN-bus intermittent faults that take months to occur naturally. Trainees can also "fail safely" — a wrong procedure in VR causes a simulated fire rather than a real one.

Field data from Volkswagen and Toyota VR programs:
- Time to certified-technician status: -45%
- Knowledge retention at 6 months: +28%
- First-year on-the-job incidents: -34%
- Cost per technician trained: -38% vs traditional classroom + supervised-bay

## 6. Hardware/Software Stack and Vendor Landscape

| Layer | Vendor / Product | Use case fit | Cost (SAR) |
|-------|------------------|--------------|------------|
| AR hardware (rugged) | RealWear Navigator 520 | Daily bay use, voice control | 8,500-11,000/unit |
| AR hardware (consumer) | Vuzix M400, Google Glass EE2 | Lighter use, training | 5,500-8,000/unit |
| MR hardware | Microsoft HoloLens 2 | Senior diagnostics, complex procedures | 14,000-18,000/unit |
| MR hardware (next-gen) | Apple Vision Pro | High-end senior tech, content creation | 14,000-16,000/unit |
| VR hardware (enterprise) | Meta Quest 3, Pico 4 Enterprise | Training rooms | 2,200-4,500/unit |
| Content platform | PTC Vuforia, TeamViewer Frontline | Procedure authoring, deployment | SAR 380-720/seat/month |
| Remote expert platform | TeamViewer xAssist, Help Lightning | Two-way tele-presence | SAR 280-540/seat/month |
| Training content (VR) | Volkswagen Group VR, Bosch BAE VR | Pre-authored OEM modules | SAR 14K-65K/module |
| Custom content authoring | Unity, Unreal Engine + 3D artists | SalisAuto-specific procedures | SAR 22K-85K/procedure |

For a SalisAuto customer rolling out AR: starter kit of 4 RealWear units + 1 HoloLens 2 + content subscription = SAR 64,000 capex + SAR 36,000/year opex. Payback typically 9-14 months.

## 7. PDCA Implementation Roadmap

The rollout follows the Plan-Do-Check-Act cycle adapted from the discipline established in `02_hoshin_kanri_strategy_deployment.md`.

### PLAN (Months 1-2)
- Stakeholder interviews: which procedures cost the most time?
- Top-30 procedure prioritization by frequency × diagnostic-minute spend
- Hardware selection workshop (RealWear vs HoloLens vs Vuzix on actual technicians' faces)
- Content sourcing decision: OEM-provided vs SalisAuto-authored vs hybrid
- Baseline measurement: time per procedure, first-time-fix rate, comeback rate

### DO (Months 3-7)
- Wave 1: 5 procedures authored, 2 RealWear devices deployed to volunteer technicians
- Daily huddle adds AR feedback question
- Wave 2 (Month 5): expand to 15 procedures, 4 devices
- Wave 3 (Month 7): add remote expert capability, train senior diagnostician on annotation tools

### CHECK (Months 8-9)
- Measure: time per procedure, first-time-fix rate, comeback rate, technician adoption (voluntary usage rate)
- Survey technicians on friction, content quality, device comfort
- Cost-benefit reconciliation vs business case
- Decision gate: scale, pivot, or stop

### ACT (Months 10-12)
- Standardize successful patterns into operating procedure
- Expand to full procedure library (Months 12-24 continuous)
- Add VR training module (Year 2 typical)
- Integrate AR-captured documentation into customer record

## 8. ROI Model and Operational Integration

For a 10-bay workshop, SAR 22M revenue, 18,000 jobs/year, baseline 22 minutes of information-friction per complex job (40% of mix):

**Benefits (annual):**
- Diagnostic-time reduction (7,200 complex jobs × 13 min saved × SAR 4.50/min): SAR 421,200
- First-time-fix improvement (comeback reduction × cost per comeback): SAR 156,000
- Dealer-referral retention (18 jobs/quarter × SAR 2,400): SAR 172,800
- Training-time reduction (4 new techs/year × 12 weeks saved × SAR 2,800/week): SAR 134,400
- **Total annual benefit: SAR 884,400**

**Costs:**
- Capex Year 1: SAR 64,000 (hardware) + SAR 88,000 (initial content authoring) = SAR 152,000
- Opex annual: SAR 36,000 (subscriptions) + SAR 42,000 (content refresh) = SAR 78,000
- **Year 1 total: SAR 230,000; Year 2+ annual: SAR 78,000**

**ROI:** Year 1 NPV positive. 3-year cumulative benefit SAR 2.65M against cumulative cost SAR 386K. ROI: 6.9× over 3 years.

Operational integration anchors on three points: (1) AR content review becomes part of the weekly DMS huddle (see `05_daily_management_system.md`), (2) procedure-authoring becomes a Hoshin Kanri annual catchball priority (see `02_hoshin_kanri_strategy_deployment.md`), (3) AR-captured documentation feeds the VoC and warranty processes for continuous improvement (see `03_voc_voice_of_customer_listening.md`).

## 9. Use Cases (Field)

**Use Case 1: Toyota Hybrid Specialist Workshop, Jeddah.** Deploys 6 RealWear units across 8 bays. Targets top-30 hybrid procedures. Within 6 months, hybrid diagnostic time drops from average 78 minutes to 51 minutes; first-time-fix rate on P0A80 (battery deterioration) climbs from 62% to 89%. Senior diagnostician (formerly 70% on-floor) shifts to 80% remote-expert mode, supporting two sister-workshops in Makkah and Madinah simultaneously.

**Use Case 2: Multi-Brand Workshop, Riyadh.** Implements remote-expert AR for European-brand work (BMW, Audi, Mercedes EVs). Eliminates 14 of 18 monthly dealer-referrals. Annualised retained revenue: SAR 412,000. Senior diagnostician earnings grow 18% on revenue-share model; junior techs build skills 2× faster.

**Use Case 3: VR Training Centre, SalisAuto Riyadh.** Establishes 6-station VR lab with Pico 4 Enterprise headsets. Trains 36 new technicians annually across 5 SLIS-GMS customer workshops. Time-to-billable-bay drops from 26 weeks to 14 weeks. Customer workshops pay SAR 18,500 per trained technician; training centre operates at 38% gross margin.

## 10. Related Topics

- `01_total_productive_maintenance_tpm.md` — Operator-led discipline that AR extends to knowledge layer
- `03_voc_voice_of_customer_listening.md` — Customer-perceived expertise as VoC driver
- `05_daily_management_system.md` — Where AR adoption metrics surface
- `06_predictive_maintenance_workshop_equipment.md` — IoT sibling discipline; shared platform
- `08_kpi_gamification.md` — AR usage as a gamified KPI
- Theme 11 (Digital Tooling) — Spatial-computing platform decisions

## 11. Sources

- PTC Vuforia field deployment reports, 2022-2024.
- TeamViewer Frontline industrial-AR ROI studies, 2023.
- BMW Group "Augmented Reality in After-Sales" white paper, 2022.
- Volkswagen Group "VR Technician Training" results, presented at IAA 2023.
- Microsoft HoloLens 2 case studies (Mercedes-Benz, Bosch, ZF Friedrichshafen).
- RealWear Inc. industrial customer outcome reports.
- Deloitte, "Augmented Reality in Service Operations," 2023.
- McKinsey & Company, "Spatial computing: The next frontier of business value," 2024.

## 12. Audiences

- **Workshop Owner / COO:** ROI case, capex authorization, scaling decision.
- **Service Manager:** Daily operational integration, technician adoption tracking.
- **Senior Technician / Diagnostician:** Tool selection, content authoring leadership, remote-expert role design.
- **Training Manager:** VR curriculum design, certification integration.
- **SLIS-GMS Account Director:** Customer business case, content-licence pricing, content-as-a-service model.
- **HR:** Job-design implications, compensation structure for remote-expert role.
