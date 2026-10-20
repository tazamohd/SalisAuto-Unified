# Core Service Operations Workflows — Intake to Delivery

## Executive Summary

SalisAuto's core service operations are organised around a top-level Customer Journey — **Intake → Service → Quality → Delivery** — that decomposes into ten reusable workflow primitives: Appointment Booking, Vehicle Check-In, Job Card Lifecycle, Smart Technician Assignment, Parts Ordering, Quality Control, Invoice & Payment, Customer Portal Self-Service, Blockchain Service History, and the cross-cutting 18-group navigation. Each primitive is a well-defined pipeline with documented states, integration points, exception paths, and AI assistance where applicable. Job cards move through a six-state lifecycle (Draft → Pending Approval → In Progress → QC Check → Ready → Completed) with explicit handoffs at every transition. Three AI features are continuously embedded in the operational flows: Smart Assignment scores technicians at 94% accuracy in under one second; Smart Parts Recommendations match against 10 million-plus parts at 96% accuracy in under 500 milliseconds; Computer Vision QC inspects tyre tread, brake pad wear, fluid levels, damage, and corrosion at 91% accuracy in under three seconds. Saudi-specific compliance — VAT 15% auto-calculation, Base64-encoded TLV ZATCA QR code, 15-digit TRN validation — runs natively in the invoicing pipeline. This document is the authoritative end-to-end walkthrough of those workflows with ASCII diagrams, state-transition tables, and practical use cases.

## Table of Contents

1. The Customer Journey Top-Level Map
2. Appointment Booking — Four Channels
3. Vehicle Check-In with LPR, Walkaround, Damage Assessment
4. Job Card Six-State Lifecycle
5. Smart Technician Assignment
6. Parts Ordering and Multi-Supplier Sourcing
7. Quality Control Inspection
8. Invoice & Payment with ZATCA
9. Customer Portal Self-Service and Public Tracking
10. Blockchain Service History
11. 18 Workflow-Based Navigation Groups
12. Real-Time Updates, Audit Logging, and Cross-Role Handoffs
13. Practical End-to-End Use Case
14. Sources & Audiences

---

## 1. The Customer Journey Top-Level Map

The platform's operational backbone is a single high-level map that every staff role and every customer interaction can be located on.

```
INTAKE  →  SERVICE  →  QUALITY  →  DELIVERY
   │           │          │           │
Appointment  Job Card  Inspection  Invoice
Booking      Execution  & QC        & Payment
```

Each of the four phases corresponds to one or more workflow primitives. **Intake** covers Appointment Booking and Vehicle Check-In. **Service** covers Job Card execution including Smart Assignment, Parts Ordering, and the work itself. **Quality** covers the QC Inspection. **Delivery** covers Invoice & Payment plus the customer handover. The Customer Portal Self-Service surface and the Blockchain Service History layer are cross-cutting; they observe and record the journey rather than block it.

The journey is **role-orchestrated** by humans (Service Advisors, Technicians, QC Inspectors, Accountants) and **assisted** by AI at three optimal points: AI Service Advisor and Smart Assignment at Intake → Service handoff, Smart Parts Recommendation during Service, and Computer Vision QC at Quality. The result is a workflow where AI accelerates routine decisions but never replaces human accountability — the QC sign-off, the customer-facing communication, and the invoice approval all remain human actions.

---

## 2. Appointment Booking — Four Channels

Appointments are the universal starting point. SalisAuto ingests appointment requests from four channels into one unified pipeline.

### 2.1 The Four Channels

```
        ┌──────────────────┐
        │  Walk-In         │ → Reception desk → direct entry
        └──────────────────┘
        ┌──────────────────┐
        │  Phone           │ → Call Center Agent → CRM
        └──────────────────┘
        ┌──────────────────┐
        │  Online (Portal) │ → /client/appointments → self-service
        └──────────────────┘
        ┌──────────────────┐
        │  Mobile (PWA)    │ → app or WhatsApp Business API
        └──────────────────┘
                │
                ▼
        ┌────────────────────────────────────────────────┐
        │  Customer Request                              │
        │  → Check Available Slots                       │
        │  → Assign Bay & Technician                     │
        │  → Create Appointment                          │
        │  → SMS / Email / WhatsApp Confirmation         │
        │  → Sync to Google Calendar                     │
        └────────────────────────────────────────────────┘
```

Walk-ins are entered by the Receptionist at the front desk. Phone bookings flow through the Call Center module, with calls optionally recorded and logged in the CRM. Online bookings come through the customer portal at `/client/appointments`. Mobile bookings come through the PWA — frequently initiated via WhatsApp template messages — and feed the same pipeline.

### 2.2 AI Slot Optimization

The "Check Available Slots" step is AI-assisted. The slot optimizer weighs:

- **Historical duration** of the requested service type for the requested vehicle make / model.
- **Vehicle type and complexity** — newer / electric / luxury vehicles may require specialist time.
- **Bay availability** with appropriate equipment (e.g., alignment rack, lift capacity).
- **Technician schedules** including certifications matching the work.
- **Parts availability** — if parts must be ordered, the optimizer schedules for next day.

Patterns the optimizer favours:

- **Quick services → morning** when bays turn over quickly and the shop is fresh.
- **Complex repairs → afternoon** so a half-finished engine doesn't block a morning bay.
- **Parts-required jobs → next day** to avoid mid-job stalls.

This optimisation runs on every booking request and is exposed at `/ai-scheduling`; the recommended slots are surfaced to the customer in the portal or to the agent during phone booking.

### 2.3 Confirmation and Reminders

On commit, the system writes the appointment, syncs to Google Calendar if the customer or staff connection is enabled, and dispatches multi-channel confirmation: SMS (Twilio, +966 formatted), email (GetResponse), and WhatsApp (Business API). Standard reminder schedule: 24 hours before, 2 hours before, with the customer able to confirm, reschedule, or cancel from the message.

### 2.4 Exceptions

- **No availability** in requested window → optimizer suggests next 3 available slots.
- **Customer requests specific technician** → optimizer respects preference and surfaces only that technician's slots, falling back to closest match if unavailable.
- **Walk-in at full capacity** → Receptionist offers wait-list or alternative slot.

---

## 3. Vehicle Check-In with LPR, Walkaround, Damage Assessment

When the customer arrives, the Vehicle Check-In primitive captures the vehicle's state of arrival in a way that is fast for staff, transparent for the customer, and durable for any later dispute.

### 3.1 The Pipeline

```
Vehicle Arrives
   │
   ▼
License-Plate Scan (LPR)
   │
   ▼
Digital Walk-Around (photo capture, 360°)
   │
   ▼
Damage Assessment (AI computer vision)
   │
   ▼
Mileage & Fuel Reading
   │
   ▼
Customer Signature (digital)
   │
   ▼
Check-In Record Created → linked to Appointment & Job Card
```

License-Plate Recognition (LPR) reads the plate at the gate or kiosk to look up the existing appointment, vehicle, and customer profile in one query. The Digital Walk-Around step prompts the Service Advisor (or Technician) to capture standardised photos around the vehicle on mobile; the AI Damage Assessment pipeline (`/smart-damage-assessment`) auto-detects panels, scratches, dents, cracks, and corrosion, producing a labelled image and a written description that become part of the check-in record.

### 3.2 Self-Service Kiosk Variant

For appointments with QR codes, customers can self check-in at `/kiosk-checkin` (or the standalone `/kiosk` route). They scan the QR from their confirmation, the kiosk shows the appointment for verification, prints a key tag with the service ticket number, and updates the job-card status to "Checked In". A Service Advisor is notified.

### 3.3 Outputs

The check-in record captures: identity verification (customer present or absent), pre-existing damage documented with photos, mileage / fuel readings, and customer signature accepting the documented state of the vehicle. This is the durable evidence that protects both customer and garage from later disputes.

### 3.4 Exceptions

- **No QR code on appointment** → manual customer / phone search at the kiosk or by Receptionist.
- **Walk-in with no appointment** → kiosk creates new appointment in line, or Receptionist runs full walk-in intake (CS-001).
- **AI damage detection flags critical safety issue** → routes immediately to senior technician inspection before service starts.

---

## 4. Job Card Six-State Lifecycle

The Job Card is the heart of operations. Every paid service in SalisAuto is represented by a Job Card moving through six states with explicit human or system actions at each transition.

### 4.1 State Diagram

```
DRAFT  →  PENDING APPROVAL  →  IN PROGRESS  →  QC CHECK  →  READY  →  COMPLETED
  ↓             ↓                  ↓               ↓           ↓           ↓
Estimate    Customer             Tech            Quality    Customer    Invoice
Created     Approval             Working         Inspection Notified    Created
```

### 4.2 State Transition Table

| From State | Trigger | Actor | To State | Side effects |
|---|---|---|---|---|
| Draft | Send estimate to customer | Service Advisor | Pending Approval | Customer notified (email, SMS, portal, WhatsApp); 24-hour validity timer started |
| Pending Approval | Customer approves (digital signature) | Customer | In Progress | Smart Assignment runs; technician notified; parts reserved |
| Pending Approval | Customer declines or 24 h expires | Customer / System | Draft (revise) or Cancelled | Reason captured |
| In Progress | All operations complete | Technician | QC Check | QC Inspector notified |
| QC Check | Inspection passes | QC Inspector | Ready | Customer notified of readiness |
| QC Check | Inspection fails | QC Inspector | In Progress (rework) | Reasons captured; Technician notified |
| Ready | Customer picks up & invoice issued | Service Advisor / Customer | Completed | Invoice generated with ZATCA QR; payment captured; loyalty points accrue |

### 4.3 Auditing and Real-Time Updates

Every transition is captured in the audit log with timestamp, actor, before-state, after-state, and any notes or reasons. WebSocket events fire on each transition, pushing real-time updates to all relevant roles: the customer's portal Live Service Tracking view updates instantly; the Service Manager dashboard sees throughput shift; the Accountant's invoice queue updates the moment a job hits Ready.

### 4.4 Supplements

Mid-job, if a Technician discovers additional necessary work (cracked CV boot found while doing brakes; corroded battery terminal found during routine maintenance) the system supports **supplements**: the Technician flags the additional work, the Service Advisor reviews, contacts the customer, and on approval the supplement is added to the same job card. Supplements do not require a new estimate cycle; they extend the existing card.

---

## 5. Smart Technician Assignment

Smart Assignment is the AI-accelerated handoff from Pending Approval → In Progress.

### 5.1 The Pipeline

```
Job Details
   │
   ▼
Analyse Skills Required (GPT-4o, plus internal skill ontology)
   │
   ▼
Match Availability (Calendar + Time Clock)
   │
   ▼
Rank Technicians (Score Factors)
   │
   ▼
Assign & Notify
```

### 5.2 Scoring Factors

Each candidate technician is scored against the job on a composite that weights:

- **Skill match** — does the technician's certification list match the work? Brake specialist vs A/C specialist vs general mechanic vs EV specialist.
- **Current workload** — how many jobs already on their plate and the cumulative remaining hours.
- **Historical performance on similar jobs** — first-time fix rate and customer satisfaction for this job type.
- **Bay availability** — does the assigned bay have the right equipment (alignment rack, EV charger, scissor lift)?
- **Priority level** — VIP customer, fleet SLA, rush job.

### 5.3 Routing Examples

| Job Type | Typical Assignment |
|---|---|
| Routine oil change | Junior Technician |
| Engine rebuild | Senior Technician with engine specialisation |
| Electrical fault diagnosis | Certified electrical Technician |
| Rush job | Most-available qualified Technician |
| EV battery service | EV-certified Lead Technician |
| Fleet maintenance batch | Pre-allocated fleet team |

### 5.4 Performance and Override

Smart Assignment runs in under one second for any single job and reports 94% accuracy against historical optimal assignments. The Service Manager can override on the `/smart-assignment` page; overrides are logged and feed back into the model.

---

## 6. Parts Ordering and Multi-Supplier Sourcing

The Parts Ordering primitive ensures the right parts are in the right bay at the right time.

### 6.1 The Pipeline

```
Part Required for Job
   │
   ▼
Check Stock Level ──── in stock ────▶ Reserve & Allocate to Job
   │
   not in stock
   │
   ▼
Multi-Supplier Query (preferred + B2B Parts Network)
   │
   ▼
Compare Price × Lead Time × Supplier Rating
   │
   ▼
Create PO → Send to Supplier
   │
   ▼
Receive & QC
   │
   ▼
Assign to Job Card
```

### 6.2 AI Features

- **Smart Parts Recommendation** — given the vehicle (year / make / model / engine / trim / VIN decode) and the service, the recommender suggests OEM and aftermarket parts plus commonly co-replaced parts (e.g., recommend new wiper blades when replacing windshield washer fluid pump). Accuracy 96% against a 10M+ parts catalogue, response under 500 milliseconds.
- **Inventory Demand Forecasting** — daily / weekly batch runs predict reorder points using historical demand and seasonality (winter tyres, summer AC repairs, fleet service spikes); triggers auto-reorder POs subject to approval thresholds.
- **Multi-Supplier Price Comparison** — for non-stock items, the platform queries preferred suppliers and B2B Parts Network members in parallel, compares quotes.

### 6.3 3-Way Matching at Receipt

When goods arrive, the receipt completes the **3-way match**: PO + Goods Receipt + Vendor Invoice. Any mismatch (quantity, unit price, line item) raises an exception that the Purchase Agent or Accountant resolves before the bill is approved for payment.

### 6.4 Exceptions

- **Wrong part received** → return-to-supplier flow; replacement order placed; job paused.
- **Supplier out of stock** → query next supplier; if all out, Service Advisor offers reschedule or alternative.
- **Price increase above threshold** → flagged for manager approval.

---

## 7. Quality Control Inspection

QC sits at the Service → Quality transition.

### 7.1 The Pipeline

```
Job marked complete by Technician
   │
   ▼
QC Inspector receives notification
   │
   ▼
Open Inspection Checklist (customised per service type)
   │
   ▼
Per item: PASS / FAIL with photo, signature
   │
   ▼
PASS overall ────▶ Job Card → READY → Customer notified
   │
   FAIL
   │
   ▼
Return to Technician with reasons → Job Card → IN PROGRESS (rework)
```

### 7.2 Customisable Checklists

QC checklists are configured per service type by the Service Manager or QC Lead. A brake job checklist might include: pad thickness verified, rotor surface inspected, calipers free movement, brake fluid level and condition, brake test drive (pedal feel, stopping distance, ABS not tripped), no warning lights. An A/C service checklist would be entirely different.

### 7.3 Computer Vision QC

Where applicable, `/computer-vision-qc` automates supported inspections at 91% accuracy in under three seconds:

- **Tyre tread depth** estimation from photos.
- **Brake pad wear** percentage.
- **Fluid level checks** from photographs.
- **Damage assessment** (panel-level scratches, dents, cracks).
- **Corrosion detection**.

Computer Vision QC augments the human inspector — the inspector retains sign-off authority but uses the AI as a fast first pass.

### 7.4 Permanent Attachment

QC results — checklist with PASS / FAIL per item, photos, inspector signature, optional video — are permanently attached to the job card. This is durable evidence for any warranty claim, customer dispute, or compliance audit.

---

## 8. Invoice & Payment with ZATCA

Invoice & Payment closes the loop at Quality → Delivery.

### 8.1 The Pipeline

```
Job Card hits READY
   │
   ▼
Generate Invoice (auto from job card)
   │  - labour items × rate
   │  - parts items × unit price
   │  - VAT 15% auto-calc on taxable items
   │  - ZATCA QR (Base64 TLV) embedded
   │  - 15-digit TRN validated
   ▼
Send to Customer (email + SMS + portal + WhatsApp)
   │
   ▼
Payment Process (Stripe / PayPal / Apple Pay / Bank Transfer / Cash)
   │
   ▼
Record Receipt → post journal entry → mark Invoice paid
   │
   ▼
Loyalty Points Accrue (1 SAR = 1 point) + tier check
   │
   ▼
Job Card → COMPLETED
```

### 8.2 ZATCA Phase 1 and Phase 2

SalisAuto supports both ZATCA phases natively. **Phase 1** embeds a QR code on every invoice PDF carrying a Base64-encoded TLV (Tag-Length-Value) string covering Seller Name (Tag 1), VAT Registration Number (Tag 2), Timestamp ISO 8601 (Tag 3), Total with VAT (Tag 4), and VAT Amount (Tag 5). **Phase 2** additionally transmits invoice data to the ZATCA API in real time on issuance; ZATCA returns a cryptographic stamp (UUID + QR code hash) which is stamped onto the invoice issued to the customer.

### 8.3 VAT and TRN

VAT is calculated at the 15% standard Saudi rate on every taxable line item. The 15-digit TRN is validated on issue. For B2B invoices, the buyer's TRN is captured and printed.

### 8.4 Payment Channels

- **Stripe** (cards, Apple Pay, Google Pay).
- **PayPal**.
- **Saudi Bank Transfer** with reference captured.
- **Cash** with receipt printed.

On successful payment the system records the receipt, posts the journal entry (Dr Cash / Bank, Cr AR), marks the invoice paid, accrues loyalty points, and flips the job card to Completed.

### 8.5 Exceptions

- **Payment declined** → fallback to alternate method.
- **Partial payment** → recorded with scheduled balance; reminders queued.
- **Refund / credit note** → Service Advisor or Accountant initiates; ZATCA credit-note flow runs in parallel.

---

## 9. Customer Portal Self-Service and Public Tracking

The Customer Portal is the customer's window into their own service journey.

### 9.1 Seven Portal Sections

Entry at `/client/login`. Seven sections:

1. **Dashboard Overview** — upcoming appointments, active services, recent invoices, loyalty balance.
2. **Service History** — per-vehicle, filterable, downloadable as PDF.
3. **My Vehicles** — registered vehicles with VIN decode and next-service reminders.
4. **Live Service Tracking** — real-time job card status with photos / notes / estimated completion.
5. **Reminders & Alerts** — appointment reminders, service-due alerts, recall notices.
6. **Invoices & Payments** — view, download (ZATCA PDF), pay online.
7. **Reviews & Chat Support** — leave reviews (sentiment-analysed), chat with advisor.

### 9.2 Public Tracking Link

For customers who don't want to log in, every appointment generates a public tracking URL `/track/:token`. The token is unguessable and tied to a single appointment; it shows status only, no PII, no login required. This is the link embedded in SMS confirmations.

### 9.3 B2B Fleet Portal

Fleet customers see additional sections at `/client/*` in B2B mode: Fleet Management (all vehicles, drivers, service schedules), Driver Management, Consolidated Billing (monthly summary, all invoices, auto-pay setup).

---

## 10. Blockchain Service History

For tenants who enable it, the platform offers a Blockchain Service History layer that adds a tamper-proof anchor on completed services.

### 10.1 The Pipeline

```
Service Completed
   │
   ▼
Create Service Record (vehicle, work performed, parts, mileage, date)
   │
   ▼
Add Block to per-vehicle chain
   │
   ▼
Generate Hash (block + previous-hash + timestamp)
   │
   ▼
Verify Chain on every read
```

### 10.2 Benefits

- **Tamper-proof records** — any retrospective edit breaks the chain.
- **Complete vehicle history** — every service across multiple garages can be aggregated into one chain (with consent).
- **Value verification** — used vehicle pricing supported by verifiable service evidence.
- **Insurance documentation** — claims supported by independent verification.
- **Ownership transfer** — the chain follows the vehicle, not the owner.

The blockchain layer is optional and gated by subscription tier and tenant configuration.

---

## 11. 18 Workflow-Based Navigation Groups

The full operational surface is organised into 18 navigation groups across four sidebar rows. This is the visual entry point for every workflow above.

```
Row 1:  1 Dashboard & Overview
        2 Customer Intake & Appointments
        3 Vehicle Management
        4 Inspect & Check-In
        5 Diagnostics & Assessment

Row 2:  6 Service Planning & Scheduling
        7 Parts & Inventory
        8 Service Execution & Operations
        9 Quality & Delivery
       10 Billing & Payments

Row 3: 11 Analytics & BI
       12 Customer Experience & Growth
       13 Team & HR Management
       14 Compliance & Safety
       15 Enterprise & Franchise

Row 4: 16 Emerging Tech
       17 AI & Automation Hub
       18 System & Settings
```

The groups are intentionally **workflow-based** rather than module-based — they read like steps in a day rather than a feature list. They are filtered per user by role and by subscription plan, so a Technician on `STARTER` will see a much shorter sidebar than a Business Owner on `ENTERPRISE`.

---

## 12. Real-Time Updates, Audit Logging, and Cross-Role Handoffs

Three platform capabilities run underneath every workflow and bear repeating because they affect every primitive above.

### 12.1 WebSocket Updates

State transitions on appointments, job cards, invoices, and inventory push WebSocket events that update connected dashboards in real time. A Service Manager watching `/dashboard` sees the technician utilisation gauge tick the moment a Technician clocks in; the Customer watching `/client/live-tracking` sees status updates instantly; the Accountant's invoice queue receives new invoices the second a job hits Ready.

### 12.2 Audit Logging

Every state transition, permission change, data export, and configuration edit is captured in the audit log with actor, timestamp, before-state, after-state, and reason or note where applicable. This is the system of record for compliance (ZATCA, ISO 9001, internal controls), for security review, and for dispute resolution.

### 12.3 Cross-Role Handoffs

The canonical handoff sequence across roles is the through-line of the customer journey:

```
Receptionist → Service Advisor → Customer → Service Manager (with AI) →
Technician → Purchase Agent (if parts) → Technician → QC Inspector →
Service Advisor → Customer → Accountant → Customer
```

Every handoff is a notification (WebSocket + email + SMS where relevant), a permission check, and an audit-log entry.

---

## 13. Practical End-to-End Use Case

A worked example illustrates how all ten primitives compose.

**Scenario:** Mr. Khalid, a returning customer, books online for an oil change and brake inspection on his 2020 Toyota Camry. His son drops off the car the next morning. The Technician discovers worn brake pads and recommends replacement.

1. **Online Appointment Booking** — Mr. Khalid logs into `/client/appointments`, selects his Camry, picks "Scheduled Maintenance — Oil Change + Brake Inspection". AI Slot Optimization offers Wednesday 9:00 AM (morning quick-service slot). Mr. Khalid confirms. SMS + email + WhatsApp confirmation dispatched. Google Calendar synced.

2. **Vehicle Check-In** — Wednesday 9:05 AM, the son drives in. LPR reads the plate and surfaces the appointment. Service Advisor walks around with the son, captures photos, AI Damage Assessment notes pre-existing rear-bumper scratch (left of plate). Mileage recorded at 47,300 km. Son signs.

3. **Job Card Created** — Service Advisor creates the job card from the appointment. Smart Parts Recommendation auto-allocates: oil filter, 5L of 5W-30, washer fluid top-up.

4. **Smart Assignment** — Skill match scores Aisha (mid-level Technician) highest because oil + brake-inspection is in her primary skill set and her workload is balanced. Service Manager confirms.

5. **Execution** — Aisha clocks in at 9:30 AM. Performs oil change. During brake inspection she finds front pads at 2 mm — below the 3 mm threshold. She flags a supplement.

6. **Supplement Flow** — Service Advisor reviews, calls Mr. Khalid, sends a supplemental estimate via WhatsApp for front brake pad replacement. Mr. Khalid digitally approves.

7. **Parts Ordering** — Front pads are in stock. Reserved and allocated to the job card.

8. **Continued Execution** — Aisha replaces pads, takes photos before / after, runs brake test. Clocks out at 11:45 AM. Submits for QC.

9. **QC** — QC Inspector runs the brake-job checklist. Computer Vision QC verifies pad thickness from photos. PASS overall. Job → Ready.

10. **Customer Notification** — Mr. Khalid receives WhatsApp notification "Camry ready for pickup".

11. **Pickup & Invoice** — Mr. Khalid arrives at 5:00 PM. Service Advisor walks through work, shows before / after photos. Invoice generated: labour SAR 320, parts SAR 480, VAT 15% SAR 120, total SAR 920. ZATCA QR embedded.

12. **Payment** — Mr. Khalid pays via Apple Pay through Stripe. Receipt issued. 920 loyalty points credited; tier check confirms he remains Silver.

13. **Job → Completed.** Service history updated. Sentiment analysis runs on his follow-up review ("Great service, fast turnaround, fair price") and tags positive → thank-you email triggered. The Blockchain Service History block is added to his Camry's chain for the new service.

In one journey: Appointment Booking, Vehicle Check-In, Job Card Lifecycle, Smart Assignment, Supplement, Parts Ordering, QC with Computer Vision, Invoice & Payment with ZATCA, Customer Portal Tracking, and Blockchain Service History all fired in sequence — and the customer experienced what felt like a normal, smooth visit.

---

## 14. Sources & Audiences

### Additional content - 2026-06-15

The watcher routed 510 source file(s) into this topic on 2026-06-15 - composition: 483 .md, 25 .txt, 2 .html. The substantive NEW material relative to the existing document, drawn from 5 representative sources sampled from the routed batch, is summarised below. Full source list is preserved at the end of `_REPORTS/writing_queue.yaml` for audit; remaining sources echo the same facts and were excluded to keep this section focused.

### Sampled source highlights

- `_ORGANIZED/overview/salis_auto_detailed_module_breakdown_comparison.md` - **SALIS AUTO - Detailed Module Breakdown Comparison**. **Document Type:** Feature-by-Feature Analysis   **Specification Source:** Detailed Module Breakdown (31 Modules, 8 Sections)   **Current Implementation:** SALIS AUTO v1.0 (127+ Modules, 263 Tables)   **Comparison Date:** November 3, 2025   **Status:** COMPREHENSIVE ANALYSIS COMP
- `_ORGANIZED/overview/salis_auto_monitoring_logging_guide.md` - **SALIS AUTO - Monitoring & Logging Guide**. **Version:** 1.0   **Last Updated:** November 3, 2025   **Status:** Production
- `_ORGANIZED/overview/salis_auto_sidebar_navigation_module_list.md` - **SALIS AUTO - Sidebar Navigation Module List**. This document provides a comprehensive reference of all navigation modules organized in the sidebar. The sidebar follows a **workflow-based organization** that mirrors the natural garage operational sequence.
- `_ORGANIZED/overview/salis_auto_workflow_diagrams_process_flows.md` - **SALIS AUTO - Workflow Diagrams & Process Flows**. This document provides visual process flow documentation for SALIS AUTO's core garage operations, covering the complete customer journey from intake to service completion.
- `_ORGANIZED/html_reports/salisauto_kpi_tracker_template.html` - **salisauto kpi tracker template**. SalisAuto KPI Tracker Template SalisAuto Documentation Hub HTML Build • 2025-10-17 SalisAuto KPI Tracker Template KPI Definition Target Owner Frequency Current Notes Customer Retention % of clients renewing 90% CS Lead Quarterly Efficiency Gains % reduction in workflow time 30% O

Additional 505 source(s) referenced by the watcher are recorded in the queue and reinforce the same themes; no additional facts distinct from the sampled set were identified during this batch.

## Additional content - 2026-06-19

The watcher routed 3 source file(s) into this topic on 2026-06-19 - composition: 3 .md. The substantive NEW material relative to the existing document, drawn from 3 representative sources sampled from the routed batch, is summarised below. Full source list is preserved in `_REPORTS/writing_queue.yaml` for audit.

### Sampled source highlights

- `_ORGANIZED/overview/copyright_2020_encode_oss_ltd_https_www_encode_io_v2.md` - **Copyright 2020 Encode Oss Ltd Https Www Encode Io V2**. Copyright © 2020, [Encode OSS Ltd](https://www.encode.io/). All rights reserved.
- `_ORGANIZED/overview/copyright_c_2012_2021_michael_l_waskom.md` - **Copyright C 2012 2021 Michael L Waskom**. Copyright (c) 2012-2021, Michael L. Waskom All rights reserved.
- `_ORGANIZED/overview/copyright_2018_encode_oss_ltd_https_www_encode_io_v2.md` - **Copyright 2018 Encode Oss Ltd Https Www Encode Io V2**. Copyright © 2018, [Encode OSS Ltd](https://www.encode.io/). All rights reserved.

## Additional content - 2026-06-23

The watcher routed 39 source file(s) into this topic on 2026-06-23 - composition: 28 .txt, 11 .md. The substantive NEW material relative to the existing document, drawn from 5 representative sources sampled from the routed batch, is summarised below. Full source list is preserved in `_REPORTS/writing_queue.yaml` for audit.

### Sampled source highlights

- `_ORGANIZED/overview/garage_management_module_brief.md` - **Garage Management (module) - Brief**. _Generated 2026-06-19 from the SalisAuto knowledge graph. Every point below is an extracted fact; sections with no graph fact are omitted, not padded.
- `_ORGANIZED/overview/untitled_v10.md` - **ترجمة وتصميم احترافي**. All the files uploaded by the user have been fully loaded. Searching won't provide additional information.
- `_ORGANIZED/overview/garageplug_youtube_channel_overview.md` - **GaragePlug YouTube Channel Overview**. https://www.youtube.com/@garageplugworkshopmanageme1571/videos The YouTube channel "GaragePlug Workshop Management Platform" features videos focused on managing automotive workshops, showcasing tips, tutorials, and software solutions for optimizing workshop operations. You can explore the latest vid...
- `_ORGANIZED/overview/management_system_video_overview.md` - **Management System Video Overview**. Overview of Video Content: The video appears to focus on a user interface for a management system, possibly related to automotive services or inventory management. The interface includes several modules and key features designed for operational and administrative tasks.
- `_ORGANIZED/overview/video_file_summary_request.md` - **Video File Summary Request**. {"success":true} It looks like you've uploaded a video file. To proceed, I can analyze the content of this video.

Additional 34 source(s) reinforce the same themes; no further distinct facts identified during this batch.

## Sources

- `_ORGANIZED/product_features/ai_automation_and_workflows.md` — Part 3 Workflow Diagrams (3.1 Customer Journey, 3.2 Appointment Booking, 3.3 Vehicle Check-In, 3.4 Job Card Lifecycle, 3.5 Parts Ordering, 3.6 Invoice & Payment, 3.7 Smart Assignment, 3.8 Customer Portal, 3.9 Blockchain, 3.10 Navigation Groups), plus Part 1 AI Feature Catalog and Part 2 AI Automation Flows for the AI accuracy and pipeline details.
- `_ORGANIZED/product_features/demo_sales_and_product_pitch.md` — for the 15-minute walkthrough that exercises these workflows end-to-end.
- `_ORGANIZED/overview/user_flows_and_operational_lifecycle.md` — Section 2 Operational Lifecycle Flows for the scenario-level detail of 2.1 Customer Acquisition, 2.2 Vehicle Check-In, 2.3 Diagnostics, 2.4 Service Planning, 2.5 Parts, 2.6 Service Execution, 2.7 Quality Control, 2.8 Billing, 2.9 Retention.

### Related topics

- **Topic 13 — The 24 Roles** — for the role catalogue invoked at each handoff.
- **Topic 14 — User Workflows & Scenarios** — for the named scenarios (CS-001..008, SA-, T-, etc.) that exercise these primitives.
- **Topic 16 — Accounting & Finance** — for the invoice-to-cash detail.
- **Topic 7 — AI and Automation** — for the AI feature catalogue and accuracy benchmarks.
- **Topic 9 — Saudi Localization & Compliance** — for ZATCA Phase 1 / Phase 2 detail.

### Audiences

- Service Managers and operations leads designing shop-floor processes.
- Technicians and Service Advisors training on the job-card lifecycle.
- Solution architects mapping AI features to operational workflows.
- Demo presenters and onboarding specialists running customer walkthroughs.
- Product Managers and engineers extending workflow primitives or adding new AI assists.
