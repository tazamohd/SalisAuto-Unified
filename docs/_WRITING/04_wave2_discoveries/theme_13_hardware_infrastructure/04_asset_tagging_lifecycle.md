# Theme 13.W2.4 — Asset Tagging & Hardware Lifecycle

## Executive Summary

This document is the canonical hardware-asset-management standard for SalisAuto / SLIS-GMS deployments — how every PC, monitor, tablet, scanner, printer, UPS, switch, router, AP, server, rack and peripheral is tagged, tracked, warrantied, refreshed and disposed of across its useful life. It defines the asset-tag format (barcode + QR + RFID alternatives), the asset record fields, the warranty-renewal cadence, the planned refresh cycles by category (3 years for tablets, 5 years for workstations, 7 years for servers), the asset-record integration with the SalisAuto platform's Asset Module, and the end-of-life disposal pathway covering e-waste recycling under KSA's National Centre for Waste Management (MWAN) regulations and PDPL-compliant data-bearing-device sanitisation (NIST 800-88, KSA SDAIA guidance). It includes a complete vendor matrix for tag-printing supplies and KSA-licensed e-waste recyclers with cost benchmarks.

## Table of Contents

1. Why Asset Tagging Matters
2. Tag Formats & Numbering Scheme
3. The Asset Record Standard
4. Tag-Printing Supply Chain & Hardware
5. Warranty Management Cadence
6. Refresh Cycles by Category
7. End-of-Life Disposal & PDPL Sanitisation
8. KSA E-Waste Recycler Matrix
9. Use Cases
10. Related Topics
11. Sources
12. Audiences

---

## 1. Why Asset Tagging Matters

### 1.1 The cost of untracked assets

A SalisAuto site without disciplined asset tracking typically experiences:

- 6-12% "missing" hardware per year (laptops not returned at offboarding, scanners walked off, monitors swapped between desks without paper trail)
- 18-25% of warranty claims rejected because the serial number can't be matched to the purchase invoice
- 3-5x longer mean time to repair because the tech can't quickly identify the asset
- Audit findings every year on Fixed-Asset Register reconciliation

The cost of tagging — typically SAR 3-8 per asset for the tag, plus 5-10 minutes labour to register — is recovered in less than a year through reduced loss and faster service.

### 1.2 The asset-management decision drivers

The system must support:

- **Operational** queries — "where is laptop SN12345?", "which scanner is at counter 3?"
- **Financial** queries — "what's the net book value of IT assets at Site Riyadh-1?", "show all assets >SAR 5,000 acquired before 2022 for depreciation review"
- **Warranty** queries — "which devices are out of warranty in Q3?", "show all premium-support contracts due for renewal"
- **Compliance** queries — "show all PCI-scope devices and their patch status", "produce the e-waste destruction certificates for the SDAIA audit"
- **Refresh** planning — "what's the 3-year roadmap of refresh budget?", "which devices are due for refresh next quarter?"

### 1.3 The SalisAuto Asset Module

The SalisAuto platform includes an Asset Module (covered in detail in `_TOPIC_FULL/13_hardware_infrastructure.md`) that holds the canonical asset record. This document specifies the data model and the tagging scheme that feed that module.

---

## 2. Tag Formats & Numbering Scheme

### 2.1 The numbering scheme

Every asset has a unique SalisAuto Asset ID (SAID) in the format:

```
SAID-<Org>-<Site>-<Category>-<Sequence>
e.g. SAID-TYJ-RYH01-LP-00427
```

Where:
- `<Org>` is the 3-character organisation code (TYJ = Toyota-Jed, NSN = Nissan-Riy, etc.)
- `<Site>` is the 5-character site code (RYH01 = Riyadh Site 1, JED02 = Jeddah Site 2)
- `<Category>` is the 2-character category code (LP=laptop, WS=workstation, MO=monitor, TB=tablet, SC=scanner, PR=printer, SP=signature pad, CD=cash drawer, KI=kiosk, SG=signage, SW=switch, AP=access point, FW=firewall, SR=server, UP=UPS, RK=rack, PD=PDU, GE=generator, AT=ATS)
- `<Sequence>` is a 5-digit zero-padded sequential number

### 2.2 Tag physical formats

| Format | Description | Use | Cost per tag |
|--------|-------------|-----|--------------|
| Printed paper label | Brother PT-P900W on TZe-251 24mm white | Indoor temperature-stable equipment | SAR 0.40 |
| Printed polyester label | Brother PT-P900W on TZe-FX251 flexible polyester | Cables, curved surfaces | SAR 0.70 |
| Tamper-evident metallized | Pre-printed Tamper-Evident Asset Tag (TEAT) | Workstations, monitors, financial-asset register items | SAR 3.50 |
| Aluminium-anodised | Laser-etched anodised aluminium plate (Marking Services Inc. or KSA equivalent) | Workshop equipment, harsh environments | SAR 8-15 |
| Passive UHF RFID | Confidex Carrier Tough on Metal or Steelwave Micro | Bulk inventory, large fleets, automated reads | SAR 7-18 |

### 2.3 What's on the tag

Every tag carries:

1. The SAID in human-readable form (top line, 12-point font equivalent)
2. The same SAID encoded as a Code 128 barcode (mid-row)
3. The same SAID encoded as a QR code (right side) — QR has built-in error correction and survives scuffs
4. The asset category icon (laptop / printer / etc.) for fast visual sorting
5. The customer name or logo (optional, on premium tags)

ASCII example layout:

```
+----------------------------------------+
| TOYOTA-RIYADH-1     [laptop icon]      |
| SAID-TYJ-RYH01-LP-00427                |
| |||||| ||| |||| ||||| |||| (barcode)   |
|                                  [QR]  |
| Property of Toyota Saudi Arabia LLC    |
| Report loss: +966-11-XXX-XXXX          |
+----------------------------------------+
```

### 2.4 The RFID alternative

For high-volume environments (parts warehouses, large fleet operators), passive UHF RFID enables read-without-line-of-sight inventory. The use cases:

- Walk-through audit (handheld reader, walk a corridor, read every asset in 60 seconds)
- Asset-exit detection (RFID portal at exit door alerts on unauthorised asset movement)
- Parts-bin inventory (every bin tagged; reader confirms stock location)

RFID cost premium (SAR 6-15/tag + reader infrastructure SAR 18,000-65,000) typically pays back in environments with >500 assets and active inventory operations. Smaller deployments use barcode/QR only.

---

## 3. The Asset Record Standard

### 3.1 The minimum record fields

| Field | Type | Example | Source |
|-------|------|---------|--------|
| Asset ID (SAID) | string PK | SAID-TYJ-RYH01-LP-00427 | Generated |
| Category | enum | Laptop | Manual |
| Manufacturer | string | Dell | Manual |
| Model | string | Latitude 5450 | Manual |
| Serial Number | string | 5XK7Z73 | Auto from BIOS / manual |
| Service Tag (Dell) / SKU | string | 5XK7Z73 | Manual |
| Purchase date | date | 2025-08-12 | Invoice |
| Purchase price (SAR ex-VAT) | money | 6,450.00 | Invoice |
| Purchase order / invoice ref | string | PO-2025-0843 | Invoice |
| Supplier | string | Almoayyed Computers | Invoice |
| Warranty start | date | 2025-08-12 | Calculated |
| Warranty end | date | 2030-08-11 | Calculated |
| Warranty type | string | ProSupport Plus 5y NBD | Invoice |
| Location | FK | Riyadh-1 / Floor 2 / Service Lane 4 | Manual |
| Assigned to | FK (person) | Ahmed Al-Saud (Service Advisor 12) | Manual |
| Status | enum | In Service / In Stock / Repair / EOL / Disposed | Manual |
| Custodian responsibility | FK (role) | Service Manager Riyadh-1 | Manual |
| MAC address (if networked) | string | A4:BB:6D:12:34:56 | Auto from DHCP |
| IP assignment | string | DHCP via Aruba IPAM | Auto |
| Patch / firmware level | string | OS Build 22631.4602 | Auto from Intune |
| Last seen | datetime | 2026-05-30 14:23 | Auto from Intune / SCCM |
| Refresh due | date | 2030-08-12 | Calculated from category |

### 3.2 Auto-population sources

The Asset Module integrates with:

- **Microsoft Intune** — pushes inventory of managed Windows + Android devices nightly
- **Jamf Pro** — pushes Apple device inventory nightly
- **Dell Premier Connect API / TechDirect** — looks up Dell service tags for warranty + entitlement
- **HP Care Pack registration API** — looks up HP warranty
- **Lenovo Warranty Lookup API** — Lenovo warranty
- **Network DHCP & DNS** — populates MAC, IP, last-seen for any IP-connected asset
- **SNMP polling** — populates UPS, switch, AP firmware version & status

The SalisAuto Asset Module reconciles these sources daily and flags discrepancies (e.g., "asset SN12345 not seen in 30 days — has it moved?").

### 3.3 The financial-register reconciliation

Monthly reconciliation between the Asset Module and the customer's Fixed-Asset Register (in their ERP — SAP / Oracle / Microsoft D365):

- Each asset > SAR 2,000 (the standard SalisAuto capitalisation threshold; ZATCA SAR 2,000 default) maps to one Fixed-Asset Register line
- Depreciation method: straight-line over useful life (see refresh-cycle section)
- The Module exports a monthly CSV for the ERP import
- The CFO signs off the reconciliation; variances investigated

---

## 4. Tag-Printing Supply Chain & Hardware

### 4.1 The on-site printer

For sites that generate volume (large dealerships, fleet ops):

- **Brother PT-P900W** label printer (24 mm) — SAR 1,850 — desktop, network-capable, prints all standard labels
- TZe-251 cassette (24 mm white standard) SAR 65 per cassette, ~600 labels
- TZe-FX251 cassette (24 mm flexible) SAR 95 per cassette, ~480 labels

For low-volume sites:

- **Brother PT-D610BT** — SAR 480 — desktop, prints up to 18mm tape
- Cassettes as above

### 4.2 The pre-printed alternative

For sites with low printing capability or for high-value asset tags (TEAT):

- Bulk order of pre-printed tamper-evident tags from a KSA print vendor (TagMaster Arabia, Saudi Print Solutions) — typically 1,000-tag minimum order
- Cost SAR 3.50-7.00 per tag for TEAT
- 12-week lead time for first order; 4-week for repeats

### 4.3 The barcode-scanner ecosystem

Every site keeps at least one general-purpose scanner for asset reads:

- Honeywell Voyager 1450g — SAR 580 — handles barcode + QR
- Zebra DS2208 — SAR 720 — handles barcode + QR

Mobile audit:

- Zebra TC22 mobile computer with built-in scanner — SAR 6,500 — runs the SalisAuto Asset Module audit app

### 4.4 Tagging workflow

1. Asset arrives at site (typically from a Purchase Order)
2. Receiving clerk opens the SalisAuto Asset Module mobile app on a TC22
3. Scans the manufacturer's serial barcode on the carton or device
4. The app pre-fills manufacturer/model/serial; clerk confirms location and assignee
5. The app generates the next SAID from the sequence
6. The clerk prints the asset tag from the Brother PT-P900W (Bluetooth link)
7. The clerk applies the tag in the designated position (top-right of laptop lid, bottom of monitor, etc.)
8. The asset is now in service

Time per asset: 4-6 minutes for new tagging, 1-2 minutes for receiving an existing-tagged asset.

---

## 5. Warranty Management Cadence

### 5.1 The warranty types

| Type | Description | Coverage | Cost-add vs base |
|------|-------------|----------|-------------------|
| Base / depot | Send to manufacturer service centre; pay shipping; 5-15 day turnaround | Parts + labour | Included |
| NBD On-site | Next-business-day technician on-site | Parts + labour + travel | 8-15% of unit |
| Mission-Critical / Premium | 4-hour response, 24x7 | Parts + labour + travel + remote diagnostic + accidental damage option | 25-40% of unit |
| Accidental Damage Protection | Covers drop/spill/break | Parts + labour for accidents | 10-15% of unit |
| Keep Your Hard Drive | Allows retention of failed drive for PDPL/PCI compliance | Drive returned at no cost on swap | 5-8% of unit |

### 5.2 The warranty-by-category recommendation

| Category | Recommended warranty |
|----------|----------------------|
| Service-advisor PC | 5y ProSupport NBD |
| Cashier / payment PC | 5y ProSupport Plus 4h + Keep Your Hard Drive |
| Manager laptop | 5y ProSupport Plus + ADP |
| Technician tablet (rugged) | 3y Samsung Enterprise + accidental |
| Inspection tablet (iPad) | 3y AppleCare+ for Business |
| Lobby kiosk | 3y CareSelect + advance exchange |
| Signage display | 3-5y commercial |
| Server | 5y Mission-Critical 4h + Keep Your Hard Drive |
| Network switch | 5y SmartNet / Care 4h |
| Firewall | 5y FortiCare 24x7 |
| UPS | 5y (or 3+2 by vendor); battery often 2y |
| Receipt printer | 5y Epson commercial channel |
| Scanner | 3y manufacturer (Honeywell / Zebra) |

### 5.3 Renewal cadence

The Warranty Manager (a role on the customer's IT team OR a function of the SalisAuto Managed Services offering) runs:

- **Daily** — the Asset Module surfaces warranties expiring within 30 days; warranty manager reviews
- **Monthly** — renewal quote requests issued to suppliers for warranties ending in 90-120 days
- **Quarterly** — a portfolio review with the CFO covering warranties expiring in the next 12 months, the renewal cost vs the asset book value, and the "renew vs refresh" decision

### 5.4 The renew-vs-refresh decision

For an asset coming out of warranty, the decision is:

| Asset age vs refresh cycle | Decision |
|-----------------------------|----------|
| <50% of refresh cycle | Renew warranty (asset is still mid-life) |
| 50-75% | Renew if renewal < 20% of new-unit cost; otherwise budget for refresh |
| 75-100% | Refresh; do not renew (sunk-cost trap) |
| >100% | Out of refresh cycle; emergency replacement plan |

### 5.5 The supplier-channel cost gap

Renewal pricing from the manufacturer's direct portal is typically 8-15% lower than from the third-party reseller. However, the manufacturer's direct channel often does not include local-language support or KSA-specific on-site dispatch. The standard pattern:

- Buy the device through the local reseller (Almoayyed, Naizak) for VAT-compliant invoicing and KSA support
- Renew the warranty directly with the manufacturer if their KSA support is direct (Dell, HP, Lenovo, Apple all have direct KSA support); through the reseller otherwise

---

## 6. Refresh Cycles by Category

### 6.1 The standard cycle table

| Category | Refresh cycle | Useful life | Depreciation |
|----------|---------------|-------------|--------------|
| Service-advisor PC | 5 years | 5 years | Straight-line 20%/year |
| Cashier / payment PC | 5 years | 5 years | Straight-line 20%/year |
| Manager laptop | 4 years | 4 years | Straight-line 25%/year |
| Technician tablet (rugged) | 3 years | 3 years | Straight-line 33%/year |
| Inspection tablet (iPad) | 3 years | 3 years | Straight-line 33%/year |
| Lobby kiosk | 5 years | 5 years | Straight-line 20%/year |
| Signage display | 5 years | 7 years | Straight-line 14.3%/year |
| Server | 5 years standard, 7 years with extended | 7 years | Straight-line 14.3%/year |
| Storage array | 5 years | 5 years | Straight-line 20%/year |
| Network switch | 7 years | 8-10 years | Straight-line 12.5%/year |
| Firewall | 5 years | 5 years (security currency) | Straight-line 20%/year |
| UPS | 7-10 years (with battery replacement at 3y intervals) | 10 years | Straight-line 10%/year |
| Receipt printer | 5 years | 7 years | Straight-line 14.3%/year |
| Scanner | 5 years | 5 years | Straight-line 20%/year |
| Cash drawer | 7+ years | 10 years | Straight-line 10%/year |
| Signage TV (small) | 4 years | 5 years | Straight-line 20%/year |

### 6.2 The rationale per cycle

- **Workstations 5 years** — Intel and AMD platforms make material performance jumps every 4-5 years; the gap between current-generation and 5-year-old is significant in browser performance.
- **Tablets 3 years** — battery degradation and screen wear from daily handling make 4-year-old tablets unreliable; manufacturer security updates often stop at 3-4 years.
- **Manager laptop 4 years** — premium spec depreciates faster; trade-in residual value is higher in years 3-4.
- **Servers 5-7 years** — the BIOS/firmware support window for production hardware (Dell PowerEdge, HPE ProLiant) is typically 7 years from launch. Extending beyond 7 years risks security update gaps.
- **Network 7 years** — switching platforms (Cisco Catalyst 9000, Aruba CX) have long active-development windows; 7 years is the typical Cisco Smart Net Total Care extension boundary.
- **UPS 10 years** — the UPS chassis lasts; batteries are the wear item, refreshed every 3 years.

### 6.3 The refresh budget planning model

The Asset Module's Refresh Planner generates a 5-year refresh forecast:

```
Year   Workstations  Tablets   Servers   Network   Signage   Other   Total (SAR)
2026   42             18        0          0          4         12      218,500
2027   38             24        0          0          6         8       198,300
2028   55             21        0          12         8         15      485,200
2029   48             19        2          18         5         11      612,800
2030   35             26        0          0          7         13      298,000
```

The CFO signs off the 5-year refresh budget in the annual capex plan. Mid-year adjustments are made as actual refresh dates slip or accelerate.

### 6.4 The "early refresh" criteria

A device is refreshed before its planned date if any of:

- Two repair incidents in 6 months
- Out-of-warranty repair cost > 30% of new-unit cost
- Manufacturer security updates discontinued
- Operating-system support discontinued (e.g., Windows 10 EOL October 2025)
- User productivity complaints traced to hardware (boot time, application launch)

---

## 7. End-of-Life Disposal & PDPL Sanitisation

### 7.1 The two-track disposal pathway

Every retired device follows one of two tracks:

- **Data-bearing devices** (workstations, laptops, tablets, servers, storage, smartphones, anything with persistent storage) — must be sanitised per NIST 800-88 + SDAIA guidance before disposal
- **Non-data devices** (monitors, scanners, keyboards, printers without storage, UPS, switches) — direct to recycler

### 7.2 NIST 800-88 sanitisation methods

| Method | Description | Verification | Use |
|--------|-------------|--------------|-----|
| **Clear** | Overwrite with single pass | Software report | Devices being re-deployed internally |
| **Purge** | Crypto-erase (for SED drives) or multiple overwrites; verifies non-recovery | Software report + sample read | Devices being sold or donated externally |
| **Destroy** | Physical destruction (shred, crush, degauss) | Photo evidence + Certificate of Destruction | Devices that cannot be sanitised or with sensitive data |

### 7.3 SalisAuto's standard practice

- **Workstations** — Purge (BitLocker-encrypted drives have crypto-erase via the TPM; verified with a BleachBit / Eraser run on the data partition)
- **Cashier / payment PCs** — Destroy (PCI-scope; the drive is physically shredded at a recycler with certificate)
- **Laptops** — Purge; drive optionally retained under "Keep Your Hard Drive" warranty option
- **Tablets** — Factory reset + Apple/Samsung "Find My" removal + Knox factory reset; verify via Apple ABM / Samsung Knox console
- **Servers** — Destroy disks; chassis can be sold to refurbisher
- **Smartphones** — Factory reset + carrier unlock + IMEI deregistration

### 7.4 The Certificate of Destruction

Every destroyed device generates a Certificate of Destruction (CoD) including:

- Asset SAID
- Manufacturer, model, serial number
- Method of destruction (shred / crush / degauss / incinerate)
- Date and location of destruction
- Witness name and signature
- Recycler company name and license number
- Photo (pre-destruction and post-destruction)

The CoD is archived against the Asset Module record with status "Disposed". Retention: 7 years per ZATCA's record-retention rules.

### 7.5 The PDPL angle

Under PDPL Article 19, "personal data must be securely destroyed when no longer needed". The CoD plus the sanitisation report is the audit-trail evidence that the controller has met this obligation. The SDAIA guidance specifically references NIST 800-88 as an acceptable standard for digital destruction.

### 7.6 The data-bearing-device chain of custody

From "removed from service" to "destroyed" the device is in chain of custody:

1. Asset Module status changes from "In Service" to "Awaiting Disposal" — clock starts
2. Device transferred to the IT-secure storage cabinet (locked, access-controlled) within 7 days
3. Sanitisation performed by IT staff (Clear/Purge) or sent to recycler (Destroy)
4. Photo evidence captured at each step
5. CoD received and archived
6. Asset Module status changes to "Disposed"

The clock from "Awaiting Disposal" to "Disposed" must not exceed 90 days (longer storage of decommissioned data-bearing devices is a PDPL/PCI risk).

---

## 8. KSA E-Waste Recycler Matrix

### 8.1 The KSA regulatory frame

Under MWAN's Hazardous Waste Regulations and the Environment General Authority's e-waste guidance, e-waste must be transferred to a licensed Hazardous Waste Management facility. The license categories:

- **MWAN Tier 1 — Hazardous Waste, including Data-Destruction** — full scope, certified destruction
- **MWAN Tier 2 — General E-Waste** — collection, sorting, downstream recycling
- **MWAN Tier 3 — Collection only** — collection point, forwards to Tier 1 or 2

### 8.2 The KSA recycler matrix

| Recycler | License | Locations | Data destruction certified? | Notes |
|----------|---------|-----------|------------------------------|-------|
| Saudi Investment Recycling Co (SIRC) | Tier 1 | Riyadh, Jeddah, Dammam | Yes | PIF-backed; large scale; preferred for fleet operators |
| Reviva Trading | Tier 1 | Riyadh, Jeddah | Yes (on-site shred) | Multi-OEM partnerships; mobile-shred capability |
| Naqaa Environment | Tier 1 | Riyadh | Yes | Strong PDPL compliance track record |
| Tadweer Saudi | Tier 2 | Multi-site | No (forwards to Tier 1) | Cost-effective for non-data assets |
| Wesco Saudi | Tier 2 | Riyadh | No | Wholesale distributor + e-waste arm |
| Local municipality programs | Tier 3 | Varies | No | Free collection but no destruction guarantee — NOT acceptable for SalisAuto data assets |

### 8.3 Pricing

| Service | Typical KSA SAR |
|---------|-----------------|
| On-site mobile shred (per workstation/laptop) | 65-110 |
| Off-site shred + CoD (per device dropped at facility) | 35-65 |
| Bulk e-waste collection (per ton, mixed) | 0-280 (often free if equipment has recoverable copper/aluminium) |
| Server-room decom (per rack) | 1,800-3,500 |
| Battery recycling (UPS VRLA, per kg) | 12-25 inbound (paid to recycler) |
| Lithium-ion battery recycling (per kg) | 35-60 inbound |

### 8.4 The vendor-selection criteria

Choose a recycler that:

- Has the right MWAN tier license for the asset class
- Issues a Certificate of Destruction with the level of detail above
- Provides chain-of-custody from collection to destruction
- Is audited periodically (ISO 14001 environmental, ISO 27001 information security if handling data devices)
- Is insured for environmental liability
- Has KSA references from comparable customers (other dealerships, banks, hospitals)

---

## 9. Use Cases

### 9.1 Use Case — 25-bay dealership initial tagging

A new 25-bay dealership in Riyadh commissioned in March 2026 received 187 IT assets over the build-out (workstations, monitors, tablets, scanners, printers, network gear). The implementation partner pre-staged tagging at their warehouse: assets arrived from the supplier already tagged with the SalisAuto Asset Module records pre-created. At site go-live, each asset was scanned into place; the entire site asset register was complete on Day 1. Time saved vs in-place tagging: estimated 14 person-days.

### 9.2 Use Case — Annual asset audit

A multi-site dealer group ran their 2025 annual asset audit using a Zebra TC22 mobile computer and the SalisAuto Asset Module audit feature. Two auditors covered 8 sites with 1,420 assets in 6 working days. Discrepancies: 14 assets unaccounted for (later traced to 9 broken-and-pending-disposal, 3 sent for repair, 2 actual losses written off). Audit completeness: 99.9%.

### 9.3 Use Case — Refresh planning for the CFO

A fleet operator's CFO requested a 3-year refresh budget. The Asset Module's Refresh Planner produced: Year 1 SAR 412,000 (workstations + signage), Year 2 SAR 286,000 (tablets), Year 3 SAR 798,000 (server + storage end-of-life). The CFO restructured the capex plan to smooth the Year 3 spike by accelerating 22 workstations from Year 3 to Year 2 (Windows 10 EOL provided the trigger), resulting in a more linear capex profile.

### 9.4 Use Case — PDPL data-destruction audit

A SalisAuto customer in the financial-services sector received an SDAIA audit query in February 2026 asking for evidence of secure disposal of all retired devices in the prior 24 months. The customer extracted the disposal log from the Asset Module: 89 devices retired, 89 CoDs archived, 89 chain-of-custody records intact. The auditor accepted the evidence without further questions. The audit closed in 14 days.

### 9.5 Use Case — Warranty save

A site in Dammam had an Epson TM-T88VII receipt printer fail after 4 years 11 months — one month before the 5-year warranty expired. The Asset Module flagged the active warranty; the on-site IT lead opened a ticket with the Epson commercial-channel support; Epson dispatched a replacement printer the following day. Avoided cost: SAR 1,550 for replacement. The Asset Module's daily warranty surfacing was the difference between a covered swap and an out-of-pocket purchase.

---

## 10. Related Topics

- `01_workstation_specifications.md` — the assets being tracked
- `01_ups_power_protection.md` — UPS as tracked assets
- `02_structured_cabling.md` — cable-labelling cross-reference
- `03_server_room_design.md` — server-room asset register
- `_TOPIC_FULL/12_compliance_and_regulations.md` — PDPL and PCI compliance for data devices
- `_TOPIC_FULL/13_hardware_infrastructure.md` — hardware playbook
- `_ORGANIZED/operations/installation_and_runbook.md` — receiving and onboarding procedure

---

## 11. Sources

- NIST Special Publication 800-88 Revision 1 Guidelines for Media Sanitization (NIST, 2014)
- ISO/IEC 27001:2022 Information Security Management Systems (ISO, 2022)
- ISO 14001:2015 Environmental Management Systems (ISO, 2015)
- Saudi Personal Data Protection Law Implementing Regulations (SDAIA, 2023)
- KSA National Centre for Waste Management Hazardous Waste Regulations (MWAN, 2022)
- KSA Environment General Authority E-Waste Guidance (EGA, 2023)
- ZATCA Record Retention Requirements (ZATCA, 2024)
- PCI DSS v4.0 (PCI Security Standards Council, 2022)
- Dell ProSupport Service Description (Dell Technologies, 2024)
- HP Care Pack Service Description (HP, 2024)
- Lenovo Premier Support Service Description (Lenovo, 2024)
- Apple AppleCare+ for Business Service Description (Apple, 2024)
- Brother PT-P900W product manual (Brother Industries, 2024)
- Zebra TC22 mobile computer product guide (Zebra Technologies, 2024)
- Confidex Carrier Tough on Metal RFID tag datasheet (Confidex, 2024)

---

## 12. Audiences

- **SalisAuto Pre-Sales Engineer** — establishes the asset-management discipline at deployment
- **Implementation Partner** — performs initial tagging and Asset Module setup
- **Customer IT Asset Manager** — operates the Asset Module daily
- **Procurement Lead** — links Purchase Orders to Asset Module records
- **CFO / Finance Lead** — reconciles to Fixed-Asset Register; signs off refresh budget
- **Auditor (internal + external)** — uses the Asset Module for asset and disposal audit
- **DPO / SDAIA contact** — uses the disposal log for PDPL evidence
- **Sustainability Officer** — tracks e-waste tonnage and recycler relationships
- **Site Operations Manager** — handles day-to-day asset moves and assignments
