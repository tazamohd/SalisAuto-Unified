# Core Service Operations Workflows — Intake to Delivery

## Executive Summary

SalisAuto's core service operations are organized around a top-level Customer Journey — **Intake → Service → Quality → Delivery** — that decomposes into ten reusable workflow primitives: Appointment Booking, Vehicle Check-In, Job Card Lifecycle, Parts Ordering, Invoice & Payment, Smart Technician Assignment, Quality Control, Customer Portal Self-Service, Blockchain Service History, and the cross-cutting 18-group navigation. Each workflow plugs AI features (Smart Assignment 94% accuracy, Parts Recommendations 96%, Computer Vision QC 91%) into otherwise standard garage operations and is described as ASCII pipeline diagrams in the source material. Job cards move through a six-state lifecycle (Draft → Pending Approval → In Progress → QC Check → Ready → Completed) with explicit handoffs at each transition.

## Key Facts

- Top-level journey: INTAKE → SERVICE → QUALITY → DELIVERY
- 4 appointment channels: walk-in, phone, online (portal), mobile (PWA + WhatsApp booking)
- Vehicle check-in: LPR scan → digital walk-around → AI damage assessment → customer signature
- Job card lifecycle: 6 states — Draft → Pending Approval → In Progress → QC Check → Ready → Completed
- Smart Assignment scoring: skill match × workload × performance × availability × bay
- Smart Assignment accuracy: 94% (<1 s response)
- Parts Recommendation accuracy: 96% (<500 ms, 10M+ parts)
- Computer Vision QC accuracy: 91% (<3 s)
- Parts ordering decision: in stock → reserve; otherwise multi-supplier query → PO
- Invoice: VAT 15% auto-calc + Base64-encoded TLV ZATCA QR + TRN validation
- Payment channels: Stripe / PayPal / cash
- Real-time updates via WebSocket; Google Calendar sync for appointments
- Blockchain service history: tamper-proof hash-chained per-vehicle record
- Customer portal entry: `/client/login` → 7 sections
- 18 workflow-based navigation groups across 4 rows
- AI-driven appointment slot optimization (morning quick services, afternoon complex jobs)
- QC inspection: customizable checklist per service type, permanently attached to job card
- Auto-reorder triggers in parts forecasting flow
- SMS confirmation on appointment creation
- Cross-role transitions: Service Advisor → Customer → Technician → Purchase Agent → QC Inspector → Accountant

## Customer Journey + Appointment Booking + Check-In

The canonical journey is `INTAKE → SERVICE → QUALITY → DELIVERY`, anchored by Appointment Booking, Job Card Execution, Inspection + QC, and Invoice + Payment. **Appointment Booking** ingests from four channels — walk-in (reception desk direct entry), phone (call center → agent booking), online (customer portal → self-service), and mobile (PWA → self-service, often via WhatsApp) — and flows through `Customer Request → Check Available Slots → Assign Bay & Technician → Create Appointment → SMS Confirmation`, with Google Calendar integration. AI-assisted slot optimization weighs historical duration, vehicle type, complexity, bay availability, tech schedules, and parts availability; it favors quick services in the morning, complex repairs in the afternoon, and parts-required jobs the next day. **Vehicle Check-In** runs `Vehicle Arrives → License-Plate Scan (LPR) → Digital Walk-around (photo capture) → Damage Assessment (AI computer vision) → Create Check-In Record`, capturing identity verification, pre-existing damage documentation, mileage/fuel readings, and customer signature.

## Job Card Lifecycle & Smart Assignment

The Job Card is the heart of operations and moves through six states with explicit handoffs at each transition:

```
DRAFT → PENDING APPROVAL → IN PROGRESS → QC CHECK → READY → COMPLETED
   ↓             ↓                ↓             ↓           ↓          ↓
Estimate    Customer            Tech         Quality   Customer    Invoice
Created     Approval            Working      Inspection Notified    Created
```

Transitions: estimate sent → Pending Approval; customer approves → In Progress; work done → QC Check; pass → Ready; delivered → Completed. **Smart Technician Assignment** (AI) consumes `Job Details → Analyze Skills Required (GPT-4o) → Match Availability (Calendar) → Rank Technicians (Score Factors) → Assign & Notify`. Scoring weights skill match (certifications), current workload, historical performance on similar jobs, bay availability, and priority level. Routing examples: routine maintenance → junior tech; complex engine work → senior specialist; electrical fault → certified electrician; rush job → most-available qualified tech. Assignment runs at 94% accuracy in under one second across all jobs.

## Parts Ordering, Invoice & Payment

**Parts Ordering** runs `Part Required for Job → Check Stock Level → (in stock → Reserve) | (not → Multi-Supplier Query → Create PO → Receive & QC → Assign to Job Card)`. AI features: smart parts recommendations (96% accuracy against 10M+ parts), inventory demand forecasting with seasonality awareness (winter tires, summer AC repairs, fleet service spikes), multi-supplier price comparison, and auto-reorder triggers. **Invoice & Payment** runs `Generate Invoice (VAT 15%, ZATCA QR) → Send to Customer (email/SMS/portal) → Payment Process (Stripe/PayPal/cash) → Record Receipt → Close Job`. Every invoice carries a Base64-encoded TLV ZATCA QR code and a real-time-validated 15-digit TRN. Receipt of payment posts the journal entry and flips the job to Completed.

## Quality Control, Customer Portal & Blockchain History

**Quality Control** uses customizable inspection checklists keyed to service type. The QC Inspector or technician runs pass/fail per item, uploads photos, and signs off; `/computer-vision-qc` automates supported inspections (tire tread depth, brake pad wear, fluid levels, damage, corrosion) at 91% accuracy in under three seconds. QC results are permanently attached to the job card for audit. **Customer Portal Self-Service** at `/client/login` exposes seven sections: Dashboard Overview, Service History, My Vehicles, Live Service Tracking, Reminders & Alerts, Invoices & Payments, Reviews & Chat Support. A public tracking link at `/track/:token` lets customers check status without logging in. **Blockchain Service History** is an optional tamper-proof layer: `Service Completed → Create Record → Add Block → Generate Hash → Verify Chain`, providing complete vehicle history, value verification, insurance documentation, and ownership-transfer proof.

## 18 Workflow-Based Navigation Groups

The full operational surface is organized into 18 navigation groups across four sidebar rows. **Row 1:** Dashboard & Overview, Customer Intake & Appointments, Vehicle Management, Inspect & Check-In, Diagnostics & Assessment. **Row 2:** Service Planning & Scheduling, Parts & Inventory, Service Execution & Operations, Quality & Delivery, Billing & Payments. **Row 3:** Analytics & BI, Customer Experience & Growth, Team & HR Management, Compliance & Safety, Enterprise & Franchise. **Row 4:** Emerging Tech, AI & Automation Hub, System & Settings. This taxonomy is the visual entry point for every workflow above and the structural backbone of the role-specific portals.

## Market Context and Competitive Positioning for Service Operations

SalisAuto's core service operations exist within a market undergoing rapid digital transformation. Industry trends driving adoption include growing demand for integrated digital solutions among workshops and parts suppliers, rising customer expectations for transparency (real-time updates, digital service records, cost visibility), and a sector-wide focus on efficiency and cost reduction through digital tools.

The target market segments served by these workflows span four tiers: primary markets of independent and chain repair workshops (streamlined operations, parts inventory, customer service) and parts suppliers (inventory management, order processing); secondary markets of fleet management companies (centralized multi-vehicle maintenance tracking) and individual car owners (convenient booking, digital records, maintenance reminders). The geographic focus prioritizes regions with high digital adoption rates, particularly the Middle East, with planned expansion into Europe, North America, and emerging markets.

SalisAuto's competitive differentiation in service operations rests on four pillars: an all-in-one platform combining GMS, SP, and CRM in a single automotive-specific solution; cloud-based accessibility enabling multi-location real-time data management from any device; scalability from single independent workshops to multi-location franchises; and enhanced customer engagement through real-time updates, service tracking, and history access. A SWOT analysis identifies strengths in the comprehensive and scalable solution with robust CRM integration; weaknesses in initial implementation costs for smaller workshops and training requirements; opportunities in fleet management expansion and IoT integration for real-time diagnostics; and threats from competitive pressure and the pace of technological change requiring continuous upgrades.

## Integrated Workflow Visualization — GMS, SP, and CRM

The three core modules (GMS, SP, CRM) interact through a unified data flow rather than operating as isolated systems. The integrated workflow follows: Customer Request (CRM) → Appointment Booking (GMS) → Vehicle Check-In (GMS) → Job Card Creation (GMS) → Parts Requirement Check (SP) → Supplier Query & PO (SP) → Service Execution (GMS) → Quality Control (GMS) → Invoice & Payment (GMS/CRM) → Customer Feedback (CRM) → Loyalty Program Update (CRM). Cross-module data flows include: CRM customer profiles feeding GMS appointment scheduling; GMS job cards triggering SP inventory checks and purchase orders; SP parts receipt updating GMS job card status; GMS service completion feeding CRM service history and triggering customer satisfaction surveys; and CRM feedback data informing GMS quality improvement initiatives.

Extended workflows include an AI system deployment layer where predictive maintenance models consume vehicle service history (GMS) and parts wear data (SP) to generate proactive service recommendations pushed through CRM channels; a marketing campaign flow where CRM customer segmentation drives targeted campaigns (seasonal service reminders, parts promotions) that convert into GMS appointments; and a risk management layer addressing data migration challenges (mitigated by secure transfer protocols), user resistance to change (mitigated by phased rollout with training), and low initial adoption (mitigated by demo environments and early-adopter incentives).

## Additional content - 2026-06-15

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

- `_ORGANIZED/product_features/ai_automation_and_workflows.md` (Part 3 — Workflow Diagrams)
- `_ORGANIZED/product_features/demo_sales_and_product_pitch.md`

## Audiences

- Service managers and operations leads designing shop-floor processes
- Technicians and service advisors training on the job-card lifecycle
- Solution architects mapping AI features to operational workflows
- Demo presenters and onboarding specialists running customer walkthroughs
