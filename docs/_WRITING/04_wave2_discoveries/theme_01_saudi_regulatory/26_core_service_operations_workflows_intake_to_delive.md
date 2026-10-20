# Core Service Operations Workflows Intake To Delive

_Wave-2 discovery doc drafted on 2026-06-15 for theme `theme_01_saudi_regulatory`. Source: `_ORGANIZED/overview/core_service_operations_workflows_intake_to_delivery_v2.md`. Target ~2500 words. This sub-topic is NEW to the theme - watcher detected the gap; this doc explains why it matters now._

## Executive summary

SalisAuto's core service operations are organized around a top-level Customer Journey — **Intake → Service → Quality → Delivery** — that decomposes into ten reusable workflow primitives: Appointment Booking, Vehicle Check-In, Job Card Lifecycle, Parts Ordering, Invoice & Payment, Smart Technician Assignment, Quality Control, Customer Portal Self-Service, Blockchain Service History, and the cross-cutting 18-group navigation. Each workflow plugs AI features (Smart Assignment 94% accuracy, Parts Recommendations 96%, Computer Vision QC 91%) into otherwise standard garage operations and is described as ASCII pipeline diagrams in the source material. Job cards move through a six-state lifecycle (Draft → Pending Approval → In Progress → QC Check → Ready → Completed) with explicit handoffs at each transition. - Top-level journey: INTAKE → SERVICE → QUALITY → DELIVERY - 4 appointment channels: walk-in, phone, online (portal), mobile (PWA + WhatsApp booking) - Vehicle check-in: LPR scan → digita

## Why this sub-topic matters now

The watcher detected `_ORGANIZED/overview/core_service_operations_workflows_intake_to_delivery_v2.md` as material that belongs in theme `theme_01_saudi_regulatory` but was not yet covered by any wave-1 expansion. This doc surfaces the sub-topic so future curation can decide whether to merge it into an existing expansion, promote it to its own expansion, or quarantine it.

## Source-document core facts

**Vehicle Check-In** runs `Vehicle Arrives → License-Plate Scan (LPR) → Digital Walk-around (photo capture) → Damage Assessment (AI computer vision) → Create Check-In Record`, capturing identity verification, pre-existing damage documentation, mileage/fuel readings, and customer signature. The Job Card is the heart of operations and moves through six states with explicit handoffs at each transition: ``` DRAFT → PENDING APPROVAL → IN PROGRESS → QC CHECK → READY → COMPLETED ↓ ↓ ↓ ↓ ↓ ↓ Estimate Customer Tech Quality Customer Invoice Created Approval Working Inspection Notified Created ``` Transitions: estimate sent → Pending Approval; customer approves → In Progress; work done → QC Check; pass → Ready; delivered → Completed. **Smart Technician Assignment** (AI) consumes `Job Details → Analyze Skills Required (GPT-4o) → Match Availability (Calendar) → Rank Technicians (Score Factors) → Assign & Notify`. Scoring weights skill match (certifications), current workload, historical performance on similar jobs, bay availability, and priority level.

## Connection to the parent theme

Routing examples: routine maintenance → junior tech; complex engine work → senior specialist; electrical fault → certified electrician; rush job → most-available qualified tech. Assignment runs at 94% accuracy in under one second across all jobs. **Parts Ordering** runs `Part Required for Job → Check Stock Level → (in stock → Reserve) | (not → Multi-Supplier Query → Create PO → Receive & QC → Assign to Job Card)`. AI features: smart parts recommendations (96% accuracy against 10M+ parts), inventory demand forecasting with seasonality awareness (winter tires, summer AC repairs, fleet service spikes), multi-supplier price comparison, and auto-reorder triggers.

## Differences from existing wave-1 expansions

**Invoice & Payment** runs `Generate Invoice (VAT 15%, ZATCA QR) → Send to Customer (email/SMS/portal) → Payment Process (Stripe/PayPal/cash) → Record Receipt → Close Job`. Every invoice carries a Base64-encoded TLV ZATCA QR code and a real-time-validated 15-digit TRN. Receipt of payment posts the journal entry and flips the job to Completed. **Quality Control** uses customizable inspection checklists keyed to service type.

## Open questions raised

The QC Inspector or technician runs pass/fail per item, uploads photos, and signs off; `/computer-vision-qc` automates supported inspections (tire tread depth, brake pad wear, fluid levels, damage, corrosion) at 91% accuracy in under three seconds. QC results are permanently attached to the job card for audit. **Customer Portal Self-Service** at `/client/login` exposes seven sections: Dashboard Overview, Service History, My Vehicles, Live Service Tracking, Reminders & Alerts, Invoices & Payments, Reviews & Chat Support. A public tracking link at `/track/:token` lets customers check status without logging in.

## Recommended next steps

**Blockchain Service History** is an optional tamper-proof layer: `Service Completed → Create Record → Add Block → Generate Hash → Verify Chain`, providing complete vehicle history, value verification, insurance documentation, and ownership-transfer proof. The full operational surface is organized into 18 navigation groups across four sidebar rows. **Row 1:** Dashboard & Overview, Customer Intake & Appointments, Vehicle Management, Inspect & Check-In, Diagnostics & Assessment. **Row 2:** Service Planning & Scheduling, Parts & Inventory, Service Execution & Operations, Quality & Delivery, Billing & Payments.

## Practical use case

**Curation triage.** A knowledge owner reviewing the `theme_01_saudi_regulatory` theme should use this doc to decide:
1. Is this sub-topic substantive enough to promote to a wave-1 expansion?
2. Should it be merged into an existing expansion?
3. Or should it be quarantined as low-signal?

## Sources

- `_ORGANIZED/overview/core_service_operations_workflows_intake_to_delivery_v2.md`

## Related topics

- Theme overview: `_WRITING/03_wave1_expansion/theme_01_saudi_regulatory/00_theme_overview.md`
- Wave-1 expansions in the same theme: `_WRITING/03_wave1_expansion/theme_01_saudi_regulatory/`

## Audiences

- Knowledge owners curating wave-2 discoveries.
- Theme leads deciding promotion/merge/quarantine.
- Watcher operators auditing the discovery pipeline.
