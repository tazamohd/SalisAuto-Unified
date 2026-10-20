# Battery Room Safety — EV & Battery Shop Standard

## Executive Summary

As SalisAuto ramps EV service to ~25% of branch mix by 2028, lithium-ion battery handling becomes the single largest new safety risk. A thermal runaway event in an enclosed bay can release toxic gases (HF, CO, electrolyte vapor), spread to adjacent vehicles, and produce fires that water cannot extinguish. This document defines the SLIS-GMS battery room safety standard: dedicated battery storage and quarantine rooms, two-stage ventilation (10 ACH normal, 30 ACH emergency), gas detection (H2, CO, VOC), aerosol fire suppression rated for Li-ion, thermal cameras, isolation switchgear, PPE Class 0 gloves and arc-flash suits, and emergency response procedures aligned to Saudi Civil Defense Code 801.

## Table of Contents

1. Hazard Profile of Li-ion in Service
2. Battery Room Construction Standards
3. Ventilation, Detection, and Suppression
4. PPE and Personnel Training
5. Emergency Response Procedure
6. Operations and Audit Cycle
7. Use Cases
8. Related Topics, Sources, Audiences

## 1. Hazard Profile of Li-ion in Service

A 75 kWh EV traction pack stores ≈ 270 MJ — equivalent to about 6 kg of TNT. Failure modes include:

- **Mechanical damage** (crash, drop, puncture) → internal short → thermal runaway
- **Electrical abuse** (overcharge, over-discharge, external short)
- **Thermal abuse** (sustained > 60°C ambient, faulty thermal management)
- **Manufacturing defect** (rare but irreversible once initiated)

Once initiated, runaway propagates cell-to-cell, releases hydrogen fluoride (HF), carbon monoxide (CO), volatile organic vapors, and may reignite hours after apparent extinguishment. Water suppression is limited utility — better suited to cooling adjacent cells than extinguishing involved ones.

| Stage | Time | Temp | Action |
|-------|------|------|--------|
| Off-gassing | 0-5 min | 60-150°C | Evacuate, isolate, ventilate |
| Smoke / flame | 5-15 min | 150-400°C | Aerosol suppression, cool jackets |
| Full runaway | 15-60 min | 400-900°C | Defensive: cool surroundings |
| Re-ignition | hours-days | variable | Quarantine 48h post-event |

## 2. Battery Room Construction Standards

The battery room is a dedicated, fire-rated, ventilated enclosure separate from general service bays.

| Element | Specification |
|---------|---------------|
| Walls | 2-hour fire rating (REI 120), non-combustible |
| Floor | Concrete with 100mm bund, slope to containment sump |
| Door | EI 90 self-closing, panic bar, view window |
| Ceiling | 4.5m clear, non-combustible, smoke vents |
| Storage cells | Steel racks, 1.5m separation, max 4 packs per cell |
| Quarantine bay | Single-pack containment vault, sand bed option |
| External wall | Exterior breakaway panel for blast venting |
| Distance to nearest occupied area | 10m minimum |

Packs in transit/quarantine are stored at 30-60% State of Charge (SoC), not 100% — reduces stored energy and runaway severity.

## 3. Ventilation, Detection, and Suppression

```
+----------- BATTERY ROOM ENVELOPE --------+
|                                          |
|  [H2 sensor]    [CO/VOC sensor]          |
|                                          |
|  Pack Rack 1     Pack Rack 2             |
|                                          |
|  [Thermal cam]   [Aerosol nozzle]        |
|                                          |
|  Quarantine Vault (sand bed)             |
+------------------------------------------+
     |                |              |
     v                v              v
  Normal vent     Emergency vent  Drain to sump
  (10 ACH)        (30 ACH)        (bunded)
```

Detection:
- Hydrogen sensors at ceiling, 25% LEL alarm
- CO and VOC sensors at chest height
- Thermal IR cameras on each rack, alarm at +15°C/min ramp or absolute > 60°C
- Smoke detector at ceiling, photoelectric type

Suppression: condensed aerosol systems (Stat-X, FirePro, or Aerotrace) rated for Li-ion with EN 15276 certification. Avoid traditional clean-agent systems (FK-5-1-12) alone — useful for early flame knockdown but cannot stop runaway. Water mist with surfactant additive is acceptable for cooling adjacent packs.

## 4. PPE and Personnel Training

| PPE Item | Standard | When Required |
|----------|----------|---------------|
| Class 0 insulated gloves (1,000V) | IEC 60903 | Any HV pack handling |
| Arc-flash suit (Cat 2, 8 cal/cm²) | NFPA 70E | Disconnect / connect |
| Face shield + safety glasses | EN 166 | Pack handling |
| Insulated boots | ASTM F2413 | Any battery room work |
| Half-face respirator P3 + ABEK | EN 143 | Post-event entry |
| HF burn gel + calcium gluconate | First-aid | Stocked on-site |

Training: only technicians with Master-Level EV Certification (40-hour course + 8-hour HV awareness, renewed annually) may enter the battery room unaccompanied. Buddy system mandatory for any pack manipulation. All training logged in the LMS with auditable expiry dates.

## 5. Emergency Response Procedure

```
Detect off-gas / smoke / thermal alarm
        |
        v
EVACUATE 50m radius -- pull manual call point
        |
        v
ISOLATE HV via room main contactor (remote)
        |
        v
CONFIRM aerosol discharge OR trigger manually
        |
        v
NOTIFY Civil Defense (998) -- give pack chemistry & SoC
        |
        v
COOL adjacent packs from safe distance (water jets)
        |
        v
QUARANTINE event pack 48 hr in vault before disposal
```

Branch manager + HSE officer file an incident report within 24 hours; full root-cause analysis within 5 working days. Civil Defense post-incident inspection is mandatory before resuming operations.

## 6. Operations and Audit Cycle

| Task | Frequency | Owner |
|------|-----------|-------|
| Functional test of gas sensors | Monthly | HSE |
| Thermal camera calibration | Quarterly | Vendor |
| Aerosol system inspection | Semi-annual | Vendor + HSE |
| Evacuation drill | Quarterly | Branch manager |
| PPE inventory | Monthly | HSE |
| Training currency audit | Quarterly | HR + LMS |
| Insurance walk-through | Annual | Risk team |
| Civil Defense liaison meeting | Annual | Compliance |

## Use Cases

**UC-1 — Riyadh EV Hub Pilot.** First fully compliant battery room commissioned 2025-Q4. 14 quarantine events in first 9 months, zero escalations beyond off-gas stage. Validated detection set-points.

**UC-2 — Jeddah Pack Drop Incident.** Technician dropped 40 kg pack from waist-height during transfer. Mechanical inspection + thermal monitoring 24h in quarantine vault; no runaway; pack returned to OEM for forensics. Procedure tightened to require two-person lift and lifting trolley over 25 kg.

**UC-3 — Civil Defense Audit Pass.** Dammam EV Hub passed Civil Defense Code 801 audit on first attempt — used as reference site for the 2026 KSA battery shop networking event hosted by SalisAuto.

## Related Topics

- `theme_13_hardware_infrastructure/23_workshop_layout_planning.md`
- `theme_10_risk_management/14_high_voltage_incident_response.md`
- `theme_01_saudi_regulatory/civil_defense_801_battery.md`

## Sources

- Saudi Civil Defense Code 801 — High-Voltage Battery Storage
- NFPA 855 — Standard for Installation of Stationary Energy Storage Systems
- UL 9540A — Test for Evaluating Thermal Runaway Fire Propagation
- EN 15276 Condensed Aerosol Fire Extinguishing Systems
- SalisAuto Engineering Standard SLIS-GMS-ENG-024

## Audiences

EV Service Lead, HSE Officer, Branch Manager, Civil Defense Liaison, Insurance Risk Engineer, Master EV Technicians, Facilities Engineering.
