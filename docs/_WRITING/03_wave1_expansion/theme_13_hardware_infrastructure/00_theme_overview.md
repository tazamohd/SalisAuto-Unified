# Theme 13 — Hardware, Infrastructure & Workstation Specs: Overview

## Executive Summary

SalisAuto / SLIS-GMS is a browser-first platform — but it does not run in a vacuum. Every service-bay tablet, every advisor PC, every kiosk in the customer lobby, every receipt printer at the cashier, every Mada card reader and every MQTT-connected tyre-pressure sensor is part of the *real* product the customer experiences. A perfectly architected backend means nothing if a service advisor's PC reboots into a Windows Update during the morning rush, if the WiFi drops while a technician is uploading a photo of a damaged bumper, or if the receipt printer at delivery jams at the moment a customer is trying to leave the dealership. This theme codifies SalisAuto's hardware playbook: the workstation specifications, network design, mobile device management posture, KSA vendor relationships, POS integration patterns, IoT sensor catalogue and equipment calibration linkages that together ensure the operational reality matches the brochure. The audience is split: implementation partners need it to scope projects; customer IT departments need it to budget; the procurement team needs it to negotiate; the engineering team needs it to test against. The hardware playbook is updated semi-annually, versioned alongside the platform, and forms the appendix to every SLA SalisAuto signs.

## Table of Contents

1. Why a Hardware Playbook Exists
2. The Five Hardware Domains
3. The Procurement Principles
4. The Hardware Reference Architecture
5. Compatibility & Certification Matrix
6. The Total Cost of Ownership Model
7. Vendor Strategy & Multi-Sourcing
8. Lifecycle Management & Refresh Cadence
9. Sustainability & E-Waste Disposal
10. Roles, Responsibilities & Decision Rights
11. Use Cases
12. Related Topics
13. Sources
14. Audiences

---

## 1. Why a Hardware Playbook Exists

### 1.1 The "browser-first" trap

SalisAuto is marketed as a browser-first platform: any modern Chromium browser, any reasonably specified PC, any reasonably reliable network. That sales pitch is true in the same way that "anyone with a driving licence can drive a car" is true — accurate at the surface, dangerous if interpreted as "no preparation required". Real customer onboardings during 2024-2025 produced a recurring pattern of failure that had nothing to do with the SalisAuto code: a customer would specify the cheapest possible advisor PC, discover after two weeks that loading the work-order screen took eleven seconds because the machine had 4 GB of RAM and a spinning-disk drive shared with three Chrome tabs of WhatsApp Web, then escalate to SalisAuto support claiming the platform was slow. Each one of those incidents cost an engineer half a day, eroded the customer's confidence in the platform, and produced a churn risk that had nothing to do with the product's intrinsic quality. The hardware playbook is the document that prevents the repeat occurrence: it specifies the minimum, recommended and premium configurations for each role, identifies the named SKUs available through KSA distribution, and codifies a procurement workflow that lets the customer's IT team buy correctly the first time.

### 1.2 The "hardware is the customer's problem" fallacy

A naive software vendor's position is "we ship software; what hardware you run it on is your problem". That position is legally defensible and operationally suicidal. The customer does not separate the experience: when the platform feels slow because the WiFi is poor, the customer says "SalisAuto is slow". When the receipt printer drops a connection mid-transaction, the customer says "SalisAuto crashed". The hardware playbook converts the customer's hardware decisions from "their problem" to "a joint problem we have a defined position on" — SalisAuto specifies, the customer (or implementation partner) procures, and the support engagement is bounded by whether the customer's deployed hardware matches the specification.

### 1.3 The SLA linkage

Every customer SLA SalisAuto signs is qualified by Annexe H — Approved Hardware & Network Configuration. The annexe references this theme. Performance commitments (page-load times, kiosk responsiveness, mobile-app sync latency) are conditional on the customer running on hardware that meets at minimum the "Recommended" tier and on a network that meets the bandwidth, latency and jitter targets specified in `02_network_connectivity.md`. The annexe is not a get-out clause used to deny support; it is the contractual mechanism that lets both parties have a sensible conversation about the source of a performance problem.

---

## 2. The Five Hardware Domains

The playbook is organised into five domains. Each has a primary owner (functional lead at the customer site) and a secondary owner (SalisAuto implementation engineer).

### 2.1 Workstations & Desktops

Service advisor PCs, manager desktops, parts counter terminals, finance and admin workstations. The most numerically significant category — a 40-bay dealership might deploy 25-35 desktop endpoints. Detailed in `01_workstation_specifications.md`. Primary owner: customer IT lead.

### 2.2 Mobile & Tablet Devices

Technician tablets in the service bay (rugged, drop-tested, glove-friendly), inspection tablets at the reception lane, manager iPads for floor-walking dashboards, courier scan-guns for parts dispatch. Detailed in `01_workstation_specifications.md` (tablet section) and `03_mobile_device_management.md` (MDM enrolment). Primary owner: customer operations manager.

### 2.3 Peripherals & POS

Barcode scanners (parts identification, work-order tracking), receipt printers (ZATCA-compliant tax invoices), cash drawers, Mada/credit card readers, label printers (parts bins, customer property tags), signature pads (work-order acceptance). Detailed in `01_workstation_specifications.md` and `05_pos_hardware_integration.md`. Primary owner: customer cashier/finance lead.

### 2.4 Customer-Facing Hardware

Lobby kiosks (self check-in), digital signage (queue display, promotional content), waiting-area iPads (entertainment, satisfaction surveys), exterior license-plate-recognition cameras. Detailed across `01_workstation_specifications.md` and references the digital-signage module documented in the master `22_emerging_technologies.md`. Primary owner: customer experience lead.

### 2.5 IoT & Sensor Layer

Bay environment sensors (temperature, humidity for parts storage), compressor and lift vibration sensors (predictive maintenance), energy monitoring (sustainability dashboard), connected diagnostic equipment (OBD scanners, alignment machines, tyre balancers via OEM APIs). Detailed in `06_iot_sensor_catalogue.md` and `07_equipment_calibration_maintenance.md`. Primary owner: customer workshop manager / facilities.

```
                  +-----------------------------+
                  |   SalisAuto Cloud Platform  |
                  +--+-----------+----------+---+
                     |           |          |
            HTTPS/WS |   HTTPS   | MQTT/TLS |  HTTPS
                     |           |          |
        +------------+    +------+-----+    +---------+
        |                 |            |              |
   +----v-----+    +------v-----+ +----v----+   +-----v-----+
   |Workstation|    | Mobile/    | | Customer-|   |  IoT &    |
   | & Desktop |    | Tablet     | | Facing   |   |  Sensors  |
   +-----+----+    +------+-----+ +----+-----+   +-----+-----+
         |               |             |               |
    +----v-----+   +-----v-----+ +-----v-----+   +-----v-----+
    |Peripherals|   | Scan-guns | | Kiosks,  |   | MQTT      |
    | + POS    |   | Inspection| | Signage, |   | Gateway   |
    |          |   | Tablets   | | Cameras  |   | (LAN)     |
    +----------+   +-----------+ +-----------+   +-----------+
```

---

## 3. The Procurement Principles

The playbook is opinionated. It rejects the "anything goes" model and the "one approved SKU forever" model in favour of a tiered, named-vendor, multi-sourced approach.

### 3.1 Principle 1 — Three tiers, always

Every role has a Minimum, Recommended and Premium specification. Minimum is the floor below which SalisAuto will not contractually commit to performance. Recommended is the configuration most customers will buy. Premium is the configuration for high-volume customers and OEM-flagship deployments. This avoids forcing the customer into a single price point and avoids the trap of "minimum spec means you must buy minimum spec".

### 3.2 Principle 2 — Named SKUs, never generic descriptions

A specification that says "Intel Core i5 or equivalent" is unhelpful. A specification that says "Dell OptiPlex 7020 SFF (i5-14500, 16 GB DDR4, 512 GB NVMe) or Lenovo ThinkCentre M70q Gen 5 (i5-14400T, 16 GB, 512 GB)" is a procurement document. The playbook names SKUs. Named SKUs are reviewed semi-annually because vendor product lines refresh.

### 3.3 Principle 3 — At least two vendors per category, never one

Single-vendor dependence is a procurement risk: stock shortages, price increases, end-of-life surprises. Every category in the playbook lists at least two viable SKUs from at least two distinct OEMs. The KSA-specific document `04_ksa_hardware_vendor_recommendations.md` extends this to distributor-level redundancy (Jarir + Extra + B-tech for retail; Almutlaq + STC Solutions for enterprise).

### 3.4 Principle 4 — TCO over CAPEX

A SAR 1,800 PC that needs replacing in 24 months is more expensive than a SAR 3,600 PC that lasts 60 months once installation, downtime, support and disposal are factored. The playbook quantifies TCO per tier and per category in Section 6 and feeds the customer ROI calculator.

### 3.5 Principle 5 — KSA-first sourcing, global-spec parity

Every specification listed must be available from KSA-based distribution with maximum 10-day lead time and local-warranty coverage. Specifications that are only available via grey-market import are excluded — they create warranty and ZATCA-import compliance issues for the customer. The KSA vendor matrix (`04_ksa_hardware_vendor_recommendations.md`) is the canonical source of "what you can actually buy in Riyadh next week".

### 3.6 Principle 6 — Refresh cycles are designed, not accidental

Workstations refresh every 48-60 months on a rolling cohort basis (replace 20-25% of fleet per year). Mobile tablets refresh every 30-36 months. POS peripherals refresh every 60-72 months. IoT sensors are designed for 10-year service life with battery-replacement schedules at 24-month intervals. These cadences are budgeted, not surprises.

### 3.7 Principle 7 — Sustainability is a procurement criterion

KSA Vision 2030 sustainability goals and SalisAuto's own ESG positioning require that procurement consider energy efficiency (ENERGY STAR, EPEAT), recyclable packaging, manufacturer take-back schemes and Restriction of Hazardous Substances (RoHS) compliance. Section 9 elaborates.

---

## 4. The Hardware Reference Architecture

### 4.1 The standard 40-bay dealership configuration

```
Reception / Customer Lobby
  - 2x Elo I-Series 22" touch kiosks (self check-in)
  - 1x 55" digital signage display (queue board)
  - 1x reception PC (Dell OptiPlex 7020)
  - 1x ALPR camera (entrance gate)
  - 1x lobby iPad x 2 (entertainment, survey)

Service Advisor Bays (x8)
  - 8x Dell OptiPlex 7020 SFF (i5/16GB/512GB)
  - 8x Dell P2422H 24" monitor
  - 8x Honeywell Voyager 1450g barcode scanner
  - 8x Epson TM-T88VII receipt printer
  - 8x signature capture pad (Topaz SigLite 1x5)

Workshop Bays (x40)
  - 20x Samsung Galaxy Tab Active5 (technician tablets, shared between bays)
  - 5x Zebra TC22 inspection scanners
  - 10x bay environment sensors (Milesight EM310 / EM320)
  - 4x compressor vibration sensors (Banner Q45VR2)
  - 40x bay digital signage / job-display monitors (TBD per bay design)

Parts Department
  - 3x Dell OptiPlex 7020 SFF (parts counter)
  - 2x Zebra DS2208 corded barcode scanners
  - 2x Brother QL-820NWB label printers (parts bin tagging)
  - 5x Zebra TC22 mobile scanners (warehouse picking)

Cashier / Finance
  - 2x Dell OptiPlex 7020 SFF
  - 2x Epson TM-T88VII receipt printers (ZATCA-compliant)
  - 2x APG VB320 cash drawers
  - 2x Mada-certified PIN-pad (Ingenico Lane/3000 or PAX A920)

Management
  - 4x Dell Latitude 5450 laptops (managers)
  - 2x Apple iPad Pro 12.9" (floor-walking dashboards)
  - 1x 65" boardroom screen for KPI display

Network Spine
  - 1x SD-WAN edge appliance (Fortinet FortiGate 100F or Cisco Meraki MX85)
  - 8x WiFi-6 access points (Ubiquiti U6-LR or Aruba AP-505)
  - 2x PoE+ switches (Cisco Catalyst CBS350-48FP)
  - 1x MQTT gateway (Industrial PC, edge-local IoT broker)
  - 1x 4G/5G failover modem (Cradlepoint AER2200 or Cisco IR1101)
```

### 4.2 The smaller 8-bay independent garage configuration

Same architectural skeleton, scaled: 2-3 advisor PCs, 4-6 technician tablets, single kiosk, single signage display, single WiFi-6 AP, no SD-WAN (router-based failover), MQTT optional.

### 4.3 The flagship OEM dealership configuration

Doubles the recommended tier in nearly every category, adds VR showroom hardware (Meta Quest 3 fleet, see `22_emerging_technologies.md`), adds AR overlay tablets (iPad Pro 12.9" with LiDAR), adds drone-inspection hardware (DJI Mavic 3 Enterprise), adds redundant SD-WAN.

---

## 5. Compatibility & Certification Matrix

SalisAuto maintains a certified-hardware list. Every named SKU is tested against the platform during a quarterly certification window. The matrix records:

| Category | SKU | Tested Browser | Tested OS | Driver Version | Certified Until | Notes |
|----------|-----|----------------|-----------|----------------|------------------|-------|
| Receipt printer | Epson TM-T88VII | n/a | Win 11 23H2 | EPSON Advanced Printer Driver v6.10 | 2026-12-31 | ZATCA-compliant template tested |
| Barcode scanner | Honeywell Voyager 1450g | n/a | Win 11 / Android 14 | n/a (HID) | 2026-12-31 | USB-HID, no driver |
| Mada PIN-pad | Ingenico Lane/3000 | n/a | n/a (semi-integrated) | Firmware 4.12 | 2026-06-30 | Re-certify after firmware |
| Workstation | Dell OptiPlex 7020 SFF | Chrome 132+ | Win 11 23H2 / Win 11 24H2 | n/a | 2027-06-30 | Tested at 16/32 GB |
| Tablet | Samsung Galaxy Tab Active5 | Chrome 132+ | Android 14 | n/a | 2026-12-31 | Tested with glove mode |
| Kiosk | Elo I-Series 22" | Edge 132+ | Android 13 / Win 11 IoT | n/a | 2026-12-31 | Kiosk lockdown verified |
| ALPR camera | Hikvision DS-TCG225 | n/a | edge appliance | Firmware 5.7.x | 2026-12-31 | Tested with edge LPR module |
| MQTT gateway | Advantech UNO-2271G | n/a | Ubuntu 22.04 LTS | Mosquitto 2.0.x | 2026-12-31 | Local broker + TLS uplink |
| Bay env sensor | Milesight EM310-UDL | n/a | LoRaWAN | Firmware 3.4 | 2027-12-31 | Battery 5y |

The full certified-hardware list lives in the SalisAuto QA wiki and is enumerated per SKU in the per-topic documents.

---

## 6. The Total Cost of Ownership Model

The TCO model converts capital costs into 5-year fully-loaded costs. The formula:

```
TCO_5yr = CAPEX
        + (Annual_Energy * 5)
        + (Annual_Support * 5)
        + Installation_Cost
        + (Annual_Downtime_Cost * Expected_Outage_Hours)
        + Disposal_Cost
        - Residual_Value
```

### 6.1 Worked example — advisor PC

Minimum tier (Lenovo ThinkCentre M70s baseline, i3/8GB/256GB, SAR 2,200 retail):
- CAPEX: 2,200
- Energy 5y: 60W idle * 10h/d * 250d * 5y * SAR 0.32/kWh = 240
- Support (out-of-warranty after 3y): SAR 400/y * 2y = 800
- Installation: 200
- Downtime cost: 8 incidents/y * 2h * SAR 250/h = 4,000 * 5y = 20,000
- Disposal: 80
- Residual at 5y: 100
- **TCO_5yr: 23,420 SAR**

Recommended tier (Dell OptiPlex 7020 SFF, i5/16GB/512GB NVMe, SAR 3,800):
- CAPEX: 3,800
- Energy 5y: 50W idle * 10h/d * 250d * 5y * 0.32 = 200
- Support: ProSupport 5y included
- Installation: 200
- Downtime cost: 2 incidents/y * 2h * SAR 250 * 5y = 5,000
- Disposal: 80
- Residual at 5y: 250
- **TCO_5yr: 9,030 SAR**

The Recommended tier costs 73% less over 5 years despite a 73% higher CAPEX. The downtime cost dominates — and downtime is what differentiates the tiers.

### 6.2 Sensitivity

The model is sensitive to assumed downtime cost (SAR 250/h is conservative for a service advisor; the real number including missed appointments and customer dissatisfaction is higher). Customers running the model in the ROI calculator can tune assumptions; the defaults are deliberately conservative.

---

## 7. Vendor Strategy & Multi-Sourcing

### 7.1 The KSA distribution landscape

The KSA hardware distribution market has four primary channels:

1. **Retail** — Jarir Bookstore, Extra, eXtra (Carrefour subsidiary), B-tech. Good for small quantities, weak on volume pricing, immediate availability.
2. **B2B distribution** — Almutlaq, Mannai ICT (cross-border from UAE), STC Solutions, Mobily Business. Good for volume, project pricing, warranty bundling.
3. **OEM direct** — Dell Saudi Arabia, HP Saudi Arabia, Lenovo via Almutlaq, Apple via authorised resellers. Good for enterprise SLAs, configuration customisation.
4. **Specialist verticals** — Zebra/Honeywell rugged via Almutlaq Information Technology, Epson printers via local distributor network, IoT sensors via M2M distributors (Avnet, Arrow).

The vendor-recommendations document (`04_ksa_hardware_vendor_recommendations.md`) maps each named SKU to at least two distribution channels with current pricing, warranty terms and lead times.

### 7.2 The negotiation playbook

Volume-tiered pricing is universally available. Customers should:
- Aggregate procurement across all sites for the year, not bay-by-bay
- Negotiate 3-year frame agreements with price-protection clauses
- Require NBD (Next Business Day) on-site warranty for advisor PCs
- Require swap-out (not repair) for tablets and POS peripherals
- Capture spare-parts pricing in the original agreement

SalisAuto's procurement-services offering (optional add-on) provides a managed-procurement service that aggregates demand across SalisAuto customers and negotiates favourable rates. Adoption is voluntary.

---

## 8. Lifecycle Management & Refresh Cadence

### 8.1 Rolling cohort refresh

The playbook prescribes rolling refresh: replace 20-25% of the workstation fleet per year. This:
- Smooths the capital expense (4-5 years of predictable spend, not a big-bang every 5 years)
- Avoids fleet-wide obsolescence
- Allows staggered driver/OS migrations
- Aligns with depreciation cycles for accounting

### 8.2 Refresh triggers

A workstation is refreshed when *any* of the following are true:
- Hardware age exceeds 60 months from purchase
- Vendor warranty expires (Dell ProSupport typically 5 years)
- OS reaches end of support (Win 11 24H2 EoS roadmap published)
- Repeated incident frequency exceeds 4 per year
- User role escalates (e.g., advisor promoted to manager — laptop refresh)

### 8.3 The decommission workflow

Decommissioned hardware follows a documented chain-of-custody:
1. Asset audit and SalisAuto deregistration (Intune/Jamf retirement)
2. Data sanitisation per NIST SP 800-88 Rev 1 (cryptographic erase for SED, ATA Secure Erase for HDD)
3. Sanitisation certificate filed in compliance archive
4. Resale to certified refurbisher or recycling to RoHS-compliant disposer
5. Asset register marked retired with serial cross-reference

The customer's CISO or DPO countersigns the sanitisation certificate for any device that processed personal data — which, for SalisAuto, is essentially every endpoint.

---

## 9. Sustainability & E-Waste Disposal

### 9.1 The KSA regulatory environment

The KSA National Environment Strategy (2023) and the Ministry of Environment, Water and Agriculture's E-Waste Regulation (draft 2024) require businesses to dispose of IT equipment through licensed e-waste processors. The playbook references licensed disposers including Saudi Investment Recycling Company (SIRC) and Tadweer-affiliated processors. Customers must retain disposal certificates for 7 years for ZATCA audit purposes.

### 9.2 EPEAT and ENERGY STAR

Recommended-tier SKUs are EPEAT Silver minimum. Premium-tier SKUs are EPEAT Gold. ENERGY STAR 8.0 compliance is required for all desktop and laptop SKUs. The certification rationale is documented per SKU in `04_ksa_hardware_vendor_recommendations.md`.

### 9.3 Manufacturer take-back

Dell, HP and Lenovo all offer take-back schemes in KSA via their authorised distribution. Apple Trade In is available via authorised resellers. SalisAuto's procurement-services offering aggregates take-back across customer fleets to negotiate favourable rates.

---

## 10. Roles, Responsibilities & Decision Rights

### 10.1 RACI for hardware decisions

| Decision | SalisAuto Eng | Implementation Partner | Customer IT | Customer Ops | Customer CFO |
|----------|:-------------:|:---------------------:|:-----------:|:------------:|:-----------:|
| Hardware spec selection | C | R | A | C | I |
| Vendor selection | I | R | A | C | C |
| Network design | C | R | A | I | I |
| MDM platform choice | C | C | R/A | I | I |
| Procurement budget | I | C | C | C | R/A |
| Installation scheduling | I | R | C | A | I |
| Refresh cycle planning | C | C | R | C | A |
| Decommissioning | I | C | R/A | I | I |
| Sustainability compliance | I | C | C | C | R/A |

(R = Responsible, A = Accountable, C = Consulted, I = Informed)

### 10.2 Where SalisAuto refuses to be the decision-maker

SalisAuto explicitly does not select the customer's hardware vendor, does not negotiate the customer's pricing (except through the optional procurement-services offering), and does not own the customer's MDM tenancy. SalisAuto's role is to specify, to certify and to advise. The decision rights rest with the customer.

---

## 11. Use Cases

### 11.1 Use Case — Greenfield 40-bay dealership opening

A new Toyota dealership in Jeddah is opening in 90 days. The customer's IT lead, the implementation partner and SalisAuto's pre-sales engineer use the playbook to produce a hardware BOM in 4 hours. The BOM lists 32 workstations, 25 tablets, 12 scanners, 6 receipt printers, 4 kiosks, 3 signage displays, the network spine and the IoT sensor pack — total SAR 412,000 capex. Procurement is split: PCs and monitors through Almutlaq with a 90-day frame agreement, peripherals through Jarir for in-stock immediacy, sensors through Avnet on a 6-week LoRaWAN project lease. Installation completes 12 days before opening; SalisAuto certification engineer signs off Annexe H two days before go-live.

### 11.2 Use Case — Independent garage upgrading from paper

A 6-bay independent garage in Dammam wants to adopt SalisAuto but has zero existing IT (handwritten work orders, no internet). The customer's owner uses the playbook's smaller-configuration recipe and a SalisAuto-provided Starter Kit BOM: 2 advisor PCs (refurbished i5/8GB/256GB, SAR 1,400 each from a certified refurbisher), 4 entry-level Android tablets (Samsung Tab A9+, SAR 800 each), 1 receipt printer, 1 barcode scanner, 1 WiFi-6 router with built-in 4G failover. Total CAPEX SAR 6,800. The garage is operational on the platform within 14 days.

### 11.3 Use Case — Fleet operator with 200 vehicles and 4 sites

A fleet operator wants to deploy SalisAuto across 4 maintenance bays in Riyadh, Jeddah, Dammam, Abha. The playbook drives a multi-site design that emphasises consistency: every site has identical SKU lists, identical MDM enrolment profiles, identical network design. This lets the customer's central IT team manage all 4 sites from one Intune tenancy and one Meraki dashboard. Total CAPEX SAR 1.1M, with SAR 70K of negotiated savings from aggregate-volume procurement.

### 11.4 Use Case — OEM flagship with VR showroom

A flagship Lexus dealership in Riyadh wants the premium-tier configuration including the emerging-tech stack. The playbook's Premium tier adds: Meta Quest 3 fleet (6 headsets, SAR 12,000 total) for VR showroom; iPad Pro 12.9" M4 (4 units, SAR 18,000 total) for AR overlay; DJI Mavic 3 Enterprise drone with thermal sensor (SAR 28,000) for body-inspection workflows. The customer's IT lead enrols the AR/VR hardware into Jamf Pro alongside their existing Apple fleet. The premium-tier rollout costs SAR 720K all-in.

### 11.5 Use Case — Hardware refresh under budget pressure

An existing 5-year SalisAuto customer hits the workstation refresh cycle in 2026. The customer CFO requests options for deferring the refresh by 12 months. The playbook's lifecycle section recommends the rolling-cohort approach: refresh only the oldest 30% of the fleet immediately, defer the remainder by one budget year, accept the increased incident risk on the deferred cohort. The customer's IT lead presents both options to the board with the TCO sensitivity tables from Section 6; the rolling-cohort approach is approved.

---

## 12. Related Topics

- `01_workstation_specifications.md` — detailed SKU specs by role
- `02_network_connectivity.md` — bandwidth, WiFi, SD-WAN
- `03_mobile_device_management.md` — Intune/Jamf/Workspace ONE
- `04_ksa_hardware_vendor_recommendations.md` — KSA SKU + price matrix
- `05_pos_hardware_integration.md` — POS peripherals + ZATCA + PCI
- `06_iot_sensor_catalogue.md` — sensors + MQTT
- `07_equipment_calibration_maintenance.md` — calibration + ISO 17025
- `_TOPIC_FULL/10_integrations.md` — integration patterns
- `_TOPIC_FULL/22_emerging_technologies.md` — IoT, AR/VR, MDM, digital signage
- `_ORGANIZED/security_compliance/` — security posture inherited by hardware
- Theme 12 — DR/BCP — hardware failure scenarios

---

## 13. Sources

- Dell ProSupport KSA SLA matrix (Dell Technologies KSA, 2025)
- HP CarePack terms and conditions, KSA territory (HP Saudi Arabia, 2025)
- Lenovo Premier Support service description (Lenovo KSA, 2025)
- Apple Business Manager regional terms (Apple Inc., 2025)
- Samsung Knox enterprise documentation (Samsung Electronics, 2025)
- Zebra OneCare Service Contracts (Zebra Technologies, 2025)
- Honeywell Productivity Solutions warranty (Honeywell, 2025)
- Epson Advanced Printer Driver release notes (Epson, 2025)
- Microsoft Intune licensing and feature matrix (Microsoft, 2025)
- Jamf Pro feature documentation (Jamf, 2025)
- VMware Workspace ONE UEM admin guide (Omnissa, 2025)
- ZATCA E-Invoicing Phase 2 hardware integration guide (ZATCA, 2024)
- SAMA PCI-DSS scope guidance for card-present merchants (SAMA, 2024)
- KSA Ministry of Environment E-Waste Regulation draft (MEWA, 2024)
- NIST SP 800-88 Rev 1 — Guidelines for Media Sanitization (NIST, 2014)
- EPEAT registry — desktops, laptops, displays (GEC, 2025)
- ENERGY STAR 8.0 Computer Specification (US EPA, 2020)
- Vendor catalogues — Jarir, Extra, B-tech, Almutlaq, Mannai ICT (2025-2026)

---

## 14. Audiences

- **Customer IT Lead** — primary owner; uses the playbook to brief procurement and to budget
- **Implementation Partner** — uses the playbook to scope and deliver projects
- **SalisAuto Pre-Sales Engineer** — uses the playbook to BOM customer deployments
- **Customer CFO** — uses the TCO model for capex planning
- **Customer Operations Manager** — uses workstation and tablet sections for floor planning
- **Customer CISO / DPO** — uses MDM and decommissioning sections for compliance
- **Procurement Lead** — uses vendor matrix for negotiation
- **Workshop Manager / Facilities** — uses IoT and calibration sections
