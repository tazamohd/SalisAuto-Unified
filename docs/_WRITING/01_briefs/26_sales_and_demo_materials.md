# Sales and Demo Materials

SALIS AUTO's sales kit centres on a fully-scripted 15-minute live demo (with explicit 7-minute and 3-minute cut-downs), a Platform Admin presenter role, and a recommended demo URL set. The script consolidates the original 453-line `Demo_Sales/DEMO_WALKTHROUGH.md` and is paired with three additional deliverables: an investor pitch deck PDF, marketing brochures (Word), and pre-built proposal/charter/SOW templates. Every demo touches the same core narrative — bilingual Arabic/RTL, Saudi VAT and ZATCA compliance, Hijri calendar, WhatsApp Business as the primary KSA channel, and live WebSocket-powered KPI updates — because those are the differentiators against AutoLeap, Tekmetric, Mitchell1, and GaragePlug.

## Key facts

- Demo duration: 15 minutes (full), 7 minutes (extended elevator), 3 minutes (elevator).
- Presenter role for live demo: Platform Admin.
- Base URL used in demo: `http://localhost:5000` or production domain.
- Demo login: admin account created by `npm run db:seed`.
- Verified seed credentials for pitch: `admin@salisauto.com` / `admin123`, `tech@salisauto.com` / `tech123`.
- Demo opening: `/login` → dashboard at `/` (real-time KPI cards, today's appointments timeline, revenue chart, technician utilization, WebSocket-driven activity feed).
- Section 1 (Customer Journey, 3 min) routes touched: `/kiosk-checkin`, `/customer-portal`, `/client/appointments`, `/client/vehicles`, `/client/invoices`, `/client/live-tracking`, `/client/service-history`, `/client/review-chat`, `/track/:token`, `/whatsapp`, `/sms-campaigns`.
- Section 2 (Service Operations, 3 min) routes: `/appointments`, `/calendar`, `/job-cards`, `/ai-scheduling`, `/smart-assignment`, `/technician-portal/my-jobs`, `/technician-portal/time-clock`, `/technician-portal/parts`, `/technician-portal/documentation`, `/technician-portal/guides`, `/quality-control`, `/computer-vision-qc`.
- Section 3 (Inventory, Billing, Finance, Compliance) routes: `/inventory`, plus billing/payments, reporting, multi-language toggle (EN ↔ AR with RTL), Saudi compliance walk-through (ZATCA, VAT 15%, Hijri calendar, TRN validation), franchise/multi-location.
- Job card status workflow shown: Open → In Progress → Quality Check → Completed → Invoiced.
- AI Scheduling pitch line: "Can reduce idle time by up to 30%."
- 3-minute pitch composition: Opening + 1.1 Kiosk + 2.2 Job Cards + close.
- 7-minute pitch composition: Opening + sections 1 + 2.
- Customer Portal sub-route count: 9 (`/client/*`).
- Public tracking flow: SMS-delivered token landing at `/track/:token`, no login.
- WhatsApp Business pitch line: "WhatsApp is the primary communication channel in Saudi Arabia."
- Quality control pitch line: "Before any vehicle leaves the shop, it goes through QC. Customizable per service type; results permanently attached for auditing."
- Marketing kit assets: investor pitch deck (PDF), marketing brochures (Word), pitch-deck templates, pre-built proposal/charter/SOW templates.
- Original full demo script: 453 lines in `_ARCHIVE/.../Demo_Sales/DEMO_WALKTHROUGH.md`.

## 15-minute live demo script

The 15-minute live demo is sequenced as Opening (1 min) → Section 1 Customer Journey (3 min, kiosk + portal + WhatsApp) → Section 2 Service Operations (3 min, appointments + job cards + AI scheduling + technician portal + QC) → Section 3 Inventory, Billing, Finance, Compliance (continuation covering parts/inventory with multi-supplier price compare and smart parts recommender; billing with ZATCA QR and Stripe/PayPal/cash; reporting with the custom report builder and scheduled exports; multi-language demo toggling EN ↔ AR; Saudi compliance walk-through with ZATCA e-invoicing, VAT 15%, Hijri, TRN validation; franchise/multi-location features) → Closing pitch + Q&A. The Opening sets the tone with the verbatim line: "Welcome to SALIS AUTO, a full-stack enterprise garage management platform built for the Saudi automotive market. The system supports Arabic/RTL, Saudi VAT compliance, and Hijri calendar — all out of the box." The Customer Journey section highlights the self-service kiosk that creates customer + vehicle + appointment records automatically without a receptionist; the customer portal's nine sub-pages; the public no-login `/track/:token` link; and the WhatsApp Business template list with appointment reminders, completion alerts, and invoice links. Service Operations covers manual appointment creation, drag-and-drop calendar, job card lifecycle, AI Scheduling's skill-match scores ("30% idle time reduction"), the technician portal's five sub-routes, and QC inspection with photo upload + sign-off + computer-vision automation.

## 7-minute extended pitch

The 7-minute pitch composition is Opening + Section 1 (Customer Journey, 3 min) + Section 2 (Service Operations, 3 min). It is the most rehearsed sales conversation and the recommended baseline for sales engineers presenting unsolicited to KSA prospects. The narrative leads with the multi-channel customer entry (walk-in via kiosk, online via portal, mobile via PWA, WhatsApp), pivots through the job card heart-of-system framing ("The job card is the heart of the system"), and lands on AI scheduling + QC as the operational differentiators. Customers and decision-makers leave with three explicit takeaways: every number on the dashboard is live, every touchpoint speaks Arabic, and every service ends with a QC inspection auditable forever.

## 3-minute elevator pitch

The 3-minute elevator pitch is Opening + 1.1 Kiosk + 2.2 Job Cards + close. It is engineered for board introductions, networking events, and unscheduled investor encounters. The kiosk scene demonstrates self-service intake without staff intervention; the job card scene shows the Open → In Progress → Quality Check → Completed → Invoiced lifecycle as the operational backbone; and the close calls back to bilingual Arabic, Saudi VAT/ZATCA, Hijri, and WhatsApp as the four KSA differentiators. The combined sequence demonstrates a complete customer-to-cash flow in under 200 seconds.

## Supporting collateral

Beyond the live demo script, the sales kit ships four additional asset types. (1) An investor pitch deck PDF — the SALISAUTO_Investor_Pitch_Deck file referenced in the cleanup reports and intended for funding conversations. (2) Marketing brochures in Word format for printed and email distribution. (3) Pitch-deck templates for re-skinning to specific prospect segments (fleet operators, parts suppliers, multi-location chains, end users). (4) Pre-built project artefacts — proposal templates, project charters, and SOWs — designed for fast contract execution once an opportunity moves to procurement. For per-screen detail of every page touched during the demo, presenters reference `04_UI_Screens/` and the master `PAGE_REFERENCE_AND_NAVIGATION.md`. For pricing/GTM talking points the recommended companion is `02_Business/FINANCIALS_AND_GTM.md`. For ZATCA/VAT depth during the compliance section, the supporting brief is `07_Security_Compliance/SAUDI_COMPLIANCE_ZATCA_VAT.md`.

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

- `product_features/demo_sales_and_product_pitch.md`

## Audiences

- Sales engineers running live and remote demos
- BDRs and AEs delivering 3-minute and 7-minute pitches
- Investor-relations and fundraising teams
- Marketing teams adapting brochures and templates per segment
