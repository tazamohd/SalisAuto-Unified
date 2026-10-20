# Modules Catalogue — 141+ Modules by Family

SalisAuto ships 141+ feature modules (156+ in the latest engineering audit) organised across 13 implementation phases and grouped by family — customer, vehicle, service, parts, finance/accounting, HR, marketing, analytics, compliance, AI, and emerging tech. The accounting suite alone contributes 10 production-ready bilingual Arabic/English modules; the AI suite spans 13 production features with documented accuracy stats.

## Key facts

- **141 catalogued modules** across **13 phases**; latest engineering audit reports **156+ modules across 14 phases**.
- **174 UI pages · 290+ database tables · 24 professional roles**.
- **Phase 1 — Core Foundation:** 12 modules (User & Role Mgmt, Garage & Branch, Customer Profiles, Vehicle Mgmt, Job Cards, Appointments & Calendar, Service Templates, Spare Parts, Inventory Control, Invoicing & Billing, Payment Processing, Basic Reporting).
- **Phase 2 — Operations Excellence:** 10 modules (Vehicle Inspections, Task Mgmt, Technician Profiles, Work Order Tracking, Service History, Customer Comms, Estimates & Quotes, Service Reminders, Warranty, Quality Control).
- **Phase 3 — Financial Mgmt:** 19 modules + **10 Core Accounting modules** (Dec 2025 release).
- **Phase 4 — Customer Experience:** 11 modules.
- **Phase 5 — Team Mgmt:** 8 modules.
- **Phase 6 — Analytics & Intelligence:** 10 modules.
- **Phase 7 — Franchise & Enterprise:** 12 modules.
- **Phase 8 — Advanced Automation (AI):** 10 modules.
- **Phase 9 — Compliance & Safety:** 8 modules.
- **Phase 10 — Marketing & Growth:** 9 modules.
- **Phase 11 — Emerging Tech:** 15 modules.
- **Phase 12 — Integration Ecosystem:** 12 modules.
- **Phase 13 — Operational Excellence:** 15 modules (including 24-role / 2,500+ permissions RBAC).
- **Accounting RBAC tiers:** Owner / Accountant / Finance Manager = Full CRUD; General Manager = View & Reports; Branch Manager = View own branch; Service Advisor = View limited.
- **Accounting cross-links documented** between GL, Journals, Trial Balance, Income Statement, Balance Sheet, Cash Flow, AR, AP, Cost Centers, Budget.
- **Bilingual UI:** every accounting module ships with Arabic and English labels, RTL support, PDF + Excel print/export.
- **Backend services (phases 1–7):** `ai-service.ts`, `analytics-service.ts`, `phase3-integrations-service.ts`, `phase4-customer-experience-service.ts`, `phase5-operations-service.ts`, `phase6-compliance-service.ts`, `phase7-hardware-service.ts`.

## Customer & vehicle family

Customer modules cover Customer Profiles (full CRM with history), Customer Portal (self-service), Customer Loyalty Programs (Bronze/Silver/Gold/Platinum), Referral Management, Reviews & Ratings, Customer Feedback (NPS surveys), Live Service Tracking (real-time job status), Video Consultations, Digital Signatures, Customer LTV analysis, customer segmentation, and the Marketing/SMS/email channels.

Vehicle modules cover Vehicle Management (registry), Vehicle History, VIN Decoder (NHTSA integration), Fleet Management (commercial fleets), Fleet Tracking (GPS), Loaner Vehicles, Vehicle Inspections, Vehicle Checklist, Digital Vehicle Walkaround, License Plate Recognition (LPR), Vehicle Storage (long-term), Tire Management, Towing Services, and Telematics Integration.

## Service & job execution family

Core execution covers Job Cards, Tasks, Service Templates, Workshop Calendar (drag-and-drop), AI Scheduling, Smart Job Assignment (94% accuracy), Estimates (Estimates + Video Estimates), Smart Parts Recommendations, AI Parts Recommender, Intelligent Price Optimizer, Technician Portal, Technician Management, Technician Leaderboards, Technician Performance, Service Bay Monitor (WebSocket real-time), Service Templates, Service History, Service Reminders, Service Bay Dashboard, Quality Control (QC checklists, final inspections), and Route Optimizer (mobile-service routing).

Diagnostics covers Diagnostics & OBD, Smart Damage Assessment (AI computer vision), Vehicle Health Monitoring, Predictive Maintenance (89% accuracy), Predictive Diagnostics, and Document OCR.

## Parts & inventory family

14 modules including Inventory Management, Spare Parts Catalog, Tools, Auto-Reordering, Smart Inventory Forecasting (AI demand prediction), Suppliers, Vendor/Supplier Portal, Purchase Agent Portal, Purchase Orders, Parts Marketplace (transactional revenue stream), Parts Supply Network, B2B Parts Network (inter-garage sharing), Barcode/QR Scanner (via `@zxing/library`), Internal Warehouse, Parts Availability tracker, and TecDoc OEM catalog integration. Auto-reordering uses ML demand forecasting with seasonality (96% parts recommendation accuracy over 10M+ parts).

## Finance & accounting family (29+ modules)

The general finance modules cover Invoicing & Billing, Payment Processing (Stripe + PayPal + MADA + Apple Pay + Google Pay), Recurring Invoices, Payment Plans, Refunds & Credits, Expense Tracking, Commission Tracking, Tax Management (multi-jurisdiction), Financial Reports, Accounting Integration (QuickBooks, Xero, Sage, FreshBooks), Bank Account Management, Loss Account, Stripe Payment Processing, and Financial Settings.

The **10 Core Accounting Modules** (production-ready, December 2025) are bilingual Arabic/English with full Saudi GAAP alignment:
1. **General Ledger** (`/general-ledger`) — central repository with Chart of Accounts (Assets, Liabilities, Equity, Revenue, Expenses), real-time debit/credit tracking, sub-account support.
2. **Journal Entries** (`/journal-entries`) — double-entry bookkeeping, multi-line entries, status (Draft/Posted/Approved), entry types (Standard/Adjusting/Closing/Reversing), templates, bulk export.
3. **Trial Balance** (`/trial-balance`) — adjusted vs unadjusted, debit/credit columns, difference highlighting.
4. **Income Statement** (`/income-statement`) — Service Revenue / Parts Sales / Other Income / COGS / Gross Profit / Operating Expenses / Operating Income / Other Income/Expenses / Net Income Before Tax / Tax Expense / Net Income, with prior-period comparison.
5. **Balance Sheet** (`/balance-sheet`) — Current & Non-Current Assets, Current & Long-Term Liabilities, Shareholders' Equity (Common Stock, Retained Earnings, Additional Paid-in Capital), IFRS/GAAP standards.
6. **Cash Flow Statement** (`/cash-flow-statement`) — Operating (Indirect), Investing, Financing activities with beginning/ending cash reconciliation.
7. **Accounts Receivable** (`/accounts-receivable`) — aging buckets (Current / 30 / 60 / 90+), status badges, DSO metric, payment recording dialog.
8. **Accounts Payable** (`/accounts-payable`) — vendor obligations, payment terms, DPO metric, 3-way matching (PO + Goods Receipt + Vendor Invoice).
9. **Cost Centers** (`/cost-centers`) — Service Bays (SVC-BAY1/2), Parts Warehouse, Administration, Diagnostic Lab, Marketing & Sales with budget variance analysis.
10. **Budget Management** (`/budget-management`) — Operating / Marketing / Maintenance / HR / Technology / Inventory categories with budget vs actual and forecast projections.

All accounting modules use `TabsPageLayout`, react-hook-form + Zod validation, PDF & Excel export, search & filter, and full Arabic translations.

## HR & team management family

HR Management (employee records), Payroll Management (with GOSI/EOS calculator), Attendance Tracking (Time Clock + Timesheets), Shift Scheduling, Performance Reviews, Training & Certifications (LMS at `/training-lms`), Staff Portal (self-service), Commission Rules, Staff Performance Review, Productivity Tracker, Leave Requests (annual, sick, Hajj, maternity, paternity, bereavement, marriage), Iqama tracking with 60-day prior alerts.

## Marketing & customer growth family

9 modules: Marketing Hub (central command center), Marketing Automation (workflow builder), Email Marketing (Gmail integration with promotional/educational/transactional/loyalty types), SMS Campaigns (Twilio), Social Media Integration (Instagram, Twitter/X, Facebook, LinkedIn, Snapchat), Google My Business, Social Media Monitoring, Customer Segmentation, A/B Testing, and Marketing Analytics.

## Analytics & BI family

10 modules: KPI Dashboard, Business Intelligence, BI Dashboard, Custom Reports (report builder), Profit Margin Analysis, Customer LTV, Inventory Analytics, Technician Performance, Service Type Analysis, Heat Maps (geographical), Predictive Analytics, ML Fraud Detection (`/ml-fraud-detection`, 96% accuracy), Productivity Tracker, KPI Dashboard widgets.

## Compliance & safety family

8 modules: Environmental Compliance (EPA-style tracking), Safety Incident Reporting (OSHA-style), ISO 9001 QMS, Equipment Calibration, ZATCA E-Invoicing (Saudi), VAT Management (15%), Audit Trails, Data Privacy (GDPR + Saudi data law), Insurance Claims, Contract Management (SLAs), Warranty Management.

## AI & emerging tech families

Phase 8 AI (10 modules): AI-Powered Diagnostics (GPT-5), Smart Parts Recommendations, Intelligent Price Optimizer, Automated Scheduling, Smart Job Assignment, Chatbot Assistant, Voice Commands, Computer Vision QC (91% accuracy), ML Fraud Detection (96%), Predictive Maintenance (89%).

Phase 11 Emerging (15 modules): AR Repair Guides, VR Showroom, Digital Twin Viewer (3D models), Drone Inspections, Blockchain Service History (SHA-256 immutable), Smart Contracts, IoT Dashboard, Telematics Integration, Wearable Integration (smartwatch, AR glasses), Edge Computing, 3D Printing (on-demand parts), Digital Signage, Kiosk Check-In, License Plate Recognition, Security Cameras.

Phase 10 Next-Generation (15 modules): Neural Network Diagnostics, NLP Service Writer, Reinforcement Learning Parts Optimizer, Metaverse Virtual Showroom, Holographic Repair Instructions, Spatial Computing Diagnostics, Autonomous Service Robots, Drone Fleet Mgmt, Smart Contract Automation, Carbon Credit Trading, Green Energy Mgmt, Circular Economy Tracking, Satellite Connectivity, Quantum Encryption Security, Quantum Pricing Optimization.

## Integration & operational families

Phase 12 Integration (12 modules): Stripe, PayPal, Google Calendar Sync, Gmail, Twilio SMS/Voice, Accounting Sync, Parts API (TecDoc/NHTSA), Barcode/QR Scanner, Document OCR, VIN Decoder API, Weather API, Mapping API.

Phase 13 Operational Excellence (15 modules): Payroll, Expense Tracking, Towing Services, Vehicle Storage, Telematics, Knowledge Base, Training LMS, Google My Business, Enhanced Compliance, Call Center Module, Parts Availability Tracker, Smart Assignment System, Push Notifications, Real-Time Chat, Advanced RBAC (24 roles, 2,500+ permissions).

## Additional content - 2026-06-15

The watcher routed 710 source file(s) into this topic on 2026-06-15 - composition: 662 .md, 23 .txt, 14 .html, 7 .js, 2 .py, 1 .json, 1 .cjs. The substantive NEW material relative to the existing document, drawn from 5 representative sources sampled from the routed batch, is summarised below. Full source list is preserved at the end of `_REPORTS/writing_queue.yaml` for audit; remaining sources echo the same facts and were excluded to keep this section focused.

### Sampled source highlights

- `_ORGANIZED/product_features/salis_auto_ui_patterns_guide.md` - **SALIS AUTO — UI Patterns Guide**. **Document Type:** Platform Library — UI Patterns   **Version:** 14.0.0   **Framework:** React 18 + shadcn/ui + Tailwind CSS
- `_ORGANIZED/overview/salisauto_ai_feature_specs_phased_buildable.md` - **SalisAuto AI Feature Specs (Phased, Buildable)**. 
- `_ORGANIZED/overview/salis_auto_keyboard_shortcuts_quick_actions_guide.md` - **SALIS AUTO - Keyboard Shortcuts & Quick Actions Guide**. SALIS AUTO provides a powerful Quick Actions system accessible via keyboard shortcuts, enabling rapid navigation and task execution across the platform's 141+ modules.
- `_ORGANIZED/product_features/salis_auto_ui_patterns_guide_v2.md` - **SALIS AUTO — UI Patterns Guide**. **Document Type:** Platform Library — UI Patterns   **Version:** 14.0.0   **Framework:** React 18 + shadcn/ui + Tailwind CSS
- `_ORGANIZED/business/financial_kpis_dashboard.md` - **Financial KPIs Dashboard**. **Version:** 14.0.0 | **Last Updated:** April 2026

Additional 705 source(s) referenced by the watcher are recorded in the queue and reinforce the same themes; no additional facts distinct from the sampled set were identified during this batch.

## Additional content - 2026-06-15

The watcher routed 3 source file(s) into this topic on 2026-06-15 - composition: 3 .md. The substantive NEW material relative to the existing document, drawn from 3 representative sources sampled from the routed batch, is summarised below. Full source list is preserved in `_REPORTS/writing_queue.yaml` for audit.

### Sampled source highlights

- `_ORGANIZED/overview/update_master_batch_run_2026_06_15.md` - **update_master batch run - 2026-06-15**. - Target files processed: 58 - Tasks marked done: 338 - [SKIP-MANUAL] `_WRITING/01_briefs/09_saudi_localization_and_compliance.md` (11) - [SKIP-MANUAL] `_WRITING/02_full_topics/09_saudi_localization_and_compliance.md` (11) - [WROTE] `_WRITING/01_briefs/18_reporting_and_bi.md` (10) - [WROTE] `_WRITIN...
- `_ORGANIZED/overview/ai_automation_the_13_production_features_v2.md` - **AI & Automation — The 13 Production Features**. SalisAuto's artificial intelligence surface is one of the most differentiated capabilities in the automotive ERP category. It combines a layer of OpenAI GPT-4o models (chat, vision, embeddings, audio transcription via Whisper, plus GPT-4o-mini for low-latency sentiment classification) with a portfol...
- `_ORGANIZED/overview/productivity_and_power_user_features_v3.md` - **Productivity and Power-User Features**. SALIS AUTO is engineered keyboard-first. The Quick Actions / Command Palette, invoked with `Ctrl+K` on Windows and Linux or `Cmd+K` on macOS, gives one-keystroke access to 19 named actions split across three categories: Core Operations (8 actions), Smart and AI Features (6 actions), and Customer Por...

## Additional content - 2026-06-18

The watcher routed 9 source file(s) into this topic on 2026-06-18 - composition: 9 .md. The substantive NEW material relative to the existing document, drawn from 5 representative sources sampled from the routed batch, is summarised below. Full source list is preserved in `_REPORTS/writing_queue.yaml` for audit.

### Sampled source highlights

- `_ORGANIZED/overview/all_kinds_batch_run_2026_06_15.md` - **All-kinds batch run - 2026-06-15**. - NEW_DISCOVERY: 33 - UPDATE: 30 - NEW_EXPANSION: 23 - NEW_BRIEF: 1 - NEW_FULL_TOPIC: 1 - NEW_THEME: 1 - [UPDATE] `_WRITING/01_briefs/09_saudi_localization_and_compliance.md` (1) - [UPDATE] `_WRITING/02_full_topics/09_saudi_localization_and_compliance.md` (1) - [UPDATE] `_WRITING/01_briefs/06_module...
- `_ORGANIZED/overview/ai_automation_the_13_production_features_v3.md` - **AI & Automation — The 13 Production Features**. SalisAuto's artificial intelligence surface is one of the most differentiated capabilities in the automotive ERP category. It combines a layer of OpenAI GPT-4o models (chat, vision, embeddings, audio transcription via Whisper, plus GPT-4o-mini for low-latency sentiment classification) with a portfol...
- `_ORGANIZED/overview/chroma.md` - **Chroma**. _Brief drafted on 2026-06-15 from `_ORGANIZED/documents/chroma.sqlite3`. Dense-factual house style.
- `_ORGANIZED/overview/modules_catalogue_141_modules_by_family_v6.md` - **Modules Catalogue 141 Modules By Family**. _Wave-2 discovery doc drafted on 2026-06-15 for theme `theme_01_saudi_regulatory`. Source: `_ORGANIZED/overview/modules_catalogue_141_modules_by_family_v2.md`.
- `_ORGANIZED/overview/productivity_and_power_user_features_v4.md` - **Productivity And Power User Features**. _Wave-2 discovery doc drafted on 2026-06-15 for theme `theme_03_devops_engineering`. Source: `_ORGANIZED/overview/productivity_and_power_user_features_v2.md`.

Additional 4 source(s) reinforce the same themes; no further distinct facts identified during this batch.

## Additional content - 2026-06-18

The watcher routed 4 source file(s) into this topic on 2026-06-18 - composition: 4 .md. The substantive NEW material relative to the existing document, drawn from 4 representative sources sampled from the routed batch, is summarised below. Full source list is preserved in `_REPORTS/writing_queue.yaml` for audit.

### Sampled source highlights

- `_ORGANIZED/overview/all_kinds_batch_run_2026_06_18.md` - **All-kinds batch run - 2026-06-18**. - UPDATE: 30 - NEW_DISCOVERY: 15 - NEW_EXPANSION: 2 - [UPDATE] `_WRITING/01_briefs/07_ai_and_automation.md` (2) - [UPDATE] `_WRITING/02_full_topics/07_ai_and_automation.md` (2) - [UPDATE] `_WRITING/01_briefs/06_modules_catalogue.md` (1) - [UPDATE] `_WRITING/02_full_topics/06_modules_catalogue.md` (1...
- `_ORGANIZED/overview/ai_automation_the_13_production_features_v5.md` - **AI & Automation — The 13 Production Features**. SalisAuto's artificial intelligence surface is one of the most differentiated capabilities in the automotive ERP category. It combines a layer of OpenAI GPT-4o models (chat, vision, embeddings, audio transcription via Whisper, plus GPT-4o-mini for low-latency sentiment classification) with a portfol...
- `_ORGANIZED/overview/all_kinds_batch_run_2026_06_15_v2.md` - **All Kinds Batch Run 2026 06 15**. _Wave-2 discovery doc drafted on 2026-06-18 for theme `theme_01_saudi_regulatory`. Source: `_ORGANIZED/overview/all_kinds_batch_run_2026_06_15.md`.
- `_ORGANIZED/overview/modules_catalogue_141_modules_by_family_v10.md` - **Modules Catalogue 141 Modules By Family**. _Wave-2 discovery doc drafted on 2026-06-18 for theme `theme_03_devops_engineering`. Source: `_ORGANIZED/overview/modules_catalogue_141_modules_by_family_v6.md`.

## Additional content - 2026-06-18

The watcher routed 2 source file(s) into this topic on 2026-06-18 - composition: 2 .md. The substantive NEW material relative to the existing document, drawn from 2 representative sources sampled from the routed batch, is summarised below. Full source list is preserved in `_REPORTS/writing_queue.yaml` for audit.

### Sampled source highlights

- `_ORGANIZED/overview/all_kinds_batch_run_2026_06_18_v2.md` - **All-kinds batch run - 2026-06-18**. - UPDATE: 28 - NEW_DISCOVERY: 3 - [UPDATE] `_WRITING/01_briefs/06_modules_catalogue.md` (1) - [UPDATE] `_WRITING/02_full_topics/06_modules_catalogue.md` (1) - [UPDATE] `_WRITING/01_briefs/09_saudi_localization_and_compliance.md` (1) - [UPDATE] `_WRITING/02_full_topics/09_saudi_localization_and_compl...
- `_ORGANIZED/overview/modules_catalogue_141_modules_by_family_v11.md` - **Modules Catalogue 141 Modules By Family**. _Wave-2 discovery doc drafted on 2026-06-18 for theme `theme_05_customer_lifecycle`. Source: `_ORGANIZED/overview/modules_catalogue_141_modules_by_family_v10.md`.

## Additional content - 2026-06-23

The watcher routed 66 source file(s) into this topic on 2026-06-23 - composition: 24 .md, 22 .txt, 18 .json, 1 .html, 1 .txt_unsure. The substantive NEW material relative to the existing document, drawn from 5 representative sources sampled from the routed batch, is summarised below. Full source list is preserved in `_REPORTS/writing_queue.yaml` for audit.

### Sampled source highlights

- `_ORGANIZED/technical/20260108_diagnosticmessagesgenerated.json` - **20260108_diagnosticmessagesgenerated**. { "ALL_COMPILER_OPTIONS_6917": "所有編譯器選項", "A_0_modifier_cannot_be_used_with_an_import_declaration_1079": "'{0}' 修飾元無法與匯入宣告並用。", "A_0_parameter_must_be_the_first_parameter_2680": "'{0}' 參數必須為第一個參數。", "A_JSDoc_template_tag_may_not_follow_a_typedef_callback_or_overload_tag_8039": "JSDoc '@template' 標籤不...
- `_ORGANIZED/html_reports/salisengine_advanced_analytics.html` - **Salisengine Advanced Analytics**. SalisEngine Advanced Analytics SalisEngine Advanced Analytics Total Files 179320 Avg File Size 1255.35 KB File Types Distribution unknown: 179320 Generated at Tue Dec 30 04:45:21 2025 by SalisEngine Analytics Module.
- `_ORGANIZED/overview/free_ai_website_builder.md` - **Free AI Website Builder**. free ai website builder There are several AI-powered website builders available that offer free plans or have a free tier with limited features. Here are a few popular options: 1.
- `_ORGANIZED/overview/ai_applications_mindmap.md` - **AI Applications Mindmap**. 🤖 Create a mindmap of AI application in real world + add a brain icon in the center {"prompt":"Illustration of a stylized human brain icon, designed for conceptual use, with visible lobes and neural connections. The brain should appear intelligent and modern, suitable for use as a central image in a...
- `_ORGANIZED/overview/cx_engagement_solutions_visuals.md` - **CX Engagement Solutions Visuals**. Customer Experience & Engagement Solutions CX Cloud Centralizes customer engagement by offering live updates, online booking, and personalized service reminders, ensuring customers feel connected and informed throughout their service journey. Digital Customer Journey Digitally maps the complete cust...

Additional 61 source(s) reinforce the same themes; no further distinct facts identified during this batch.

## Sources

- `_ORGANIZED/product_features/feature_catalog_and_modules.md`

## Audiences

- Product managers
- Sales engineering
- Implementation consultants
- New customer ops teams
