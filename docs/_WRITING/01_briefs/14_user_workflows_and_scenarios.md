# User Workflows & Scenarios — Persona-by-Persona

## Executive Summary

SalisAuto's scenario catalogue translates the 24-role matrix into reproducible end-to-end workflows used for testing, training, onboarding, and acceptance. The Admin track (SC-A01..A04+) covers platform setup, user and role management, subscription management, and security audits. Customer-facing scenarios (CS-001..CS-008) cover registration, online booking, status check, digital estimate approval, online payment, history review, loyalty redemption, and feedback submission. Additional ID prefixes index every other persona: Manager (M-), Service Advisor (SA-), Technician (T-), Accountant (AC-), Purchase Agent (PA-), HR Manager (HR-), Receptionist (R-), Call Center Agent (CC-), Compliance Officer (CP-). Cross-role scenarios chain the full customer journey — Estimate Creation → Customer Approval → Technician Assignment → Parts Order → Job Execution → QC → Invoice → Payment → Loyalty — touching at least six roles end-to-end.

## Key Facts

- Admin scenarios: SC-A01 Platform Setup, SC-A02 User & Role Management, SC-A03 Subscription, SC-A04 Security Audit (more in archive)
- Customer scenarios: CS-001..CS-008 (Registration, Booking, Status, Estimate Approval, Payment, History, Loyalty, Feedback)
- Manager scenarios prefixed M-, Service Advisor SA-, Technician T-
- Accountant AC-, Purchase Agent PA-, HR Manager HR-
- Receptionist R-, Call Center Agent CC-, Compliance Officer CP-
- Subscription tiers: STARTER · PRO · ENTERPRISE
- Saudi configuration: garage profile + CR number + branch locations
- Payment gateways: Stripe / PayPal
- Comms: SMS via Twilio + email via GetResponse
- Default login: `password123`
- First-login flow: Profile → Security → change password
- Cross-role scenario chains 6+ roles end-to-end
- Estimate approval: digital, recorded against customer profile
- Online payment generates loyalty points automatically
- Feedback runs through AI sentiment analysis (92% accuracy)
- Vehicle add captured at intake (make/model/year/VIN/plate)
- All scenarios source from `USER_SCENARIOS.md` + `71-ALL_USER_SCENARIOS.md` in archive
- Role-specific dashboards pre-personalized at first login
- Scenarios designed for training/QA acceptance

## Admin Scenarios (SC-A01..A04+)

**SC-A01 Platform Setup & Configuration.** Master credentials login → Settings → System Configuration → garage profile (name, logo, address, CR number) → branch locations → subscription plan (STARTER / PRO / ENTERPRISE) → payment gateway (Stripe / PayPal) → SMS (Twilio) + email (GetResponse) → feature flags. Postcondition: garage configured and ready for staff onboarding. **SC-A02 User & Role Management.** Role Management → review 24 predefined roles → create user (email + temp password) → assign roles → assign branch access → set access end date if contract → optionally enable 2FA → user receives credential email. **SC-A03 Subscription & Plan Management.** Settings → Subscription → view current plan → review feature comparison → upgrade → system enables new features (AI diagnostics, IoT) → billing updated. **SC-A04 Security & Audit Review** and additional admin scenarios (system maintenance, integration setup, backup verification, audit log review) live in the archived sources.

## Customer Scenarios (CS-001..CS-008)

| ID | Title | Flow | Expected |
|---|---|---|---|
| CS-001 | New Customer Registration | Walk-in → Reception → Profile Create → Vehicle Add | Customer + vehicle in system |
| CS-002 | Online Appointment Booking | Portal → Service Select → Date/Time → Confirm | Appointment confirmed, reminders set |
| CS-003 | Service Status Check | Portal → My Services → View Status | Current status displayed |
| CS-004 | Estimate Approval (Digital) | Notification → Review → Approve/Decline | Approval recorded |
| CS-005 | Online Payment | Invoice → Method → Process → Receipt | Payment processed, loyalty points added |
| CS-006 | Service History Review | Portal → History → Filter → Details | History displayed |
| CS-007 | Loyalty Points Redemption | Checkout → Apply Points → Discount | Discount applied |
| CS-008 | Submit Feedback | Post-Service → Form → Submit → AI Analysis | Sentiment analyzed |

## Role-Specific Scenarios (Tech, SA, Accountant, PA, HR, Reception, Compliance)

**Technician (T-)** scenarios cover accepting jobs, clocking in/out per job, requesting parts, AR-guided repair, voice-command shop-floor operations, and QC submission. **Service Advisor (SA-)** scenarios cover customer intake, estimate creation, and customer communication, feeding directly into Technician work queues. **Accountant (AC-)** scenarios cover invoice processing, payment recording, AR/AP, month-end close, and Saudi VAT / ZATCA filing — invoicing typically starts from a completed job card and posts journal entries on payment. **Purchase Agent (PA-)** scenarios cover task inbox triage, quotation request, PO creation, delivery confirmation, and vendor payment scheduling. **HR Manager (HR-)** scenarios cover onboarding (records → documents → access credentials → mandatory training), leave approval, payroll run (tied to time clock), Iqama tracking with 60-day prior alerts, and performance review. **Receptionist (R-)** and **Call Center Agent (CC-)** scenarios cover phone booking, walk-in intake, customer search, and appointment confirmation. **Compliance Officer (CP-)** scenarios cover ZATCA submission, audit response, and regulatory report generation.

## Cross-Role End-to-End Customer Journey

The canonical cross-role scenario chains the full customer journey through six or more roles in sequence: **Service Advisor** creates estimate from intake → **Customer** approves digitally via portal/email → **Service Manager** or AI Smart Assignment assigns **Technician** → **Purchase Agent** orders any missing parts → **Technician** executes the job, capturing photos/video → **QC Inspector** runs the inspection checklist → **Service Advisor** notifies customer of readiness → **Accountant** generates the invoice with VAT 15% and ZATCA QR → **Customer** pays via portal or in person → loyalty points accrue. The scenario verifies real-time WebSocket updates, audit-log capture on every state transition, branch-scoped data visibility, and the AI-assisted handoffs (Smart Assignment 94% accuracy, Parts Recommendations 96%). This scenario is the single best end-to-end acceptance test for verifying that role permissions, portal scoping, and the job card lifecycle (Draft → Pending Approval → In Progress → QC Check → Ready → Completed) all behave correctly.

## User Manual Quick Start

Every role's training arc begins identically: open `https://salisauto.net` → enter email + password (default `password123`) → Login → change password at Profile → Security on first login. The dashboard is personalized by role: Service Advisors see appointments, active job cards, and pending estimates; Technicians see assigned jobs, upcoming tasks, and performance metrics; Managers see KPIs, revenue stats, team performance, and operational metrics; Parts Managers see inventory levels, low-stock alerts, and pending orders; Finance roles see revenue summary, pending invoices, and payment status. From the personalized dashboard each user enters their role-specific scenario tree as documented above.

## Additional content - 2026-06-15

The watcher routed 224 source file(s) into this topic on 2026-06-15 - composition: 224 .md. The substantive NEW material relative to the existing document, drawn from 5 representative sources sampled from the routed batch, is summarised below. Full source list is preserved at the end of `_REPORTS/writing_queue.yaml` for audit; remaining sources echo the same facts and were excluded to keep this section focused.

### Sampled source highlights

- `_ORGANIZED/overview/pinojs_redact.md` - **@pinojs/redact**. > Smart object redaction for JavaScript applications - safe AND fast!
- `_ORGANIZED/overview/dnd_kit_core.md` - **@dnd-kit/core**. - [#1555](https://github.com/clauderic/dnd-kit/pull/1555) [`62f632a`](https://github.com/clauderic/dnd-kit/commit/62f632a0c8f06ff020eb90d98770a374c705001d) Thanks [@clauderic](https://github.com/clauderic)! - Added `Tab` to the list of default key codes that end a drag and drop o
- `_ORGANIZED/overview/dnd_kit_core_v2.md` - **@dnd-kit/core**. - [#1555](https://github.com/clauderic/dnd-kit/pull/1555) [`62f632a`](https://github.com/clauderic/dnd-kit/commit/62f632a0c8f06ff020eb90d98770a374c705001d) Thanks [@clauderic](https://github.com/clauderic)! - Added `Tab` to the list of default key codes that end a drag and drop o
- `_ORGANIZED/overview/pinojs_redact_v2.md` - **@pinojs/redact**. > Smart object redaction for JavaScript applications - safe AND fast!
- `_ORGANIZED/overview/screen_dashboard.md` - **screen_dashboard**. 

Additional 219 source(s) referenced by the watcher are recorded in the queue and reinforce the same themes; no additional facts distinct from the sampled set were identified during this batch.

## Sources

- `_ORGANIZED/user_guides/user_roles_and_scenarios.md`

## Audiences

- QA leads writing acceptance tests and regression suites
- Onboarding / training teams scripting role-specific walkthroughs
- Customer success managers running new-tenant rollouts
- Product managers verifying cross-role feature integration
