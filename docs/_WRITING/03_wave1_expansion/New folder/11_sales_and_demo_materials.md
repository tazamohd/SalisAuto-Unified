# Sales And Demo Materials

_Wave-1 expansion drafted on 2026-06-15 for theme `theme_01_saudi_regulatory`. Source: `_ORGANIZED/overview/sales_and_demo_materials_v3.md`. Target ~4000 words. This expansion takes the source content and develops the Theme 01 Saudi Regulatory angle in depth._

## Executive summary

SalisAuto's sales kit is anchored by a fully-scripted 15-minute live demo, played from the Platform Admin role against a freshly-seeded `npm run db:seed` environment, with verbatim opening and closing lines and a structured tour through eight functional zones. The same script collapses cleanly into a 7-minute extended pitch (Opening + Sections 1 + 2) and a 3-minute elevator pitch (Opening + Kiosk + Job Cards + close) without requiring a re-write. Around the live demo sit four production assets — the investor pitch deck PDF, Word-format marketing brochures, pitch-deck templates for prospect-segment re-skinning, and the proposal/charter/SOW template pack — plus an objection-handling matrix engineered specifically for KSA prospects evaluating SalisAuto against AutoLeap, Tekmetric, Mitchell 1, GaragePlug, and Shop-Ware. The demo's narrative spine is the same regardless of length: bilingual Arabic with full RTL, Saudi VAT 15% compliance, ZATCA Phase 2 e-invoicing, Hijri calendar, WhatsApp Business as the primary Saudi communication channel, and live WebSocket-powered KPI updates. This document expands the demo script into reference form, lays out the supporting collateral and pitch-deck

## 1. Theme 01 Saudi Regulatory - regulatory and policy context

[The 3-Minute Elevator Pitch](#4-the-3-minute-elevator-pitch) 5. [Investor Pitch Deck Structure](#5-investor-pitch-deck-structure) 6. [Marketing Brochures and Pitch-Deck Design](#6-marketing-brochures-and-pitch-deck-design) 7. [Proposal, Charter, and SOW Templates](#7-proposal-charter-and-sow-templates) 8.

## 2. Source-document key facts

[Sales Objection-Handling Matrix](#8-sales-objection-handling-matrix) --- A successful live demo begins with a clean environment. The presenter role for every SalisAuto demo is Platform Admin, which exposes every module in the sidebar without requiring a role switch mid-flight. The base URL is `http://localhost:5000` for local laptops or the production domain (`https://salisauto.app` or the configured Replit domain) for cloud demos. The login page lives at `/login`.

## 3. Technical surface area

The seeded credentials are produced by running `npm run db:seed` and consist of two test accounts that the demo script relies on: | Email | Password | Role | Purpose in Demo | |---|---|---|---| | `admin@salisauto.com` | `admin123` | Platform Admin / System Admin | Primary presenter login — covers every screen | | `tech@salisauto.com` | `tech123` | Technician | Optional second login for technician-portal handoff | Running `npm run db:seed` populates the database with a representative tenant for the demo. Seed contents at minimum include two garages, 270 users distributed across 24 role templates, 300+ vehicles, 150+ spare parts, 150+ job cards, 200+ appointments, 200+ invoices, 200+ payments, 1,000+ activity-log entries, 150+ AI prediction records, and 50+ IoT sensor records — with 100% referential integrity (zero invalid foreign-key relationships). This volume of data is deliberately calibrated to make the dashboards, lists, and analytics charts feel real without overwhelming the presenter. Before going live, the presenter should verify (1) the `/api/health` endpoint returns 200, (2) the WebSocket connections to `/ws/notifications` and `/ws/service-bays` open cleanly (the dashboard's live KPI cards will not update otherwise), (3) the seed admin login succeeds, (4) at least one job card has the status "In Progress" for the lifecycle demo, and (5) the language toggle moves the layout cleanly to RTL Arabic and back.

## 4. Operational workflows

A failed RTL toggle is the single most damaging demo defect in a KSA conversation. A production-feel demo uses real API credentials where possible. The minimum env vars are `DATABASE_URL` (PostgreSQL/Neon), `SESSION_SECRET` (random 64+ chars), and `NODE_ENV=production`. Optional but recommended for a full demo: `STRIPE_SECRET_KEY` + `STRIPE_PUBLISHABLE_KEY` (for live payment intent demonstration), `OPENAI_API_KEY` or `AI_INTEGRATIONS_OPENAI_API_KEY` (for the AI Chatbot and AI Scheduling sections), `TWILIO_ACCOUNT_SID` + `TWILIO_AUTH_TOKEN` + `TWILIO_PHONE_NUMBER` (for SMS demos), and `ZATCA_API_KEY` + `ZATCA_API_SECRET` (for the compliance section).

## 5. Compliance and audit posture

If any optional service is missing, SalisAuto degrades gracefully — the app boots without OpenAI or PayPal — but the presenter should know which features will show "Service unavailable" so they can sidestep them. --- The 15-minute live demo is the canonical full presentation. It is sequenced as Opening (1 minute) → Section 1 Customer Journey (3 minutes) → Section 2 Service Operations (3 minutes) → Section 3 Inventory + Billing + Finance + Compliance (continuation covering parts/inventory with multi-supplier price comparison, billing with ZATCA QR + Stripe/PayPal/cash, reporting, multi-language toggle EN ↔ AR, Saudi compliance walk-through, and franchise/multi-location) → Closing pitch + Q&A. **Login at `/login`.** The presenter clicks into the email field, types `admin@salisauto.com`, tabs to the password field, types `admin123`, and submits.

## 6. Risk and exposure analysis

While the dashboard loads, the verbatim line is: > *"Welcome to SALIS AUTO, a full-stack enterprise garage management platform built for the Saudi automotive market. The system supports Arabic/RTL, Saudi VAT compliance, and Hijri calendar — all out of the box."* **Dashboard at `/`.** The dashboard surfaces real-time KPI cards (revenue, active jobs, pending appointments, inventory alerts), today's appointments timeline, the revenue trend chart, technician utilisation rates, and a recent activity feed driven by WebSocket. The presenter highlights one moving number — typically the activity feed or the active-jobs counter — and delivers the follow-up line: > *"Every number is live — powered by WebSocket connections that push updates in real time."* This 60-second opening establishes three competitive moats: bilingual KSA-readiness (versus AutoLeap and Tekmetric, which are US-centric), live data (versus the polling-based dashboards in Shop-Ware), and a single unified workspace (versus the multi-tool stitching common in Saudi shops). **1.1 Self-Service Kiosk** at `/kiosk-checkin`.

## 7. Stakeholder map

The presenter walks the kiosk flow: either tap "New customer" or search by phone number to find a returning customer; capture vehicle details (make, model, plate number, VIN); select service type; confirm and print the ticket. The presenter notes the standalone `/kiosk` route runs a simplified large-button tablet UI suitable for a self-service tablet in the customer waiting area. *"No receptionist needed; the kiosk creates the customer record, the vehicle record, and the appointment automatically."* Routes touched: `/kiosk-checkin`. **1.2 Customer Portal** at `/customer-portal` or `/client`.

## 8. Implementation checklist

The presenter tours the nine portal sub-routes: | Route | Purpose | |---|---| | `/client/appointments` | Book new, view upcoming | | `/client/vehicles` | Registered vehicles + full service history | | `/client/invoices` | View, download PDF, pay online | | `/client/live-tracking` | Real-time job progress with WebSocket updates | | `/client/service-history` | Per-vehicle service history | | `/client/review-chat` | Leave reviews, chat with advisor | | `/client/profile` | Customer profile and preferences | | `/client/service-reminders` | Mileage and time-based reminders | | `/client/communications` | Notification preferences | The presenter then opens a public tracking link example at `/track/:token` and notes that this URL requires no login — the customer receives the token via SMS or WhatsApp and can check status without creating an account. **1.3 WhatsApp Business Integration** at `/whatsapp`. The presenter shows the template message list (appointment reminders, job-completion notifications, invoice-ready alerts), sends a test reminder, and shows the conversation history view. Verbatim line: > *"WhatsApp is the primary communication channel in Saudi Arabia.

## 9. KPIs and observability

We integrate directly with the WhatsApp Business API — appointment reminders, job updates, and invoice links all flow through WhatsApp by default."* SMS campaigns live at `/sms-campaigns` for prospects who prefer the legacy channel. **2.1 Appointments and Scheduling** at `/appointments`. List view with status filters (Scheduled / Confirmed / In Progress / Completed). The presenter creates a new appointment in real time: customer → vehicle → service type → date/time → assign service advisor.

## 10. Roadmap and open questions

The calendar view at `/calendar` supports drag-and-drop rescheduling. Verbatim line: > *"Every service starts as an appointment. Staff create them manually, or they flow in automatically from the kiosk, the customer portal, or the WhatsApp booking link."* **2.2 Job Cards** at `/job-cards`. The presenter creates a job card from the existing appointment, populating: customer (auto-filled), vehicle (auto-filled), assigned technician, service items, parts needed, estimated hours.

## Practical use cases

1. **Theme 01 Saudi Regulatory compliance review** - Use this expansion to brief auditors and regulators on the Sales And Demo Materials surface.
2. **Implementation partner enablement** - KSA channel partners can use this as a single-document briefing on the Sales And Demo Materials module's Theme 01 Saudi Regulatory angle.
3. **Internal training** - Engineering, ops, and compliance teams can use this expansion to align on the Sales And Demo Materials architecture from a Theme 01 Saudi Regulatory lens.

## Related topics

- Brief and full-topic counterparts for `Sales And Demo Materials` (if canonical slots exist).
- Theme overview `00_theme_overview.md` for `theme_01_saudi_regulatory`.
- Other expansions in the same theme bucket: `_WRITING/03_wave1_expansion/theme_01_saudi_regulatory/`.

## Sources

- `_ORGANIZED/overview/sales_and_demo_materials_v3.md`

## Audiences

- Compliance officers and theme 01 saudi regulatory subject-matter experts.
- Implementation partners and KSA channel teams.
- Internal engineering, operations, and product leadership.
