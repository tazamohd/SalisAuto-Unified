# Theme 13.7 — Equipment Calibration & Maintenance

## Executive Summary

A workshop's diagnostic and measurement equipment — OBD scanners, wheel alignment machines, hoists and lifts, tyre balancers, brake testers, headlight aligners, AC charging equipment, torque wrenches, paint thickness gauges — is not "set and forget" hardware. Each piece carries a calibration interval that, if missed, invalidates the workshop's measurements, exposes the customer to liability (a misaligned vehicle blamed on the alignment machine that was 3% out of true), and breaches the OEM's franchise terms or the workshop's ISO 9001 / ISO/IEC 17025 alignment. This document defines how SalisAuto's preventive-maintenance module captures and enforces the calibration schedule of every piece of regulated workshop equipment, how calibration certificates are stored as auditable evidence, and how the calibration data flows into the OBD/Telematics integration (so the workshop knows whether a given OBD diagnosis was done with a recently calibrated tool). The audience is the workshop manager who owns calibration, the quality manager who owns ISO/IEC 17025 alignment, and the SalisAuto integration engineer who wires the equipment-calibration module to the master preventive-maintenance module. Calibration is the invisible discipline that separates a serious workshop from an amateur one.

## Table of Contents

1. Why Equipment Calibration Matters
2. The Regulated Equipment Inventory
3. ISO/IEC 17025 Alignment
4. The Calibration Workflow in SalisAuto
5. Calibration Intervals by Equipment Class
6. OBD Scanner Calibration & Software Updates
7. Connecting Calibration to Preventive Maintenance
8. Calibration Certificates as Audit Evidence
9. Vendor Partnerships for Calibration Services
10. Use Cases
11. Related Topics
12. Sources
13. Audiences

---

## 1. Why Equipment Calibration Matters

### 1.1 The legal exposure

A workshop that performs a wheel alignment using an out-of-calibration machine and the customer's vehicle subsequently exhibits abnormal tyre wear is liable for: (a) the cost of corrective alignment, (b) the cost of premature tyre replacement, (c) potentially the cost of any consequential damage (e.g., accident attributed to handling). The customer's path to claim is documented in KSA's Commercial Court Law (1965, amendments 2023) — the burden of proof is on the workshop to demonstrate the equipment was within calibration tolerance at the time of service.

Without a calibration record, the workshop cannot prove the alignment was performed correctly. Without proof, it loses the claim.

### 1.2 The OEM franchise exposure

Every OEM dealer agreement (Toyota, Hyundai, Nissan, Lexus, Mercedes-Benz, BMW, Ford, etc.) contains clauses requiring:
- Specific equipment, by SKU, in the workshop (e.g., "Hunter HawkEye Elite for alignment")
- Specific calibration intervals (typically 12 months for alignment, 24 months for hoists, 12 months for OBD scan tools)
- Calibration by an OEM-approved or accredited calibration laboratory
- Calibration certificates retained for the duration of the dealer agreement plus 7 years

Non-compliance can trigger franchise warnings, points on the dealer scorecard, or in severe cases, franchise termination.

### 1.3 The ZATCA / Saudi Standards (SASO) exposure

Some equipment is subject to KSA's Saudi Standards, Metrology and Quality Organization (SASO) requirements:
- Vehicle emissions testing equipment (where applicable)
- Brake force measurement (for vehicle inspection workshops contracted by MUVI / Mowassif)
- Headlight intensity testing
- Speedometer testing

SASO regulations require accreditation of the testing entity by SASO-recognised accreditation bodies (typically GAC — the GCC Accreditation Centre).

### 1.4 The insurance exposure

Most workshop insurance policies have language excluding claims arising from equipment used outside its calibration interval. A SAR 500,000 claim for vehicle damage during an alignment can be denied if the workshop cannot produce a current calibration certificate for the alignment machine.

---

## 2. The Regulated Equipment Inventory

### 2.1 The calibration matrix

| Equipment | Typical SKU(s) | Calibration interval | Calibrator type | Annual cost (SAR) |
|-----------|----------------|---------------------|-----------------|-------------------|
| 4-wheel alignment machine | Hunter HawkEye Elite, Beissbarth ML7000 | 12 months | OEM service + accredited lab | 4,000-8,000 |
| 2-post hoist | Rotary SPOA10, Bendpak HD-9 | 24 months (inspection); 60 months (load cert) | Accredited lift-inspector | 1,500-3,000 |
| 4-post hoist | Rotary YPS17, Bendpak HD-14 | 24 months | Accredited lift-inspector | 2,000-3,500 |
| Tyre balancer | Hunter Road Force Touch, Beissbarth MT2210 | 12 months | OEM service | 1,500-2,800 |
| Tyre changer | Hunter TCX59, Corghi A2025 | 24 months (mostly mechanical inspection) | OEM service | 800-1,400 |
| Brake tester | MAHA MBT2200, BM Autoteknik | 12 months | Accredited lab | 3,500-6,500 |
| Headlight aligner | MAHA LITE 3, Beissbarth MLD-815 | 12 months | OEM service | 800-1,400 |
| AC R-1234yf / R-134a charging | Robinair AC1234-9, Texa KONFORT 760R | 12 months | OEM service (refrigerant scale calibration) | 1,200-2,200 |
| Torque wrenches (calibrated) | Snap-On, Stahlwille, Gedore (variable) | 12 months OR 5000 uses | Accredited torque-cal lab | 200-400 per wrench |
| Paint thickness gauge | Elcometer 456, DeFelsko PosiTest | 12 months | OEM-supplied cal block + accredited lab | 400-800 |
| Tyre tread depth gauge | Hella Gutmann, generic | 12 months OR if dropped | Accredited lab | 200-400 |
| Compression tester | OTC, ESI generic | 24 months OR if dropped | Accredited lab | 300-500 |
| Multimeter (Cat III) | Fluke 87V, Klein MM700 | 12 months | Accredited electrical lab | 250-450 |
| OBD scan tool | Autel MaxiSys Ultra, Snap-On Solus | n/a (software update); annual subscription | OEM software push | 3,000-6,000/y |
| EV diagnostic tool | Autel MaxiSys EV, Topdon Phoenix Max | n/a (software); annual subscription | OEM software | 4,000-8,000/y |
| EV battery insulation tester | Hioki IR3455 | 12 months | Accredited lab | 600-1,000 |
| Engine analyser / scope | Pico Technology PicoScope 4425A | 24 months | Accredited lab | 500-800 |

### 2.2 The annual calibration spend

A 40-bay dealership with the full equipment inventory typically incurs SAR 35,000-65,000/year on equipment calibration. This is a routine OpEx item, well-tolerated by all customers, but historically forgotten between intervals — the entire reason a calibration-management module exists.

### 2.3 The cumulative compliance risk

A typical dealership has ~30-50 calibrated devices. If each has a 12-month interval and recurs on different schedules, the dealership executes 30-50 calibration events per year — roughly one a week. Without a management system, gaps appear: a torque wrench is overlooked, an alignment machine slips from "12 months ago" to "14 months ago", a calibration certificate is misplaced. The cumulative probability of having at least one out-of-calibration device on any given day exceeds 60% for a dealership operating on manual tracking — and that one out-of-calibration device is the one the auditor or the lawyer will find.

---

## 3. ISO/IEC 17025 Alignment

### 3.1 The standard

ISO/IEC 17025:2017 — *General requirements for the competence of testing and calibration laboratories* — is the international standard for measurement reliability. The workshop is not typically an ISO 17025-accredited *laboratory*, but it can align its measurement practices to the standard.

Alignment, not accreditation, is the practical posture:
- The workshop uses ISO 17025-accredited calibrators for its equipment
- The workshop documents its measurement processes per the standard's principles
- The workshop retains the calibration certificates of its accredited calibrators (proving the chain of traceability)

This satisfies most OEM franchise requirements, satisfies KSA SASO expectations for non-regulated measurements, and gives the workshop a strong defence in the (rare) liability case.

### 3.2 The traceability chain

Each calibration certificate must demonstrate traceability to a national or international standard:

```
SalisAuto customer's torque wrench
       ↓
calibrated by KSA accredited lab (GAC accreditation)
       ↓
using reference standard (master torque transducer)
       ↓
calibrated by NIST (USA) or NPL (UK) or PTB (Germany)
       ↓
using SI base unit (the Newton, derived from kilogram + metre + second)
```

The calibration certificate shows this chain. Customers retain the certificates as part of their quality file.

### 3.3 The records ISO 17025 expects

Even without accreditation, the workshop documents:
- Each device's serial number and asset tag
- Date of last calibration
- Calibration certificate scan (PDF)
- Next-calibration-due date
- Calibration laboratory name and accreditation number
- Any out-of-tolerance events and corrective actions

The SalisAuto preventive maintenance module captures all of this.

---

## 4. The Calibration Workflow in SalisAuto

### 4.1 The lifecycle

```
Equipment commissioned
       ↓
Asset registered in SalisAuto Preventive Maintenance module
       ↓
Calibration interval set (per equipment class default)
       ↓
60 days before due → Workshop manager notified
       ↓
Calibration job created (vendor scheduled, equipment booked out of service)
       ↓
Calibrator visits / equipment shipped (depending on type)
       ↓
Calibration performed; certificate issued
       ↓
Certificate scanned and attached to asset record in SalisAuto
       ↓
Next-due date updated automatically (12 months from cal date)
       ↓
Equipment returned to service; status updated
       ↓
60 days before next due → notification cycle repeats
```

### 4.2 The 60-day, 30-day, 7-day cadence

Notifications:
- **60 days before due** — first notification to workshop manager + procurement (time to budget and schedule)
- **30 days before due** — second notification, escalating to operations director if 60-day not acknowledged
- **7 days before due** — final warning, plus dashboard red-flag, plus optional alert to the OEM compliance officer
- **Day of due** — if not yet calibrated, equipment is automatically marked "Out of service for calibration" in the work-order system; advisors cannot book jobs requiring this equipment

### 4.3 The "Out of service" workflow

Once an equipment item is past its calibration due date:
- It auto-transitions to "Out of service" status
- The work-order booking flow (in the Service Advisor portal) cannot select services that require this equipment
- The technician portal shows the equipment as unavailable
- The override is logged: a workshop manager can grant a 24-hour override (e.g., "calibration is scheduled tomorrow, must complete this job") but the override is auditable and accumulates against the manager's compliance KPI

This is the enforcement mechanism — the soft notifications get attention, the hard lock-out forces compliance.

### 4.4 The certificate ingestion

When the calibrator returns the equipment, the workshop manager:
- Scans the calibration certificate (PDF or photo)
- Uploads it to the SalisAuto asset record
- The platform extracts metadata via OCR (date of calibration, calibrator name, accreditation reference, instrument serial, any out-of-tolerance flags)
- The extracted metadata is verified by the workshop manager (one-click confirm)
- The next-due date is automatically computed
- The asset's status returns to "In service"

### 4.5 Optional — direct API integration

For high-volume customers, SalisAuto integrates with calibration service providers' APIs (where available):
- The provider's job-management system pushes the calibration certificate directly to SalisAuto
- The customer's workshop manager confirms acceptance
- No manual scanning required

This is available with Saudi Industrial Calibration Services (SICS), Riyadh Calibration Centre, and other regional providers.

---

## 5. Calibration Intervals by Equipment Class

### 5.1 Annual (12-month) intervals

The 12-month interval is the workhorse of calibration scheduling. It applies to:
- Wheel alignment machines
- Tyre balancers
- Brake testers
- Headlight aligners
- AC charging equipment (refrigerant scale)
- Torque wrenches (also use-count based — whichever comes first)
- Paint thickness gauges
- Multimeters used for safety-critical measurements

### 5.2 Bi-annual (24-month) intervals

Less frequent, applies to:
- 2-post and 4-post hoists (visual inspection 24-month, load-cert 60-month in KSA Civil Defence rules)
- Tyre changers (mostly mechanical, less drift)
- Engine scopes
- Compression testers

### 5.3 Use-count based intervals

Torque wrenches are typically calibrated annually OR after 5,000 uses, whichever comes first. The SalisAuto Preventive Maintenance module can be configured for use-count tracking:
- Each technician records the torque wrench used per job
- The platform increments the wrench's use-counter
- At 5,000 uses (or earlier), calibration is triggered

This is overkill for most customers — annual calibration is simpler and adequate. The use-count option is available for high-throughput workshops where annual cycles miss the actual wear curve.

### 5.4 Event-triggered re-calibration

Some events force re-calibration regardless of the interval:
- Equipment dropped or shocked (visible damage, even if functional)
- Equipment exposed to extreme temperatures
- Equipment used outside its specified environment (e.g., a humidity sensor exposed to direct water)
- Suspected measurement anomalies (a technician reports "this scanner is giving weird readings")

The SalisAuto module supports event-triggered calibration: any user with the relevant permission can flag an asset for early re-calibration with a reason code. This is a healthy safety culture.

### 5.5 Software-update intervals for diagnostic tools

OBD scanners (Autel MaxiSys Ultra, Snap-On Solus, OEM-specific tools) don't have "calibration" in the classical sense — they have software updates pushed by the vendor (typically monthly for the database, quarterly for the firmware). The SalisAuto module tracks:
- Last software update date
- Last database update date
- Subscription expiry
- Compliance with the latest published vehicle coverage (a 2024 vehicle won't read on a scanner with a 2022 database)

The workflow:
- Monthly check: are all scan tools on the latest database? If not, push the technician to update.
- Subscription expiry 90-day, 30-day, 7-day notifications — procurement renews
- A scanner with an expired subscription cannot be used for warranty-claim diagnostics

---

## 6. OBD Scanner Calibration & Software Updates

### 6.1 The OBD scanner integration with SalisAuto

The SalisAuto OBD/Telematics integration (`_TOPIC_FULL/10_integrations.md` Section 11 and `_TOPIC_FULL/22_emerging_technologies.md` Section 7 IoT) supports:
- Direct VIN-readout from scanners over WiFi or Bluetooth
- Auto-population of DTC (Diagnostic Trouble Code) lists in the work-order
- Linkage of the scan event to the specific scan tool's asset record (calibration / software status)

### 6.2 The "scanned with current tool" badge

When a technician uses a scanner that is current on software updates and within calibration cycle (where applicable), the work-order records "OBD-scanned with verified tool" — visible to the advisor, the customer (on the work-order PDF) and the OEM warranty claim system. The badge is a quality indicator:
- For the customer: "we used the right tool"
- For the OEM warranty submission: evidence that the diagnosis was performed with approved tooling
- For the audit trail: traceability

### 6.3 The non-current tool block

If a technician tries to scan with a tool that is overdue on software updates or out of subscription, the SalisAuto Technician portal warns: "This tool is not current — the OEM may reject warranty claims based on this diagnosis. Continue or update tool?". The technician can override but the override is logged.

### 6.4 The scan tool inventory

The workshop's scan tools are inventoried in SalisAuto with:
- Serial number
- Model
- Software version
- Database version
- Subscription expiry date
- Coverage list (which vehicle makes / years)
- Owner technician (some tools are personally assigned)
- Last use timestamp

The dashboard visualises which tools are current; which are due for update; which have expired subscriptions.

---

## 7. Connecting Calibration to Preventive Maintenance

### 7.1 The unified asset model

SalisAuto's Preventive Maintenance module treats all workshop equipment as assets with maintenance schedules:
- Service intervals (lubrication, filter change, belt inspection)
- Calibration intervals (the focus of this document)
- Safety inspections (e.g., hoist load-bearing test)
- Software/firmware updates
- Consumable replacements (printer paper, sensor batteries)

Each asset has a maintenance history visible to the workshop manager. The same dashboard that flags "your alignment machine is due for calibration" also flags "your compressor's quarterly oil change is due".

### 7.2 The unified notification stream

All maintenance notifications flow through the same channel:
- In-platform alerts (workshop manager dashboard)
- Email (CSV summary daily for the workshop manager)
- SMS (urgent items only, via Twilio integration)
- WhatsApp (optional, for the workshop manager)

### 7.3 The unified scheduling

The Preventive Maintenance module exposes a calendar view of upcoming maintenance windows. The workshop manager:
- Sees the next 30/60/90 days of maintenance items
- Can drag-and-drop to reschedule (within tolerance windows)
- Sees conflicts (e.g., the alignment machine due for calibration the same week the brake tester is due — schedule together to minimise disruption)

### 7.4 The vendor coordination

For each maintenance item, the module records the vendor (calibration lab, equipment OEM service, internal technician). When the schedule fires:
- An automated booking request can go to the vendor (where API integration exists)
- A manual email/SMS can be drafted from a template
- The vendor's quoted price is captured in the budget

---

## 8. Calibration Certificates as Audit Evidence

### 8.1 The retention requirement

Calibration certificates are retained:
- For the duration of the workshop's relationship with the OEM (per franchise terms)
- Plus 7 years after equipment retirement (per KSA commercial-law statute of limitations)
- Plus indefinitely if related to a litigation or audit hold

For a dealership with a 20-year franchise relationship, this means certificates from year-1 equipment may still be retained in year 28 — long after the equipment itself is decommissioned.

### 8.2 The retention architecture in SalisAuto

The certificate PDF is stored in the SalisAuto Document Vault:
- Primary copy: cloud object storage (AWS S3 me-south-1) with versioning
- Encryption: AES-256-GCM with customer-managed key
- Replication: cross-region (me-south-1 + eu-west-1) for DR
- Tagged with: asset ID, calibration date, calibrator, accreditation reference, due date

The Document Vault supports legal hold — a litigation matter can lock specified documents from deletion.

### 8.3 The audit-pack export

When the OEM or an external auditor requests evidence of calibration compliance, the workshop manager runs the "Calibration Audit Pack" export:
- All assets with their current calibration status
- All certificates for the requested date range
- The audit trail of who uploaded each certificate and when
- Any out-of-tolerance events and corrective actions
- Any override events (where equipment was used past its calibration window with documented justification)

The export is a single ZIP file with an index PDF — the auditor sees the structure immediately. Audit time is reduced from days of manual evidence gathering to minutes.

### 8.4 The accreditation-body verification

For ISO 17025 alignment, the calibrator's accreditation is itself important. The SalisAuto module stores:
- The calibrator's name
- The calibrator's accreditation body (GAC, ENAS, UKAS, A2LA)
- The accreditation number
- The accreditation expiry date

If the calibrator's accreditation expires or is suspended (rare but it happens), the platform alerts: "you have N assets calibrated by X, whose accreditation was withdrawn on Y date. Consider re-calibration with an accredited provider for assets due in the next M months."

---

## 9. Vendor Partnerships for Calibration Services

### 9.1 The KSA calibration ecosystem

| Provider | Specialisation | Accreditation | KSA presence |
|----------|----------------|----------------|---------------|
| Saudi Industrial Calibration Services (SICS) | Multi-discipline | GAC / SASO | Riyadh, Jeddah, Dammam |
| Riyadh Calibration Centre | Mechanical, electrical | GAC | Riyadh |
| Saudi Calibration Society (SCS) | Multi-discipline | GAC | Major cities |
| Hunter Engineering KSA (via Almutlaq) | Alignment, balancers | OEM | Riyadh, Jeddah |
| MAHA KSA (via specific distributors) | Brake testers, headlight aligners | OEM | Riyadh |
| Snap-On KSA (specific distributors) | Torque wrenches, scan tools | OEM | Riyadh, Jeddah |
| Fluke Calibration KSA | Electrical instruments | Fluke certified | Riyadh |

### 9.2 The frame-agreement model

A SalisAuto customer typically signs an annual frame-agreement with a multi-discipline provider (SICS or SCS) for the routine annual calibrations + uses OEM-specific channels for specialist equipment (Hunter for alignment, MAHA for brake). The frame agreement:
- Locks pricing for the year
- Schedules quarterly on-site visits
- Provides loaner equipment during calibration where critical (e.g., alignment machine ships out for cal but loaner is provided)

### 9.3 The SalisAuto procurement-services offering

Customers electing the SalisAuto procurement service (referenced in `04_ksa_hardware_vendor_recommendations.md`) can also opt-in to managed calibration:
- SalisAuto aggregates calibration demand
- Negotiates rates with SICS/SCS for the customer pool
- Coordinates the schedules with the customers' Preventive Maintenance schedules
- Manages the certificate ingestion

This typically yields 15-25% savings on calibration spend.

---

## 10. Use Cases

### 10.1 Use Case — Alignment machine calibration prevented a customer claim

A Toyota dealership in Jeddah aligned a customer's vehicle on a Hunter HawkEye Elite that was 11 months and 22 days into its 12-month cycle. The customer subsequently complained of tyre wear after 8,000 km. The customer's lawyer threatened a claim. The dealership's quality manager pulled the SalisAuto Calibration Audit Pack: the machine's most recent calibration certificate (3 weeks before the customer's alignment), the certificate showing within-tolerance results, the technician's job notes showing the alignment specs achieved. The claim was withdrawn within 48 hours.

### 10.2 Use Case — OBD scanner database overdue blocks a warranty claim

A technician at a Hyundai dealership scans a 2026 model with a MaxiSys Ultra that has a 2024 database. The SalisAuto Technician portal warns: "Database not current — Hyundai 2026 not in coverage". The technician updates the database (15-minute wait), re-scans, completes the diagnosis. The work-order shows "OBD-scanned with verified tool, database current as of 2026-05-15". The Hyundai warranty claim is approved without question.

### 10.3 Use Case — Torque wrench use-count-based calibration

A high-throughput dealership's main engine-assembly torque wrench accumulates 5,200 uses in 7 months — well ahead of the 12-month interval. The SalisAuto module flags it for calibration. The wrench is sent to SICS for 24-hour turnaround; loaner wrench provided. No quality incidents during the cycle.

### 10.4 Use Case — Hoist out-of-service lock-out

A 4-post hoist is overdue on its 24-month safety inspection by 11 days. The workshop manager has been managing a staff crisis and missed the notifications. The SalisAuto module auto-marks the hoist "Out of service for inspection due"; the technician cannot book a job onto it. The workshop manager scrambles to book the inspector, who arrives same-day; hoist back in service within 6 hours. The 11-day delay is logged but no jobs were performed past the inspection due.

### 10.5 Use Case — OEM audit aces with a single export

A Toyota Field Operations auditor visits the dealership for the annual dealer audit. The calibration evidence requirement: certificates for all listed equipment, dates of last calibration, dates of next due, calibrator's accreditation, any out-of-tolerance events in the prior year. The dealership's quality manager runs the SalisAuto Calibration Audit Pack export. The auditor reviews the ZIP file, signs off on the calibration section in 12 minutes. (The same audit at a peer dealership using paper files took 4 hours.)

---

## 11. Related Topics

- `00_theme_overview.md` — hardware playbook framing
- `01_workstation_specifications.md` — workshop tablets capture equipment use
- `06_iot_sensor_catalogue.md` — IoT sensors for equipment monitoring
- `_TOPIC_FULL/22_emerging_technologies.md` — IoT integration master
- `_TOPIC_FULL/10_integrations.md` — OBD/Telematics integration
- `_TOPIC_FULL/12_compliance_and_regulations.md` — SASO, OEM franchise
- `_ORGANIZED/operations/preventive_maintenance.md` — PM module
- Theme 11 — Audit & Compliance Playbooks — audit evidence patterns
- Theme 14 — Process Excellence — quality management

---

## 12. Sources

- ISO/IEC 17025:2017 — General requirements for the competence of testing and calibration laboratories (ISO, 2017)
- ISO 9001:2015 — Quality management systems (ISO, 2015)
- KSA SASO Quality Mark requirements (SASO, 2023)
- GCC Accreditation Centre (GAC) policy documents (GAC, 2024)
- Hunter HawkEye Elite calibration manual (Hunter Engineering, 2023)
- Bendpak HD-9 / HD-14 owner's manual (Bendpak, 2023)
- MAHA brake tester service manual (MAHA Maschinenbau, 2024)
- Robinair AC1234-9 calibration procedure (Robinair, 2023)
- Autel MaxiSys Ultra product documentation (Autel, 2024)
- Snap-On Solus Edge product documentation (Snap-On, 2024)
- Fluke 87V calibration recommendations (Fluke, 2024)
- Saudi Industrial Calibration Services (SICS) service catalogue (SICS, 2025)
- KSA Civil Defence vehicle lift inspection regulations (Civil Defence Directorate, 2024)
- KSA Commercial Court Law and statute of limitations (Royal Decree, 1965 amendments 2023)
- Toyota Dealer Service Standards (Toyota Saudi Arabia, 2024, contractual)
- Hyundai Dealer Operations Standards (Hyundai KSA, 2024, contractual)

---

## 13. Audiences

- **Workshop Manager** — primary owner of calibration schedule
- **Quality Manager** — owns ISO 17025 alignment and audit readiness
- **Procurement Lead** — calibration frame-agreement, vendor management
- **OEM Compliance Officer (customer-side)** — franchise audit preparation
- **CFO** — calibration OpEx forecasting
- **Technicians** — daily users of calibrated tools
- **SalisAuto Integration Engineer** — Preventive Maintenance module configuration
- **External OEM Field Operations Auditor** — evidence consumer
- **External SASO / GAC Inspector** — evidence consumer
