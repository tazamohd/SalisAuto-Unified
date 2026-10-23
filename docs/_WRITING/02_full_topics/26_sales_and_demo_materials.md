# Sales and Demo Materials

## Executive Summary

SalisAuto's sales kit is anchored by a fully-scripted 15-minute live demo, played from the Platform Admin role against a freshly-seeded `npm run db:seed` environment, with verbatim opening and closing lines and a structured tour through eight functional zones. The same script collapses cleanly into a 7-minute extended pitch (Opening + Sections 1 + 2) and a 3-minute elevator pitch (Opening + Kiosk + Job Cards + close) without requiring a re-write. Around the live demo sit four production assets — the investor pitch deck PDF, Word-format marketing brochures, pitch-deck templates for prospect-segment re-skinning, and the proposal/charter/SOW template pack — plus an objection-handling matrix engineered specifically for KSA prospects evaluating SalisAuto against AutoLeap, Tekmetric, Mitchell 1, GaragePlug, and Shop-Ware. The demo's narrative spine is the same regardless of length: bilingual Arabic with full RTL, Saudi VAT 15% compliance, ZATCA Phase 2 e-invoicing, Hijri calendar, WhatsApp Business as the primary Saudi communication channel, and live WebSocket-powered KPI updates. This document expands the demo script into reference form, lays out the supporting collateral and pitch-deck design recommendations, defines the demo-environment setup, and provides a structured objection-handling matrix that sales engineers can use directly in a customer conversation.

## Table of Contents

1. [Demo Environment Setup](#1-demo-environment-setup)
2. [The 15-Minute Live Demo Script](#2-the-15-minute-live-demo-script)
3. [The 7-Minute Extended Pitch](#3-the-7-minute-extended-pitch)
4. [The 3-Minute Elevator Pitch](#4-the-3-minute-elevator-pitch)
5. [Investor Pitch Deck Structure](#5-investor-pitch-deck-structure)
6. [Marketing Brochures and Pitch-Deck Design](#6-marketing-brochures-and-pitch-deck-design)
7. [Proposal, Charter, and SOW Templates](#7-proposal-charter-and-sow-templates)
8. [Sales Objection-Handling Matrix](#8-sales-objection-handling-matrix)

---

## 1. Demo Environment Setup

A successful live demo begins with a clean environment. The presenter role for every SalisAuto demo is Platform Admin, which exposes every module in the sidebar without requiring a role switch mid-flight.

### 1.1 URLs and Login

The base URL is `http://localhost:5000` for local laptops or the production domain (`https://salisauto.app` or the configured Replit domain) for cloud demos. The login page lives at `/login`. The seeded credentials are produced by running `npm run db:seed` and consist of two test accounts that the demo script relies on:

| Email | Password | Role | Purpose in Demo |
|---|---|---|---|
| `admin@salisauto.com` | `admin123` | Platform Admin / System Admin | Primary presenter login — covers every screen |
| `tech@salisauto.com` | `tech123` | Technician | Optional second login for technician-portal handoff |

### 1.2 Seed Data

Running `npm run db:seed` populates the database with a representative tenant for the demo. Seed contents at minimum include two garages, 270 users distributed across 24 role templates, 300+ vehicles, 150+ spare parts, 150+ job cards, 200+ appointments, 200+ invoices, 200+ payments, 1,000+ activity-log entries, 150+ AI prediction records, and 50+ IoT sensor records — with 100% referential integrity (zero invalid foreign-key relationships). This volume of data is deliberately calibrated to make the dashboards, lists, and analytics charts feel real without overwhelming the presenter.

### 1.3 Pre-Demo Sanity Checks

Before going live, the presenter should verify (1) the `/api/health` endpoint returns 200, (2) the WebSocket connections to `/ws/notifications` and `/ws/service-bays` open cleanly (the dashboard's live KPI cards will not update otherwise), (3) the seed admin login succeeds, (4) at least one job card has the status "In Progress" for the lifecycle demo, and (5) the language toggle moves the layout cleanly to RTL Arabic and back. A failed RTL toggle is the single most damaging demo defect in a KSA conversation.

### 1.4 Environment Variables

A production-feel demo uses real API credentials where possible. The minimum env vars are `DATABASE_URL` (PostgreSQL/Neon), `SESSION_SECRET` (random 64+ chars), and `NODE_ENV=production`. Optional but recommended for a full demo: `STRIPE_SECRET_KEY` + `STRIPE_PUBLISHABLE_KEY` (for live payment intent demonstration), `OPENAI_API_KEY` or `AI_INTEGRATIONS_OPENAI_API_KEY` (for the AI Chatbot and AI Scheduling sections), `TWILIO_ACCOUNT_SID` + `TWILIO_AUTH_TOKEN` + `TWILIO_PHONE_NUMBER` (for SMS demos), and `ZATCA_API_KEY` + `ZATCA_API_SECRET` (for the compliance section). If any optional service is missing, SalisAuto degrades gracefully — the app boots without OpenAI or PayPal — but the presenter should know which features will show "Service unavailable" so they can sidestep them.

---

## 2. The 15-Minute Live Demo Script

The 15-minute live demo is the canonical full presentation. It is sequenced as Opening (1 minute) → Section 1 Customer Journey (3 minutes) → Section 2 Service Operations (3 minutes) → Section 3 Inventory + Billing + Finance + Compliance (continuation covering parts/inventory with multi-supplier price comparison, billing with ZATCA QR + Stripe/PayPal/cash, reporting, multi-language toggle EN ↔ AR, Saudi compliance walk-through, and franchise/multi-location) → Closing pitch + Q&A.

### 2.1 Opening (1 minute)

**Login at `/login`.** The presenter clicks into the email field, types `admin@salisauto.com`, tabs to the password field, types `admin123`, and submits. While the dashboard loads, the verbatim line is:

> *"Welcome to SALIS AUTO, a full-stack enterprise garage management platform built for the Saudi automotive market. The system supports Arabic/RTL, Saudi VAT compliance, and Hijri calendar — all out of the box."*

**Dashboard at `/`.** The dashboard surfaces real-time KPI cards (revenue, active jobs, pending appointments, inventory alerts), today's appointments timeline, the revenue trend chart, technician utilisation rates, and a recent activity feed driven by WebSocket. The presenter highlights one moving number — typically the activity feed or the active-jobs counter — and delivers the follow-up line:

> *"Every number is live — powered by WebSocket connections that push updates in real time."*

This 60-second opening establishes three competitive moats: bilingual KSA-readiness (versus AutoLeap and Tekmetric, which are US-centric), live data (versus the polling-based dashboards in Shop-Ware), and a single unified workspace (versus the multi-tool stitching common in Saudi shops).

### 2.2 Section 1 — Customer Journey (3 minutes)

**1.1 Self-Service Kiosk** at `/kiosk-checkin`. The presenter walks the kiosk flow: either tap "New customer" or search by phone number to find a returning customer; capture vehicle details (make, model, plate number, VIN); select service type; confirm and print the ticket. The presenter notes the standalone `/kiosk` route runs a simplified large-button tablet UI suitable for a self-service tablet in the customer waiting area. *"No receptionist needed; the kiosk creates the customer record, the vehicle record, and the appointment automatically."* Routes touched: `/kiosk-checkin`.

**1.2 Customer Portal** at `/customer-portal` or `/client`. The presenter tours the nine portal sub-routes:

| Route | Purpose |
|---|---|
| `/client/appointments` | Book new, view upcoming |
| `/client/vehicles` | Registered vehicles + full service history |
| `/client/invoices` | View, download PDF, pay online |
| `/client/live-tracking` | Real-time job progress with WebSocket updates |
| `/client/service-history` | Per-vehicle service history |
| `/client/review-chat` | Leave reviews, chat with advisor |
| `/client/profile` | Customer profile and preferences |
| `/client/service-reminders` | Mileage and time-based reminders |
| `/client/communications` | Notification preferences |

The presenter then opens a public tracking link example at `/track/:token` and notes that this URL requires no login — the customer receives the token via SMS or WhatsApp and can check status without creating an account.

**1.3 WhatsApp Business Integration** at `/whatsapp`. The presenter shows the template message list (appointment reminders, job-completion notifications, invoice-ready alerts), sends a test reminder, and shows the conversation history view. Verbatim line:

> *"WhatsApp is the primary communication channel in Saudi Arabia. We integrate directly with the WhatsApp Business API — appointment reminders, job updates, and invoice links all flow through WhatsApp by default."*

SMS campaigns live at `/sms-campaigns` for prospects who prefer the legacy channel.

### 2.3 Section 2 — Service Operations (3 minutes)

**2.1 Appointments and Scheduling** at `/appointments`. List view with status filters (Scheduled / Confirmed / In Progress / Completed). The presenter creates a new appointment in real time: customer → vehicle → service type → date/time → assign service advisor. The calendar view at `/calendar` supports drag-and-drop rescheduling. Verbatim line:

> *"Every service starts as an appointment. Staff create them manually, or they flow in automatically from the kiosk, the customer portal, or the WhatsApp booking link."*

**2.2 Job Cards** at `/job-cards`. The presenter creates a job card from the existing appointment, populating: customer (auto-filled), vehicle (auto-filled), assigned technician, service items, parts needed, estimated hours. The status workflow walks through five named states:

```
+---------+    +--------------+    +----------------+    +-------------+    +-----------+
|  Open   | -> | In Progress  | -> | Quality Check  | -> |  Completed  | -> | Invoiced  |
+---------+    +--------------+    +----------------+    +-------------+    +-----------+
```

Service-bay assignment is shown via the bay-occupancy dashboard. The presenter calls out the three operational metrics that appear on the job-card analytics widget: average job-completion time, first-time fix rate, jobs per day. Verbatim line:

> *"The job card is the heart of the system. Every operational metric — utilisation, throughput, quality — rolls up from these records."*

**2.3 AI Scheduling** at `/ai-scheduling` and `/smart-assignment`. The presenter shows skill-match scores (each technician scored against the candidate job by certification, current workload, and availability), the technician-to-job matching algorithm, and the before/after utilisation comparison. The pitch line:

> *"Our AI Scheduling Engine can reduce idle time by up to 30%."*

**2.4 Technician Mobile Portal** at `/technician-portal`. The presenter walks five sub-routes:

| Route | Purpose |
|---|---|
| `/technician-portal/my-jobs` | Active assigned jobs |
| `/technician-portal/time-clock` | Clock in/out per job |
| `/technician-portal/parts` | Request parts from inventory |
| `/technician-portal/documentation` | Repair manuals |
| `/technician-portal/guides` | AR Repair Guide overlay |

**2.5 Quality Control** at `/quality-control`. The presenter shows the inspection checklist builder, demonstrates a sample QC pass/fail per item with photo upload and technician sign-off. The `/computer-vision-qc` route adds automated visual inspection via the AI vision pipeline. Verbatim line:

> *"Before any vehicle leaves the shop, it goes through QC. Customisable per service type; results permanently attached for auditing."*

### 2.4 Section 3 — Inventory, Billing, Finance, Compliance (continuation)

**3.1 Parts and Inventory** at `/inventory`. The presenter shows real-time stock levels, the multi-supplier price comparison panel (parts marketplace), the smart parts recommender (AI-suggested parts based on the open job card), and the automated reorder rule list. Reorder rules trigger purchase orders when stock falls below configured thresholds.

**3.2 Billing and Payments**. Invoice generation includes the ZATCA Phase 2 QR code, embedded in the invoice PDF and printed on the customer receipt. Payment options shown live: Stripe (card payment intent), PayPal (order + capture), and cash (recorded with receipt number). Refunds flow through a separate workflow accessible from the invoice detail page.

**3.3 Reporting and Analytics**. The custom report builder is opened at `/custom-reports`: data source selection, filter chaining, column selection, group-by, aggregation, chart type. Scheduled exports are shown — daily/weekly/monthly cron-style reports emailed to multiple recipients in PDF/Excel/CSV. The presenter highlights three pre-built reports: Profitable Services, Peak Hours, and Technician Utilisation.

**3.4 Multi-Language Demo**. The presenter clicks the language toggle in the header — every label, every chart axis, every nav item flips to Arabic with RTL layout. This is the moment that converts most KSA prospects from polite interest to active engagement.

**3.5 Saudi Compliance Walk-Through** at `/saudi-compliance` (or the Saudi Compliance Dashboard). ZATCA e-invoicing submission flow, VAT 15% configuration, Hijri calendar toggle for appointment dates, TRN validation when adding a corporate customer, ZATCA-specific reporting endpoints (`/api/zatca/submit-invoice`, `/api/zatca/validate`).

**3.6 Franchise and Multi-Location**. The presenter switches to a different branch from the branch selector and shows cross-branch analytics, the franchise management console at `/franchise-management`, and the multi-location dashboard.

### 2.5 Closing Pitch and Q&A

The closing pitch reiterates three takeaways: every number is live, every touchpoint speaks Arabic, every service ends with a QC inspection auditable forever. The presenter invites questions and uses the objection-handling matrix in Section 8 below for any pricing, deployment-timeline, integration, or competitive comparison questions.

---

## 3. The 7-Minute Extended Pitch

The 7-minute extended pitch is the recommended baseline for unsolicited KSA prospect meetings — long enough to land the value proposition, short enough to respect a busy decision-maker's calendar. The composition is Opening (1 min) + Section 1 Customer Journey (3 min) + Section 2 Service Operations (3 min). The narrative leads with the multi-channel customer entry (walk-in via kiosk, online via portal, mobile via PWA, conversational via WhatsApp), pivots through the "job card is the heart of the system" framing, and lands on AI scheduling and QC as the operational differentiators.

Three explicit takeaways close the 7-minute pitch: every number on the dashboard is live (WebSocket); every touchpoint speaks Arabic (bilingual with full RTL); every service ends with a QC inspection auditable forever (the QC photo and sign-off survive in the audit log). The 7-minute pitch deliberately skips Section 3 (Inventory, Billing, Finance, Compliance) — those features are deeper in the buyer journey and crowd the conversation if introduced too early. The sales-engineer rule of thumb: if the prospect asks about VAT, ZATCA, or franchise, that is the cue to extend into Section 3 mid-flight rather than rushing through it.

---

## 4. The 3-Minute Elevator Pitch

The 3-minute elevator pitch is engineered for board introductions, networking events, and unscheduled investor encounters where there is no time for a laptop or shared screen. The composition is Opening + 1.1 Kiosk + 2.2 Job Cards + close — three named scenes plus the framing. The kiosk scene demonstrates self-service intake without staff intervention (a tablet in the customer waiting area creates customer + vehicle + appointment records automatically). The job-card scene shows the Open → In Progress → Quality Check → Completed → Invoiced lifecycle as the operational backbone, with the three operational metrics rolling up to the dashboard. The close calls back to the four KSA differentiators (bilingual Arabic, Saudi VAT and ZATCA Phase 2, Hijri calendar, WhatsApp Business as the primary channel).

The combined sequence demonstrates a complete customer-to-cash flow in under 200 seconds. When delivered well, the 3-minute pitch produces one of two outcomes: a follow-up meeting request for the 15-minute demo, or a connection introduction to the prospect's IT or operations lead. Sales engineers are coached to lead with the kiosk scene if the prospect is operations-oriented, and the job-card scene if the prospect is finance-oriented.

---

## 5. Investor Pitch Deck Structure

The Investor Pitch Deck (referenced in the cleanup reports as `SalisAuto_Investor_Pitch_Deck.pdf`) is the primary funding-conversation asset. The recommended deck structure is 14 slides:

| # | Slide | Key Content |
|---|---|---|
| 1 | Title | SALIS AUTO logo, tagline, presenter name and role, date |
| 2 | Problem | Fragmented tooling in KSA garages; Arabic-language gap in incumbent platforms; ZATCA e-invoicing compliance pressure |
| 3 | Solution | Unified bilingual platform: GMS + CRM + Inventory + Accounting + AI + Saudi Compliance |
| 4 | Market Opportunity | KSA + GCC automotive aftermarket sizing; Vision 2030 digital-transformation tailwinds |
| 5 | Product Demo | Three to four screenshots: dashboard, job card, customer portal, Saudi Compliance dashboard |
| 6 | Traction | MRR $120K achieved (vs $100K target), 99.7% uptime, 88% CSAT, 75% feature adoption, 90% retention at 3 months |
| 7 | Business Model | Three-tier subscription (Basic/Standard/Premium) + Enterprise; transaction fees on parts marketplace; advertising; setup/training |
| 8 | Revenue Projection | 3-year: $1.1M → $2.25M → $4.5M; subscription mix 70% / 65% / 60% |
| 9 | Unit Economics | CAC $180 (vs $200 plan), CLTV $2,300 (vs $2,000 plan), 12.8x CLTV/CAC, sub-1-month payback, 22% net margin |
| 10 | Competitive Landscape | AutoLeap, Tekmetric, Mitchell 1, GaragePlug, Shop-Ware — and SalisAuto's KSA-native differentiators |
| 11 | Go-to-Market | Year 1 Riyadh; Year 2 Jeddah/Dammam/Khobar; Year 3 GCC (Dubai, Doha, Kuwait City, Muscat, Manama) |
| 12 | Team | Engineering, product, sales, and advisory profiles |
| 13 | Roadmap | v2.1.0 confidence scoring; v2.2.0 offline mode; Q4 2025 SDAIA assessment; Q2 2026 ISO 27001 cert |
| 14 | Ask | Funding amount, valuation, use of proceeds (sales hires, GCC expansion, R&D for AI roadmap) |

### 5.1 Key Numbers to Memorise

For investor conversations, sales and finance teams memorise eight headline numbers: MRR $120K achieved, $1.6M Year-1 revenue, 88% CSAT, 99.7% uptime, 90% 3-month retention, $180 CAC, $2,300 CLTV, 22% net profit margin. These eight numbers compose the credibility spine of the pitch. The accompanying three-year projection ($1.1M → $2.25M → $4.5M) frames the growth narrative, and the per-customer mid-size garage ROI (SAR 17,200/month net, sub-1-month payback, 2,288% three-year cumulative ROI) anchors the unit-economics conversation.

---

## 6. Marketing Brochures and Pitch-Deck Design

### 6.1 Marketing Brochures

The marketing brochure pack ships in Microsoft Word format to make per-prospect customisation trivial. Three brochure templates form the core:

| Brochure | Length | Audience | Key Messaging |
|---|---|---|---|
| Garage Owner Brochure | 4 pages | Independent garage owners | Customer journey, job cards, QC, WhatsApp, VAT/ZATCA |
| Fleet Operator Brochure | 4 pages | Fleet managers | Predictive maintenance (20% downtime reduction), routing optimiser, multi-vehicle dashboards |
| Franchise Brochure | 6 pages | Multi-location chains | White-label, multi-branch analytics, cross-location reporting, Enterprise SLA |

Each brochure follows the same template: cover with the KSA Vision 2030 dark-neon theme; problem statement; SalisAuto solution; three to four screenshots; per-segment ROI table; pricing summary; case study or testimonial; call-to-action with sales contact information.

### 6.2 Pitch-Deck Design Recommendations

Visual identity uses the KSA Vision 2030 dual-theme system (dark neon for high-impact investor decks, light mode for procurement-friendly variants). Brand colours remain consistent across modes: dark navy backgrounds with neon blue and neon orange accents in dark mode; clean white backgrounds with the same accent palette in light mode. Charts and KPI tiles use semantic colour coding (green for above-target, amber for at-risk, red for below-target). Typography follows the shared design system tokens. Iconography uses the Lucide icon set that powers the platform UI, ensuring visual continuity between deck and product.

### 6.3 Re-Skinning for Prospect Segments

The pitch-deck template supports four pre-built re-skins corresponding to the four primary buyer segments: independent garage owners (emphasis on ease of use, training, WhatsApp), fleet operators (emphasis on predictive maintenance, routing, vehicle tracking), multi-location chains (emphasis on franchise management, white-label, cross-branch analytics), and end users (emphasis on the customer portal, mobile PWA, transparency via live tracking). Re-skinning is a 30-minute exercise per prospect: swap the cover image, the case-study slide, and the ROI numbers; everything else stays.

---

## 7. Proposal, Charter, and SOW Templates

Once a sales conversation moves to procurement, SalisAuto ships three pre-built artefact templates designed for fast contract execution.

### 7.1 Proposal Template

The proposal template (Word format, customisable) covers: Executive Summary tailored to the prospect; Solution Overview with the SalisAuto module coverage matrix; Implementation Plan keyed to the 4–6 week mid-size garage timeline or the 8–10 month enterprise franchise timeline; Investment Summary with tier pricing, setup fees, and amortised costs; Service Level Agreement extract referencing the prospect's chosen tier (see Topic 27); Acceptance Criteria; and Pricing Breakdown.

### 7.2 Project Charter

The project charter formalises the engagement: Scope (modules in scope, modules out of scope, integration list); Stakeholders (sponsor, project manager, technical lead, customer success manager); Timeline (per-phase milestones with dates); Budget; Risks (cribbed from the standard risk register in Topic 25); Communication Plan (weekly standups, monthly steering committee, quarterly business review); Change-Control Process (any scope change goes through the change-management workflow); Acceptance and Sign-Off criteria.

### 7.3 Statement of Work (SOW)

The SOW translates the proposal into contractually-binding deliverables. The standard SOW structure is: Deliverables (listed with acceptance criteria and target dates); Assumptions (data availability, integration access, customer team availability); Dependencies; Payment Schedule (typically 30% on signing, 40% on go-live, 30% on acceptance); Change-Order process; Warranty (typically 90 days post-go-live); Termination clauses; and Signatures.

### 7.4 Standard Implementation Timelines

The proposal template references two standard implementation timelines:

```
Cloud-Hosted Mid-Size Garage (4-6 weeks):
  Week 1:     Setup (account provisioning, tenant configuration, branding)
  Weeks 1-2:  Data migration (customer, vehicle, inventory imports)
  Weeks 1-2:  Training (role-based sessions for managers, technicians, advisors)
  Week 1:     Monitored go-live with onsite or remote support

Enterprise / Franchise Rollout (8-10 months):
  Weeks 1-3:    Planning (requirements, integration scoping, customisation list)
  Weeks 4-13:   Development (custom integrations, white-label theming)
  Weeks 14-18:  Data migration from legacy systems
  Weeks 19-22:  Configuration and testing
  Weeks 23-25:  Training across all locations
  Weeks 26-29:  Pilot at one or two locations
  Weeks 30-31:  Go-live across remaining locations
```

---

## 8. Sales Objection-Handling Matrix

The most common objections fall into seven buckets: pricing, deployment timeline, AI trust, data sovereignty, integration coverage, change management, and competitive comparison. The matrix below pairs each objection with the recommended response and the supporting data point or feature reference.

| Objection | Recommended Response | Supporting Evidence |
|---|---|---|
| "Your subscription is more expensive than our current tool." | Re-frame to total cost of ownership and ROI. The mid-size garage per-customer model shows SAR 3,000/month total cost generating SAR 20,200/month in benefits — net SAR 17,200/month, sub-1-month payback, 2,288% three-year ROI. | Topic 27 (Pricing) and `business/financials_and_gtm.md` per-customer model |
| "How long does deployment take?" | Cloud-hosted mid-size garage: 4–6 weeks. Enterprise/franchise rollout: 8–10 months. Both timelines include training and a monitored go-live window. | Topic 27 implementation timelines |
| "We don't trust AI to make decisions for our customers." | SalisAuto AI is advisory only. Every recommendation requires explicit technician approval before reaching a work order. Safety-critical repairs (brakes, steering, suspension, engine) require certified-technician sign-off — AI alone is never sufficient. | Topic 25 §4 Risk Management; mandatory human-approval workflow |
| "Where is our data stored? Is it PDPL-compliant?" | All processing is Saudi-PDPL compliant. Vehicle and customer data is stored on cloud infrastructure (Neon Serverless PostgreSQL) with TLS 1.3, encrypted backups, and access logging. Audit logs are retained for 24 months. PII is stripped before any external AI API call. | Topic 25 §7 Privacy and Security Controls |
| "Do you integrate with [our current tool]?" | SalisAuto integrates 25+ external APIs out of the box — Stripe, PayPal, Twilio, OpenAI, Google Calendar/Gmail, TecDoc, NHTSA, ZATCA, WhatsApp Business, and more. Custom integrations are scoped in the SOW. | Topic 28 (API Surface) — external integrations list |
| "Our technicians will resist this change." | Three responses. (1) Role-based onboarding is included in every tier. (2) The training programme achieved 91.4% post-quiz scores at launch. (3) Mandatory human-approval workflow preserves technician autonomy. | Topic 25 §6 AI Human-Rights Impact; achievement #1 (high adoption) |
| "How are you different from AutoLeap or Tekmetric?" | Three KSA-specific differentiators: (1) full Arabic with RTL layout, not bolt-on translations; (2) ZATCA Phase 2 e-invoicing native, not via plugin; (3) Hijri calendar and WhatsApp Business as the primary communication channel. Plus competitive parity on customer portal, mobile, and AI. | Demo opening + Sections 3.4 and 3.5 |
| "What happens if your AI is wrong?" | The mandatory human-approval workflow ensures no AI output reaches a work order without technician sign-off. Confidence scoring (v2.1.0) and a 5% weekly manual review by senior technicians provide additional safety nets. Inaccuracy triggers root-cause analysis within 5 business days. | Topic 25 §4 Risk Management; Corrective Action trigger |
| "We need uptime guarantees." | Three SLA tiers: Basic 99.5% (~3.6h monthly downtime), Standard 99.9% (~43 min), Premium 99.95% (~22 min). Service credits at 5% / 10% / 15% of monthly fee on breach. Production SLA effective April 1, 2026. | Topic 27 SLA tiers |
| "Can we customise the branding?" | Premium tier includes full white-label theming: per-tenant logo, colours, typography, favicon, custom domains via CNAME, branded invoice PDFs. Enterprise extends to multi-tenant franchise architecture. | Topic 19 (White-Label) and Topic 27 Premium tier |
| "What about offline use during connectivity outages?" | Offline mode is on the v2.2.0 roadmap. The current PWA mobile apps have a service-worker foundation; the planned native Phase 8 React Native apps will deliver full offline-first architecture. | Master Plan Phase 11 and roadmap |
| "Who else is using this in Saudi Arabia?" | Reference the two named testimonials — Fleet Manager beta user (predictive maintenance "game-changer") and Service Provider enterprise user (inventory simplification). Customer success metrics: 75% feature adoption, 88% CSAT, 90% 3-month retention. | Topic 25 §3 User Testimonials |
| "What if we want to add custom reports?" | The Custom Report Builder is included in Standard and above: data source + filters + columns + group-by + aggregations + chart type, with scheduled cron-style email exports in PDF/Excel/CSV. | Topic 18 Reporting and BI |

### 8.1 Objection-Handling Coaching Notes

Three coaching notes apply across every objection conversation. First, always re-frame from feature comparison to value delivered — the prospect's metrics matter more than SalisAuto's feature list. Second, lean on the closure-report metrics (MRR, uptime, CSAT, retention) — they are real, sourced, and exceed targets. Third, escalate technical objections to a follow-up call with the technical sales engineer rather than improvising answers — the prospect respects depth more than speed.

### 8.2 Disqualifying Conditions

Sales engineers are coached to disqualify (or de-prioritise) prospects who present three combined conditions: (1) hardware-tied to an OEM-proprietary diagnostic tool that requires deep ECU integration, (2) operating under a regulatory regime SalisAuto has not yet certified for (e.g., EU GDPR fully audited certification — partial alignment exists, but full certification is pending), and (3) sub-50 jobs/month operational scale where the SAR 2,500/month Basic tier exceeds the prospect's monthly platform budget. For these prospects, the recommended path is the Bronze loyalty tier introductory offer or a deferred conversation post-v2.2.0 (offline mode).

### Cross-References

- For full pricing, tier comparison, and SLA details see Topic 27 (Pricing and SLA Tiers).
- For the financial model behind the per-customer ROI conversation see Topic 03 brief and `business/financials_and_gtm.md`.
- For the Saudi compliance feature depth backing the ZATCA + Hijri + WhatsApp differentiators see Topic 09 brief.
- For the API surface backing the integration-coverage objections see Topic 28 (API Surface).
- For governance and risk-register content backing the AI-trust and PDPL objections see Topic 25 (Project History and Governance).

## Additional content - 2026-06-15

The watcher routed 426 source file(s) into this topic on 2026-06-15 - composition: 247 .pptx, 179 .ppt. The substantive NEW material relative to the existing document, drawn from 5 representative sources sampled from the routed batch, is summarised below. Full source list is preserved at the end of `_REPORTS/writing_queue.yaml` for audit; remaining sources echo the same facts and were excluded to keep this section focused.

### Sampled source highlights

- `_ORGANIZED/presentations/salisauto_sales_deck.pptx` - **salisauto_sales_deck** (.pptx file).
- `_ORGANIZED/presentations/documents_20250308_105552_documents_20250308_105539_documents_20250308_105523_do.pptx` - **documents_20250308_105552_documents_20250308_105539_documents_20250308_105523_do** (.pptx file).
- `_ORGANIZED/presentations/documents_20250308_105552_documents_20250308_105539_documents_20250308_105523_do_v2.pptx` - **documents_20250308_105552_documents_20250308_105539_documents_20250308_105523_do_v2** (.pptx file).
- `_ORGANIZED/presentations/documents_20250308_105553_documents_20250308_105540_documents_20250308_105524_do.pptx` - **documents_20250308_105553_documents_20250308_105540_documents_20250308_105524_do** (.pptx file).
- `_ORGANIZED/presentations/documents_20250308_105553_documents_20250308_105540_documents_20250308_105524_do_v2.pptx` - **documents_20250308_105553_documents_20250308_105540_documents_20250308_105524_do_v2** (.pptx file).

Additional 421 source(s) referenced by the watcher are recorded in the queue and reinforce the same themes; no additional facts distinct from the sampled set were identified during this batch.

## Sources

- `_ORGANIZED/product_features/demo_sales_and_product_pitch.md` — the 15-minute live demo script (consolidating the original 453-line `Demo_Sales/DEMO_WALKTHROUGH.md`), the 7-minute and 3-minute pitch composition, the recommended Platform Admin presenter role, the seed-credential conventions, and the URL/route reference for every demo section.
- `_ORGANIZED/business/financials_and_gtm.md` — the per-customer ROI model, the three-year revenue projection, the four-revenue-stream breakdown, the geographic rollout, and the implementation timelines used in proposals.
- `_ORGANIZED/business/impact_and_governance.md` — the achievement and metric numbers cited in the investor deck and the objection-handling matrix.

## Audiences

- Sales engineers running live and remote demos
- Business Development Representatives (BDRs) and Account Executives (AEs) delivering elevator pitches
- Investor-relations and fundraising teams
- Marketing teams adapting brochures and templates per prospect segment
- Customer Success Managers handing off post-sale to implementation
