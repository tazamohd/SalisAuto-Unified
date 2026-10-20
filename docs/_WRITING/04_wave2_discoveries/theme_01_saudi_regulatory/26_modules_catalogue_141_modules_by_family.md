# Modules Catalogue 141 Modules By Family

_Wave-2 discovery doc drafted on 2026-06-15 for theme `theme_01_saudi_regulatory`. Source: `_ORGANIZED/overview/modules_catalogue_141_modules_by_family_v2.md`. Target ~2500 words. This sub-topic is NEW to the theme - watcher detected the gap; this doc explains why it matters now._

## Executive summary

SalisAuto ships 141+ feature modules (156+ in the latest engineering audit) organised across 13 implementation phases and grouped by family — customer, vehicle, service, parts, finance/accounting, HR, marketing, analytics, compliance, AI, and emerging tech. The accounting suite alone contributes 10 production-ready bilingual Arabic/English modules; the AI suite spans 13 production features with documented accuracy stats. - **141 catalogued modules** across **13 phases**; latest engineering audit reports **156+ modules across 14 phases**. - **174 UI pages · 290+ database tables · 24 professional roles**. - **Phase 1 — Core Foundation:** 12 modules (User & Role Mgmt, Garage & Branch, Customer Profiles, Vehicle Mgmt, Job Cards, Appointments & Calendar, Service Templates, Spare Parts, Inventory Control, Invoicing & Billing, Payment Processing, Basic Reporting). - **Phase 2 — Operations Excellence:** 10 modules (Vehicle Inspections, Task Mgmt, Technician Profiles, Work Order Tracking, Servi

## Why this sub-topic matters now

The watcher detected `_ORGANIZED/overview/modules_catalogue_141_modules_by_family_v2.md` as material that belongs in theme `theme_01_saudi_regulatory` but was not yet covered by any wave-1 expansion. This doc surfaces the sub-topic so future curation can decide whether to merge it into an existing expansion, promote it to its own expansion, or quarantine it.

## Source-document core facts

- **Phase 3 — Financial Mgmt:** 19 modules + **10 Core Accounting modules** (Dec 2025 release). - **Phase 4 — Customer Experience:** 11 modules. - **Phase 5 — Team Mgmt:** 8 modules. - **Phase 6 — Analytics & Intelligence:** 10 modules.

## Connection to the parent theme

- **Phase 7 — Franchise & Enterprise:** 12 modules. - **Phase 8 — Advanced Automation (AI):** 10 modules. - **Phase 9 — Compliance & Safety:** 8 modules. - **Phase 10 — Marketing & Growth:** 9 modules.

## Differences from existing wave-1 expansions

- **Phase 11 — Emerging Tech:** 15 modules. - **Phase 12 — Integration Ecosystem:** 12 modules. - **Phase 13 — Operational Excellence:** 15 modules (including 24-role / 2,500+ permissions RBAC). - **Accounting RBAC tiers:** Owner / Accountant / Finance Manager = Full CRUD; General Manager = View & Reports; Branch Manager = View own branch; Service Advisor = View limited.

## Open questions raised

- **Accounting cross-links documented** between GL, Journals, Trial Balance, Income Statement, Balance Sheet, Cash Flow, AR, AP, Cost Centers, Budget. - **Bilingual UI:** every accounting module ships with Arabic and English labels, RTL support, PDF + Excel print/export. - **Backend services (phases 1–7):** `ai-service.ts`, `analytics-service.ts`, `phase3-integrations-service.ts`, `phase4-customer-experience-service.ts`, `phase5-operations-service.ts`, `phase6-compliance-service.ts`, `phase7-hardware-service.ts`. Customer modules cover Customer Profiles (full CRM with history), Customer Portal (self-service), Customer Loyalty Programs (Bronze/Silver/Gold/Platinum), Referral Management, Reviews & Ratings, Customer Feedback (NPS surveys), Live Service Tracking (real-time job status), Video Consultations, Digital Signatures, Customer LTV analysis, customer segmentation, and the Marketing/SMS/email channels.

## Recommended next steps

Vehicle modules cover Vehicle Management (registry), Vehicle History, VIN Decoder (NHTSA integration), Fleet Management (commercial fleets), Fleet Tracking (GPS), Loaner Vehicles, Vehicle Inspections, Vehicle Checklist, Digital Vehicle Walkaround, License Plate Recognition (LPR), Vehicle Storage (long-term), Tire Management, Towing Services, and Telematics Integration. Core execution covers Job Cards, Tasks, Service Templates, Workshop Calendar (drag-and-drop), AI Scheduling, Smart Job Assignment (94% accuracy), Estimates (Estimates + Video Estimates), Smart Parts Recommendations, AI Parts Recommender, Intelligent Price Optimizer, Technician Portal, Technician Management, Technician Leaderboards, Technician Performance, Service Bay Monitor (WebSocket real-time), Service Templates, Service History, Service Reminders, Service Bay Dashboard, Quality Control (QC checklists, final inspections), and Route Optimizer (mobile-service routing). Diagnostics covers Diagnostics & OBD, Smart Damage Assessment (AI computer vision), Vehicle Health Monitoring, Predictive Maintenance (89% accuracy), Predictive Diagnostics, and Document OCR. 14 modules including Inventory Management, Spare Parts Catalog, Tools, Auto-Reordering, Smart Inventory Forecasting (AI demand prediction), Suppliers, Vendor/Supplier Portal, Purchase Agent Portal, Purchase Orders, Parts Marketplace (transactional revenue stream), Parts Supply Network, B2B Parts Network (inter-garage sharing), Barcode/QR Scanner (via `@zxing/library`), Internal Warehouse, Parts Availability tracker, and TecDoc OEM catalog integration.

## Practical use case

**Curation triage.** A knowledge owner reviewing the `theme_01_saudi_regulatory` theme should use this doc to decide:
1. Is this sub-topic substantive enough to promote to a wave-1 expansion?
2. Should it be merged into an existing expansion?
3. Or should it be quarantined as low-signal?

## Sources

- `_ORGANIZED/overview/modules_catalogue_141_modules_by_family_v2.md`

## Related topics

- Theme overview: `_WRITING/03_wave1_expansion/theme_01_saudi_regulatory/00_theme_overview.md`
- Wave-1 expansions in the same theme: `_WRITING/03_wave1_expansion/theme_01_saudi_regulatory/`

## Audiences

- Knowledge owners curating wave-2 discoveries.
- Theme leads deciding promotion/merge/quarantine.
- Watcher operators auditing the discovery pipeline.
