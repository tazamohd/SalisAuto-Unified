# User Workflows Scenarios Persona By Persona

_Wave-2 discovery doc drafted on 2026-06-15 for theme `theme_01_saudi_regulatory`. Source: `_ORGANIZED/overview/user_workflows_scenarios_persona_by_persona.md`. Target ~2500 words. This sub-topic is NEW to the theme - watcher detected the gap; this doc explains why it matters now._

## Executive summary

SalisAuto's scenario catalogue translates the 24-role matrix into reproducible end-to-end workflows used for testing, training, onboarding, and acceptance. The Admin track (SC-A01..A04+) covers platform setup, user and role management, subscription management, and security audits. Customer-facing scenarios (CS-001..CS-008) cover registration, online booking, status check, digital estimate approval, online payment, history review, loyalty redemption, and feedback submission. Additional ID prefixes index every other persona: Manager (M-), Service Advisor (SA-), Technician (T-), Accountant (AC-), Purchase Agent (PA-), HR Manager (HR-), Receptionist (R-), Call Center Agent (CC-), Compliance Officer (CP-). Cross-role scenarios chain the full customer journey — Estimate Creation → Customer Approval → Technician Assignment → Parts Order → Job Execution → QC → Invoice → Payment → Loyalty — touching at least six roles end-to-end. - Admin scenarios: SC-A01 Platform Setup, SC-A02 User & Role Mana

## Why this sub-topic matters now

The watcher detected `_ORGANIZED/overview/user_workflows_scenarios_persona_by_persona.md` as material that belongs in theme `theme_01_saudi_regulatory` but was not yet covered by any wave-1 expansion. This doc surfaces the sub-topic so future curation can decide whether to merge it into an existing expansion, promote it to its own expansion, or quarantine it.

## Source-document core facts

Postcondition: garage configured and ready for staff onboarding. **SC-A02 User & Role Management.** Role Management → review 24 predefined roles → create user (email + temp password) → assign roles → assign branch access → set access end date if contract → optionally enable 2FA → user receives credential email. **SC-A03 Subscription & Plan Management.** Settings → Subscription → view current plan → review feature comparison → upgrade → system enables new features (AI diagnostics, IoT) → billing updated. **SC-A04 Security & Audit Review** and additional admin scenarios (system maintenance, integration setup, backup verification, audit log review) live in the archived sources.

## Connection to the parent theme

| ID | Title | Flow | Expected | |---|---|---|---| | CS-001 | New Customer Registration | Walk-in → Reception → Profile Create → Vehicle Add | Customer + vehicle in system | | CS-002 | Online Appointment Booking | Portal → Service Select → Date/Time → Confirm | Appointment confirmed, reminders set | | CS-003 | Service Status Check | Portal → My Services → View Status | Current status displayed | | CS-004 | Estimate Approval (Digital) | Notification → Review → Approve/Decline | Approval recorded | | CS-005 | Online Payment | Invoice → Method → Process → Receipt | Payment processed, loyalty points added | | CS-006 | Service History Review | Portal → History → Filter → Details | History displayed | | CS-007 | Loyalty Points Redemption | Checkout → Apply Points → Discount | Discount applied | | CS-008 | Submit Feedback | Post-Service → Form → Submit → AI Analysis | Sentiment analyzed | **Technician (T-)** scenarios cover accepting jobs, clocking in/out per job, requesting parts, AR-guided repair, voice-command shop-floor operations, and QC submission. **Service Advisor (SA-)** scenarios cover customer intake, estimate creation, and customer communication, feeding directly into Technician work queues. **Accountant (AC-)** scenarios cover invoice processing, payment recording, AR/AP, month-end close, and Saudi VAT / ZATCA filing — invoicing typically starts from a completed job card and posts journal entries on payment. **Purchase Agent (PA-)** scenarios cover task inbox triage, quotation request, PO creation, delivery confirmation, and vendor payment scheduling.

## Differences from existing wave-1 expansions

**HR Manager (HR-)** scenarios cover onboarding (records → documents → access credentials → mandatory training), leave approval, payroll run (tied to time clock), Iqama tracking with 60-day prior alerts, and performance review. **Receptionist (R-)** and **Call Center Agent (CC-)** scenarios cover phone booking, walk-in intake, customer search, and appointment confirmation. **Compliance Officer (CP-)** scenarios cover ZATCA submission, audit response, and regulatory report generation. The canonical cross-role scenario chains the full customer journey through six or more roles in sequence: **Service Advisor** creates estimate from intake → **Customer** approves digitally via portal/email → **Service Manager** or AI Smart Assignment assigns **Technician** → **Purchase Agent** orders any missing parts → **Technician** executes the job, capturing photos/video → **QC Inspector** runs the inspection checklist → **Service Advisor** notifies customer of readiness → **Accountant** generates the invoice with VAT 15% and ZATCA QR → **Customer** pays via portal or in person → loyalty points accrue.

## Open questions raised

The scenario verifies real-time WebSocket updates, audit-log capture on every state transition, branch-scoped data visibility, and the AI-assisted handoffs (Smart Assignment 94% accuracy, Parts Recommendations 96%). This scenario is the single best end-to-end acceptance test for verifying that role permissions, portal scoping, and the job card lifecycle (Draft → Pending Approval → In Progress → QC Check → Ready → Completed) all behave correctly. Every role's training arc begins identically: open `https://salisauto.net` → enter email + password (default `password123`) → Login → change password at Profile → Security on first login. The dashboard is personalized by role: Service Advisors see appointments, active job cards, and pending estimates; Technicians see assigned jobs, upcoming tasks, and performance metrics; Managers see KPIs, revenue stats, team performance, and operational metrics; Parts Managers see inventory levels, low-stock alerts, and pending orders; Finance roles see revenue summary, pending invoices, and payment status.

## Recommended next steps

From the personalized dashboard each user enters their role-specific scenario tree as documented above. The watcher routed 224 source file(s) into this topic on 2026-06-15 - composition: 224 .md. The substantive NEW material relative to the existing document, drawn from 5 representative sources sampled from the routed batch, is summarised below. Full source list is preserved at the end of `_REPORTS/writing_queue.yaml` for audit; remaining sources echo the same facts and were excluded to keep this section focused.

## Practical use case

**Curation triage.** A knowledge owner reviewing the `theme_01_saudi_regulatory` theme should use this doc to decide:
1. Is this sub-topic substantive enough to promote to a wave-1 expansion?
2. Should it be merged into an existing expansion?
3. Or should it be quarantined as low-signal?

## Sources

- `_ORGANIZED/overview/user_workflows_scenarios_persona_by_persona.md`

## Related topics

- Theme overview: `_WRITING/03_wave1_expansion/theme_01_saudi_regulatory/00_theme_overview.md`
- Wave-1 expansions in the same theme: `_WRITING/03_wave1_expansion/theme_01_saudi_regulatory/`

## Audiences

- Knowledge owners curating wave-2 discoveries.
- Theme leads deciding promotion/merge/quarantine.
- Watcher operators auditing the discovery pipeline.
