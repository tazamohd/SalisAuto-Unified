# Sales And Demo Materials

_Wave-2 discovery doc drafted on 2026-06-15 for theme `theme_01_saudi_regulatory`. Source: `_ORGANIZED/overview/sales_and_demo_materials_v2.md`. Target ~2500 words. This sub-topic is NEW to the theme - watcher detected the gap; this doc explains why it matters now._

## Executive summary

SALIS AUTO's sales kit centres on a fully-scripted 15-minute live demo (with explicit 7-minute and 3-minute cut-downs), a Platform Admin presenter role, and a recommended demo URL set. The script consolidates the original 453-line `Demo_Sales/DEMO_WALKTHROUGH.md` and is paired with three additional deliverables: an investor pitch deck PDF, marketing brochures (Word), and pre-built proposal/charter/SOW templates. Every demo touches the same core narrative — bilingual Arabic/RTL, Saudi VAT and ZATCA compliance, Hijri calendar, WhatsApp Business as the primary KSA channel, and live WebSocket-powered KPI updates — because those are the differentiators against AutoLeap, Tekmetric, Mitchell1, and GaragePlug. - Demo duration: 15 minutes (full), 7 minutes (extended elevator), 3 minutes (elevator). - Presenter role for live demo: Platform Admin. - Base URL used in demo: `http://localhost:5000` or production domain.

## Why this sub-topic matters now

The watcher detected `_ORGANIZED/overview/sales_and_demo_materials_v2.md` as material that belongs in theme `theme_01_saudi_regulatory` but was not yet covered by any wave-1 expansion. This doc surfaces the sub-topic so future curation can decide whether to merge it into an existing expansion, promote it to its own expansion, or quarantine it.

## Source-document core facts

- Demo login: admin account created by `npm run db:seed`. - Verified seed credentials for pitch: `admin@salisauto.com` / `admin123`, `tech@salisauto.com` / `tech123`. - Demo opening: `/login` → dashboard at `/` (real-time KPI cards, today's appointments timeline, revenue chart, technician utilization, WebSocket-driven activity feed). - Section 1 (Customer Journey, 3 min) routes touched: `/kiosk-checkin`, `/customer-portal`, `/client/appointments`, `/client/vehicles`, `/client/invoices`, `/client/live-tracking`, `/client/service-history`, `/client/review-chat`, `/track/:token`, `/whatsapp`, `/sms-campaigns`.

## Connection to the parent theme

- Section 2 (Service Operations, 3 min) routes: `/appointments`, `/calendar`, `/job-cards`, `/ai-scheduling`, `/smart-assignment`, `/technician-portal/my-jobs`, `/technician-portal/time-clock`, `/technician-portal/parts`, `/technician-portal/documentation`, `/technician-portal/guides`, `/quality-control`, `/computer-vision-qc`. - Section 3 (Inventory, Billing, Finance, Compliance) routes: `/inventory`, plus billing/payments, reporting, multi-language toggle (EN ↔ AR with RTL), Saudi compliance walk-through (ZATCA, VAT 15%, Hijri calendar, TRN validation), franchise/multi-location. - Job card status workflow shown: Open → In Progress → Quality Check → Completed → Invoiced. - AI Scheduling pitch line: "Can reduce idle time by up to 30%." - 3-minute pitch composition: Opening + 1.1 Kiosk + 2.2 Job Cards + close.

## Differences from existing wave-1 expansions

- 7-minute pitch composition: Opening + sections 1 + 2. - Customer Portal sub-route count: 9 (`/client/*`). - Public tracking flow: SMS-delivered token landing at `/track/:token`, no login. - WhatsApp Business pitch line: "WhatsApp is the primary communication channel in Saudi Arabia." - Quality control pitch line: "Before any vehicle leaves the shop, it goes through QC.

## Open questions raised

Customizable per service type; results permanently attached for auditing." - Marketing kit assets: investor pitch deck (PDF), marketing brochures (Word), pitch-deck templates, pre-built proposal/charter/SOW templates. - Original full demo script: 453 lines in `_ARCHIVE/.../Demo_Sales/DEMO_WALKTHROUGH.md`. The 15-minute live demo is sequenced as Opening (1 min) → Section 1 Customer Journey (3 min, kiosk + portal + WhatsApp) → Section 2 Service Operations (3 min, appointments + job cards + AI scheduling + technician portal + QC) → Section 3 Inventory, Billing, Finance, Compliance (continuation covering parts/inventory with multi-supplier price compare and smart parts recommender; billing with ZATCA QR and Stripe/PayPal/cash; reporting with the custom report builder and scheduled exports; multi-language demo toggling EN ↔ AR; Saudi compliance walk-through with ZATCA e-invoicing, VAT 15%, Hijri, TRN validation; franchise/multi-location features) → Closing pitch + Q&A. The Opening sets the tone with the verbatim line: "Welcome to SALIS AUTO, a full-stack enterprise garage management platform built for the Saudi automotive market.

## Recommended next steps

The system supports Arabic/RTL, Saudi VAT compliance, and Hijri calendar — all out of the box." The Customer Journey section highlights the self-service kiosk that creates customer + vehicle + appointment records automatically without a receptionist; the customer portal's nine sub-pages; the public no-login `/track/:token` link; and the WhatsApp Business template list with appointment reminders, completion alerts, and invoice links. Service Operations covers manual appointment creation, drag-and-drop calendar, job card lifecycle, AI Scheduling's skill-match scores ("30% idle time reduction"), the technician portal's five sub-routes, and QC inspection with photo upload + sign-off + computer-vision automation. The 7-minute pitch composition is Opening + Section 1 (Customer Journey, 3 min) + Section 2 (Service Operations, 3 min). It is the most rehearsed sales conversation and the recommended baseline for sales engineers presenting unsolicited to KSA prospects.

## Practical use case

**Curation triage.** A knowledge owner reviewing the `theme_01_saudi_regulatory` theme should use this doc to decide:
1. Is this sub-topic substantive enough to promote to a wave-1 expansion?
2. Should it be merged into an existing expansion?
3. Or should it be quarantined as low-signal?

## Sources

- `_ORGANIZED/overview/sales_and_demo_materials_v2.md`

## Related topics

- Theme overview: `_WRITING/03_wave1_expansion/theme_01_saudi_regulatory/00_theme_overview.md`
- Wave-1 expansions in the same theme: `_WRITING/03_wave1_expansion/theme_01_saudi_regulatory/`

## Audiences

- Knowledge owners curating wave-2 discoveries.
- Theme leads deciding promotion/merge/quarantine.
- Watcher operators auditing the discovery pipeline.
