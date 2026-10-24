# HVAC and Workshop Climate Control in Saudi Arabia (45°C+ Summers)

## Executive Summary

A SalisAuto workshop in Riyadh, Jeddah or Dammam fights ambient summer peaks of 45-48°C dry bulb, 22-28°C wet bulb on the coast, plus solar gain on a metal-clad shed, internal heat from compressors and lifts, vehicle exhaust, lighting, and customer foot traffic. Without intentional climate engineering, workshop interior temperatures hit 38-42°C — technician productivity falls 25%, error rates double, customer dwell-time shortens, electronics overheat, and KSA labour-law rest periods kick in. This document specifies the SalisAuto workshop HVAC standard: load calculation, cooling strategy (split versus chiller versus evaporative versus hybrid), zoning (customer areas, advisor desks, bays, server room), filtration (for KSA dust events), controls, redundancy, and operational SOPs.

## Table of Contents

1. The KSA Climate Challenge
2. Heat-Load Analysis for a SalisAuto Workshop
3. Cooling System Selection
4. Zoning, Air Distribution and Filtration
5. Controls, Setpoints and Energy
6. Maintenance, Reliability and Worker Safety
7. Use Cases, Related Topics, Sources, Audiences

---

## 1. The KSA Climate Challenge

KSA's climate is not uniform. The Salis network plans differently for the three principal climates:

| Region | Summer peak | Wet bulb | Dust frequency | Dominant cooling load |
|---|---|---|---|---|
| Riyadh (Najd) | 47°C dry | 18°C | High | Sensible (dry heat) |
| Jeddah (Hejaz coast) | 42°C dry | 28°C | Moderate | Latent (humidity) |
| Dammam (Eastern) | 46°C dry | 27°C | High | Combined sensible + latent |
| Abha (Asir highlands) | 35°C dry | 18°C | Low | Light cooling |

The implication: a Riyadh workshop can sometimes use evaporative cooling effectively; a Jeddah workshop cannot (high wet bulb destroys evaporative effectiveness); Dammam needs robust DX or chilled water with desiccant assistance. A single national HVAC design is **wrong**; SalisAuto uses three regional design templates.

The 2025 update of Saudi Building Code (SBC-501) tightens building envelope and HVAC efficiency requirements. The SalisAuto standard meets SBC-501 with margin.

## 2. Heat-Load Analysis for a SalisAuto Workshop

A typical 6-bay workshop has the following load profile (Riyadh, August, design day):

| Load source | Sensible (kW) | Latent (kW) |
|---|---|---|
| Roof solar gain (uninsulated metal) | 38 | - |
| Walls (block, partially shaded) | 14 | - |
| Glazing (south reception) | 8 | - |
| Compressor heat | 9 | - |
| Lighting | 4 | - |
| Vehicles (engine heat after road) | 6 | - |
| Technicians (12 persons) | 2 | 1.5 |
| Customers (5 average) | 1 | 0.8 |
| Infiltration (door cycling) | 12 | 4 |
| **Total** | **94 kW** | **6.3 kW** |

At 0.8 diversity factor, design cooling load ~80 kW (≈23 RT). Design capacity with 1.15 safety: ~92 kW (≈26 RT).

The single largest opportunity is roof insulation. An insulated, reflective roof drops the solar gain from 38 kW to ~10 kW — knocking 30% off the design load. SalisAuto's new builds insulate to a U-value ≤ 0.32 W/m²K and use cool-roof coatings (SRI ≥ 80).

```
   [Solar gain] -> [Cool roof, U<0.32]
   [Glazing]    -> [Low-e DGU, SHGC<0.25, shade]
   [Compressor] -> [Vented to exterior]
   [Infiltration]-> [Air curtain, fast doors]
```

## 3. Cooling System Selection

### Customer areas (reception, advisor, waiting, café)

- VRF (Variable Refrigerant Flow) system with ceiling cassettes.
- Setpoint 23°C, RH 50%.
- Filtration MERV 13 + activated carbon (KSA dust + traffic exhaust at door).

### Workshop bays

Choice depends on region and use:

- **Riyadh (dry):** large-area evaporative coolers with axial roof fans + radiant cooled cooling stations near task points. Setpoint 28°C (achievable cost-effectively).
- **Jeddah / Dammam (humid):** DX air-handling units with ducted distribution + ceiling fans. Setpoint 27°C.
- **Hybrid (most builds):** evaporative pre-cooling + DX trim. Reduces DX runtime ~30%.

The workshop bay is **not** conditioned to office temperatures (23°C). The economics do not support it; the doors open too often. The target is "tolerable productive" — 27-29°C with high air movement.

### Server room

Dedicated split, redundant N+1, 22°C ±1, RH 50%. See `03_server_room_design.md`.

### Inspection / paint bay

Dedicated AHU with filtered, slightly positive-pressure air, 24°C, RH 55%. Carbon filtration for solvent capture.

### EV charge bay

Cooled to 28°C, with ventilation interlock — battery thermal events demand high-rate ventilation. See `15_ev_charge_bay_workshop.md`.

## 4. Zoning, Air Distribution and Filtration

### Zoning

Zones are defined by use, occupancy schedule and setpoint:

| Zone | Setpoint | Schedule | Filtration |
|---|---|---|---|
| Reception / waiting | 23°C | Customer hours | MERV 13 + carbon |
| Advisor office | 23°C | Business hours | MERV 13 |
| Workshop bay | 27-29°C | Shift hours | MERV 10 (pleated, washable preferred) |
| Inspection bay | 24°C | On demand | MERV 13 + HEPA option |
| Server room | 22°C | 24/7 | MERV 13 |
| Paint mix room | 22°C | On demand | MERV 13 + carbon |

### Air distribution

- Customer areas: ducted, ceiling cassettes, displacement returns.
- Workshop: high-volume low-speed (HVLS) ceiling fans + DX/evap. HVLS at 5-6m mounting, 7m blade. One fan covers ~225 m².
- Doors: high-speed roll-up doors + air curtain on customer entrance.

### Dust and KSA

KSA dust events ("haboob" — هبوب) put PM10 levels >2000 µg/m³ for 12-48 hours. Workshop strategy:

- Pre-filters MERV 8 washable, monthly cleaning during dust season.
- Door discipline (close when not driving in/out).
- Daily floor sweep (mechanical sweeper).
- Server room: positive pressure + intake on lee side.

## 5. Controls, Setpoints and Energy

### BMS

A Building Management System integrates HVAC, lighting, EMS and access control. Niagara N4 or Schneider EcoStruxure are typical. The BMS communicates to SLIS-GMS Facility module via BACnet/IP — SalisAuto operations see workshop conditions on a national dashboard.

### Setpoints and night setback

- Customer area daytime: 23°C, RH ≤ 55%.
- Workshop daytime: 27-29°C.
- Night (closed): 32°C deadband + dehumidification (Jeddah) to preserve fabric, electronics and inventory.

### Demand control ventilation

CO₂ sensors in reception and waiting modulate fresh-air intake. Outside dust events, full DCV; during dust events, switch to recirculation with elevated indoor filtration.

### Energy and SEEC

- Chiller / VRF COP ≥ 3.5 (SEEC Tier-A).
- Variable-speed compressors and fans mandatory.
- Heat recovery on AHU where economically justified.
- Solar PV (see `08_solar_pv_for_ksa_garages.md`) can offset cooling load during peak hours — they coincide.

```
  Solar generation                   Cooling load
        ___                             ___
       /   \                           /   \
  ----/     \-----------         ----/     \----
   6am  12pm  6pm                 6am  12pm  6pm

   PEAK COINCIDENCE -> excellent self-consumption
```

## 6. Maintenance, Reliability and Worker Safety

### Maintenance

- Coils cleaned quarterly (heavy dust environment).
- Filters changed monthly (pre-filter), quarterly (final).
- Compressor service annual.
- Cooling tower (if any) cleaned monthly with Legionella monitoring.
- Refrigerant leak check semi-annual.

### Reliability

- Customer area: N+1 redundancy on cassettes (lose one, others compensate).
- Server room: full N+1, automatic transfer.
- Workshop: single-system tolerance acceptable; spare units in inventory.

### Worker safety in heat

KSA Ministry of Human Resources mandates midday-work prohibition June 15 - September 15 between 12:00 and 15:00 for outdoor work. The workshop is indoor but exposure varies — open doors, EV bays, wash bays carry outdoor exposure. SalisAuto policy:

- WBGT (Wet-Bulb Globe Temperature) sensors at each bay zone.
- When WBGT > 30°C, mandatory 10-minute rest every 50 minutes.
- When WBGT > 33°C, work stops or shifts indoors only.
- Cool drinking water within 15m of every working position (SBC 801 + MoHR).

### Acclimatisation

New technicians (especially expatriate hires arriving from cooler climates) are gradually loaded over 7-14 days. The HR module in SLIS-GMS tracks "first 30 days" and supervisors are alerted to monitor.

## 7. Use Cases, Related Topics, Sources, Audiences

### Use cases

**Use case 1 — Riyadh hub commissioning.** A new 12-bay hub in Dirab uses the Riyadh template: evaporative + DX trim + insulated roof + HVLS fans. Design cooling load 110 kW, installed 130 kW. August commissioning measured bay-floor temperature 28.5°C at peak (outside 46°C). Technician productivity index runs at 0.96 versus our 0.92 winter benchmark — i.e. summer is not the productivity penalty it used to be.

**Use case 2 — Jeddah humid summer.** Jeddah Marina workshop's evaporative-only experiment failed (RH inside hit 80%). Retrofit to DX with desiccant pre-treatment dropped indoor RH to 55% and indoor temp to 27°C. Customer NPS in waiting area rose 11 points in the next quarter.

**Use case 3 — National dashboard alert.** SLIS-GMS Facility dashboard flags a Dammam workshop running 31°C at 14:00. The hub manager investigates: a roof-mounted AHU has a refrigerant leak. Maintenance dispatched same-day; downtime 6 hours instead of the previous "discovered next morning" pattern, which would have lost a full day.

### Related topics

- `01_ups_power_protection.md` — Cooling for server room.
- `03_server_room_design.md` — Dedicated server room cooling.
- `08_solar_pv_for_ksa_garages.md` — PV offsets cooling load.
- `18_workshop_lighting_design.md` — LED lighting reduces heat load.
- `15_ev_charge_bay_workshop.md` — EV bay ventilation interlock.

### Sources

- Saudi Building Code SBC-501:2018 (Energy Conservation).
- Saudi Energy Efficiency Center (SEEC) Tier ratings.
- ASHRAE 90.1-2022 (Energy Standard).
- KSA Ministry of Human Resources Decision 32004 (midday-work).
- ISO 7243 (WBGT measurement).
- SalisAuto Facility Standards v2.1.

### Audiences

- Facility & MEP directors
- Workshop managers
- HR (heat safety)
- Sustainability and ESG
- Procurement (HVAC vendors)
