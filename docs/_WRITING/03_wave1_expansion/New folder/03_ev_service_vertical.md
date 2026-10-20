# EV Service Vertical — The Electric Vehicle Workshop Playbook

## Executive Summary

The Electric Vehicle Service vertical is SalisAuto's **fastest-growing addressable market** in KSA — small in absolute terms today (~350 EV service centres servicing ~85,000 EVs across the Kingdom in 2025) but on a trajectory to reach approximately 2,800 service centres and 1.2 million EVs by 2030 as Lucid scales NEOM manufacturing, BYD's KSA market entry matures past initial 2024-2025 dealer activation, the Saudi Public Investment Fund's Ceer brand reaches production, and Vision 2030's mandate that 30% of Riyadh's vehicles be electric by 2030 drives both private and government EV adoption. EV servicing differs from ICE (internal combustion engine) servicing in **four operationally decisive dimensions**: (a) **high-voltage safety** — battery packs at 400-800V require specific lockout-tagout, PPE, certified technicians, and segregated work zones; a single procedural error can cause electrocution or thermal runaway; (b) **OEM-locked diagnostics** — Tesla, Lucid, BYD, and the Chinese EV OEMs entering KSA each require proprietary diagnostic tools and service-mode authentication; (c) **software-update workflows** — every EV is a connected vehicle requiring periodic firmware updates, calibration updates, and recall-by-software events; (d) **battery diagnostics** — battery state-of-health, cell-balance, capacity-fade, and thermal-management diagnostics that have no ICE analogue. SalisAuto's EV vertical playbook addresses all four through a configuration that activates EV-specific safety modules, OEM diagnostic integrations, software-update tracking, charging-infrastructure connectors, and a technician-certification gating system that prevents uncertified work. The vertical buyer is the **EV Service Manager** (or General Manager of an EV-authorised dealer); typical deal size SAR 30,000-60,000 ARR per single-location centre and SAR 150,000+ for Lucid- or Tesla-authorised multi-location networks. This document is the canonical EV vertical playbook.

## Table of Contents

1. [Vertical Landscape — The KSA EV Service Market](#1-vertical-landscape--the-ksa-ev-service-market)
2. [The EV Service Manager Buyer Profile](#2-the-ev-service-manager-buyer-profile)
3. [Battery Diagnostics and State-of-Health Workflow](#3-battery-diagnostics-and-state-of-health-workflow)
4. [High-Voltage Safety Protocols and Lockout-Tagout](#4-high-voltage-safety-protocols-and-lockout-tagout)
5. [Technician Certification Enforcement](#5-technician-certification-enforcement)
6. [Charging Infrastructure Integration](#6-charging-infrastructure-integration)
7. [OEM Service Contract Specifics — Tesla, Lucid, BYD, Ceer](#7-oem-service-contract-specifics--tesla-lucid-byd-ceer)
8. [Software Update and OTA Workflow](#8-software-update-and-ota-workflow)
9. [Range Testing and Validation](#9-range-testing-and-validation)
10. [Configuration Profile — Modules, Workflows, Custom Fields](#10-configuration-profile--modules-workflows-custom-fields)
11. [Sales Motion for EV Service Centres](#11-sales-motion-for-ev-service-centres)
12. [Competitive Positioning](#12-competitive-positioning)
13. [Practical Use Cases](#13-practical-use-cases)
14. [Related Topics & Cross-References](#14-related-topics--cross-references)
15. [Sources & Further Reading](#15-sources--further-reading)
16. [Audiences](#16-audiences)

## 1. Vertical Landscape — The KSA EV Service Market

The Saudi EV service market in 2025 splits across five named segments.

**Lucid Service Network.** Lucid operates approximately 18 service centres across KSA (concentrated in Riyadh, Jeddah, NEOM, Dhahran, and AlUla) supporting the Lucid Air sedan and the upcoming Gravity SUV. The network is wholly-owned operations plus a small number of authorised service partners. Lucid's KSA strategic position is unique — the company is PIF-controlled, manufactures at AMP-2 in King Abdullah Economic City, and is the flagship of Saudi industrial EV ambition. SalisAuto's positioning for Lucid is a **strategic partnership opportunity**: not just a software vendor but a co-investment in the Saudi EV service infrastructure.

**Tesla Service Network.** Tesla announced KSA market entry in 2024 with planned service centres in Riyadh, Jeddah, and Dhahran. The Tesla model is direct-to-consumer with company-owned service centres, although Tesla also authorises body-shop partners for collision repair. SalisAuto's positioning for Tesla is collision-repair partner enablement (the Tesla-authorised collision network requires specialised certification and tooling).

**BYD KSA Network.** BYD entered KSA in 2024 through a partnership with Al-Mansour Automotive, operating across Riyadh, Jeddah, Dammam, and several secondary cities. BYD's product mix includes the Atto 3, Han, Seal, and the Yangwang U8 luxury variant. The service network is at ~24 locations as of mid-2025 and scaling rapidly. SalisAuto's positioning for BYD is the **Al-Mansour Automotive partnership** — selling into Al-Mansour rather than directly to BYD.

**Ceer (PIF-owned, in development).** Ceer is the Saudi national EV brand, manufacturing at the same King Abdullah Economic City complex, with first production expected in 2026-2027. Ceer's service network will be built out as production scales. SalisAuto's positioning for Ceer is **infrastructure design partner** — engaging during the network design phase rather than after launch.

**Independent EV service shops.** A growing but still small segment of independent shops that service EVs alongside ICE vehicles. Mostly concentrated in Riyadh and Jeddah, addressing the Tesla, BMW i, Mercedes EQ, and the imported-grey-market EVs. ~80-120 independent operators today; growing rapidly.

**Chinese EV OEMs in KSA.** Beyond BYD, the Chinese EV OEMs scaling KSA presence include NIO, XPeng, Li Auto, GAC Aion, Great Wall Motor's ORA brand, and Geely. Each builds its own service network or partners with local distributors. SalisAuto's positioning is the multi-brand independent shop that handles the Chinese EV mix and the multi-brand-authorised dealer that takes on multiple Chinese EV franchises.

The vertical TAM/SAM is SAR 0.3 billion total market in 2025 growing to ~SAR 2.4 billion by 2030 — an 8x expansion in 5 years that creates the **strategic land-grab dynamic** for SalisAuto.

## 2. The EV Service Manager Buyer Profile

The EV Service Manager is a relatively new role in KSA — most current holders transitioned from ICE service management within the last 2-3 years. They are characterised by acute awareness of (a) the **safety differential** between EV and ICE work, (b) the **OEM technical authority** that governs everything they do, and (c) the **customer expectation differential** — EV customers expect a Tesla-like premium service experience, not a traditional dealer service experience.

Their decision criteria for workshop software:

**Safety first.** The manager will not adopt a platform that lacks explicit high-voltage safety enforcement. The platform must prevent uncertified technicians from working on HV systems, must enforce the lockout-tagout procedure, must log the PPE inspection, and must produce safety audit trails that satisfy the OEM's safety audit requirements.

**OEM compliance.** The manager must operate within OEM service procedures. The platform must integrate with the OEM's service portal (Tesla Service Mode, Lucid UDS, BYD service authorisation), must record the OEM-specific repair codes, and must produce OEM-compliant documentation.

**Customer experience.** The EV customer expects digital-first, premium service: online booking with EV-specific service categories, transparent pricing, real-time service updates with photos and videos, and a customer portal that feels like Tesla's app. The platform must deliver this; a generic workshop platform's customer experience is below the EV customer's bar.

**Predictability of cost.** EV servicing involves expensive failure modes (a battery pack can cost SAR 80,000-200,000 to replace) that catastrophically affect a service centre's P&L if mishandled. The manager wants the platform to surface diagnostics-driven cost predictions, warranty-vs-customer-pay classification, and parts availability for big-ticket items.

The EV Service Manager's evaluation conversation is therefore safety-first, OEM-compliance-second, customer-experience-third, financial-fourth. The horizontal pitch ("we manage workshops") loses this conversation; the vertical pitch ("we manage EV workshops with HV safety, OEM integration, and EV-customer-grade experience") wins it.

## 3. Battery Diagnostics and State-of-Health Workflow

Battery diagnostics is the technical core of EV service. Unlike ICE engine diagnostics (which use the OBD-II standard), EV battery diagnostics use proprietary OEM tools and proprietary data structures. SalisAuto's role is to capture, store, and report on the diagnostic data the OEM tool produces — not to replace the OEM tool itself.

The standard battery diagnostic data set:

| Metric | Description | Decision implication |
|---|---|---|
| State of Charge (SoC) | Current charge level (0-100%) | Trip planning, not maintenance |
| State of Health (SoH) | Capacity vs new (0-100%) | Warranty claim threshold |
| Cell Voltage Balance | Voltage variance across cells | Cell imbalance flag |
| Cell Resistance | Internal resistance per cell | Cell degradation flag |
| Thermal Profile | Temperature distribution | Cooling system health |
| Charge Cycle Count | Lifetime charge cycles | Lifecycle position |
| DC Fast Charge Frequency | DCFC events as % of total | Degradation acceleration |
| Battery Management System (BMS) Faults | Recent BMS DTC history | Active issue triage |

SalisAuto's EV vertical Battery Diagnostic Workflow captures all of this through three pathways:

**Pathway 1: OEM tool data import.** For OEMs with API access (Lucid UDS, Tesla Service Mode, BYD diagnostic tool), the OEM tool exports a structured diagnostic report that SalisAuto ingests directly into the vehicle's service record.

**Pathway 2: Telemetry stream.** For OEMs with connected-vehicle telemetry available to the service centre (Tesla, Lucid, BYD), SalisAuto subscribes to the telemetry stream and continuously updates battery health metrics in the vehicle's record. This enables proactive service intervention based on telemetry trends.

**Pathway 3: Manual entry.** For OEMs without API/telemetry access, the technician manually enters key metrics from the diagnostic tool. The platform provides a structured entry form that maps to the standard metrics list.

The battery diagnostic data flows into three workflows: **(a) warranty claim filing** — SoH below the OEM's warranty threshold (typically 70% at 8 years / 160,000 km) triggers warranty claim workflow with diagnostic evidence; **(b) predictive maintenance** — degradation trends drive proactive cell-balance or BMS-update recommendations; **(c) customer report** — the customer-portal shows the battery health report so the EV customer (who often cares more about battery health than any other vehicle metric) has transparent visibility.

```
┌──────────────────────────────────────────────────────────────────────────┐
│         BATTERY HEALTH REPORT — CUSTOMER PORTAL VIEW                     │
├──────────────────────────────────────────────────────────────────────────┤
│   Vehicle: Lucid Air ABC-1234     Year: 2024     Mileage: 42,180 km      │
│                                                                          │
│   State of Health         ████████████████████░░  94%  EXCELLENT         │
│   Charge Cycles           ████░░░░░░░░░░░░░░░░░░  187 of est. 2,500     │
│   Cell Balance            ████████████████████████  Optimal              │
│   DCFC Usage              ██████░░░░░░░░░░░░░░░░  28% of charges         │
│   Predicted Range         462 km (vs 506 km new)                         │
│                                                                          │
│   Next recommended check: 50,000 km / Feb 2026                           │
│   Warranty coverage: 5 years, 4 months remaining (8 yr, 160,000 km cap)  │
└──────────────────────────────────────────────────────────────────────────┘
```

## 4. High-Voltage Safety Protocols and Lockout-Tagout

The high-voltage safety surface is where SalisAuto's EV vertical most differentiates from a general workshop platform. EV battery packs operate at 400V (most current EVs) to 800V (Lucid, Porsche Taycan, Hyundai Ioniq 5/6) — voltages that are immediately lethal on contact. KSA workshops are still building HV safety culture; the platform must enforce safe practice through workflow.

SalisAuto's HV Safety Module enforces the following sequence on any job card flagged as involving HV work:

**Pre-work gate.** Before HV work can begin, the job card must record: (a) the assigned technician's HV certification status (active and unexpired), (b) the PPE inspection log (Class 0 insulating gloves dated and tested, Class 0 face shield, dielectric mat), (c) the lockout device serial number, (d) the supervisor sign-off.

**Lockout-tagout (LOTO) workflow.** The platform's LOTO workflow steps through: (i) vehicle keyed off and key removed to a designated key safe with photo evidence, (ii) HV service plug pulled and tagged with the technician's ID, photo evidence, (iii) verified 0V at the service disconnect with a calibrated meter, photo evidence with timestamp, (iv) wait period of 5 minutes (or OEM-specified longer period for some models) before any contact, (v) wait-period timer enforced in the platform.

**During-work logging.** Time-in / time-out logging at each HV touch point; mandatory supervisor presence flag for operations above a defined risk threshold.

**Restoration gate.** Reverse LOTO sequence with verification at each step. Re-energisation only after all torque checks documented, all connectors verified, all covers in place with photo evidence.

**Audit trail.** Every step timestamped, with technician ID, photo evidence where required, and supervisor sign-off. The audit trail is the evidence pack for OSHA-equivalent inspections (KSA's MoMRAH and the General Authority for Statistics safety reporting), for OEM safety audits, and for any incident investigation.

```
┌──────────────────────────────────────────────────────────────────────────┐
│            HV WORK GATE — JOB CARD SCREEN                                │
├──────────────────────────────────────────────────────────────────────────┤
│   ⚠ HIGH VOLTAGE WORK — Authorisation required                           │
│                                                                          │
│   Technician:   Ahmed Al-Rashid    HV Cert: ACTIVE (exp 2026-09-12)      │
│   Supervisor:   Mohammed Hassan    Status:  AVAILABLE                    │
│                                                                          │
│   PPE Inspection:                                                        │
│    ☑ Class 0 Gloves — Serial G-2024-184 — Tested 2025-11-08              │
│    ☑ Face Shield — Serial FS-2024-022                                    │
│    ☑ Dielectric Mat — Serial DM-2024-007                                 │
│                                                                          │
│   Lockout-Tagout:                                                        │
│    ☑ Vehicle Off & Key Secured       [photo]                             │
│    ☑ HV Service Plug Pulled          [photo]                             │
│    ☐ 0V Verified at Disconnect       [photo + timestamp required]        │
│    ☐ 5-Minute Wait Period            [timer running 03:47]               │
│                                                                          │
│   [ Authorise HV Work ]   [ Abort & Escalate ]                           │
└──────────────────────────────────────────────────────────────────────────┘
```

The HV Safety Module is not optional in the EV vertical configuration — it is enabled at tenant provisioning and cannot be disabled by the workshop. This is a deliberate product policy: a platform that lets the workshop bypass HV safety would be a platform that exposes workers to fatal risk.

## 5. Technician Certification Enforcement

EV work requires specific technician certifications that differ by OEM and by jurisdiction. The certification structure typical in KSA EV service:

**General HV certification.** A foundational certification (often delivered by SHEPC — Saudi Health and Environment Professional Council — or by the OEMs' partnered training providers like TUV) covering HV safety, LOTO, basic battery handling, and PPE.

**OEM-specific certifications.** Tesla requires Tesla Approved Technician certification levels (Tier 1, Tier 2, Tier 3); Lucid requires Lucid Service Technician certification with specific modules per system; BYD requires BYD certification through their training partner programme.

**Specialised certifications.** Battery pack rebuild, high-voltage cable repair, electric motor rebuild, regenerative braking system service — each can be a separate certification with its own training requirement.

SalisAuto's HR module's certification tracking enforces certification at job assignment. The workflow:

- Each technician's record carries a list of held certifications with issuing authority, certification number, issue date, expiry date, and scope.
- Each service operation has a required certification list.
- Job-card line items requiring HV work cannot be assigned to a technician lacking the corresponding certification.
- Certifications approaching expiry (90 / 60 / 30 / 7 days) trigger renewal-reminder workflows to the technician and the HR Manager.
- Expired certifications immediately disqualify the technician from assignable work in that scope, with no override.

The certification tracking integrates with the OEM training portals where available (Lucid Service University, BYD Training Hub, Tesla Service Academy) to auto-update certification status when the technician completes refresher training.

## 6. Charging Infrastructure Integration

EV service centres typically operate charging infrastructure on-site — both for serving customers' vehicles during service and for selling charging as a stand-alone service. SalisAuto's EV vertical integrates with the major charging-infrastructure platforms.

**Charge point management.** SalisAuto's integration captures charge-point status (available, in use, fault), session data (vehicle, energy delivered, duration, cost), and revenue (where the charge is a billable service). Integration partners include EVgo, ChargePoint, Wallbox, ABB, Tritium, Tesla Supercharger (where authorised), and the KSA-local operators (TAQA's e-mobility, the planned Saudi National EV Charging Network).

**Customer charging visibility.** Customers see the in-service charging status of their vehicle through the customer portal: "Your Lucid Air is currently charging at our DC fast charger — estimated full charge by 3:14 PM."

**Billing integration.** Where charging is billable, the charge session generates a line item on the customer's invoice or on a stand-alone charge-only transaction. ZATCA-compliant invoicing of charge transactions.

**Fleet charging.** For fleet customers, the platform aggregates charging cost per vehicle into the fleet's monthly consolidated invoice and into the cost-per-km KPI.

## 7. OEM Service Contract Specifics — Tesla, Lucid, BYD, Ceer

Each OEM has distinct service contract terms, diagnostic integration requirements, and warranty processes that SalisAuto's EV vertical configuration supports.

**Tesla.** Tesla's service model is direct-to-consumer with company-owned service centres in KSA. Authorised collision repair partners are integrated via Tesla's Approved Body Shop portal. Diagnostic access is gated by Tesla Service Mode authentication. Warranty parts ordering is through the Tesla Parts Portal. SalisAuto's Tesla integration covers the authorised-body-shop subset (claim creation, parts ordering, completion notification).

**Lucid.** Lucid's service model is hybrid: company-owned flagship centres plus authorised service partners. Diagnostic access via Lucid UDS (Unified Diagnostic System). Warranty integration through the Lucid Service Portal. SalisAuto's Lucid integration is the most deeply built EV OEM integration in the platform, covering the full service workflow.

**BYD.** BYD's KSA service is through Al-Mansour Automotive. Diagnostic access via BYD's proprietary diagnostic tool. Warranty integration through Al-Mansour's parts and warranty system. SalisAuto's BYD integration runs through the Al-Mansour service portal.

**Ceer (in development).** SalisAuto is positioned to be an early-design partner for Ceer's service network. Integration specifications are being developed in parallel with Ceer's service network design.

**Chinese OEMs (NIO, XPeng, Li Auto, GAC Aion, Geely).** Where these OEMs are authorised in KSA, SalisAuto's integration approach is the same pattern as BYD — through the KSA-local distributor's service portal.

**Mercedes-EQ, BMW i, Audi e-tron, Porsche Taycan.** These European OEMs operate EV-branded service alongside their ICE dealer networks. SalisAuto's integration is through the dealer-service vertical configuration (see `06_dealer_service_department_vertical.md`) with EV-specific add-ons activated.

## 8. Software Update and OTA Workflow

EVs are connected vehicles that receive software updates over the air (OTA). Some updates are routine (UI improvements, navigation map updates); others are functional (range improvements, charging behaviour changes); others are safety-related (essentially recalls executed via software). The service centre's role in OTA workflows varies by OEM:

**Tesla model.** OTA is fully managed by Tesla and the customer. Service centre involvement is minimal — only specific complex updates require service centre attendance.

**Lucid model.** OTA is initiated by Lucid; some updates require service centre verification and post-update calibration. SalisAuto's Lucid integration tracks OTA status, schedules required service-centre touchpoints, and documents post-update verification.

**BYD model.** OTA is via the BYD service network; updates often require service-centre execution rather than over-the-air push. SalisAuto's BYD integration manages the update queue per vehicle.

**Generic OTA tracking.** For any EV, the platform tracks current firmware version, available updates, update history, and any recall-by-software events. This information is exposed to the service technician (to see the vehicle's current software state) and to the customer portal (so the customer knows their vehicle's update status).

The recall workflow integrates with the OEM's safety-bulletin system. Recall bulletins are imported, matched to affected VINs, and trigger proactive customer outreach: "Your vehicle is affected by recall RC-2026-007 — please schedule service."

## 9. Range Testing and Validation

Range — how far the vehicle goes on a charge — is the EV customer's defining concern. Range degradation is a leading EV warranty claim category, and range validation is a routine service operation.

SalisAuto's range testing workflow:

**Standardised test protocol.** The technician conducts a standardised range test — fully charge, drive a defined route at defined speeds with defined HVAC settings, record energy consumed and distance achieved. The platform records the test parameters and the result.

**OEM range claim correlation.** The result is compared to the OEM's claimed range, factored for the test's conditions vs the standardised WLTP / EPA / NEDC test conditions, and produces a percentage-of-claim metric.

**Trend tracking.** Range tests over time are charted against the vehicle's age, mileage, and DCFC frequency to identify abnormal degradation.

**Warranty claim trigger.** Range below the OEM's warranty threshold (varies by OEM, typically 70% of original at year 8) triggers warranty claim workflow.

**Customer report.** The range test result and trend are exposed to the customer in the customer portal — managing expectations and providing transparent documentation.

## 10. Configuration Profile — Modules, Workflows, Custom Fields

The EV vertical configuration activates approximately 45-55 modules.

**Mandatory modules (38):** All ICE-standard modules (Customer & Vehicle CRM, Job Cards, Inventory, ZATCA, Bilingual Accounting, HR with GOSI/Nitaqat, etc.) plus the EV-specific: HV Safety Module, Technician Certification Tracking, Battery Diagnostic Workflow, OEM Diagnostic Integration (per OEM enabled), Charging Infrastructure Integration, Software Update Tracking, OTA Recall Management, Range Testing Workflow, EV Customer Portal (premium variant), AI Service Advisor (EV-tuned), AR Service Bay (for HV component visualisation), Blockchain Service History (for traceability of HV work).

**Recommended modules (15):** Customer Loyalty, Marketing Hub, Video Consultations, Vehicle History, VIN Decoder, Document Management, Voice Commands, Mobile Technician App, Live Service Tracking, Digital Signatures, Sustainability Reporting (carbon savings vs ICE equivalents), Advanced Analytics, Predictive Maintenance AI (EV-tuned), Loaner Vehicles, Customer Feedback (NPS premium).

**Custom fields:**

- `battery_pack_id` (string) — battery serial number
- `battery_chemistry` (enum: LFP / NMC / NCA)
- `battery_voltage_class` (enum: 400V / 800V)
- `battery_capacity_kwh` (decimal)
- `current_soh_pct` (decimal) — most recent SoH measurement
- `firmware_version` (string)
- `oem_service_mode_authorised` (boolean)
- `hv_work_required` (boolean per job line)
- `assigned_hv_cert_technician` (foreign key)
- `loto_completion_evidence` (linked photo set)

**Workflow customisations:**

- HV gate workflow before any HV-flagged operation
- Battery diagnostic capture at every service intake
- Range test triggered at scheduled intervals or on customer concern
- Software update check at every visit
- Recall check at every visit

**Dashboards exposed by default (8):** HV Work Compliance (audit), Technician Certification Status, Battery Health Fleet View, OTA Update Status, Range Test Tracker, Charging Revenue, EV Vehicle Mix, Warranty Claim Pipeline.

**Integrations activated:** OEM-specific (Lucid, Tesla, BYD as authorised), charging-network operators, OEM training portals, ZATCA, MADA, standard SalisAuto integrations.

## 11. Sales Motion for EV Service Centres

The EV vertical sales cycle runs 3-4 months for independent EV shops, 4-6 months for OEM-authorised single-location centres, and 6-9 months for multi-location OEM networks.

**Stage 1: Safety-first discovery (Week 1-2).** Open with safety. Map the centre's current HV safety practices, certification gaps, OEM relationships. The conversation should establish SalisAuto as a serious EV vertical partner.

**Stage 2: HV safety + OEM integration demo (Week 2-4).** Demo the HV gate workflow and the relevant OEM integration. This is the demo that closes EV deals.

**Stage 3: Pilot (Week 4-12).** 90-day pilot focused on one OEM brand, with safety-audit-ready evidence pack as a deliverable. Pilot success metrics: 100% HV gate compliance, 100% certification compliance, OEM-integration completeness for all in-scope job cards.

**Stage 4: Expansion (Week 12+).** Add OEM brands, add locations, layer in advanced modules.

## 12. Competitive Positioning

The EV vertical competitive set is sparse in KSA — most general workshop platforms don't address EV safety credibly. The realistic competitors are: (a) the OEM's own service-portal-as-platform (Lucid, BYD), and (b) generic workshop platforms bolted with manual HV procedures.

**vs OEM service portal.** "The Lucid Service Portal is built for Lucid, not your service centre. It doesn't manage your BYD work, your technicians' certifications across brands, your charging revenue, your customer portal. SalisAuto manages your whole EV service business and feeds the Lucid portal what it needs."

**vs Generic platform with manual HV.** "AutoLeap doesn't know what HV work is. Your technicians and supervisors run safety on memory and paper. SalisAuto enforces HV gates, certifications, and LOTO at the workflow level — no shortcuts possible."

## 13. Practical Use Cases

### Use Case 1: Lucid-Authorised Service Partner in Jeddah

A Jeddah service partner authorised for Lucid Air service, scaling from 2 to 5 service bays. SalisAuto deployment activates the EV vertical with Lucid UDS integration, HV safety gates, and the EV customer portal. **Results in 6 months:** zero HV incidents, 100% certification compliance, customer NPS 78 (vs industry average 32). Lucid promotes the partner to Tier 1 status, increasing referral volume. **ARR:** SAR 96,000 plus SAR 35,000 implementation.

### Use Case 2: Independent Multi-Brand EV Shop in Riyadh

An independent EV shop servicing Tesla, BMW i, Mercedes EQ, and the Chinese imports. SalisAuto deployment configures multi-brand technician certification tracking and connects to each OEM's diagnostic tool through the available integration pathway. **Results:** technician productivity up 22% as the platform routes work to certified technicians automatically; range warranty claim success rate up because the test documentation is now consistent. **ARR:** SAR 42,000 plus SAR 18,000 implementation.

### Use Case 3: BYD KSA Network — Al-Mansour Automotive

Al-Mansour Automotive operates the BYD KSA network across ~24 locations. SalisAuto deployment is a network-wide rollout with BYD-specific configuration: BYD diagnostic integration, BYD warranty workflow, BYD recall management, charging integration for the in-centre BYD chargers. **Phased rollout:** 6 pilot locations, then network expansion. **ARR (full network):** SAR 580,000 plus SAR 245,000 implementation services.

### Use Case 4: Lucid Internal Service Centre at NEOM

Lucid's internal-fleet service operation at NEOM (servicing the 380-vehicle internal-employee fleet). SalisAuto deployment combines the EV vertical with the Fleet vertical (see `01_fleet_management_vertical.md`). **ARR:** SAR 88,000 with significant strategic value beyond the financial number.

### Use Case 5: Ceer Service Network Design Engagement

A pre-launch engagement with Ceer's service network design team, contributing platform requirements and integration specifications to the network architecture. **Outcome:** strategic partnership letter of intent; full platform adoption upon network activation. **Strategic value** exceeds direct ARR (currently zero).

## 14. Related Topics & Cross-References

- `theme_02_vertical_plays/00_theme_overview.md`
- `theme_02_vertical_plays/01_fleet_management_vertical.md` — overlap on Lucid fleet operations
- `theme_02_vertical_plays/06_dealer_service_department_vertical.md` — overlap on Mercedes-EQ, BMW i, etc.
- `_TOPIC_FULL/07_ai_and_automation.md` — AI Service Advisor reference
- `_TOPIC_FULL/09_saudi_localization_and_compliance.md`
- `_TOPIC_FULL/10_integrations.md`

## 15. Sources & Further Reading

- Saudi Vision 2030 — EV adoption targets
- PIF Lucid investment thesis (public materials)
- Tesla Approved Body Shop Programme — KSA documentation
- BYD KSA — Al-Mansour Automotive service network
- SHEPC — HV safety certification framework
- TUV training programme — EV technician certification
- OSHA-equivalent KSA — MoMRAH workplace safety requirements

## 16. Audiences

- **EV vertical sales specialists**
- **EV Service Managers** — primary buyer
- **OEM relationship managers** (Lucid, Tesla, BYD, Ceer) — partnership channel
- **Implementation consultants** — apply the EV vertical configuration
- **CSMs** — manage the HV safety compliance dashboard
- **Marketing** — produces EV vertical assets
- **Partner team** — manages OEM partnerships
- **Product management** — EV-specific feature prioritisation
