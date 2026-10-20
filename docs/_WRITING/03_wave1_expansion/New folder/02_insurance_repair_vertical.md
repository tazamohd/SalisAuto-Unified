# Insurance Repair Vertical — The Body Shop Playbook

## Executive Summary

The Insurance Repair vertical is one of SalisAuto's three highest-value GTM motions in KSA, addressing approximately **11,000 body shops** that generate SAR 2.1 billion in annual revenue from collision repair, paint and body work. The vertical is structurally defined by the **insurance value chain** — the customer's insurer (Tawuniya, Bupa Arabia, MEDGULF, AXA Cooperative, Walaa, Wataniya, Al Rajhi Takaful, Salama) pays for ~85% of all body work performed in the Kingdom, which makes the **insurer claim integration** the single most decisive workshop-software requirement in this vertical. A body shop that processes claims in 8-12 days wins more insurer-network referrals; a shop that processes them in 16-22 days loses network status. SalisAuto's Insurance Repair vertical playbook addresses the full claim-to-cash workflow: First Notification of Loss (FNOL) intake, damage assessment with insurer-required documentation (photos, walkaround, VIN verification), parts-from-insurer ordering through approved supplier networks, paint and body specifics (refinish process management, mix-room tracking, paint booth scheduling), digital signoff workflows for insurer approval gates, total-loss handling and salvage management, and the consolidated insurer invoice that triggers payment. The vertical buyer is typically the **body shop owner or General Manager**, with the insurer claims department implicitly present in every conversation. Typical deal size is SAR 36,000-72,000 ARR for a single-location body shop and SAR 120,000-240,000 for an 8-location Tawuniya-approved chain. This document is the canonical Insurance Repair playbook for sales, implementation, and customer success teams targeting this vertical.

## Table of Contents

1. [Vertical Landscape — The KSA Insurance Repair Ecosystem](#1-vertical-landscape--the-ksa-insurance-repair-ecosystem)
2. [The Body Shop Owner Buyer Profile](#2-the-body-shop-owner-buyer-profile)
3. [Claim Lifecycle — From FNOL to Payment](#3-claim-lifecycle--from-fnol-to-payment)
4. [Insurer Integration Architecture](#4-insurer-integration-architecture)
5. [Damage Assessment and Documentation Standards](#5-damage-assessment-and-documentation-standards)
6. [Parts-from-Insurer Workflow](#6-parts-from-insurer-workflow)
7. [Paint and Body Operational Specifics](#7-paint-and-body-operational-specifics)
8. [Total Loss Handling and Salvage Management](#8-total-loss-handling-and-salvage-management)
9. [Configuration Profile — Modules, Workflows, Custom Fields](#9-configuration-profile--modules-workflows-custom-fields)
10. [Sales Motion for Body Shops](#10-sales-motion-for-body-shops)
11. [Competitive Positioning for Body Shops](#11-competitive-positioning-for-body-shops)
12. [Practical Use Cases](#12-practical-use-cases)
13. [Related Topics & Cross-References](#13-related-topics--cross-references)
14. [Sources & Further Reading](#14-sources--further-reading)
15. [Audiences](#15-audiences)

## 1. Vertical Landscape — The KSA Insurance Repair Ecosystem

The Saudi insurance repair ecosystem is shaped by the country's **mandatory motor third-party liability insurance** regime, the **dominance of cooperative (takaful) insurers**, and the **insurer-approved workshop network** model that controls ~80% of repair volume. Understanding this structure is critical to selling effectively into the vertical.

**The insurer landscape.** Eight insurers carry approximately 92% of KSA motor insurance premium volume. Tawuniya (the National Company for Cooperative Insurance, with the largest market share at ~24%), Bupa Arabia (~12%), MEDGULF (~9%), AXA Cooperative (~9%), Walaa (~8%), Wataniya (~7%), Al Rajhi Takaful (~7%), Salama (~6%), and a long tail of smaller mutuals. Each insurer maintains an **approved workshop network** that the policyholder must use for the claim to be paid in full (out-of-network workshops carry a substantial co-payment penalty for the policyholder, typically 20-30% of the repair invoice). The approval status is the single most important commercial fact about a body shop in KSA.

**The approved-workshop network.** Each insurer publishes a list of approved workshops, tiered by service category (compact, mid-size, luxury, specialty), geographic coverage (regional, multi-region, national), and capability (general body work, paint, structural, glass). A workshop's tier determines (a) the per-job referral volume the workshop receives, (b) the negotiated labour rate and parts margin, (c) the SLA terms, and (d) the payment-cycle days (typically 30-60 days for in-network, 60-90 for partially approved). Workshops compete intensely for higher-tier status; achieving Tawuniya Tier 1 or Bupa Premium status is a transformative commercial event for a body shop.

**The workshop count.** The 11,000 KSA body shops break down roughly as: 7,200 small independent body shops (single location, 1-4 paint booths), 2,400 mid-size body shops (single or multi-location, 4-8 paint booths), 980 larger networks (3-15 locations, often insurer-network-approved across multiple insurers), 280 dealer-affiliated body shops (operating under Toyota, Hyundai, Nissan, MG body shop programmes), and approximately 140 specialty body shops (luxury, exotic, classic). The SAM concentrates in the 980 networked operators and the 2,400 mid-size body shops who have explicit growth ambitions to join insurer networks.

**The growth drivers.** The KSA body shop market is growing at 9.6% CAGR, faster than the general automotive service market, driven by (a) **vehicle parc growth** as Vision 2030 economic activity expands car ownership, (b) **rising repair complexity** as ADAS-equipped vehicles require sensor calibration and electronic-systems repair that elevate average claim severity, (c) **insurance penetration** as compulsory motor coverage expands, and (d) **NCAA (Najm) traffic accident data** showing rising accident frequency in major urban centres.

**Najm.** Najm for Insurance Services is the entity that runs the KSA-wide traffic accident response — when a vehicle is in an accident, Najm dispatches an inspector who issues the accident report, which becomes the FNOL document for the insurer claim. Najm reports are the canonical entry document for ~70% of body shop work, and SalisAuto's Insurance Repair vertical includes Najm report ingestion as a first-class workflow.

## 2. The Body Shop Owner Buyer Profile

The Body Shop Owner (often the founder, often family-business second-generation in KSA) operates a business with a fundamentally different economic structure than a general repair garage. Their revenue is **dictated by insurer rate cards** rather than market pricing — they cannot raise prices to expand margin. Their volume is **dictated by insurer network status** rather than direct customer acquisition — they cannot run advertising campaigns to grow share. Their costs are **dominated by paint material, body parts, and labour**, with paint material alone running 18-26% of revenue.

These constraints shape what the Body Shop Owner needs from software:

**Operational efficiency to expand effective margin.** Since prices are fixed, the only way to grow profit per job is to grow throughput per bay per day. The owner cares about cycle time (days from intake to delivery), bay utilisation (paint booth occupancy), labour productivity (hours per body panel), and parts-availability friction (days lost waiting for back-ordered parts).

**Insurer compliance to protect network status.** Every insurer has documentation requirements — photos of damage from specific angles, walkaround videos, VIN-stamped photographs, paint code documentation, completion photos. Missing documentation triggers claim rejection, which delays payment and damages network standing. The owner needs the platform to enforce documentation completeness as a workflow gate.

**Cash flow predictability.** Insurer payment cycles run 30-90 days from invoice, and disputed line items can extend that to 120 days. A body shop with SAR 4 million in monthly turnover holds SAR 12-15 million in accounts receivable at any moment. Cash flow management — knowing exactly which invoices are with which insurer, which are in dispute, which are about to age past 60 days — is existential.

**Volume growth through network expansion.** The owner's ambition is typically to gain approval with additional insurers, expand to additional locations, or move up tiers in existing networks. The platform's role here is to produce the **compliance evidence** (cycle time data, CSAT scores, documentation quality metrics) that the insurer's network manager uses to make tier decisions.

The body shop owner's evaluation criteria when buying software are therefore: **(1) does it integrate with my insurers, (2) does it cut my cycle time, (3) does it improve my cash flow, (4) does it help me grow into new insurer networks.** The Insurance Repair vertical playbook is built to answer all four explicitly.

## 3. Claim Lifecycle — From FNOL to Payment

The body shop's job card workflow is structurally a **claim lifecycle workflow**, with the standard repair workflow embedded inside it. SalisAuto's job card customisation for the Insurance Repair vertical implements the following 12-stage lifecycle:

```
┌──────────────────────────────────────────────────────────────────────────┐
│         INSURANCE REPAIR CLAIM LIFECYCLE — 12 STAGES                     │
├──────────────────────────────────────────────────────────────────────────┤
│                                                                          │
│  1. FNOL_INTAKE ────► 2. INSURER_NOTIFIED ────► 3. ASSESSMENT_BOOKED     │
│                                                       │                  │
│                                                       ▼                  │
│  6. PARTS_ORDERED ◄── 5. INSURER_APPROVED ◄── 4. ASSESSMENT_COMPLETE     │
│        │                                                                 │
│        ▼                                                                 │
│  7. STRIP_DOWN ────► 8. REPAIR ────► 9. PAINT ────► 10. ASSEMBLY        │
│                                                          │               │
│                                                          ▼               │
│                          12. CLAIM_PAID ◄── 11. QC_AND_DELIVERY          │
│                                                                          │
│  Each stage carries: timestamp, owner, mandatory artefacts, SLA          │
└──────────────────────────────────────────────────────────────────────────┘
```

**Stage 1 — FNOL Intake.** First Notification of Loss. The customer arrives at the body shop after their accident, presenting the Najm report, their insurance card, vehicle registration, and (sometimes) the police report if criminal liability is suspected. The platform captures all documents, creates the claim record with the insurer's claim number (if already issued) or marks it as "pending insurer assignment".

**Stage 2 — Insurer Notified.** The platform notifies the insurer through the appropriate integration channel (Tawuniya MAS, Bupa portal, MEDGULF API, or email-with-attachments for less-integrated insurers). The notification carries the FNOL package and requests a claim number assignment.

**Stage 3 — Assessment Booked.** The insurer either dispatches their own assessor to the body shop, accepts the body shop's preliminary assessment, or assigns a third-party assessor (common with Tawuniya for claims above SAR 8,000). The platform schedules the assessment, blocks the bay, and notifies the customer.

**Stage 4 — Assessment Complete.** The assessor completes the damage assessment, producing the insurer's standardised assessment form (each insurer has their own; SalisAuto's vertical configuration includes Tawuniya, Bupa, MEDGULF, AXA, and Walaa form templates). The body shop's estimate is generated from the assessment with parts list, labour hours, and total amount.

**Stage 5 — Insurer Approved.** The insurer reviews the estimate and either approves in full, approves with line-item modifications, or rejects. Approved estimates trigger the next stage automatically.

**Stage 6 — Parts Ordered.** Parts are ordered through the parts-from-insurer workflow (see Section 6). The platform tracks ETA per part, identifies critical-path parts, and surfaces backorder risk.

**Stage 7 — Strip Down.** The vehicle is moved to the strip-down bay; damaged panels and components are removed; hidden damage is discovered and any supplementary claim is filed back through Stages 4-5.

**Stage 8 — Repair.** Body repair, frame straightening, structural welding, panel replacement.

**Stage 9 — Paint.** Refinish process (primer, base coat, clear coat, polish). The paint booth schedule is managed through the Paint Booth Calendar — typically the body shop's tightest capacity constraint.

**Stage 10 — Assembly.** Reassembly of the vehicle: panels, trim, electronics, ADAS components. ADAS sensor calibration is documented as a separate sub-stage with its own evidence pack.

**Stage 11 — QC and Delivery.** Quality control checklist (paint match under specific lighting, panel-gap measurements, function-test of electronics), customer pickup, customer signature on completion form.

**Stage 12 — Claim Paid.** Insurer invoice generation (consolidated for multi-claim insurer billing cycles), insurer payment, reconciliation, claim closure.

Each stage carries SLA targets defined by the body shop's insurer agreement. The standard targets for a Tier 1 Tawuniya-approved shop are: FNOL to Assessment Complete ≤48 hours, Insurer Approved to Parts Ordered ≤24 hours, Parts Ordered to Paint Start ≤72 hours, Paint Start to QC Complete ≤48 hours, total cycle ≤10 working days for severity Band B (moderate damage).

The platform's SLA tracking enforces these stage SLAs separately from the overall job card SLA, and the dashboard prominently shows **at-risk claims** where a stage is approaching breach.

## 4. Insurer Integration Architecture

SalisAuto's insurer integration is built as a layered architecture that supports diverse insurer technical maturity in the KSA market.

**Tier 1 — Direct API integration.** For the technically mature insurers — Tawuniya (via their MAS platform's claims API), Bupa Arabia (via their workshop portal API), MEDGULF (via their claims-management API), AXA Cooperative (via the AXA Group claims integration framework). These integrations support full claim lifecycle: claim creation, assessment submission, approval reception, parts request, supplementary claim filing, completion notification, and invoice submission.

**Tier 2 — Portal-mediated integration.** For insurers with a workshop portal but no API: Walaa, Wataniya, Al Rajhi Takaful, Salama. SalisAuto's integration uses RPA (robotic process automation) to submit documents to the portal, scrape status updates, and synchronise with the workshop's job card. This is a reliable but slower channel.

**Tier 3 — Email-based integration.** For the long tail of smaller insurers: PDF-formatted estimates and invoices generated automatically by the platform with the insurer's required document format, sent via email with appropriate metadata. Receipt of approval is captured by inbound email parsing.

```
┌──────────────────────────────────────────────────────────────────────────┐
│              INSURER INTEGRATION ARCHITECTURE                            │
├──────────────────────────────────────────────────────────────────────────┤
│                                                                          │
│   SalisAuto Job Card                                                     │
│         │                                                                │
│         ▼                                                                │
│   Insurer Connector Service                                              │
│         │                                                                │
│         ├─► Tawuniya MAS API ─► Tawuniya Claims                          │
│         ├─► Bupa Workshop API ─► Bupa Claims                             │
│         ├─► MEDGULF API ─► MEDGULF Claims                                │
│         ├─► AXA Integration ─► AXA Claims                                │
│         ├─► RPA Portal Bot ─► Walaa / Wataniya / Salama / RajhiTakaful   │
│         └─► Email + Document ─► Long-tail insurers                       │
│                                                                          │
│   Inbound: Status webhooks / portal poll / email parse                   │
│   Outbound: Claim docs, estimates, supplementaries, invoices             │
└──────────────────────────────────────────────────────────────────────────┘
```

The integration layer normalises the per-insurer document formats into a single internal Claim model so the body shop's staff don't need to learn different document layouts for different insurers. The platform translates outbound — generating insurer-specific document formats from the internal Claim model — and inbound — parsing insurer-specific response formats into status updates on the internal Claim record.

A critical capability for the body shop is the **multi-insurer dashboard**: a single view showing all open claims across all insurers, filterable by insurer, by status, by age, and by SLA risk. This dashboard is the body shop owner's morning-coffee report — it tells them what's at risk today.

## 5. Damage Assessment and Documentation Standards

Documentation is the regulatory spine of insurance repair. The insurer pays for documented work; undocumented work is at risk of payment reduction or claim rejection. SalisAuto's Insurance Repair vertical includes a structured **damage assessment workflow** that enforces documentation completeness through workflow gates.

The standard documentation package for a Tawuniya claim (as illustrative of the major insurers) requires:

**Vehicle identification.** VIN-stamped photograph (close-up of the VIN plate), licence-plate photograph, registration document scan, customer ID scan.

**Damage documentation — pre-repair.** Walkaround video (full 360° at standard distance), per-panel close-up photographs of all damaged panels (front-quarter, side, rear-quarter, full overview), close-ups of any damaged components (lights, mirrors, ADAS sensors, glass), interior photograph if applicable, and a structural photograph of any frame damage.

**Damage assessment form.** The insurer's standardised form with panel-by-panel damage classification (replace / repair / refinish), labour hours per panel, parts required, parts source (OEM / OES / aftermarket), and total estimate.

**Approval evidence.** The insurer's approval letter or approval reference number, with date and approving adjuster.

**Mid-repair documentation.** Strip-down photographs showing hidden damage (if any), supplementary claim filing if hidden damage is discovered.

**Post-repair documentation.** Per-panel completion photographs (matching the pre-repair photo set), paint-match documentation (paint code, batch number, light-cabinet test result), function-test results for electronics and ADAS sensors, customer-pickup signature.

**Invoice package.** Tax-compliant invoice (ZATCA Phase 2), insurer-claim-number cross-reference, line-item breakdown matching the approval, parts invoices and labour breakdowns.

SalisAuto's vertical configuration enforces all of this through workflow gates. A claim cannot move from Assessment to Parts Ordered without the pre-repair documentation pack being complete. A claim cannot move from Paint to QC without the per-panel completion photographs. A claim cannot move to Invoice Submitted without the post-repair documentation pack being complete. The gate enforcement is **strict** — the technician or service advisor sees a checklist of missing items and cannot advance the claim until all items are uploaded.

The AI Vision module (documented in `_TOPIC_FULL/07_ai_and_automation.md`) accelerates this documentation workflow. The vision model automatically classifies each uploaded photograph by type (VIN, walkaround, damage, completion, paint code) and validates basic quality (in-focus, sufficient lighting, vehicle visible, appropriate angle). Photographs that fail validation are flagged immediately so the technician can re-shoot before the customer drives away.

## 6. Parts-from-Insurer Workflow

The "parts-from-insurer" workflow is a structurally specific feature of the KSA insurance repair market. For mid-tier and major claims, insurers — particularly Tawuniya and Bupa — increasingly require body shops to **order parts through the insurer's approved supplier network** rather than the body shop's own supplier relationships. This is driven by the insurer's volume-purchase economics (the insurer negotiates 18-26% better parts prices through their networks) and counter-fraud objectives (the insurer can verify part-numbers and prevent salvage-part substitution).

The mechanics: the body shop's estimate specifies the parts list with part numbers; the insurer routes the parts request to their approved supplier (typically a parts distributor like Abdul Latif Jameel, Al-Jomaih, Al-Mashhour, or one of the specialised body-parts importers); the supplier ships directly to the body shop; the body shop confirms receipt; the insurer pays the supplier directly; the body shop's invoice includes only labour and any parts not sourced through the network.

SalisAuto's Insurance Repair vertical supports this workflow with three specific capabilities:

**Insurer parts catalogue integration.** The Tawuniya, Bupa, and MEDGULF parts catalogues are integrated into the parts catalogue search. When a technician searches for "Hilux front bumper", the search results show the insurer-network preferred part with the insurer's approved price marked. The technician selects from these results to ensure compliance.

**Parts-source flagging.** Every part on a claim's parts list is flagged with its source (insurer-network, body shop's own supplier, OEM direct, OES, aftermarket). The flag drives downstream behaviour: insurer-network parts are routed to the insurer's parts portal; own-supplier parts are routed to SalisAuto's B2B Parts Network or the body shop's manual ordering process.

**Parts arrival tracking.** Parts ordered through the insurer's network appear in the body shop's incoming-parts dashboard with ETA, tracking number (where available), and status. The dashboard surfaces critical-path parts (the parts blocking the next workflow stage) and at-risk parts (where ETA exceeds the SLA buffer).

The economic consequence for the body shop: parts margin shifts from a body-shop revenue line to an insurer cost line. This is operationally efficient (faster delivery, better part-number accuracy) but commercially neutralising (the body shop loses ~6-9% of the historical parts margin). SalisAuto's positioning here is honest: the platform makes the parts-from-insurer workflow faster and more reliable, which gets vehicles through the body shop faster, which lets the body shop process more claims per month, which is where the recovered margin lives.

## 7. Paint and Body Operational Specifics

The paint shop is the body shop's economic engine and operational bottleneck. SalisAuto's Insurance Repair vertical includes paint-specific workflow configurations that no general workshop platform provides.

**Paint booth scheduling.** A standard body shop has 2-6 paint booths, each capable of one job at a time, with a typical paint cycle of 4-8 hours (depending on the number of panels). Paint booth scheduling is the bay-floor manager's daily puzzle: which jobs go into which booth, in which order, with which paint mixer. SalisAuto's Paint Booth Calendar is a dedicated scheduling view (separate from the general Workshop Calendar) that surfaces booth occupancy, mixer availability, and paint cure times.

**Mix room tracking.** Paint mixing is the body shop's most quality-sensitive operation. A mismatched paint shade is rework — sand-down, re-prime, re-paint. SalisAuto's mix room tracking captures every mix event: paint code, batch numbers of base mixes used, volume mixed, vehicle assigned, technician, light-cabinet validation result. The mix log is the body shop's defense in any post-delivery paint dispute and the input to the body shop's paint-material yield analysis.

**Paint code lookup.** Vehicle paint codes vary by make, year, and trim. A wrong paint code is the most common rework cause. SalisAuto integrates with the major paint manufacturer databases (PPG, Axalta/Standox, BASF/Glasurit, AkzoNobel/Sikkens) to look up the manufacturer paint code from the vehicle's VIN-decoded make/model/year, with manual override and verification by the paint technician.

**Refinish process management.** The refinish process — primer, sealer, base coat, clear coat, polish — is sequential with cure-time gates between stages. SalisAuto's refinish workflow encodes the process with per-stage timing, cure-time enforcement, and per-stage QC checkpoints.

**Paint material consumption.** Paint materials are 18-26% of body shop revenue. Tracking material consumption per job (and per panel within job) drives margin analysis. SalisAuto's inventory module supports paint as a special-category material with volume measurements rather than discrete counts, batch tracking, and FIFO inventory accounting.

**Body work labour standards.** Body work labour times are governed by standardised time guides (Audatex, Mitchell Estimating, Solera) that the insurer uses to calculate the approved labour hours. SalisAuto's labour-time integration imports Audatex and Mitchell time guides so the estimate's labour hours match the insurer's approved hours, eliminating a common source of estimate-approval rejection.

**ADAS calibration tracking.** Modern vehicles with ADAS sensors (radar, cameras, lidar) require sensor recalibration after any work that touches a sensor or any structural panel near a sensor. The calibration is performed either at the body shop (if the shop has the equipment) or at a sublet calibration specialist. SalisAuto tracks the calibration as a sub-job with its own evidence pack (target boards used, pre-calibration values, post-calibration values, vehicle road-test result).

## 8. Total Loss Handling and Salvage Management

A subset of claims terminate not as repairs but as **total loss** declarations — the insurer determines that repair cost exceeds the vehicle's pre-accident value (typically using a threshold of 70-75% of pre-accident value plus salvage value). Total loss handling has its own workflow that SalisAuto's vertical configuration supports.

**Total loss declaration trigger.** When the body shop's preliminary estimate exceeds the total-loss threshold, the platform flags the claim as a total-loss candidate. The insurer is notified; the customer is notified; the customer either accepts the total-loss settlement (insurer pays book value, takes ownership of the salvage) or disputes (rare).

**Total loss documentation.** The total-loss documentation pack includes: pre-accident photos (where available), comprehensive damage photos, the body shop's repair estimate showing why repair is uneconomic, the insurer's valuation evidence, and the salvage assessment.

**Salvage management.** Salvage vehicles are auctioned by the insurer or transferred to an approved salvage dealer. The body shop's role is custody until the insurer instructs disposition. SalisAuto tracks salvage vehicles separately from active claims, with custody-transfer documentation when the salvage moves to the auction lot.

**Customer continuity.** A customer whose vehicle is totalled is a future-vehicle customer. The body shop's customer-experience response — handling the total-loss process with empathy and clarity — is a retention moment. SalisAuto's customer portal exposes the total-loss timeline to the customer with explanatory content and connects the customer to (a) the insurer's replacement-vehicle process, (b) the body shop's referral partners for replacement purchase, and (c) any insurance-payment release information.

## 9. Configuration Profile — Modules, Workflows, Custom Fields

The Insurance Repair vertical configuration profile activates approximately 50 modules.

**Mandatory modules (32):** Customer & Vehicle CRM, Vehicle Management, VIN Decoder, Job Cards (configured with 12-stage claim workflow), Workshop Calendar, Paint Booth Calendar, Technician Management, Inventory (with paint-material category), Parts Catalogue, B2B Parts Network, ZATCA E-Invoicing, VAT Module, Zakat Module, Bilingual Accounting (10), HR with GOSI/Nitaqat, Roles & Permissions, Audit Log, Customer Portal, Live Service Tracking, Digital Signatures, Document Management, Vehicle Inspections, AI Vision (for damage assessment), Custom Reporting, Analytics & BI, SLA Tracking, Multi-Location.

**Recommended modules (18):** Customer Loyalty, Loaner Vehicles, Marketing Hub, Video Consultations, AR Repair (for refinish visualisation), Blockchain Service History, Recall Management, Quality Management System (ISO 9001), Performance Reviews, A/B Testing, AI Service Advisor (for customer-facing chat), Fraud Detection, Customer Feedback (NPS), Photo/Video Documentation, Voice Commands (for technician hands-free), Mobile Technician App, Body Shop Cost Analyser, Paint Material Yield Analyser.

**Custom fields:**

- `claim_number` (string) — insurer's claim number
- `insurer_id` (foreign key to insurer master)
- `najm_report_number` (string)
- `severity_band` (enum: A-light / B-moderate / C-major / D-total-loss)
- `assessment_method` (enum: shop / insurer-assessor / third-party)
- `parts_from_insurer_flag` (boolean per part)
- `paint_code` (string)
- `paint_batch_id` (string)
- `paint_booth_id` (foreign key)
- `adas_calibration_required` (boolean)
- `salvage_status` (enum if total loss)

**Workflow customisations:** The 12-stage claim workflow as specified in Section 3, with documentation gates between stages.

**Dashboards exposed by default (10):**

- Multi-Insurer Open Claims (filterable by insurer)
- Claim Cycle Time (rolling 30 days)
- SLA Risk Dashboard
- Paint Booth Occupancy
- Parts-Arrival Tracker
- Insurer Performance Comparison (cycle time by insurer)
- Accounts Receivable Aging by Insurer
- Severity Mix Analysis
- Paint Material Yield
- Top 10 Claim Disputes

**Integrations activated:** Tawuniya MAS, Bupa Workshop Portal, MEDGULF Claims API, AXA Integration, Walaa portal RPA, Wataniya portal RPA, Salama email integration, Al Rajhi Takaful portal RPA, Najm report ingestion, Audatex labour-time, Mitchell labour-time, PPG/Axalta/BASF/AkzoNobel paint code lookups, ZATCA Fatoora, MADA payments.

## 10. Sales Motion for Body Shops

The Insurance Repair sales cycle runs 2-3 months for independent body shops and 4-6 months for multi-location networks. The recommended motion has five stages:

**Stage 1: Discovery (Week 1-2).** Meet the owner. Map their insurer relationships (which insurers, what tier, what volume). Map their pain points (cycle time, payment delays, network status risks). Identify the **one painful insurer relationship** that the platform can demonstrably improve in 30 days.

**Stage 2: Targeted Demo (Week 2-3).** Demo the specific insurer's integration and the claim workflow end-to-end against that insurer. Use real data from the body shop where possible. Show the multi-insurer dashboard, the documentation gates, and the paint booth calendar.

**Stage 3: Pilot Definition (Week 3-5).** Propose a 60-90 day pilot focused on a single workshop location and a single insurer (typically Tawuniya or Bupa). Define explicit success metrics: cycle time reduction, SLA breach reduction, documentation completeness, claim approval first-pass rate.

**Stage 4: Pilot Execution (Week 5-17).** Run the pilot with high-touch CSM engagement. Measure weekly. Produce end-of-pilot report quantifying outcomes.

**Stage 5: Expansion (Week 17+).** Roll out to additional locations, additional insurers, additional add-on modules (AR Repair, Customer Loyalty, etc.). Negotiate multi-year terms.

## 11. Competitive Positioning for Body Shops

The body shop competitive set in KSA is sparse. There are no significant Arabic-native body-shop-specific platforms; international body-shop platforms (CCC ONE, Mitchell Repair Center, Audatex Estimating) have limited KSA presence and weak Arabic UX. The realistic alternatives a body shop owner considers are: (a) staying on the current paper / Excel / WhatsApp process, (b) adopting a generic workshop platform (AutoLeap, GaragePlug, Tekmetric) and bolting on insurer-portal logins manually, or (c) using the insurer's own workshop portal as their primary system.

SalisAuto's positioning against each:

**vs. Paper / Excel.** "You're losing 2-3 days per claim to documentation rework and missed insurer requirements. SalisAuto enforces documentation completeness at the workflow gate so claims never get rejected for missing photos."

**vs. Generic workshop platform.** "AutoLeap is a good general workshop platform but it doesn't speak insurer. Every claim becomes manual copy-paste between AutoLeap and the insurer portals. SalisAuto integrates directly with Tawuniya MAS and Bupa — your job card is the insurer claim."

**vs. Insurer workshop portal.** "The Tawuniya MAS portal is built for Tawuniya, not for you. It doesn't manage your other insurer claims, your paint booth, your parts, your team. SalisAuto manages your entire body shop and feeds Tawuniya MAS what it needs."

## 12. Practical Use Cases

### Use Case 1: 8-Location Tawuniya-Approved Chain in Riyadh

A body shop chain with 8 Tawuniya Tier 1 locations across Riyadh, processing ~340 claims per month. Pain: cycle time averaging 14.2 days against the Tier 1 SLA of 10 days, putting tier status at risk. SalisAuto deployment configures the full Insurance Repair vertical, integrates Tawuniya MAS, enforces documentation gates. **Results in 90 days:** cycle time to 9.1 days, first-pass claim approval up from 71% to 89%, paint booth utilisation up 18%, AR aging improved by 22 days. Chain renewed at Tier 1 status with expanded vehicle-class coverage. **ARR:** SAR 198,000 plus SAR 65,000 implementation.

### Use Case 2: Independent Body Shop Targeting Bupa Network Entry

A high-quality independent body shop in Jeddah, currently Tawuniya-approved Tier 2, with ambitions to join the Bupa Premium network. The Bupa application requires evidence of cycle time consistency, paint quality, customer satisfaction, and documentation completeness. SalisAuto deployment focuses on producing the evidence pack. **Results:** 6 months of cycle-time data, CSAT data, documentation-completeness data presented in the Bupa application. Bupa Premium approval secured. **ARR:** SAR 48,000 plus SAR 22,000 implementation.

### Use Case 3: MEDGULF-Approved Specialty Body Shop for European Brands

A specialty body shop in Khobar handling BMW, Mercedes, and Audi work under MEDGULF approval. Pain: specialty parts ordering takes 8-14 days, blocking cycle time. SalisAuto deployment configures the B2B Parts Network for European-OEM body parts, with the major importers (Wallan Trading, Al-Jazirah Vehicle Agency) as preferred suppliers. **Results:** parts arrival time down to 4-7 days, cycle time down 5 days on average. **ARR:** SAR 62,000 plus SAR 28,000 implementation.

### Use Case 4: Multi-Insurer Generalist Body Shop in Dammam

A generalist body shop in Dammam carrying approvals from five insurers (Tawuniya, Bupa, MEDGULF, AXA, Walaa). Pain: managing claim documentation against five different insurer requirements is error-prone, with frequent claim rejections for missing documentation. SalisAuto deployment activates per-insurer documentation profiles. **Results:** claim rejection rate down from 14% to 3%, monthly revenue up 11% from the recovered claims. **ARR:** SAR 54,000 plus SAR 24,000 implementation.

### Use Case 5: Total Loss Handling Improvement at Mid-Size Body Shop

A mid-size body shop discovers that ~12% of intake claims become total-loss declarations, but the current process for handling total loss is slow (3-week average from declaration to customer settlement), hurting customer experience and tying up shop floor space. SalisAuto's total-loss workflow accelerates the documentation and notification process. **Results:** total-loss settlement cycle down to 11 days, floor-space recovered, customer NPS improved on total-loss interactions specifically. **ARR uplift:** SAR 18,000 add-on to existing subscription.

## 13. Related Topics & Cross-References

- `theme_02_vertical_plays/00_theme_overview.md` — vertical strategy frame
- `theme_02_vertical_plays/01_fleet_management_vertical.md` — fleet vertical
- `theme_02_vertical_plays/05_specialty_performance_vertical.md` — specialty vertical (overlaps with luxury body)
- `theme_02_vertical_plays/06_dealer_service_department_vertical.md` — dealer service (overlaps with dealer body shops)
- `_TOPIC_FULL/06_modules_catalogue.md` — modules referenced
- `_TOPIC_FULL/07_ai_and_automation.md` — AI Vision for damage assessment
- `_TOPIC_FULL/09_saudi_localization_and_compliance.md` — ZATCA invoicing
- `_TOPIC_FULL/10_integrations.md` — insurer integration list

## 14. Sources & Further Reading

- `_ORGANIZED/product_features/feature_catalog.md` — module references
- `_ORGANIZED/security_compliance/saudi_compliance_zatca_vat.md` — ZATCA Phase 2
- Saudi Arabian Monetary Authority (SAMA) — motor insurance regulations
- Najm for Insurance Services — accident report process
- Tawuniya workshop network agreement template
- Bupa Arabia workshop partnership terms
- Audatex labour-time guide methodology
- Mitchell Estimating system documentation

## 15. Audiences

- **Insurance Repair vertical sales specialists**
- **Body Shop owners and General Managers** — primary buyer
- **Insurer network managers** — secondary influencer
- **Implementation consultants** — apply the vertical configuration
- **CSMs** — manage the multi-insurer dashboard and KPI motion
- **Marketing** — produces vertical-specific assets
- **Partner team** — manages insurer partnerships (Tawuniya, Bupa, MEDGULF, AXA)
- **Product management** — prioritises insurer-integration feature requests
