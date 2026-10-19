# Theme 13.W2.3 — Server Room Design

## Executive Summary

This document is the canonical design standard for SalisAuto / SLIS-GMS on-premise server rooms in the Kingdom of Saudi Arabia. It defines room size and siting, cooling (CRAC/CRAH and ductless splits with redundancy), fire detection and clean-agent suppression (Novec 1230, FM-200, inert gases), raised access flooring, rack standards, electrical infrastructure, access control, environmental monitoring, and the operating procedures that keep the room safe and the equipment alive. It also surveys the Saudi data-centre hosting alternatives — STC center3, Mobily-Bayanat, Salam DC, Sahara Net, AWS me-central-1 (Bahrain), Oracle Cloud Riyadh, Microsoft Azure Saudi Arabia (Jeddah / Riyadh / Dammam) — and gives the decision framework for "build on-premise vs colocate vs cloud" with PDPL-driven residency implications.

## Table of Contents

1. The "Do You Need an On-Premise Server Room?" Decision
2. Room Siting & Construction Standard
3. Cooling Design
4. Fire Detection & Suppression
5. Raised Floor, Racks & Electrical
6. Access Control, Monitoring & Operating Procedures
7. KSA Data-Centre Hosting Alternatives
8. Use Cases
9. Related Topics
10. Sources
11. Audiences

---

## 1. The "Do You Need an On-Premise Server Room?" Decision

### 1.1 The three deployment models

SalisAuto / SLIS-GMS can be deployed in any of three models:

| Model | Description | Best for |
|-------|-------------|----------|
| **SalisAuto SaaS (cloud)** | The platform runs on the SalisAuto cloud (currently AWS me-central-1 + Azure SA-Central) and the site needs only network and endpoint infrastructure | Most customers, especially single-site and small-multi-site |
| **Colocation** | Customer owns the servers but rents rack space and cross-connect in a KSA Tier III data centre (e.g., STC center3) | Mid-sized customers with strong IT teams and existing colocation strategy |
| **On-premise** | Customer hosts the platform in a server room at the dealership or HQ | Customers with regulatory, latency, or autonomy requirements that demand on-site presence |

### 1.2 The PDPL & data residency input

Saudi's Personal Data Protection Law (PDPL) does not mandate on-premise hosting, but it requires that personal data of KSA residents be processed within the Kingdom (or in an "Adequate Protection" jurisdiction approved by the SDAIA). The SalisAuto SaaS deployment uses the AWS me-central-1 (Bahrain) and Azure Saudi Arabia (Jeddah / Riyadh / Dammam) regions, both within Adequate-Protection scope. On-premise removes any PDPL residency question entirely but adds significant CapEx and ongoing OpEx.

### 1.3 When the on-premise model wins

The on-premise decision is right when one or more applies:

- The site is remote with poor internet (less than 100 Mbps reliable, or with frequent outages)
- The customer's regulator (specific OEM compliance regimes, sovereign-cloud contracts) demands on-premise
- The customer is large enough (50+ bays, 200+ users, fleet sizes >5,000 vehicles) that the CapEx is justified by per-user cost
- The customer has an existing IT team with server-room operational experience

For roughly 70-80% of SalisAuto customers, SaaS is the right answer. This document describes the design standard for those that need on-premise.

### 1.4 The hybrid pattern

A common pattern: the operational system is SaaS, but a small on-premise "edge" server runs the local IoT gateway, the bay-floor MQTT broker, the receipt-printer cache, and a read-only copy of the customer-and-vehicle data for offline operation during internet outages. This needs a server closet, not a server room — a single 12U wall-mount rack in a cool, lockable cupboard.

---

## 2. Room Siting & Construction Standard

### 2.1 Siting rules

The server room location must satisfy:

- **Not under, adjacent to or above any water-bearing area** — kitchen, washroom, refrigeration, water tank
- **Not adjacent to a high-vibration source** — workshop hoist column, generator room, compressor pad
- **Not on an exterior wall facing west or south** unless that wall has a thermal barrier (server-room walls are insulated to thermal-bridge-free standard)
- **Above ground-flood line** — preferably on the first floor or higher; if on ground, at least 200 mm above grade
- **Reachable by the service lift if multi-storey** — server-equipment delivery routes
- **Within 90 m horizontal reach of the furthest workstation** — preserves the 100 m channel limit (see `02_structured_cabling.md`)

### 2.2 Room sizing

| Site profile | Server room | Notes |
|--------------|-------------|-------|
| Edge closet (SaaS + edge server) | 1.5 m × 1.5 m × 2.4 m | 12U wall-mount rack only |
| Single small dealership on-prem | 4 m × 3 m × 2.7 m | Single 42U rack + UPS + CRAC |
| Multi-site dealer-group HQ | 6 m × 5 m × 3.0 m | 2-3x 42U racks, dual CRAC, dedicated UPS room adjacent |
| Fleet operator regional ops | 10 m × 8 m × 3.0 m | 6-10x 42U racks, N+1 CRAC, dedicated electrical room |

### 2.3 Wall, floor, ceiling construction

- **Walls**: blockwork (200 mm minimum) or steel-stud + double-board (2x 15 mm fire-rated plasterboard each side) with 100 mm mineral-wool insulation. Fire-resistance rating ≥ 2 hours.
- **Floor**: structural slab capable of supporting 12 kN/m² (typical rack with full UPS load = 9-11 kN/m² distributed)
- **Ceiling**: solid (no false ceiling above the server room); fire-resistance ≥ 2 hours
- **Door**: steel, lockable, EI-90 fire-rated, with overhead door-closer and panic bar inside
- **Vapour barrier**: continuous on the warm side, preventing humid air migration into the cooled room
- **Penetrations**: every cable / pipe penetration fire-stopped with intumescent collar or pillow (Hilti CP series)

### 2.4 No water in the room

- No domestic water pipes routed through or above the room
- No HVAC condensate drain routed through
- No sprinkler heads inside (the room uses clean-agent suppression — see Section 4)
- Outside-air ducts (for CRAC compressor relief) routed to exterior wall, not through wet zones

### 2.5 Lighting

- LED panels at 500 lux floor-level (sufficient for technicians to read serial numbers and DIP-switch positions)
- Emergency lighting (3-hour battery) at 200 lux
- Switched at the door; lighting tied to access-control so unauthorised entry is logged

---

## 3. Cooling Design

### 3.1 Heat load calculation

The total cooling load = IT load + lighting + people + envelope. For a single-rack room:

| Heat source | Heat load |
|-------------|-----------|
| Rack IT load (3 kW typical) | 10,236 BTU/h |
| Lighting (2x 30W LED) | 205 BTU/h |
| 1 occupant (average, occasional) | 400 BTU/h |
| Envelope (walls, door) | 1,000-1,500 BTU/h |
| **Total** | **~12,000 BTU/h = 1 ton** |

A single 1.5-ton CRAC or split unit comfortably covers this, with the 50% headroom needed for the N+1 design.

### 3.2 The N+1 redundancy rule

The SalisAuto standard requires N+1 cooling — at least one redundant unit beyond what is sized for the load. For a 1-ton load, this means two 1-ton units (one runs, one is standby and rotates weekly). For a 5-ton load (multi-rack room), three 2.5-ton units (two run, one standby). Both units must be able to start independently and cool the room alone.

### 3.3 Cooling unit options

| Type | Description | KSA SAR ex-VAT | Best for |
|------|-------------|----------------|----------|
| **Ductless mini-split (DX)** | Daikin / LG / Mitsubishi inverter split, indoor + outdoor units, refrigerant lines | 4,500-12,000 per 1-ton unit | Edge closets, single-rack rooms |
| **Precision CRAC (Liebert Mini-Mate)** | Liebert Mini-Mate2 ceiling-mount precision air conditioner, sensible-only, humidity control | 35,000-55,000 | Single-rack to 3-rack rooms |
| **In-row CRAC (Liebert CRV)** | Liebert CRV row-based cooling, mounted between racks | 65,000-120,000 | Multi-rack rooms 6+ |
| **Perimeter CRAC (Liebert PCW)** | Liebert PCW perimeter chilled-water CRAC | 110,000-180,000 | Large multi-rack rooms with chilled water plant |

### 3.4 Set-points

- Cold-aisle temperature: 22°C ± 2°C (ASHRAE Class A1 recommended)
- Return-air temperature: 27-32°C
- Relative humidity: 45-55%
- Dew point: 5.5°C - 15°C

The set-point is intentionally not "as cold as possible". Running too cold wastes electricity, induces condensation risk in the KSA summer humidity, and provides no benefit to equipment life.

### 3.5 Hot-aisle / cold-aisle layout

Even for a single rack, the room layout uses the hot-aisle/cold-aisle principle:

```
        Door (with mantrap if access-controlled)
                       |
        +--------------v--------------+
        |                             |
        |   Cold aisle  Rack  Hot aisle |
        |   (Inlet)     (3 kW) (Outlet)|
        |     CRAC      ====           |
        |     inlet     ====           |
        |     +-----+   ====   +-----+ |
        |     |     |   ====   |     | |
        |     |CRAC1|   ====   |CRAC2| |
        |     | 1.5T|   ====   | 1.5T| |
        |     +-----+   ====   +-----+ |
        |                             |
        +-----------------------------+
```

In a single-rack room, the CRACs blow into the cold aisle (the front of the rack), the rack draws air through, and the hot air exhausts behind the rack where the CRAC return ducts collect it.

### 3.6 Free-cooling and KSA reality

KSA's outdoor temperatures rarely drop below 18°C for sustained periods; free-cooling (air-side or water-side economisers) is not a practical retrofit option in most regions. Northern Tabuk and some elevations in Asir / Hail see winter conditions where free-cooling is feasible 3-4 months/year, but the additional capex on the air-side economiser typically does not pay back. The standard is DX cooling year-round.

### 3.7 Condensate management

Each CRAC produces condensate during dehumidification. Standards:

- Gravity-drain to a dedicated floor drain (not into the building sewer without trap)
- Condensate-pump backup (Aspen Mini Aqua) with overflow alarm wired to BMS
- Drip-trays under all units with leak-detection cable (Liebert LIQHD)

---

## 4. Fire Detection & Suppression

### 4.1 Two-stage detection

The server room uses two-stage detection:

- **Early-warning VESDA aspirating smoke detector** — Xtralis VESDA-E VEU-A10. Air samples are drawn continuously from the room and analysed for smoke particles at sensitivities 100-1000x finer than standard point detectors. Provides 5-30 minute warning before flaming combustion.
- **Conventional point smoke detectors** — twin photoelectric + heat detector at ceiling and at sub-floor (if raised floor present). Cross-zoned for confirmed alarm.

### 4.2 Suppression — clean agent

Water-based sprinklers are NOT used in server rooms. The standard is clean-agent gaseous suppression:

| Agent | Trade name | Pros | Cons | KSA SAR per cubic metre protected |
|-------|------------|------|------|-----------------------------------|
| HFC-227ea | FM-200 | Mature, widely supported | High GWP (3,220); being phased out in Europe | 380-450 |
| FK-5-1-12 (Novec 1230) | Novec 1230 / Sapphire | Low GWP (~1), atmospheric lifetime 5 days | More expensive | 520-680 |
| IG-541 / IG-55 | Inergen / Argonite | Inert gas, sustainable | Higher cylinder volume needed | 480-620 |

The SalisAuto standard recommends Novec 1230 for new builds (it has the longest regulatory runway) and accepts FM-200 for renovations.

### 4.3 Suppression system design

- Cylinder bank sized to discharge agent to the design concentration (Novec 1230 = 4.2-5.5% by volume) within 10 seconds
- Cylinders located outside the protected room (in a dedicated cylinder cabinet)
- Discharge nozzles ceiling-mounted, sized for room volume per manufacturer's design software
- Pre-discharge horn/strobe with 30-second delay (people evacuate)
- Room pressure relief vent (Tecnoventa or equivalent) sized to prevent over-pressurisation during discharge
- Door sealing (drop-seals at bottom, smoke gaskets at sides/top) to maintain agent concentration for the required 10-minute hold time

### 4.4 Integration with detection

- Single VESDA "Action" alarm or single point-detector alarm = audible pre-alarm in room and to BMS
- Two-zone confirmed alarm (any two of VESDA / ceiling detector / sub-floor detector) = countdown to discharge, mass notification, fire-brigade dispatch
- Abort station inside room (mushroom-button) to abort discharge during the 30-second countdown
- Manual release pull-station at the door

### 4.5 KSA fire-code compliance

- Saudi Building Code SBC 801 Fire Code references NFPA 2001 (clean-agent) and NFPA 76 (telecommunications facility fire protection)
- Civil Defence (المديرية العامة للدفاع المدني) approval required for any system >5 kg of agent
- Annual inspection and certification required, performed by a Civil Defence-licensed inspector
- Cylinder hydrostatic testing every 5 years

### 4.6 The cost of fire protection

| Room size | Detection | Suppression | Total CapEx |
|-----------|-----------|-------------|-------------|
| 12 m³ edge closet | VESDA-Light + point detectors SAR 18,000 | Novec 1230 60kg cylinder + nozzles + control panel SAR 28,000 | 46,000 |
| 30 m³ single-rack room | VESDA-Compact + point detectors SAR 38,000 | Novec 1230 150kg SAR 65,000 | 103,000 |
| 80 m³ multi-rack room | VESDA-E VEU SAR 58,000 | Novec 1230 380kg SAR 145,000 | 203,000 |

Annual maintenance ~12-18% of CapEx.

---

## 5. Raised Floor, Racks & Electrical

### 5.1 Raised access flooring — required or optional?

Raised flooring is **optional** for single-rack rooms and **mandatory** for rooms with 3+ racks or in-row cooling. The function:

- Routes cooling air from CRAC to rack inlets
- Routes data cables from rack to MDF tile cut-outs
- Routes power feeds from PDUs to racks
- Provides a service space for adds/moves/changes

### 5.2 Raised-floor spec

- Height: 450-600 mm finished floor-to-slab
- Tile size: 600 mm × 600 mm
- Tile load rating: ≥ 1250 kg/m² point load
- Manufacturer: ASM International / Lindner / Tate Access Floors
- Pedestal: galvanised steel, bonded to slab
- Stringers: bonded grid for additional stability under racks
- Grounding: each pedestal bonded to a grid; grid bonded to building MET
- Perforated tiles for cold-aisle: 25% open area minimum, configurable dampers

### 5.3 Rack standard (from `02_structured_cabling.md`)

Recapped: 42U × 800 × 1000 mm rack, Schneider NetShelter or Vertiv VR3107, perforated front/rear doors, vertical 0U PDUs both sides, cable management.

### 5.4 Electrical infrastructure

- **Dedicated panelboard** for server-room loads — not shared with general lighting/HVAC
- **Dual-feed** where possible — A-side from grid, B-side from grid via separate feeder or from UPS-genset bus
- **UPS** — see `01_ups_power_protection.md`. Multi-rack rooms get a dedicated UPS room adjacent.
- **PDU** — APC AP8853 or Vertiv Geist VP4G20, switched + metered per outlet, SNMP-monitored
- **Earthing** — single-point grounding bus bar, with bonds to: rack chassis, raised-floor grid, cable trays, equipment rack screws, conduit, lightning protection system

### 5.5 Cable management

- Power cables (feeders to PDUs) under the raised floor in dedicated tray
- Data cables (intra-rack and rack-to-MDF) in overhead Cable-Cofil tray and through floor cut-outs
- Never combine power and data in the same sub-floor channel
- All sub-floor cabling on dedicated tray, not lying on the slab

---

## 6. Access Control, Monitoring & Operating Procedures

### 6.1 Access control

- Card + PIN at the door (HID Signo or iCLASS reader with keypad)
- Anti-passback configured (one in must be followed by one out)
- Door-position sensor (DPS) with held-open alarm at 30 seconds
- Mantrap (interlocked double-door) for higher-security rooms; small rooms can use the single secure door with logging
- All entries logged to the access-control system; retention 90 days minimum
- Quarterly review of access list — every cardholder revalidated by the room owner

### 6.2 Environmental monitoring

Each room has an environmental monitoring appliance — typically a Vertiv Geist Watchdog 100 or APC NetBotz 250 — measuring:

- Cold-aisle temperature (multiple sensors at top, middle, bottom of rack inlet)
- Hot-aisle / return temperature
- Relative humidity
- Sub-floor leak (resistance-cable around the room perimeter and under cold-aisle tiles)
- Door position (corroborated with access-control event)
- Smoke detector status (relay from suppression panel)
- UPS status (SNMP polling)
- CRAC status (SNMP / Modbus polling)

Thresholds and alerting follow the standard incident playbook:

| Metric | Warning | Critical |
|--------|---------|----------|
| Cold-aisle temp | > 26°C for 5 min | > 30°C for 1 min |
| RH | > 70% or < 30% for 5 min | > 80% or < 20% |
| Sub-floor leak | Any detection | Sustained > 30 s |
| Door held open | > 5 min | > 15 min |
| CRAC unit fault | Single unit | Both units |

### 6.3 Operating procedures

Each server room has a posted procedure binder including:

- Site contact information (key holder, on-call IT, facilities manager)
- Emergency procedure (fire, water, power loss, security breach)
- Adds/Moves/Changes procedure (with change-record template)
- Daily walk-through checklist (visual inspection, log review, leak check)
- Quarterly inspection checklist (filter changes, battery test, suppression-system check)
- Annual recertification (Civil Defence suppression inspection, fire-evacuation drill)

### 6.4 The "no food, no drink, no cardboard" rules

- No food or drink in the room (combustible material control, spill risk)
- No cardboard boxes left in the room (combustion load, dust)
- No unboxing in the room (do unboxing in a staging area, bring equipment in clean)
- No work alone in the room overnight (buddy system for any after-hours work)

---

## 7. KSA Data-Centre Hosting Alternatives

### 7.1 The colocation alternative

Customers needing on-premise control without the room CapEx can colocate at a KSA Tier-III data centre. Key options:

| DC operator | Site(s) | Tier | KSA SAR per 42U rack/month (typical 5 kW) | Strengths |
|-------------|---------|------|--------------------------------------------|-----------|
| STC center3 | Riyadh, Jeddah, Dammam (multi-site) | III/IV | 12,000-18,000 | Largest, carrier-neutral, government-aligned |
| Mobily-Bayanat | Riyadh, Jeddah | III | 10,000-15,000 | Lower cost, decent connectivity |
| Salam DC | Riyadh | III | 11,000-16,000 | Strong enterprise customer base |
| Sahara Net DC | Riyadh, Jeddah | II/III | 8,000-12,000 | Budget option, SMB focus |

### 7.2 The hyperscale cloud alternative

The PDPL-compliant hyperscale options in KSA / GCC:

| Cloud | Region | KSA in-region? | Major services available |
|-------|--------|----------------|--------------------------|
| AWS | me-central-1 (UAE) + me-south-1 (Bahrain) | Edge (UAE, Bahrain) | Full EC2/S3/RDS/EKS |
| AWS | KSA region (announced) | Coming | TBD |
| Microsoft Azure | Saudi Arabia (Riyadh) — launched 2025 | Yes (KSA in-region) | Full Azure services |
| Oracle Cloud | Jeddah, Riyadh | Yes | OCI, Fusion Apps |
| Google Cloud | Dammam | Yes (launched 2024) | Compute, Storage, BigQuery |
| Huawei Cloud | Riyadh | Yes | Compute, Storage |

### 7.3 Build-vs-colocate-vs-cloud decision matrix

| Factor | On-premise | Colocation | Cloud |
|--------|------------|------------|-------|
| Up-front CapEx | High (SAR 200k-1.5M) | Moderate (SAR 80-200k for IT only) | Low (SAR 0-30k for setup) |
| Monthly OpEx | Low (power, maintenance) | Moderate (SAR 12-18k/rack/mo) | Variable (SAR 8-50k/mo) |
| Scalability | Slow (build out) | Moderate (add racks) | Fast (provision in minutes) |
| Regulatory control | Total | High | Depends on region |
| Operational complexity | Highest (your team runs everything) | High (you run servers, DC runs facility) | Lowest (cloud runs all) |
| KSA PDPL compliance | Inherent | Inherent | Region-dependent |
| Best for | Large + special regulatory | Mid-size with IT team | Most customers |

### 7.4 The SalisAuto recommendation by customer profile

- **Single dealership (< 50 users)** — SalisAuto SaaS cloud, edge closet on-site for IoT and offline ride-through
- **Multi-site dealer group (50-500 users)** — SalisAuto SaaS cloud, with optional fail-over edge servers per site
- **Fleet operator (500+ users)** — Colocation at STC center3 Riyadh, with the SalisAuto stack deployed on customer-owned hardware managed by SalisAuto Managed Services
- **Strategic / sovereign customer** — Built on-premise to this specification, with SalisAuto Managed Services for ongoing operations

---

## 8. Use Cases

### 8.1 Use Case — Single-rack server room build, Riyadh

A multi-brand dealer group commissioned a single-rack server room in their Riyadh HQ in March 2026: 4m × 3m × 2.7m, dual 1.5-ton Liebert Mini-Mate2, Novec 1230 suppression (150 kg), VESDA aspirating, Eaton 9PX 3000i + EBM, 42U Vertiv VR3107 rack. CapEx: SAR 285,000 (room build SAR 95k + cooling SAR 75k + suppression SAR 103k + rack + UPS SAR 12k). The room was certified by Civil Defence in week 8 and went live in week 12.

### 8.2 Use Case — Edge closet pattern for SaaS customer

A 12-bay Toyota dealership in Tabuk operating SalisAuto SaaS specified an edge closet for IoT gateway and read-only replica of customer data: 1.8m × 1.8m × 2.4m partitioned cupboard in the manager's office, 12U wall-mount rack, single Daikin 1.5-ton split, point-detector smoke alarm, Eaton 5SC 1500i UPS, no suppression. CapEx: SAR 18,500. Risk-accepted absence of clean-agent (the contained equipment value is < SAR 40k).

### 8.3 Use Case — Colocation at STC center3

A fleet operator with 8,000 vehicles colocated their fleet platform at STC center3 Riyadh in 2024: 2 racks at 5 kW each, dual fibre cross-connects to STC Business and Mobily for redundant internet, dual cross-connects to AWS Direct Connect for hybrid-cloud burst. Monthly OpEx SAR 32,000 (racks + power + cross-connects). This replaced an aging on-premise room that was costing them SAR 18,000/month in maintenance + frequent partial outages.

### 8.4 Use Case — Suppression system save

A SalisAuto multi-site customer's Riyadh server room had a UPS battery thermal-runaway incident in 2025. The VESDA aspirating system detected the precursor smoke 8 minutes before flaming combustion. The on-call IT lead remotely shut down the UPS via SNMP, isolated the battery cabinet, and the suppression system never discharged. Estimated avoided incident cost: SAR 280,000 (UPS replacement + downtime + rack remediation). The VESDA paid for itself on a single event.

---

## 9. Related Topics

- `01_ups_power_protection.md` — UPS and genset infrastructure for the room
- `02_structured_cabling.md` — MDF cabling that terminates in the rack
- `04_asset_tagging_lifecycle.md` — rack-level asset tracking
- `_TOPIC_FULL/12_compliance_and_regulations.md` — PDPL data residency
- `_TOPIC_FULL/13_hardware_infrastructure.md` — hardware playbook
- `_ORGANIZED/operations/installation_and_runbook.md` — installation procedures

---

## 10. Sources

- ASHRAE TC 9.9 Thermal Guidelines for Data Processing Environments, 5th edition (ASHRAE, 2021)
- TIA-942-B Telecommunications Infrastructure Standard for Data Centers (TIA, 2017)
- Uptime Institute Tier Standard: Topology (Uptime Institute, 2023)
- NFPA 75 Standard for the Fire Protection of Information Technology Equipment (NFPA, 2024)
- NFPA 76 Standard for the Fire Protection of Telecommunications Facilities (NFPA, 2024)
- NFPA 2001 Standard on Clean Agent Fire Extinguishing Systems (NFPA, 2024)
- Saudi Building Code SBC 801 Fire Code (SBCNC, 2018)
- Saudi Building Code SBC 401 Electrical Code (SBCNC, 2018)
- Vertiv Liebert Mini-Mate2 product sheet (Vertiv, 2024)
- Xtralis VESDA-E VEU product manual (Xtralis / Honeywell, 2024)
- 3M Novec 1230 Fire Protection Fluid technical data sheet (3M, 2024)
- STC center3 Service Description (STC, 2024)
- Microsoft Azure Saudi Arabia region announcement (Microsoft, 2025)
- Saudi PDPL Implementing Regulations (SDAIA, 2023)

---

## 11. Audiences

- **SalisAuto Architect** — designs the deployment model with the customer
- **Customer IT Lead** — operates the room
- **Implementation Partner** — builds the room and the rack
- **MEP Engineer** — designs the cooling, electrical, fire systems
- **Civil Defence Inspector** — certifies the suppression system
- **Procurement Lead** — buys to the spec
- **Facilities Manager** — runs the daily walk-through and maintenance
- **CFO / IT Director** — decides on-premise vs colocation vs cloud
- **Sustainability Officer** — tracks energy use and refrigerant inventory
