# Theme 13.W2.1 — UPS & Power Protection

## Executive Summary

This document is the canonical reference for sizing, selecting, deploying and maintaining Uninterruptible Power Supplies (UPS) and ancillary power-protection equipment across every SalisAuto / SLIS-GMS site in the Kingdom of Saudi Arabia. It addresses three deployment contexts — point-of-sale (POS) workstations, back-office and bay workstations, and the on-premise server / network room — and recommends specific APC, Eaton and Vertiv SKUs with KSA SAR pricing, autonomy runtimes, battery-replacement cadence and disposal procedure. It covers the KSA grid quality realities (sags, surges, frequency excursions, and the long-duration outages that follow summer demand peaks), the SEC tariff structure and how it influences UPS topology choice, and the maintenance contracts that keep the equipment alive past the 3-year battery wear-out point.

## Table of Contents

1. KSA Grid Quality & Why UPS Matter
2. UPS Topologies & Selection Criteria
3. POS Workstation UPS Sizing
4. Bay & Back-Office Workstation UPS Sizing
5. Server Room UPS Sizing
6. Vendor Matrix — APC, Eaton, Vertiv in KSA
7. Battery Lifecycle, Replacement Cadence & Disposal
8. Monitoring, SNMP & Power-Event Logging
9. Use Cases
10. Related Topics
11. Sources
12. Audiences

---

## 1. KSA Grid Quality & Why UPS Matter

### 1.1 The Saudi Electricity Company (SEC) grid in context

The KSA grid is, by regional standards, very reliable. Saudi Electricity Company (SEC) reports SAIDI (System Average Interruption Duration Index) in the 6-9 hours/year range nationally, with the Riyadh and Eastern Province networks at 3-5 hours/year. Compared with a typical European urban grid (~30-50 minutes/year) this is still an order of magnitude more outage, and a SalisAuto deployment must plan for it. Two failure modes dominate:

- **Summer peak-load brownouts** — July and August evenings between 18:00 and 23:00 see voltage sags of 8-15% on weaker feeders as air-conditioning load peaks. These sags reset PCs, drop POS sessions and corrupt receipt-printer jobs.
- **Sand-storm and dust-event outages** — The shamal winds and dust events triggering trips on overhead distribution lines cause clustered outages of 20 minutes to 4 hours. Riyadh's central business district saw three such events in May 2024.

### 1.2 The 230V / 50 Hz reality

KSA standard supply is 230V single-phase / 400V three-phase at 50 Hz. The single-phase tolerance per SEC's Distribution Code is ±6% (216-244V); the platform reality is wider — sites measured 198V on weak rural feeders and 252V on lightly-loaded near-substation circuits. UPS units must accept the full range without going to battery for trivial deviations (otherwise the batteries cycle excessively and die in 12-18 months instead of 3-5 years).

### 1.3 The business-continuity calculation

A SalisAuto site with 12 advisor PCs, 4 cashier PCs, 2 parts counters, 6 bay tablets on dock, the server rack, the network closet and POS PIN-pads loses an estimated SAR 800-1,400 per hour of outage during business hours from a combination of: cash-payment-only fallback friction, customer walk-away, technician idle-time, and the eventual recovery cost of partially-completed transactions. Protecting that revenue with UPS infrastructure costs SAR 40,000-95,000 capex per site (5-year amortised) plus SAR 8,000-15,000/year maintenance. The payback is typically 4-7 months.

---

## 2. UPS Topologies & Selection Criteria

### 2.1 The three topologies

| Topology | Description | Transfer time | Use case | Cost index |
|----------|-------------|---------------|----------|------------|
| **Standby (Offline)** | Grid passes through; battery+inverter engage on failure | 4-10 ms | Single-PC desk-side, low-criticality | 1.0x |
| **Line-Interactive** | Adds automatic voltage regulation (AVR), buck/boost | 2-6 ms | POS workstations, small-server racks | 1.6-2.0x |
| **Double-Conversion (Online)** | Grid AC → DC → battery → DC → AC; load always on inverter | 0 ms | Server rooms, payment systems, mission-critical | 3.5-5.0x |

### 2.2 Why Line-Interactive dominates the workstation tier

The KSA grid's dominant disturbance is voltage sag, not outage. A standby UPS only corrects via the battery (wearing it). A line-interactive UPS corrects voltage via the autotransformer without touching the battery for any disturbance inside ±25% of nominal. Battery cycles drop by 70-90%, and life extends from 2 years to 4-5 years. The 60-80% price premium pays back inside 18 months on battery-replacement savings alone.

### 2.3 Why Double-Conversion is mandatory for the server room

The server rack runs 24/7. Any transfer-time gap, however short, risks crash of the hypervisor or interruption of the SQL Server transaction log. The SalisAuto Server Room Standard mandates Online double-conversion for any UPS larger than 3 kVA and for the rack housing payment infrastructure regardless of size.

### 2.4 Selection criteria checklist

For every UPS deployment, the procurement decision must answer:

- Topology — standby / line-interactive / online?
- Capacity in VA AND watts (the headline VA is misleading without the watt rating)
- Autonomy at full load AND at planned load (5-15 minutes is typical; 20-30 minutes is "rideable" for genset start)
- Form factor — desk-side tower / rack-mount 1U/2U/3U / floor-standing
- Battery type — VRLA sealed lead-acid (cheap, 3-5 years) vs Lithium-ion (4-6x cost, 8-10 years)
- Outlets — number, type (UK G-type vs IEC C13/C19), surge-only vs battery-backed
- Network management — SNMP card, web GUI, integration with monitoring
- KSA support — local presence, on-site maintenance availability, SASO certification
- Warranty — 2/3/5 year, with/without battery, with/without on-site

---

## 3. POS Workstation UPS Sizing

### 3.1 The POS station load profile

A cashier or service-advisor POS station typically draws:

| Device | Steady-state (W) | Peak (W) |
|--------|------------------|----------|
| Dell OptiPlex 7020 SFF Plus | 35-55 | 120 |
| Dell P2422H 24" monitor | 18 | 28 |
| Epson TM-T88VII receipt printer | 8 (idle) | 75 (cutting) |
| Ingenico Lane/5000 PIN-pad | 3 | 5 |
| Zebra DS2208 scanner | 1 | 2 |
| APG VB554 cash drawer | 0 (open pulse only) | 24 (open pulse) |
| **Total typical concurrent** | **~75 W** | **~250 W (printer + drawer)** |

At a 1.4x sizing margin and 0.6 power-factor allowance the recommended UPS rating is **~600 VA / 360 W**.

### 3.2 Recommended SKUs per tier

| Tier | SKU | VA / W | Autonomy at full | KSA SAR ex-VAT |
|------|-----|--------|------------------|----------------|
| Minimum | APC Back-UPS BX1100C-MS | 1100 / 660 | 8 min @ 250 W | 580-680 |
| Recommended | APC Smart-UPS SMC1000I (1kVA Line-Interactive) | 1000 / 600 | 14 min @ 250 W | 1,450-1,650 |
| Premium | Eaton 5P 1150i (Line-Interactive, LCD) | 1150 / 770 | 18 min @ 250 W | 1,950-2,200 |

The Minimum tier uses sealed lead-acid batteries that survive 18-24 months in KSA's heat; the Recommended and Premium tiers use higher-grade VRLA cells rated for 30°C ambient with a 3-4 year service life.

### 3.3 The PIN-pad consideration

PCI-DSS does not mandate UPS on the PIN-pad, but Mada and certain acquirers void merchant liability protection if a transaction is interrupted by a power loss between authorisation and settlement. The cashier UPS must back-power the PIN-pad as well as the PC and receipt printer; the deployment SKU above is sized for the full chain.

### 3.4 ASCII layout — cashier station UPS chain

```
        +-----------------------------+
        |  Wall outlet (mains)        |
        |  with surge-strip 2400J     |
        +--------------+--------------+
                       |
              +--------v---------+
              | APC Smart-UPS    |
              | SMC1000I 1kVA    |
              | Line-Interactive |
              | Battery: VRLA    |
              +--+----+----+--+--+
                 |    |    |  |
        +--------+    |    |  +---------+
        |             |    |            |
   +----v----+   +----v---+|        +---v---+
   |Dell PC  |   |Monitor ||        |Mada   |
   |OptiPlex |   |P2422H  ||        |PIN-pad|
   +---------+   +--------+|        +-------+
                           |
                      +----v-----+
                      |Epson     |
                      |TM-T88VII |
                      +----------+
```

---

## 4. Bay & Back-Office Workstation UPS Sizing

### 4.1 The bay workstation profile

Bay-side workstations differ from cashier POS in three ways: lower print volume, no PIN-pad, and frequent use of tablet docking stations that draw 65-90 W when charging tablets. The recommended sizing accommodates one PC + monitor + dock + charging tablet.

### 4.2 Sizing matrix

| Bay role | Devices | Steady-state | Sizing |
|----------|---------|--------------|--------|
| Service advisor desk | PC + dual 24" monitors + scanner + signature pad + receipt printer | ~110 W | 1.5 kVA / 900 W |
| Parts counter | PC + 24" + secondary touchscreen + scanner + label printer + receipt printer | ~140 W | 1.5 kVA / 900 W |
| Manager desk | Laptop dock + 27" monitor + USB hub | ~75 W | 1.0 kVA / 600 W |
| Bay tablet charge dock (6 tablets) | 6x 18 W charger | ~110 W | 1.0 kVA / 600 W |

### 4.3 Recommended SKUs

| Application | SKU | VA / W | Autonomy | KSA SAR ex-VAT |
|-------------|-----|--------|----------|----------------|
| Advisor desk Standard | APC Smart-UPS SMT1500RMI2U (rack) | 1500 / 1000 | 12 min @ 600 W | 2,650-2,950 |
| Advisor desk Tower | Eaton 5SC 1500i | 1500 / 1050 | 14 min @ 600 W | 2,750-3,100 |
| Parts counter (heavier print load) | Vertiv Liebert PSI5-1500RT120 | 1500 / 1350 | 11 min @ 800 W | 2,950-3,400 |
| Manager / bay-dock | APC Smart-UPS SMC1000I | 1000 / 600 | 14 min @ 400 W | 1,450-1,650 |

### 4.4 The dual-feed pattern for high-availability roles

For roles that must not stop (cashier-2 in a 24-hour express centre, parts-counter-1 in a fleet operation), the recommended pattern is dual UPS with manual transfer switch:

```
   Mains --+
           |
       +---v---+        +-------+
       | UPS A |        | UPS B |
       +---+---+        +---+---+
           |                |
           +----+      +----+
                |      |
            +---v------v---+
            |Manual Transfer|
            |Switch (MTS)   |
            +-------+-------+
                    |
              +-----v-----+
              |Workstation|
              +-----------+
```

UPS A normally feeds; UPS B is in standby. When UPS A needs battery replacement, the MTS shifts load to UPS B with no interruption. This costs ~SAR 1,200 for the MTS plus the second UPS, but eliminates the "shut the cashier station down to change the battery" window.

---

## 5. Server Room UPS Sizing

### 5.1 Server room load profile

A typical SalisAuto on-premise server rack carries:

| Equipment | Steady (W) | Peak (W) |
|-----------|-----------|----------|
| Dell PowerEdge R760 (dual Xeon, 256 GB RAM) | 350-450 | 950 |
| Dell PowerEdge R660 (single Xeon, 128 GB RAM) | 220-280 | 600 |
| Dell PowerVault ME5024 storage | 350 | 700 |
| Cisco Catalyst 9300 48-port switch | 90 | 175 |
| Fortinet FortiGate 100F firewall | 55 | 110 |
| Aruba Mobility Master controller | 75 | 150 |
| Cooling fans (per rack) | 200 | 350 |
| **Single-rack total** | **~1,400 W** | **~3,000 W** |

### 5.2 Recommended SKUs — single-rack online UPS

| Tier | SKU | VA / W | Autonomy at 1.4 kW | KSA SAR ex-VAT |
|------|-----|--------|--------------------|----------------|
| Minimum | APC Smart-UPS SRT3000RMXLI (Online, 3U) | 3000 / 2700 | 12 min | 8,500-9,500 |
| Recommended | Eaton 9PX 3000i RT3U (Online, hot-swap battery) | 3000 / 3000 | 14 min | 11,500-13,000 |
| Recommended (extended) | Eaton 9PX 3000i RT3U + EBM3000RT3U external battery | 3000 / 3000 | 38 min | 17,500-19,500 |
| Premium | Vertiv Liebert GXT5 6000VA (Online, 5U, 6kVA) | 6000 / 6000 | 18 min @ 3kW | 22,000-25,000 |

### 5.3 The N+1 redundancy pattern

For dealerships running mission-critical workloads (multi-site, primary site, fleet operations) the recommended pattern is two UPS feeding via two PDUs to dual-corded servers:

```
            Mains A           Mains B (or genset-backed)
               |                  |
          +----v----+        +----v----+
          | UPS A   |        | UPS B   |
          | 9PX 3kVA|        | 9PX 3kVA|
          +----+----+        +----+----+
               |                  |
          +----v----+        +----v----+
          | PDU A   |        | PDU B   |
          +----+----+        +----+----+
               |                  |
        +------+------+    +------+------+
        | Server PSU A|    | Server PSU B|
        +-------------+    +-------------+
```

Either UPS can fail or be maintained without server downtime. Both UPS are sized to carry the full rack load alone.

### 5.4 Generator integration

UPS autonomy of 15-30 minutes is intended to ride out short outages and to provide a clean bridge to genset start. The recommended genset pattern is:

- Site UPS autonomy: 15 minutes minimum
- Genset start command: triggered at 10 seconds of outage (after grid-recovery test)
- Genset typical start-to-stable: 15-25 seconds
- Genset typical KSA SKU: Cummins C44D5 (44 kVA prime, diesel, ATS-paired) — SAR 78,000-92,000 ex-VAT installed
- ATS: ASCO 4000 series 100A 4-pole, SAR 14,500-17,000
- Diesel tank: 200L base tank for ~12 hours runtime at 75% load; bulk 1000L tank for 60+ hours

The genset feeds the building's protected sub-board which feeds the UPS via the ATS. The UPS sees no transfer — the genset replaces the grid on the UPS input side.

---

## 6. Vendor Matrix — APC, Eaton, Vertiv in KSA

### 6.1 Vendor presence summary

| Vendor | KSA presence | Local stock | On-site response | Strongest tier |
|--------|--------------|-------------|------------------|----------------|
| APC by Schneider Electric | Riyadh + Jeddah + Dammam direct | Yes (most desk SKUs) | NBD via partners | Workstation Line-Interactive |
| Eaton | Riyadh office (Eaton Saudi Arabia) | Yes (5P, 5SC, 9PX in stock) | NBD or 4h with contract | Server-room Online |
| Vertiv | Riyadh + Jeddah direct | Yes for Liebert GXT5 / PSI5 | NBD or 4h with contract | Large server room / data-centre |
| CyberPower | Distributor only | Variable | Best-effort | Budget / SMB POS |
| Riello UPS | Limited distributor (UTECH) | Limited | Best-effort | Niche industrial |

### 6.2 Authorised distributor URLs (Q2 2026)

- APC / Schneider — https://www.se.com/sa/en/ (direct portal, distributor list)
- Eaton — https://www.eaton.com/sa/en-us.html
- Vertiv — https://www.vertiv.com/en-emea/countries/saudi-arabia/
- Distributor — Almoayyed Computers, https://almoayyed.com.sa/
- Distributor — Naizak Global Engineering Systems, https://naizak.com/
- Distributor — Redington Saudi Arabia, https://www.redingtongroup.com/mea/saudi-arabia/

### 6.3 KSA SASO compliance

All UPS sold in KSA must carry a SASO conformity certificate (the SABER Conformity Certificate of Conformity, "CoC"). Buying off Amazon UAE without SABER registration is a customs-risk pattern — the unit may be detained at the border or stopped at Saudi Customs even if it has a CE mark. The SalisAuto procurement standard requires a SABER certificate number on the invoice.

### 6.4 Total Cost of Ownership comparison — 1 kVA Line-Interactive over 5 years

| Cost item | APC SMC1000I | Eaton 5P 1150i | Vertiv PSI5-1100RT |
|-----------|--------------|----------------|--------------------|
| UPS unit | SAR 1,550 | SAR 2,050 | SAR 1,850 |
| Battery replacement at year 3 | SAR 380 | SAR 480 | SAR 460 |
| 5-year warranty extension | SAR 350 | included | SAR 280 |
| SNMP card (if not built-in) | SAR 1,150 (AP9641) | included | SAR 850 |
| **5-year TCO** | **SAR 3,430** | **SAR 2,530** | **SAR 3,440** |

The Eaton 5P includes SNMP and a 3+2 year warranty out of the box, making it the lowest TCO despite the higher headline price. This is the recommended workstation-tier SKU for new deployments.

---

## 7. Battery Lifecycle, Replacement Cadence & Disposal

### 7.1 Battery chemistry & expected life in KSA

| Chemistry | Nominal life | KSA-corrected life | Replacement cost ratio |
|-----------|--------------|---------------------|------------------------|
| VRLA (Valve-Regulated Lead-Acid) standard | 3-5 years | 2.5-3.5 years (heat-derated) | 1.0x |
| VRLA AGM (Absorbed Glass Mat) | 4-6 years | 3-4 years | 1.3x |
| Lithium-Ion (LiFePO4) | 8-12 years | 8-10 years | 4-6x |

Server-room UPS in air-conditioned rooms achieve nominal life. Workstation UPS in non-air-conditioned bays and parts-counter cabinets see significant derating from ambient heat — a SalisAuto bay UPS at 35-40°C ambient will see 2-2.5 year battery life on standard VRLA.

### 7.2 Replacement cadence

The recommended cadence is:

- **Server-room UPS**: 3 years from commissioning, calendar-based, regardless of indicator state. Quarterly self-test runs verify in the interim.
- **POS / cashier UPS**: 2.5 years calendar OR when self-test reports degraded capacity (whichever first).
- **Workstation UPS in hot environments**: 2 years calendar, with quarterly visual inspection for swelling.

### 7.3 Monitoring battery health

Every UPS with an SNMP card publishes:
- `upsAdvBatteryRunTimeRemaining` (estimated runtime in minutes at current load)
- `upsAdvBatteryReplaceIndicator` (boolean)
- `upsAdvBatteryCapacity` (% of nominal)

SalisAuto's monitoring stack ingests these via SNMPv3 polling every 5 minutes and alerts the field-services team when capacity drops below 75% or when the replace indicator latches.

### 7.4 PDPL & e-waste disposal — VRLA batteries

VRLA batteries contain lead and sulphuric acid; disposal is regulated under the KSA National Centre for Waste Management (MWAN) regulations and the Saudi Environment General Authority's e-waste guidance. The compliant disposal pattern:

1. Field engineer removes spent battery during scheduled replacement
2. Battery is transported to the dealer/integrator's collection point (DOT-approved acid-resistant tote)
3. Dealer aggregates and ships to a MWAN-registered recycler (e.g., Saudi Battery Manufacturing, MetalRecycling SA)
4. Recycler issues a Certificate of Destruction with battery serial numbers
5. SalisAuto records the certificate against the asset record for audit

Lithium-ion battery disposal is more stringent — must go to a Tier-1 MWAN recycler with hazardous-materials handling. Cost of disposal is bundled into the new-battery purchase via the dealer take-back scheme (SAR 25-45 per kg).

---

## 8. Monitoring, SNMP & Power-Event Logging

### 8.1 SNMP integration

Every UPS deployed under the SalisAuto standard must support SNMPv3 with the following minimum OIDs polled:

| OID | Description | Threshold |
|-----|-------------|-----------|
| `upsAdvBatteryRunTimeRemaining` | Estimated runtime | Alert < 8 min |
| `upsAdvBatteryCapacity` | % nominal | Alert < 75% |
| `upsAdvBatteryReplaceIndicator` | Replace flag | Alert = TRUE |
| `upsAdvInputLineVoltage` | Input voltage | Log only |
| `upsAdvOutputLoad` | Output load % | Alert > 80% |
| `upsAdvOutputCurrent` | Output A | Log only |
| `upsBasicBatteryStatus` | OK/Low/Depleted | Page on Depleted |
| `upsAdvTestDiagnosticsResults` | Self-test result | Alert on Failed |

### 8.2 The four-tier alert response

| Tier | Trigger | Response time | Action |
|------|---------|---------------|--------|
| INFO | Self-test pass, normal operation | Logged | None |
| WARN | Input voltage out of ±10% > 5 min | 1 business day | Investigate supply quality |
| ALERT | Battery capacity < 75% OR runtime < 8 min | 1 business day | Schedule replacement |
| PAGE | On-battery > 60 s OR battery depleted | 5 min on-call | Site visit, generator check |

### 8.3 Power-event reporting

A monthly Power Quality Report per site is generated from the SNMP log archive and includes:

- Mains outage count, total minutes, longest outage
- Voltage sag count (events below 90% nominal)
- Voltage swell count (events above 110% nominal)
- UPS battery transfers (count, total duration)
- Genset starts (count, duration of run)
- Battery capacity trend

The report goes to the site IT lead and the SalisAuto regional operations manager.

---

## 9. Use Cases

### 9.1 Use Case — Riyadh dealership ride-through

A 25-bay Toyota dealership in Riyadh installed 12 APC Smart-UPS SMC1000I at advisor and cashier desks, plus an Eaton 9PX 3000i + EBM in the server rack, May 2024. During the August 2024 demand-driven outages (3 events, longest 47 minutes), no workstation lost a session, no transaction was interrupted, and the server room rode the longest outage to the genset start with 9 minutes of UPS reserve unused. Estimated avoided lost revenue: SAR 32,000 across the three events.

### 9.2 Use Case — Battery replacement program

A 4-site fleet operator standardised on Eaton 5P 1150i across 38 cashier stations in 2023. The procurement team scheduled a phased battery replacement starting at month 30 (Sept 2025 for the first cohort) with the supplier (Naizak) doing 10 units per evening at SAR 280 per battery installed. The replacement program ran across 4 weeks with zero site downtime — each station saw a 25-minute window during which it was on direct mains while the battery was swapped. Cost: SAR 10,640. Avoided alternative (full UPS replacement at year 5): SAR 78,000.

### 9.3 Use Case — Server room UPS upgrade with lithium-ion

A multi-brand dealer group in Jeddah upgraded from VRLA-based APC Smart-UPS SRT to Vertiv Liebert GXT5-LI 5000VA with lithium-ion batteries in their primary server room, January 2026. CapEx premium SAR 11,500 over the VRLA equivalent. Expected battery service life moves from ~3 years (replace 1x in a 10-year UPS lifetime = SAR 4,800 replacement cost) to ~9 years (no replacement during the UPS lifetime). The lithium-ion option also recovered 1U of rack space and reduced the UPS heat output by ~30%, easing the cooling load on the room CRAC.

### 9.4 Use Case — Sand-storm event recovery

A SalisAuto site in Dammam saw the May 2025 sand-storm event take out the SEC feeder for 3h 42m. The on-site Cummins C44D5 genset started at the 10-second mark and ran for the full outage on the base 200L tank. The Eaton 9PX UPS bridged the 12-second start-up window cleanly. Cost of the diesel consumed: SAR 215. Lost-revenue calculation: SAR 0 (the site closed early due to the sand storm, not the power).

---

## 10. Related Topics

- `01_workstation_specifications.md` — endpoint hardware that the UPS protects
- `02_structured_cabling.md` — the power-and-data cabling these UPS plug into
- `03_server_room_design.md` — room design including UPS placement and cooling
- `04_asset_tagging_lifecycle.md` — UPS asset records and replacement tracking
- `_TOPIC_FULL/12_compliance_and_regulations.md` — PCI DSS and Mada continuity requirements
- `_ORGANIZED/operations/installation_and_runbook.md` — UPS installation procedures

---

## 11. Sources

- Saudi Electricity Company Distribution Code (SEC, 2023)
- SEC SAIDI / SAIFI Annual Performance Report (SEC, 2024)
- APC Smart-UPS SMC1000I product datasheet (Schneider Electric, 2024)
- APC Smart-UPS SRT3000RMXLI product datasheet (Schneider Electric, 2024)
- Eaton 5P / 5SC / 9PX UPS product family brochure (Eaton, 2024)
- Vertiv Liebert GXT5 / PSI5 product datasheets (Vertiv, 2024)
- SASO / SABER Conformity Requirements for Power Equipment (SASO, 2024)
- KSA National Centre for Waste Management E-Waste Guidance (MWAN, 2024)
- Cummins C44D5 prime-rated diesel genset datasheet (Cummins Arabia, 2024)
- ASCO 4000 series ATS technical manual (ASCO Power Technologies, 2023)
- Mada Merchant Continuity Requirements (Saudi Payments, 2024)
- IEEE 1188 Recommended Practice for VRLA Maintenance (IEEE, 2005, reaffirmed 2020)
- ENERGY STAR UPS Specification v2.0 (US EPA, 2017)

---

## 12. Audiences

- **SalisAuto Pre-Sales Engineer** — sizes UPS in customer BOM
- **Implementation Partner** — installs and commissions UPS at site
- **Customer IT Lead** — operates UPS, manages battery replacement schedule
- **Procurement Lead** — buys to SKU and KSA SABER-certified channels
- **Site Operations Manager** — responds to power-event pages
- **Sustainability & Compliance Officer** — manages e-waste disposal certificates
- **Finance Lead** — amortises UPS CapEx and tracks battery OpEx
- **Facilities Engineer** — coordinates with genset / ATS / building electrical
