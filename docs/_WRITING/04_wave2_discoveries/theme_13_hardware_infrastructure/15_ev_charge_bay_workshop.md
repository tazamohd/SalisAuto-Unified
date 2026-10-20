# EV Charge Bay Design for Workshop Service

## Executive Summary

Saudi Arabia's EV market is small but accelerating: the EV Infrastructure Company (EVIQ) is targeting 5,000 fast chargers by 2030, Lucid manufactures locally, and PIF-backed Ceer is launching in 2026. SalisAuto must move from "we don't service EVs" to "we are the preferred independent EV service network" within 36 months. The most distinctive piece of that pivot is the **EV charge bay** — a workshop service stall designed for safe diagnosis, repair and maintenance of high-voltage (HV) electric vehicles. This document specifies bay layout, HV electrical safety zoning, charging infrastructure (Level-2 AC + DC fast charging for service-floor use), battery-thermal management, technician PPE & training, fire-suppression integration, telematics, and SLIS-GMS workflow changes for EV jobs.

## Table of Contents

1. The EV Service Opportunity in KSA
2. Bay Layout and Safety Zoning
3. Electrical Infrastructure
4. High-Voltage Safety Programme
5. Battery Thermal Events and Fire Suppression
6. Tooling, Diagnostics and PPE
7. SLIS-GMS Workflow for EV Jobs
8. Use Cases, Related Topics, Sources, Audiences

---

## 1. The EV Service Opportunity in KSA

The Kingdom's EV roadmap rests on Vision 2030 targets: 30% of vehicles in Riyadh electric by 2030; PIF stakes in Lucid, Ceer and EVIQ; a domestic battery industry under Ministry of Industry. SalisAuto's strategic question is not *whether* but *how fast* to invest. Our analysis of the active fleet shows EV penetration crossing 4% of corporate fleets by Q4 2026 and ~12% by EoY 2028 — comfortably above the threshold (~3%) at which a dedicated bay starts to amortise.

The economics are also attractive at the unit-bay level. EV service jobs are higher-margin (more software, fewer wear parts), command longer dwell times (good for tyres and detailing add-ons), and increasingly require specialised tooling that creates a defensible service moat against generalist workshops.

This document focuses on a **service bay** — not a public charger. Public-charger infrastructure is covered in `09_ev_charging_infrastructure.md` and is operationally different.

## 2. Bay Layout and Safety Zoning

```
Plan view (single EV bay, 8m x 5m)

   +-------------------------------------+
   |  Fire-suppression head (clean agent)|
   |                                     |
   |   +-----------+   +---------+       |
   |   | Charger   |   |  HV     |       |
   |   | 22kW AC   |   |  Lockout|       |
   |   +-----------+   |  Cabinet|       |
   |                   +---------+       |
   |   [============ Vehicle ===========]|
   |                                     |
   |  Insulating mat                     |
   |  Class-0 gloves bin   Fire blanket  |
   +-------------------------------------+
   Door: emergency escape, signage
```

Zone definition:

- **HV Zone (red taped floor):** within 2m of vehicle when HV system is energised. Only certified-EV technicians inside. Class-0 gloves mandatory.
- **Safe Zone (green taped floor):** outside the 2m radius. Standard PPE.
- **Lockout cabinet:** stores HV disable keys/shorting plugs; only certified techs hold the key.

Each bay is dedicated; it is not used for ICE work to keep contamination, oil and fuel-vapour ignition risks out of HV environments.

## 3. Electrical Infrastructure

### Supply

- 3-phase 400V supply with dedicated 100A breaker at workshop sub-distribution board.
- Separate metering for billing and analytics.
- RCD/ground-fault protection at panel and at charger.
- Surge protection device (SPD Type 2) on supply.

### On-bay charging

- **Level-2 AC (22 kW)** charger — Type 2 (Mennekes) connector, OCPP 2.0.1 capable, integrated RFID and load-management.
- **Optional DC (25 kW) compact fast-charger** — for high-throughput hubs; supports CCS2 (most KSA market) and CHAdeMO (legacy/Nissan).
- Cable management on overhead reel.
- Emergency stop button at bay entrance and at charger.

### Workshop-load coordination

EV charging is a 22 kW continuous load — a significant share of a workshop's electrical budget. The charge bay's charger is connected via the workshop EMS (Energy Management System); load is throttled when total workshop draw approaches transformer capacity.

```
[Grid 400V] --- [Workshop main] --- [EMS] --- [EV bay charger 22kW]
                                  \-- [Compressor 30kW]
                                  \-- [HVAC, lighting]
```

### Grounding

- Dedicated TN-S grounding for the EV bay.
- Equipotential bonding mat under vehicle.
- Insulation-monitoring device on the HV testing rig.

## 4. High-Voltage Safety Programme

### Personnel certification

- **Level 1 — Awareness:** all workshop staff. 4-hour induction.
- **Level 2 — Maintenance:** can perform low-voltage work on EVs (12V system, body, suspension) while HV is in shut-down state. 16-hour course + assessment.
- **Level 3 — HV diagnostics & repair:** authorised to energise/de-energise HV system, replace battery modules, work on motor and inverter. 80-hour course + OEM certifications.
- **Level 4 — HV systems specialist:** battery pack disassembly, cell-level work, recycling preparation. Limited to 1-2 per region.

Certifications are tracked in SLIS-GMS HR module with calendar-driven expiry alerts.

### Procedural safety

The five-step HV de-energisation sequence is non-negotiable before any HV-system work:

1. **Identify** — confirm EV type, HV architecture, OEM service info loaded.
2. **Isolate** — disconnect HV service plug per OEM procedure.
3. **Lockout/Tagout** — apply LOTO with tech's personal lock; hang tag.
4. **Verify** — use Cat-IV insulation tester to confirm <50V at HV bus.
5. **Discharge & wait** — minimum OEM-specified wait time (often 5-15 minutes) for capacitors to discharge.

A laminated checklist is posted at every EV bay; the tech signs each step in SLIS-GMS Mobile.

### Documentation

- Master HV one-line for each OEM (PDFs in SLIS-GMS knowledge base).
- Per-job HV risk assessment.
- Incident log dedicated to EV near-misses; reviewed monthly.

## 5. Battery Thermal Events and Fire Suppression

A lithium-ion thermal runaway in a workshop is a low-frequency, very-high-impact event. Mitigation strategy:

### Detection

- Multi-spectrum smoke + flame detector above each EV bay.
- Cabin-temperature thermal camera (mounted overhead) with alert if >80°C surface.
- VOC sensor for electrolyte vapour.

### Suppression

- Primary: clean-agent (e.g., FK-5-1-12 Novec) over the bay — fast knockdown.
- Secondary: water-mist nozzles, designed for high-voltage compatibility, for thermal control after primary suppression.
- Fire-blanket designed for EV battery fires within reach.

### Containment

- If a vehicle exhibits thermal-event symptoms (smoke, hissing, off-gassing), the procedure is to evacuate, isolate area, call civil defence, and (if safe) move vehicle outdoors using EV-rated push system.
- Outdoor **quarantine pit** with water-immersion capability is provided at hub workshops; suspect vehicles can be parked there for 24-72 hours of observation.

### Regulatory

- Saudi Civil Defence approval for fire-suppression design.
- NFPA 855 (Energy Storage Systems) used as reference standard.
- Insurance review required before opening EV bay.

## 6. Tooling, Diagnostics and PPE

### Tools

| Tool | Purpose |
|---|---|
| Cat-IV 1000V insulation tester | Verify de-energisation |
| Megger 1kV insulation tester | HV cable insulation tests |
| Battery scan tool (OEM + multi-brand) | Cell SoC/SoH diagnostics |
| Battery lifting table (1.5T) | Pack removal |
| Class-0 (1000V) gloves with leather over-glove | HV PPE |
| Insulated tool set (1000V VDE) | HV work |
| Insulation mats | Bay floor |
| Arc-flash hood & jacket | Major HV work |
| HV-rated dielectric boots | HV work |
| Thermal imaging camera | Hotspot detection |

### Diagnostics

- OEM software (Tesla Toolbox, Lucid LDS, BYD diagnostic, Hyundai GDS-EV, etc.).
- Multi-brand: Bosch ESI[tronic] EV, Launch X-431 PRO5 with EV add-on.
- CAN bus analyser for advanced cases.
- BMS data export saved to SLIS-GMS job file.

## 7. SLIS-GMS Workflow for EV Jobs

```
Booking -> EV-screen -> Bay assigned -> Tech certified? --no--> reassign
                                              |
                                              v
                              HV checklist -> Diagnostics -> Repair -> QA -> Release
```

New SLIS-GMS features:

- **EV flag** on customer-vehicle record (auto-detected from VIN database).
- **Bay-capability check** — booking is only allowed in EV-capable bays.
- **Technician certification check** — system prevents non-certified tech from being assigned EV job.
- **HV procedure checklist** — five-step de-energisation captured with timestamp and signature.
- **Battery health report** — auto-generated PDF appended to invoice for SoH and warranty.
- **Charge-session tracking** — kWh consumed during service (billable or absorbed by warranty).
- **Risk-event flag** — any thermal/abnormal indicator escalates to senior tech.

## ASCII workflow

```
+--- Customer arrives ---+--- VIN scan (EV?) ---+--- Bay & tech check ---+
                                                          |
                                                          v
                              +--- HV Lockout (5-step) ---+
                              v
                       Diagnostics + Repair
                              |
                              v
                    Re-energise + Functional test
                              |
                              v
                     QA + Battery report + Release
```

## Use Cases

**Use Case A — Lucid Air service partnership.** SalisAuto's Riyadh Hub opens 2 EV bays meeting Lucid's authorised-service-partner criteria. Annual revenue from Lucid warranty work projected at SAR 4.2M; non-warranty service of out-of-warranty Lucid fleet adds SAR 1.8M.

**Use Case B — Corporate Tesla fleet contract.** A 60-vehicle Tesla Model Y corporate fleet selects SalisAuto for routine service. Contract requires battery-health report on each visit; our SLIS-GMS report becomes a differentiator.

**Use Case C — Thermal event drill.** Civil Defence joint exercise simulates thermal runaway. Workshop achieves evacuation in 90 seconds, suppression activation in 30 seconds, outdoor relocation in 7 minutes. AAR feeds revisions to the runbook.

## Related Topics

- `09_ev_charging_infrastructure.md` (customer-facing public charging)
- `01_ups_power_protection.md`
- `06_cctv_video_surveillance.md`
- `_TOPIC_HSE/HV electrical safety policy`
- `_TOPIC_PARTNERSHIPS/OEM authorisation programmes`

## Sources

- NFPA 70E — Electrical Safety in the Workplace
- NFPA 855 — Energy Storage Systems
- ISO 17409 — Electric vehicle conductive power transfer safety
- IEC 61851 — EV conductive charging system
- SASO IEC 61851 (Saudi standard adoption)
- OEM technical service bulletins (Tesla, Lucid, BYD, Hyundai)
- Saudi Civil Defence Code (Chapter on EV/battery fire)
- EVIQ deployment data and Vision 2030 EV targets

## Audiences

CTO, Operations Director, Workshop Managers, HSE Officer, EV-certified Technicians, HR (training), Finance (capex), Insurance Broker, Civil Defence Liaison, OEM Partner Managers, SLIS-GMS Product (workflow & data model).
