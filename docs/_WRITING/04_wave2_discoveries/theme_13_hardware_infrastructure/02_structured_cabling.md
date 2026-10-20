# Theme 13.W2.2 — Structured Cabling

## Executive Summary

This document is the canonical structured-cabling standard for SalisAuto / SLIS-GMS dealership and service-centre deployments in the Kingdom of Saudi Arabia. It defines the copper grade (Cat6 and Cat6A), where multi-mode and single-mode fibre are mandatory, the patch-panel and rack design, the cable-tray, conduit and pathway standards, the labelling scheme, and the post-installation certification testing required before commissioning. It names the manufacturers (CommScope SYSTIMAX, Panduit, Belden, Legrand, Nexans) sold through the SalisAuto-approved KSA contracting channel, lists representative SAR pricing per drop, sets out the cabling-contractor selection criteria and the certification-test acceptance thresholds (Fluke Versiv DSX-8000 reports archived to the customer's IT asset record). The document is the authoritative reference for any new SalisAuto site build, refurbishment, or expansion.

## Table of Contents

1. Cabling Standards & The "Why Cat6A" Choice
2. The Telecom Room & Rack Standard
3. Horizontal Cabling — Cat6 and Cat6A
4. Fibre Backbone — Where Glass Beats Copper
5. Cable Trays, Conduits & Pathways
6. Patch Panels, Patch Cords & Labelling
7. Certification Testing & Acceptance
8. KSA Contractor & Materials Vendor Matrix
9. Use Cases
10. Related Topics
11. Sources
12. Audiences

---

## 1. Cabling Standards & The "Why Cat6A" Choice

### 1.1 The cable-grade choices

| Grade | Max speed | Max distance | Bandwidth | KSA SAR/m | Use |
|-------|-----------|--------------|-----------|-----------|-----|
| Cat5e | 1 Gbps | 100 m | 100 MHz | 1.4-1.8 | Legacy; never specified for new builds |
| Cat6 (U/UTP) | 1 Gbps full / 10 Gbps to 55 m | 100 m | 250 MHz | 2.2-2.8 | Workstation / phone / standard endpoints |
| Cat6A (F/UTP shielded) | 10 Gbps | 100 m | 500 MHz | 4.5-5.8 | High-density APs, future-proof drops, server room |
| Cat7 / Cat8 | 25-40 Gbps | 30-100 m | 1-2 GHz | 9-15 | Data centre only; not standard SalisAuto |

### 1.2 SalisAuto cable-grade standard

The SalisAuto cabling standard mandates:

- **Cat6 U/UTP** for the majority of horizontal drops — workstations, IP phones, lobby kiosks, signage displays, IP cameras, printers
- **Cat6A F/UTP** for wireless access points, server-room drops, drops feeding 2.5GbE/5GbE/10GbE NICs, and anywhere a drop runs in a hot or electrically-noisy environment (alongside high-current AC feeders, near welders, in workshop ceiling pathways)
- **OM4 multi-mode fibre** for backbone runs up to 400 m within a single building
- **OS2 single-mode fibre** for inter-building backbones, long campus runs, and any future-proofed backbone where the customer wants 100GbE-capable headroom

### 1.3 The Cat6A decision criterion

Cat6A is 1.8-2.1x the cost of Cat6 per metre installed. The rationale to specify it on the access-point and server-room subset is:

- The Aruba AP-635 (Wi-Fi 6E) and Aruba AP-655 (Wi-Fi 7) draw up to 60W PoE++ and want 2.5GbE uplinks. Cat6 carries 2.5GbE only to 55m and only marginally; Cat6A carries it to 100m comfortably.
- The 25-year warranty on a SYSTIMAX or Panduit Cat6A system extends past the building's MEP refresh cycle, removing a rip-and-replace at year 12-15.
- The shielded jacket dramatically reduces alien crosstalk in workshop ceilings where 50+ AC feeders run in adjacent trays.

The SalisAuto standard accepts the higher Cat6A cost on ~20-25% of drops (APs + server room + future-proofed drops) and uses Cat6 on the remainder. Hybrid is the lowest-TCO design.

### 1.4 Why not pure Cat6A?

A pure-Cat6A build adds SAR 60,000-110,000 to a 25-bay dealership build for marginal benefit on workstation drops that will run at 1 Gbps for the foreseeable future. The cost is better spent on the access-layer switching (smarter, faster) and the wireless infrastructure (denser APs).

---

## 2. The Telecom Room & Rack Standard

### 2.1 Room siting

The Main Distribution Frame (MDF) room — the "server room" or "communications room" — is the cabling hub for the site. Site planning rules:

- One MDF per building, sited within 90 m of the furthest drop (this preserves the 100 m channel limit after patch cords)
- Multi-storey or large single-storey sites add Intermediate Distribution Frame (IDF) rooms on each floor or in each zone, backboned to the MDF via fibre
- The room must be dedicated (no shared use with cleaning, storage, or HVAC)
- Floor area minimum 6 m² for MDF, 4 m² for IDF; ceiling height 2.7 m minimum
- Doorway 900 mm wide (rack rolls in), lockable, with electronic access control
- Ambient temperature target 22-24°C, humidity 40-55%

### 2.2 Rack standard

| Spec | MDF rack | IDF rack |
|------|----------|----------|
| Height | 42U | 24U or 27U |
| Width | 800 mm | 600 mm |
| Depth | 1000 mm | 800 mm |
| Brand | APC NetShelter SX AR3100 / Vertiv VR3107 | APC NetShelter SX AR2400 |
| Front/rear doors | Perforated steel ≥80% open | Perforated steel ≥80% open |
| Cable management | Vertical cable managers both sides (Panduit NetRunner) | Vertical cable managers both sides |
| Earthing | Earth bonding kit to building MET | Earth bonding kit |
| PDU | Vertical 0U switched + metered (APC AP8853) | Vertical 0U metered |
| KSA SAR ex-VAT | 6,800-8,500 (rack + accessories) | 3,800-4,800 |

### 2.3 ASCII layout — MDF rack front view

```
   +---------------------------+
42 |                           |
41 | Patch Panel A (24p Cat6)  |
40 | Patch Panel B (24p Cat6)  |
39 | Cable manager 1U          |
38 | Patch Panel C (24p Cat6)  |
37 | Patch Panel D (24p Cat6)  |
36 | Cable manager 1U          |
35 | Patch Panel E (24p Cat6A) |
34 | Cable manager 1U          |
33 | Fibre patch panel (LC duplex 24) |
32 | Cable manager 1U          |
   |        ...                |
24 | Core switch — Catalyst 9300-48P |
23 | Cable manager 1U          |
22 | Access switch — Cat 9200-48P    |
21 | Cable manager 1U          |
20 | Access switch — Cat 9200-48P    |
   |        ...                |
12 | Firewall — FortiGate 100F  |
11 | Aruba Mobility Master      |
10 | KVM 1U                     |
   |        ...                |
 5 | Server — Dell R760         |
 4 |                            |
 3 | UPS — Eaton 9PX 3000i      |
 2 |                            |
 1 | External battery EBM3000RT3U |
   +---------------------------+
```

### 2.4 Patch-panel layout

The "patch panels at top, switches in the middle, servers at bottom" layout follows the principle that the heaviest equipment goes low (centre of gravity), heat-generating servers go below switches (heat rises through the rack into the switching that has more thermal margin), and patch panels go high (technician works at standing height when patching).

---

## 3. Horizontal Cabling — Cat6 and Cat6A

### 3.1 The "drop" definition

A horizontal cabling "drop" is one cable run from the patch panel in the MDF/IDF, through the building pathways, to a faceplate at the user location, terminating in an RJ-45 keystone jack. Each drop is a single channel and is tested as a single entity.

### 3.2 Drop counts per role

| Role | Drops | Grade |
|------|-------|-------|
| Service advisor desk | 2 (PC + phone) | Cat6 |
| Parts counter | 2 (PC + label printer) | Cat6 |
| Cashier station | 2 (PC + receipt printer) | Cat6 |
| Manager office | 2 (PC + phone) | Cat6 |
| Lobby kiosk | 2 (kiosk + receipt printer) | Cat6 |
| Digital signage panel | 1 | Cat6 |
| Bay workstation | 2 | Cat6 |
| Bay tablet charging dock | 2 | Cat6 |
| Wireless AP | 1 | Cat6A |
| IP camera | 1 | Cat6 |
| Door-access reader | 1 | Cat6 |
| Workshop hoist sensor / IoT gateway | 1 | Cat6 |
| Server-room server | 2 (mgmt + data) | Cat6A |

A 25-bay typical dealership totals ~110-130 Cat6 drops + 18-24 Cat6A drops + fibre backbone.

### 3.3 The 6-drop standard wall outlet

The SalisAuto faceplate standard at every "user location" (advisor desk, manager office, lobby tabletop) is a 4-port faceplate (Legrand Mosaic 45 or Panduit Mini-Com) with:
- 2x Cat6 RJ-45 active
- 1x Cat6 RJ-45 spare for future
- 1x port blanked for future expansion

This adds SAR 25-40 per outlet versus a 2-port faceplate and avoids the most common cause of remedial cabling: "we need one more port".

### 3.4 Pulling guidelines

- Maximum pull tension: 110 N (25 lb) for Cat6, 110 N for Cat6A
- Minimum bend radius (Cat6): 4x cable diameter under tension, 1x diameter at rest
- Minimum bend radius (Cat6A): 8x cable diameter
- No cable ties tightened to deform the jacket — Velcro hook-and-loop straps only inside racks
- Maximum unsupported run: 1 m
- Separation from ≥240V AC mains: 200 mm minimum, 600 mm where running parallel for >10 m
- Separation from fluorescent ballasts: 300 mm
- Separation from welding circuits / large motors: 1000 mm and 90° crossings only

### 3.5 Termination standard

| Element | Standard |
|---------|----------|
| Pin-out | T568B (universal, both ends) |
| Untwist at termination | ≤13 mm |
| Jacket strip | ≤25 mm; jacket extends inside the connector |
| Connector — keystone | Panduit Mini-Jack Cat6 (CJ688TGBU) or SYSTIMAX MGS400 |
| Connector — Cat6A | Panduit Mini-Jack Cat6A (CJ6X88TGBU) shielded |
| Wall plate | Legrand Mosaic 45 white or matte grey to match interior |

---

## 4. Fibre Backbone — Where Glass Beats Copper

### 4.1 Fibre vs copper decision

Fibre is mandatory when:
- The run exceeds 90 m horizontally or 100 m channel
- The two endpoints are in different buildings (galvanic isolation)
- The bandwidth requirement exceeds 10 Gbps
- The pathway has heavy EMI (large motor rooms, transformer vaults)
- Future-proofing demands a 25-year low-touch backbone

### 4.2 Fibre types in the SalisAuto standard

| Type | Core/Cladding | Max distance @ 10G | Max distance @ 100G | Use |
|------|---------------|--------------------|----------------------|-----|
| OM3 | 50/125 µm | 300 m | 70 m | Legacy/Refit only |
| OM4 | 50/125 µm | 400 m | 150 m | Standard backbone |
| OM5 | 50/125 µm | 400 m+ (SWDM) | 150 m+ | Multi-wavelength future-proof |
| OS2 | 9/125 µm | 10 km | 10 km | Long-haul / inter-site |

The SalisAuto standard:
- OM4 multi-mode 12-fibre or 24-fibre cable for in-building backbones (MDF → IDF)
- OS2 single-mode 12-fibre for inter-building / inter-site runs

### 4.3 Fibre termination & patching

- Connector: LC duplex (small form factor; standard for SFP/SFP+/SFP28 switch ports)
- Termination: factory pre-terminated MPO/MTP trunks recommended for backbone (cleaner termination, faster installation, certified at factory); fusion-spliced pigtails for in-building break-outs
- Patch panels: Panduit Opticom 1U LC duplex 24-port fibre panels in the MDF rack
- Patch cords: LC-LC duplex OM4 (aqua jacket) 1m, 2m, 3m lengths stocked at the rack

### 4.4 Fibre certification

Backbone fibre is certified with an OTDR (Optical Time-Domain Reflectometer) plus an insertion-loss test. Acceptance thresholds:
- Insertion loss at 850 nm (OM4) ≤ 0.75 dB per connector pair + 3.5 dB/km cable loss
- Return loss ≥ 20 dB
- No reflective events larger than -35 dB
- OTDR trace archived per fibre, both directions, both wavelengths (850 nm + 1310 nm for MM; 1310 nm + 1550 nm for SM)

---

## 5. Cable Trays, Conduits & Pathways

### 5.1 Pathway standards

The pathway is the physical containment that holds the cables between MDF and outlet. Pathway types:

| Pathway | Use |
|---------|-----|
| Wire-mesh tray (cable basket) | Above false ceiling, main horizontal pathway |
| Ladder-rack tray | Above MDF/IDF rack, heavy-cable concentration |
| EMT conduit (Galvanised steel) | Where exposed (workshop, mechanical room); in walls |
| Surface trunking (Legrand DLP) | Retrofit in finished spaces where no false ceiling |
| Under-floor (raised floor) | Server room only |

### 5.2 Wire-mesh tray spec

The standard wire-mesh tray for SalisAuto deployments is the Cablofil CF54/100 (54 mm depth, 100 mm wide) or CF54/200 (54 mm × 200 mm) for higher cable counts. Material: hot-dip galvanised steel for ceiling voids; stainless steel where corrosion is a concern (coastal sites).

### 5.3 Fill ratios

| Cable type | Maximum tray fill ratio |
|------------|-------------------------|
| Cat6 UTP | 40% (by cross-section) |
| Cat6A F/UTP | 40% (shielded cables generate more heat) |
| Mixed | 40% combined |

A CF54/100 tray (54 mm × 100 mm = 5,400 mm²) at 40% fill (2,160 mm²) holds approximately 28 Cat6 cables or 18 Cat6A cables. Tray sizing is calculated at design time per zone.

### 5.4 Separation from power

- Tray for data cables must run parallel to power tray with ≥200 mm gap (≥300 mm for runs > 10 m)
- Crossings between data and power trays are at 90°
- Data and power cables share a tray only if the power is ≤230V single-phase ≤16A and physically separated by an internal divider
- Three-phase / >32A power requires a separate dedicated tray

### 5.5 Workshop-specific considerations

Workshop bays are RF-noisy environments — welders, large motors, paint-booth pumps. Pathway rules:

- All cables in workshop ceilings: shielded (Cat6A F/UTP)
- Cabling trays: in EMT conduit where below the false-ceiling height of 4 m
- Cable entry to workshop floor (for bay-side terminals, tablet docks): in steel trunking, not floor-cut
- Sensor cabling (hoist, lift, compressor): in dedicated low-voltage tray, never sharing with mains

---

## 6. Patch Panels, Patch Cords & Labelling

### 6.1 Patch panels

- Standard 24-port flat patch panel: Panduit NK6PPG24Y (Cat6) or NK6APPG24Y (Cat6A)
- High-density 48-port angled patch panel: Panduit NK6PPGA48Y (Cat6 angled, eliminates need for horizontal cable managers between every panel)
- Fibre patch panel: Panduit Opticom FAP3WAQDLCZ 24-port LC duplex aqua (multi-mode) or LC duplex blue (single-mode)
- Termination: 110-style IDC, punched-down with the appropriate impact tool (110D-1 die)

### 6.2 Patch cords

- Cat6 patch cords: factory-terminated, snagless boot, colour-coded by VLAN (see below)
- Standard lengths stocked at rack: 0.3 m, 0.5 m, 1 m, 2 m, 3 m
- Longer patch cords are forbidden — if a longer cord is needed, the underlying cabling is wrong
- Cat6A patch cords: shielded, with metal-clad connector

### 6.3 VLAN colour code (standard)

| VLAN | Purpose | Patch-cord colour |
|------|---------|--------------------|
| 10 | Corporate workstations | Blue |
| 20 | Workshop & bay devices | Green |
| 30 | Guest WiFi | Grey |
| 40 | Voice / VoIP | White |
| 50 | IP CCTV | Purple |
| 60 | IoT sensors | Yellow |
| 70 | Signage displays | Orange |
| 99 | Payment / PCI | Red |
| 999 | Management / OOB | Black |

### 6.4 Labelling

Every cable carries a label at both ends; every faceplate carries a label visible to the user; every patch-panel port is labelled. The label format:

```
<Building>-<Room>-<RackID>-<PatchPanelID>-<PortNumber>
e.g. B1-MDF-R01-PP-A-014
```

Labels are produced on a Brother PT-P900W label printer with TZe-FX251 flexible tape (wraps around cable jacket) for cable labels and TZe-251 standard tape for faceplate labels. Labels are positioned consistently — cable label 100 mm from connector at both ends, faceplate label below the port.

### 6.5 Cable management

- Vertical cable managers: Panduit NetRunner WMPVHC45E (45U vertical, finger-style)
- Horizontal cable managers: Panduit NetRunner WMP1E (1U finger-style)
- Velcro hook-and-loop straps every 600 mm inside the rack — no plastic cable ties (overtightening damages cable performance)
- Bundle radius inside rack ≥ 100 mm
- All cables enter the rack at the top, route down the vertical manager, exit horizontally to the panel — no diagonal runs

---

## 7. Certification Testing & Acceptance

### 7.1 The acceptance test

No drop is accepted into service until it has passed certification testing and the test report is archived to the IT asset record.

### 7.2 Test equipment standard

- **Copper certification**: Fluke Networks Versiv DSX-8000 with DSX-8000-EFM module — tests to Cat6A/Class EA permanent-link and channel
- **Fibre certification**: Fluke Networks Versiv CertiFiber Pro Quad OLTS — measures insertion loss at both wavelengths in both directions
- **Fibre tracing**: Fluke OptiFiber Pro OTDR for backbone fibre

### 7.3 Copper acceptance limits (Cat6, channel)

| Parameter | Limit |
|-----------|-------|
| Wire map | Pass (all 4 pairs correct, no opens/shorts/reversals) |
| Length | ≤ 100 m channel |
| Insertion loss @ 250 MHz | ≤ 35.9 dB |
| NEXT (worst pair) @ 250 MHz | ≥ 33.1 dB |
| ACR-F @ 250 MHz | ≥ 13.3 dB |
| Return loss @ 250 MHz | ≥ 8.0 dB |
| Propagation delay | ≤ 555 ns |
| Delay skew | ≤ 50 ns |

### 7.4 The test report

Every test report — one per drop — is exported from the Fluke LinkWare software as a PDF and archived to the customer's IT asset record (e.g., into the SalisAuto Asset Module attached to the cable record). The PDF contains:

- Drop ID (per the labelling standard)
- Date of test, tester name, calibration record reference
- All measured parameters with PASS/FAIL judgement
- Headroom (margin over the standard limit)
- Cable manufacturer / part / batch (from the cable jacket print)

### 7.5 The acceptance walk-through

The cabling contractor delivers, in addition to the per-drop test reports:

1. A LinkWare summary PDF with all drops on one page
2. A floor plan with every drop labelled and the path traced
3. A patch-panel-to-outlet map (Excel) for the help-desk
4. The fibre OTDR trace bundle (one per fibre, both directions)
5. A 25-year manufacturer system warranty certificate (Panduit / SYSTIMAX / Belden)

The walk-through is performed jointly by the SalisAuto implementation partner, the cabling contractor and the customer IT lead.

---

## 8. KSA Contractor & Materials Vendor Matrix

### 8.1 The manufacturer choice

| Manufacturer | System name | KSA presence | Warranty (registered installer) |
|--------------|-------------|--------------|---------------------------------|
| CommScope | SYSTIMAX | Strong (Riyadh + Jeddah distributors) | 25 yr |
| Panduit | NetKey / TX6 | Strong | 25 yr |
| Belden | DataTuff / 10GX | Moderate (Eastern Province) | 25 yr |
| Legrand | LCS3 | Moderate (Riyadh) | 25 yr |
| Nexans | LANmark | Moderate | 25 yr |
| R&M Switzerland | Real | Limited | 25 yr |

### 8.2 KSA cabling-contractor selection

The contractor must have:

- A current CommScope / Panduit / Belden Authorised System Integrator (ASI) certification — this is what unlocks the 25-year system warranty
- A roster of at least 3 BICSI-credentialed technicians (RCDD or CT)
- Fluke Versiv DSX-8000 with current calibration certificate
- Saudi Engineering Council membership for the project engineer
- Saudi-registered company with valid Commercial Registration (CR) and ZATCA VAT certificate

### 8.3 Pricing matrix — installed drops (Q2 2026 KSA SAR ex-VAT)

| Element | Per drop, simple route | Per drop, complex route |
|---------|------------------------|--------------------------|
| Cat6 horizontal drop (cable + termination + faceplate + patch panel port + certification) | 280-340 | 380-480 |
| Cat6A horizontal drop | 480-580 | 620-780 |
| OM4 fibre 12-strand backbone per metre (cable + termination + certification) | 65-85 | 90-120 |
| OS2 fibre 12-strand inter-site per metre | 85-110 | 120-160 |
| 24-port Cat6 patch panel installed | 480-580 | n/a |
| 24-port LC fibre patch panel installed | 1,450-1,750 | n/a |
| 42U rack supplied & installed | 8,500-12,000 | n/a |

### 8.4 Approved KSA distributors

- Cablecom Saudi Arabia — Panduit / SYSTIMAX distributor — Riyadh
- ESC ITS — CommScope SYSTIMAX — Riyadh / Jeddah
- Naizak Global Engineering — multi-brand including Belden — Riyadh
- Almoayyed Computers — multi-brand — Eastern Province
- Anixter / Wesco Saudi — multi-brand wholesale — Riyadh

### 8.5 Approved KSA contractors (Tier 1)

- ProTech Communications — Riyadh — CommScope ASI, BICSI-credentialed
- Saudi Networkers Services — Jeddah — Panduit ASI, large dealership experience
- Al-Othman Networks — Eastern Province — Belden + Panduit
- ICONS — Riyadh — multi-brand, fleet-operator references

---

## 9. Use Cases

### 9.1 Use Case — 25-bay dealership new build, Riyadh

A new build Toyota dealership commissioned in February 2026 deployed: 128 Cat6 drops at SAR 320/drop = SAR 41,000; 22 Cat6A drops (APs + servers) at SAR 540/drop = SAR 11,900; OM4 12-strand 180m backbone MDF-to-IDF at SAR 75/m = SAR 13,500; 6x 48-port patch panels at SAR 980 = SAR 5,880; 1x 42U MDF rack + 1x 27U IDF rack = SAR 19,500; certification testing included. Total cabling subcontract: SAR 137,800 ex-VAT. The 25-year warranty paperwork from Panduit was issued 30 days after handover.

### 9.2 Use Case — Cabling retrofit in heritage building

A SalisAuto site in central Jeddah converted a 1980s commercial building into a multi-brand service centre. False ceilings did not exist throughout — surface trunking (Legrand DLP 65×195) was used in the customer-facing areas to maintain finish quality. The trunking installation added SAR 28,000 versus a basket-tray retrofit but preserved the architectural finish, which was a project KPI. Total cabling work: SAR 168,000 for 102 drops.

### 9.3 Use Case — Workshop EMI mitigation

A site in Dammam suffered intermittent 1 Gbps link drops on workshop bay drops after commissioning. Investigation showed Cat6 U/UTP drops running parallel to a high-current welding feeder for 18 m within a shared tray. Remediation: replaced 14 Cat6 drops with Cat6A F/UTP, re-routed in a dedicated data tray with 400 mm separation from the welding feeder. Cost SAR 17,400. Link-drop incidents dropped from 12/week to 0/week.

### 9.4 Use Case — Fibre backbone for multi-site

A 4-site fleet operator in Riyadh deployed an OS2 single-mode 24-strand fibre backbone between the 4 sites (rented dark fibre from STC Business). Each site MDF terminates on a Cisco Catalyst 9300X with 25G SFP28 uplinks. Inter-site replication latency dropped from 8-12 ms (over MPLS) to 0.4 ms (over fibre). Cost: dark-fibre rental SAR 18,000/month + SFP28 transceivers SAR 4,800 each. The site failover capability enabled them to run a hot-standby architecture, reducing their primary-site SLA load.

---

## 10. Related Topics

- `01_workstation_specifications.md` — endpoint hardware on the drops
- `01_ups_power_protection.md` — power cabling and UPS infrastructure
- `03_server_room_design.md` — MDF/IDF room design
- `04_asset_tagging_lifecycle.md` — labelling and cable asset tracking
- `_TOPIC_FULL/13_hardware_infrastructure.md` — overall hardware playbook
- `_ORGANIZED/operations/installation_and_runbook.md` — installation procedures

---

## 11. Sources

- ANSI/TIA-568.0-D Generic Telecommunications Cabling for Customer Premises (TIA, 2015)
- ANSI/TIA-568.1-D Commercial Building Telecommunications Cabling (TIA, 2015)
- ANSI/TIA-568.2-D Balanced Twisted-Pair Telecommunications Cabling and Components (TIA, 2018)
- ANSI/TIA-568.3-D Optical Fiber Cabling and Components (TIA, 2016)
- ISO/IEC 11801:2017 Information Technology — Generic Cabling Systems
- BICSI Telecommunications Distribution Methods Manual (BICSI, 2020)
- Panduit NetKey System Design Guide (Panduit, 2024)
- CommScope SYSTIMAX SCS Performance Design Guide (CommScope, 2024)
- Belden DataTuff Industrial Ethernet Cable Guide (Belden, 2024)
- Fluke Networks Versiv DSX Series user manual (Fluke, 2024)
- Saudi Building Code SBC 401 Electrical Code (SBCNC, 2018)

---

## 12. Audiences

- **SalisAuto Pre-Sales Engineer** — sites the cabling specification in the BOM
- **Implementation Partner** — manages the cabling subcontract
- **Customer IT Lead** — owns the certification reports and labelling map
- **Cabling Contractor** — installs to this specification
- **Procurement Lead** — buys materials and contracts to the standard
- **Facilities / MEP Engineer** — coordinates with pathways and the building envelope
- **Site Operations Manager** — uses the labelling for troubleshooting
- **Security / Compliance** — verifies PCI segmentation via the VLAN colour scheme
