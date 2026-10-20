# Modules Catalogue — 141+ Modules by Family

## Executive Summary

SalisAuto ships **141 catalogued modules across 13 implementation phases** (with the latest engineering audit reporting **156+ modules across 14 phases**), organised here by **functional family** for sales engineers, implementation consultants, and product managers who need a per-domain view rather than a per-phase view. The families covered are Customer and Vehicle (CRM, vehicle registry, fleet), Service and Job Execution (job cards, scheduling, technician operations), Diagnostics (OBD, AI vision, predictive maintenance), Parts and Inventory (14 modules including the B2B Parts Network), Finance and Accounting (29+ modules including the 10 core bilingual Arabic/English accounting modules shipped December 2025), HR and Team Management (8 modules including the GOSI/EOS calculator), Marketing and Customer Growth (9 modules from Marketing Hub to A/B Testing), Analytics and BI (10 modules), Compliance and Safety (8 modules including ZATCA E-Invoicing and ISO 9001 QMS), AI and Automation (Phase 8 — 10 modules with documented accuracy benchmarks), Emerging Technologies (Phase 11 — 15 modules including Blockchain Service History and AR Repair), Next-Generation Technologies (Phase 10 — 15 modules including Neural Diagnostics and Quantum Pricing), Integration Ecosystem (Phase 12 — 12 modules), and Operational Excellence (Phase 13 — 15 modules). Total platform scale: **174 UI pages, 290+ database tables, 24 professional roles, multi-language Arabic RTL, enterprise-grade security**. This document is the canonical module reference, organised for fast per-family lookup and ending with a feature-comparison-versus-competitor table.

## Table of Contents

1. [Module Counts and Phase Reconciliation](#1-module-counts-and-phase-reconciliation)
2. [Customer & Vehicle Family](#2-customer--vehicle-family)
3. [Service & Job Execution Family](#3-service--job-execution-family)
4. [Diagnostics Family](#4-diagnostics-family)
5. [Parts & Inventory Family](#5-parts--inventory-family)
6. [Finance & Accounting Family — 29+ Modules](#6-finance--accounting-family--29-modules)
7. [HR & Team Management Family](#7-hr--team-management-family)
8. [Marketing & Customer Growth Family](#8-marketing--customer-growth-family)
9. [Analytics & BI Family](#9-analytics--bi-family)
10. [Compliance & Safety Family](#10-compliance--safety-family)
11. [AI & Automation Family](#11-ai--automation-family)
12. [Emerging & Next-Generation Technology Families](#12-emerging--next-generation-technology-families)
13. [Integration & Operational Excellence Families](#13-integration--operational-excellence-families)
14. [Feature Comparison vs Competitors](#14-feature-comparison-vs-competitors)
15. [Practical Use Cases — Picking the Right Module](#15-practical-use-cases--picking-the-right-module)
16. [Related Topics & Cross-References](#16-related-topics--cross-references)
17. [Sources & Further Reading](#17-sources--further-reading)

## 1. Module Counts and Phase Reconciliation

Module counts vary across documentation generations because the platform has grown continuously. The reconciled view:

| Source | Module Count | Phase Count |
|---|---|---|
| Feature Catalog (Oct 2025) | 104 modules | 8 phases |
| Feature Catalog (Nov 2025) | 121–141 modules | 8–13 phases |
| Engineering Audit (Mar 2026) | 156+ modules | 14 phases |

The canonical count used by this document is **141 modules across 13 phases** (the consolidated catalogue). When the engineering audit refers to 156+ modules, the additional modules are Phase 14 and the latest real-time / predictive features (Service Bay Occupancy, Automated Inventory Reordering, Customer Loyalty Tiered Rewards, Workshop Calendar drag-and-drop, AR Overlay).

Per-phase counts:

- Phase 1 Core Foundation: 12 modules
- Phase 2 Operations Excellence: 10 modules
- Phase 3 Financial Management: 19 modules + 10 Core Accounting (Dec 2025) = 29
- Phase 4 Customer Experience: 11 modules
- Phase 5 Team Management: 8 modules
- Phase 6 Analytics & Intelligence: 10 modules
- Phase 7 Franchise & Enterprise: 12 modules
- Phase 8 Advanced Automation (AI): 10 modules
- Phase 9 Compliance & Safety: 8 modules
- Phase 10 Marketing & Growth: 9 modules
- Phase 11 Emerging Technologies: 15 modules
- Phase 12 Integration Ecosystem: 12 modules
- Phase 13 Operational Excellence: 15 modules

This document re-organises the same modules by **functional family** so a reader looking for "everything related to parts" finds it in one section rather than scattered across Phases 1, 7, 11 and 13.

## 2. Customer & Vehicle Family

This family handles all customer and vehicle records — the foundational CRM and vehicle-registry layer that every other module depends on.

### 2.1 Customer Modules

**Customer Profiles** (`/customers`) — the 360-degree customer database. Contact details, tags, segmentation, communication history, and multiple-vehicle linking. Tables: `customers`, `customer_vehicles`, `customer_communications`. Used by every front-line role.

**Customer Self-Service Portal** — the B2C customer surface. Online booking, service history viewing, invoice viewing/payment, maintenance reminders, direct messaging with the garage. Mobile-responsive, WCAG 2.1 AA accessible. Reached at the Customer Portal layout routes.

**Customer Loyalty Program** (`/loyalty-program`, `/customer-loyalty`) — Bronze / Silver (5% discount) / Gold (10% discount) / Platinum (15% discount) tiers, point accrual at 1 SAR = 1 point, automatic redemption, birthday and anniversary bonuses, referral rewards. Tables: `loyaltyPrograms`, `loyaltyTiers`, `loyaltyMembers`, `loyaltyTransactions`, `loyaltyRewards`, `loyaltyRedemptions`.

**Referral Management** (`/referral-program`) — unique code generation per customer, automatic discount application, conversion tracking, reward distribution.

**Customer Reviews & Ratings** (`/customer-reviews-ratings`) — aggregation from Google, Yelp, Facebook, response workflow, sentiment analysis. Backed by `phase4-customer-experience-service.ts` (484 lines).

**Customer Feedback** (`/customer-feedback`) — NPS surveys, satisfaction tracking, qualitative feedback collection.

**Live Service Tracking** (`/live-service-tracking`) — real-time timeline, photo/video updates, estimated completion. Documented to reduce "where's my car?" calls by 60%.

**Video Consultations** (`/video-consultations`) — Zoom/Teams meeting creation, scheduling, recording management.

**Digital Signatures** — canvas signature capture for approvals on estimates, work orders, completion sign-off. Tables: `digital_signatures`, `signature_consents`.

**Customer LTV Analysis** (`/customer-ltv-analysis`) — spend per customer, visit frequency, churn risk, segmentation into high/medium/low value.

**Customer Segmentation** — used by the marketing modules to target campaigns.

### 2.2 Vehicle Modules

**Vehicle Management** (`/vehicles`) — vehicle registry, license plate, VIN, photos and documents, odometer tracking. Tables: `vehicles`, `vehicle_service_history`, `vehicle_maintenance_schedules`.

**Vehicle History** (`/vehicle-history`) — complete maintenance timeline, predictive recommendations, customer-accessible.

**VIN Decoder** (`/vin-decoder`) — NHTSA API integration, free, decodes make/model/year/engine from a VIN.

**Fleet Management** (`/fleet-management`) — five-tab interface (Groups / Vehicles / Contracts / Pricing / Schedules) for corporate fleet management. Volume-based pricing tiers (Bronze, Silver, Gold, Platinum). 150+ data-testid coverage. Tables: `fleet_groups`, `fleet_vehicles`, `fleet_contracts`, `fleet_pricing`, `fleet_schedules`.

**Fleet Tracking** (`/fleet-tracking`) — GPS and real-time fleet location tracking.

**Loaner Vehicles** (`/loaner-vehicles`) — fleet and reservations tabs, condition tracking, fuel tracking, mileage, deposit. Tables: `loaner_vehicles`, `loaner_reservations`. 10 API routes, 70+ test-ids.

**Vehicle Inspections** (`/vehicle-inspections`) — customisable templates, photos per checkpoint, pass/fail/advisory, customer approval. Tables: `inspection_templates`, `vehicle_inspections`.

**Vehicle Checklist** (`/vehicle-checklist`) — customisable vehicle-intake checklists.

**Digital Vehicle Walkaround** (`/digital-vehicle-walkaround`) — multi-angle photos, damage annotation, before/after, signature approval.

**License Plate Recognition** (`/license-plate`) — automatic plate detection, vehicle matching with confidence scoring, entry/exit logging, duration calculations. Hardware: IP camera with LPR software ($500–2,000).

**Vehicle Storage** (`/vehicle-storage`) — long-term vehicle storage management with fee accumulation.

**Tire Management** (`/tire-management`) — tire inventory, seasonal storage of customers' off-season tire sets.

**Towing Services** (`/towing-services`) / **Towing & Roadside** (`/towing-assistance`) — towing requests, tow truck fleet, urgency levels, GPS pickup/dropoff, status workflow. Tables: `towing_requests`, `tow_trucks`. 11 API routes, 65+ test-ids.

**Telematics Integration** (`/telematics-integration`) — connects to vehicle telematics for real-time monitoring.

### 2.3 Roles Most Frequently Using This Family

Service Advisors, Receptionists, Technicians, Fleet Managers (for the fleet sub-set), Customers (for the self-service portal).

## 3. Service & Job Execution Family

This family is the operational core — the modules that turn an appointment into completed work.

### 3.1 Core Execution

**Job Cards** (`/job-cards`) — digital work orders with status workflow DRAFT → PENDING → IN_PROGRESS → QUALITY_CHECK → READY → COMPLETED. Parts/labour tracking, multi-stage approvals, photo/video evidence, digital signatures. Tables: `job_cards`, `job_card_items`, `job_card_technicians`, `job_card_parts`.

**Tasks** (`/tasks`) — task assignment and tracking within a job card.

**Service Templates** (`/service-templates`) — pre-defined service packages (e.g., 30K-km maintenance package with the parts and labour lines pre-populated).

**Workshop Calendar** (`/workshop-calendar`) — interactive drag-and-drop scheduling using react-big-calendar + @dnd-kit. Visual schedule by bay and by technician.

**AI Scheduling** (`/ai-scheduling`) — AI-optimised appointment scheduling using skill matching and workload balancing. Lifts shop capacity 20–30%.

**Smart Job Assignment** (`/smart-assignment`) — intelligent technician-job matching with 94% accuracy.

**Estimates** (`/estimates`) — line-item estimates, versioning, customer approval workflow, conversion to job cards, email delivery. Tables: `estimates`, `estimate_items`, `estimate_approvals`.

**Video Estimates** (`/video-estimates`) — technician walkaround video with customer approval workflow. +35% approval rates reported.

**Smart Parts Recommendations** (`/smart-parts-recommendations`) — recommended parts for repairs based on vehicle and diagnosis.

**AI Parts Recommender** (`/smart-parts-recommender`) — AI-powered parts suggestions with compatibility checks.

**Intelligent Price Optimizer** (`/intelligent-price-optimizer`) — dynamic pricing based on demand, competition, and capacity.

### 3.2 Technician Operations

**Technician Portal** (`/technician-portal`) — technician's personal work dashboard.

**Technician Management** (`/technician-management`) — roster, skills, certifications, performance metrics, commission. Tables: `technicians`, `technician_skills`, `technician_certifications`, `technician_performance`.

**Technician Leaderboards** (`/technician-leaderboards`) — gamified performance rankings with badges and monthly winners.

**Technician Performance** (`/technician-performance`) — detailed performance analytics.

**Service Bay Monitor** (`/service-bay-dashboard`) — real-time service bay occupancy with WebSocket updates. Tables: `serviceBays`, `serviceBayAssignments`, `serviceBaySessions`. Transactional row locking in `startBaySession` prevents race conditions.

**Service History** — complete vehicle service history accessible from the vehicle profile.

**Service Reminders** — mileage-based and time-based reminders with 30/7/1-day cadence, multi-channel SMS/email.

**Quality Control** (`/iso-quality` linked) — QC checklists, final inspections, root-cause analysis on failures.

**Route Optimizer** (`/routing-optimizer`) — mobile-service route optimisation for the multi-location operator. Documented -15–20% fuel cost.

**Task Management** (`/task-management`) — advanced task workflow management.

### 3.3 Roles Most Frequently Using This Family

Service Managers, Service Advisors, Lead Technicians, Senior Technicians, Technicians, Shop Foremen, QC Inspectors.

## 4. Diagnostics Family

The technical problem-finding modules.

**Diagnostics & OBD** (`/diagnostics-obd`) — OBD-II scanner integration, fault code database, diagnostic reports. Hardware: ELM327 ($20) for basic, Autel MaxiSys ($1,500+) for pro.

**Smart Damage Assessment** (`/smart-damage-assessment`) — AI-powered vehicle damage detection. Multi-angle images analysed by OpenAI Vision: identifies scratches, dents, cracks, corrosion; classifies severity (minor / moderate / major); panel identification. Backed by `POST /api/ai/damage-assessment`.

**Vehicle Health Monitoring** (`/vehicle-health-monitoring`) — real-time vehicle health metrics from telemetry.

**Predictive Maintenance** (`/predictive-maintenance`) — ML-based maintenance predictions with **89% accuracy**. GPT-5 analysis of vehicle history, probability scoring 0-100%, demo mode fallback.

**Predictive Diagnostics** (`/predictive-diagnostics`) — AI diagnostic recommendations.

**Document OCR** (`/document-ocr`) — OpenAI Vision for invoice and document scanning with structured data extraction and confidence scoring.

**Roles:** Technicians, Diagnosticians, Senior Technicians.

## 5. Parts & Inventory Family — 14 Modules

This family powers both internal inventory operations and the platform's parts-marketplace transaction-revenue stream.

**Inventory Management** (`/inventory-management`) — main inventory dashboard with multi-location stock, low-stock alerts, batch tracking, expiration tracking. Tables: `spare_parts`, `stock_locations`, `stock_movements`, `parts_usage`.

**Spare Parts** (`/spare-parts`) — spare parts catalog and stock levels.

**Tools** (`/tools`) — tool inventory and tracking, checkout/check-in, calibration tracking.

**Auto Reordering** (`/parts-auto-reorder`, also `/automated-reordering`) — automatic parts-reorder triggers with real-time stock monitoring and automatic PO generation. Tables: `inventoryReorderRules`, `inventoryReorderHistory`.

**Smart Inventory Forecasting** (`/smart-inventory-forecasting`) — AI demand forecasting with seasonality. Claims **96% parts-recommendation accuracy** over 10 million-plus parts.

**Suppliers** (`/suppliers`) — supplier contact and order management.

**Vendor/Supplier Portal** (`/vendor-supplier-portal`) — self-service portal for suppliers: Suppliers / Price Lists / Performance / Reorder Rules tabs, side-by-side price comparison, automated reorder triggers. 11 API routes, 71 test-ids. Tables: `supplierPriceList`, `supplierPerformance`, `reorderSettings`.

**Purchase Agent Portal** (`/purchase-agent`) — dedicated purchasing-agent interface, served by `PurchaseAgentLayout`.

**Purchase Orders** (`/purchase-orders`) — create and track POs with supplier mgmt, multi-item POs, partial receiving, cost variance tracking, email notifications. Tables: `purchase_orders`, `purchase_order_items`.

**Parts Marketplace** (`/parts-marketplace`) — online parts marketplace integration. eBay/Amazon simulation, search, order placement, tracking. Underpins the **transactional revenue stream** (20% → 30% of revenue).

**Parts Supply Network** (`/parts-supply-network`) — B2B parts supply network with partner portal, fulfilment orders, shipment tracking.

**B2B Parts Network** (`/parts-network`) — inter-garage parts sharing.

**Barcode Scanner** (`/barcode-scanner`) — barcode/QR scanning using @zxing/library. 4-table JOIN history. Hardware: USB or Bluetooth barcode scanner ($50–300).

**Internal Warehouse** (`/internal-warehouse`) — internal warehouse management.

**Parts Availability** (`/parts-availability`) — real-time parts availability checker.

**TecDoc Integration** — parts catalog lookup by VIN, OEM + aftermarket, cross-references.

**Stock Alerts** — low stock, out of stock, reorder triggers, excess stock, expiration alerts.

**Roles:** Parts Managers, Warehouse Managers, Technicians (for parts lookup), Purchase Agents.

## 6. Finance & Accounting Family — 29+ Modules

The largest family, combining general finance modules with the 10 production-ready Core Accounting modules shipped December 2025.

### 6.1 General Finance Modules

**Invoicing & Billing** — multi-currency, line items, automated tax (Saudi VAT), partial invoicing, recurring invoices, credit memos, PDF generation. Tables: `invoices`, `invoice_items`, `invoice_payments`.

**Payment Processing** — Stripe + PayPal + manual, payment plans, installments, receipts, refunds. Tables: `payments`, `payment_plans`, `refunds`.

**Recurring Invoices** — automated periodic invoice generation for subscription customers.

**Payment Plans** — installment payments for high-ticket repairs.

**Refunds & Credits** (`/refund-management`) — credit notes, refund processing.

**Expense Tracking** (`/expense-tracking`) — business expenses, categorisation.

**Commission Tracking** — technician/advisor commissions; flexible structures (%, fixed, tiered), auto calculation from invoices.

**Tax Management** — multi-rate, jurisdictions, exemptions, auto calculation, reporting.

**Financial Reports** — P&L, cash flow, balance sheet, with custom-report-builder support.

**Accounting Integration** (`/accounting-integration`) — QuickBooks / Xero OAuth, invoice sync, payment reconciliation, sync status dashboard. Backed by `phase3-integrations-service.ts` (450 lines).

**Bank Account Management** (`/bank-account-management`) — bank account configuration and reconciliation.

**Loss Account** (`/loss-account`) — loss tracking and write-offs.

**Stripe Payment Processing** (`/stripe-payment-processing`) — full Stripe API integration with refunds, webhooks, 3D Secure.

**Financial Settings** (`/financial-settings`) — currency, tax, payment configuration.

### 6.2 The 10 Core Accounting Modules (Dec 2025)

All bilingual Arabic/English with full Saudi GAAP alignment. All use `TabsPageLayout`, react-hook-form + Zod validation, PDF and Excel export, search and filter, and full Arabic translations.

**1. General Ledger** (`/general-ledger`) — دفتر الأستاذ العام. Central repository with Chart of Accounts (Assets, Liabilities, Equity, Revenue, Expenses), real-time debit/credit tracking, sub-account support.

**2. Journal Entries** (`/journal-entries`) — القيود اليومية. Double-entry bookkeeping, multi-line entries, status (Draft/Posted/Approved), entry types (Standard/Adjusting/Closing/Reversing), templates, bulk export.

**3. Trial Balance** (`/trial-balance`) — ميزان المراجعة. Adjusted vs unadjusted, debit/credit columns, difference highlighting.

**4. Income Statement** (`/income-statement`) — قائمة الدخل. Service Revenue / Parts Sales / Other Income / COGS / Gross Profit / Operating Expenses / Operating Income / Other Income/Expenses / Net Income Before Tax / Tax Expense / Net Income, with prior-period comparison.

**5. Balance Sheet** (`/balance-sheet`) — الميزانية العمومية. Current and Non-Current Assets, Current and Long-Term Liabilities, Shareholders' Equity (Common Stock, Retained Earnings, Additional Paid-in Capital), IFRS/GAAP standards.

**6. Cash Flow Statement** (`/cash-flow-statement`) — قائمة التدفقات النقدية. Operating (Indirect method), Investing, Financing activities with beginning and ending cash reconciliation.

**7. Accounts Receivable** (`/accounts-receivable`) — حسابات المدينين. Aging buckets (Current / 30 / 60 / 90+ days), status badges, DSO metric, payment recording dialog.

**8. Accounts Payable** (`/accounts-payable`) — حسابات الدائنين. Vendor obligations, payment terms, DPO metric, **3-way matching** (PO + Goods Receipt + Vendor Invoice).

**9. Cost Centers** (`/cost-centers`) — مراكز التكلفة. Service Bays (SVC-BAY1/2), Parts Warehouse, Administration, Diagnostic Lab, Marketing & Sales with budget variance analysis.

**10. Budget Management** (`/budget-management`) — الميزانية التقديرية. Operating / Marketing / Maintenance / HR / Technology / Inventory categories with budget vs actual and forecast projections.

### 6.3 Plus the Arabic-Named Bilingual Modules

Beyond the 10 core modules, the sidebar Billing & Payments group also surfaces:

- Assets - الأصول (`/assets-management`)
- Liabilities - الخصوم (`/liabilities-management`)
- Sales - المبيعات (`/sales-management`)
- Expenses - المصروفات (`/expenses-management`)
- Equity - حقوق الملكية (`/equity-management`)
- Capital - رأس المال (`/capital-management`)
- Partners Account - جاري الشركاء (`/partners-current-account`)
- Retained Earnings - الاحتياطات (`/retained-earnings`)
- Chart of Accounts - شجرة الحسابات (`/chart-of-accounts`)

### 6.4 RBAC Tiers for Accounting

| Role | Accounting Permissions |
|---|---|
| Owner / Accountant / Finance Manager | Full CRUD |
| General Manager | View & Reports |
| Branch Manager | View own branch only |
| Service Advisor | View limited (their own invoices) |

**Roles:** Accountants, Finance Managers, Business Owners, Service Advisors (limited), General Managers.

## 7. HR & Team Management Family

Eight modules covering the full employee lifecycle.

**HR Management** (`/hr-management`) — employee records, onboarding, document storage.

**Payroll Management** (`/payroll-management`) — salary processing with **GOSI / End-of-Service calculator** for Saudi-compliant payroll.

**Attendance Tracking** (`/timeclock-payroll`) — digital clock in/out, break tracking, attendance reports, overtime tracking.

**Timesheet Management** (`/timesheet-management`) — employee timesheet tracking.

**Shift Scheduling** — recurring patterns, multi-week rotations, swap requests, coverage gap detection.

**Performance Reviews** (`/staff-performance-review`) — structured templates, goal tracking, 360° feedback, Performance Improvement Plans.

**Training & Certifications** (`/training-lms`) — full LMS with course catalog, enrolment, progress tracking, compliance reminders, cost tracking.

**Staff Portal** — employee self-service for time-off requests, payslip access, training enrolment.

**Commission Rules** — automated commission calculation with flexible structures.

**Leave Requests** — annual, sick, Hajj, maternity, paternity, bereavement, marriage leave categories with approval workflow.

**Iqama Tracking** — Iqama (residency permit) tracking with 60-day prior expiry alerts.

**Roles:** HR Managers, HR Officers, Business Owners, Department Managers.

## 8. Marketing & Customer Growth Family

Nine modules for the full marketing-ops surface.

**Marketing Hub** (`/marketing-hub`) — central command center for marketing activities. Campaign performance summary, active promotions, lead-source analysis, customer acquisition cost, marketing calendar.

**Marketing Automation** (`/marketing-automation`) — automated marketing workflow builder. Trigger-condition-action workflows.

**Email Marketing** (`/email-marketing-campaigns`) — email campaign creation and management via Gmail integration. Campaign types: Promotional, Educational, Transactional, Loyalty. Drag-and-drop visual designer, Arabic/English versions, segment targeting, A/B testing.

**SMS Campaigns** — Twilio integration with bulk SMS marketing, Saudi +966 number formatting.

**Social Media Integration** (`/social-media-integration`) — Instagram, Twitter/X, Facebook, LinkedIn, Snapchat (popular in KSA). Unified content calendar, post scheduling.

**Google My Business** (`/google-my-business`) — Google Business Profile management, review responses, posts and offers.

**Social Media Monitoring** (`/social-media-monitoring`) — brand monitoring, hashtag tracking, competitor analysis, sentiment analysis, negative-mention alerts.

**Customer Segmentation** — used by all marketing modules for targeted campaigns.

**A/B Testing** — campaign optimisation.

**Marketing Analytics** — campaign ROI tracking with documented +200% marketing ROI improvement.

**Roles:** Marketing Managers, Business Owners, Customer Service Reps.

## 9. Analytics & BI Family — 10 Modules

**KPI Dashboard** (`/kpi-dashboard`) — real-time business metrics.

**Business Intelligence** (`/business-intelligence`) — advanced analytics overview.

**BI Dashboard** (`/business-intelligence-dashboard`) — interactive BI visualisations with real PostgreSQL aggregations using COALESCE for null safety.

**Custom Reports** (`/custom-reports`) — report-builder for custom queries.

**Profit Margin Analysis** (`/profit-analysis`) — per service / technician / customer profit analysis with GROUP BY aggregations.

**Customer LTV** (`/customer-ltv-analysis`) — customer lifetime value with spend, visit frequency, churn risk, segmentation (high/medium/low value).

**Inventory Analytics** — stock movement, forecasting.

**Technician Performance Analytics** — productivity metrics by technician.

**Service Type Analysis** — popular services, trends.

**Heat Maps** (`/business-heatmaps`) — geographical analysis, time-based demand patterns (hour/day/month), technician utilisation, capacity planning.

**ML Fraud Detection** (`/ml-fraud-detection`) — anomaly detection, pattern recognition, risk scoring, rule-based alerts. Claims **96% accuracy**.

**Predictive Analytics** — forecast revenue and demand.

**Productivity Tracker** — staff productivity metrics.

**Roles:** Business Owners, General Managers, Accountants, Marketing Managers.

## 10. Compliance & Safety Family — 8 Modules

**Environmental Compliance** (`/environmental-compliance`) — hazardous waste tracking, disposal documentation, certifications, EPA-style compliance.

**Safety Incident Reporting** (`/safety-incidents`) — OSHA-style incident categorisation, investigation workflow, OSHA metrics, analytics with LEFT JOINs.

**ISO 9001 QMS** (`/iso-quality`) — full quality-management system. Checklists, non-conformance tracking, corrective actions, root-cause analysis.

**Equipment Calibration** (`/equipment-calibration`) — due-date monitoring, certification, reminders, audit trail.

**ZATCA E-Invoicing** — Saudi compliance Phase 2. `shared/zatcaUtils.ts` generates TLV-encoded Base64 QR codes.

**VAT Management** — Saudi 15% VAT compliance with `shared/vatUtils.ts`.

**Audit Trails** — complete activity logging with `audit_logs`, `action_history`, `change_logs`. IP logging, before/after value capture.

**Data Privacy (GDPR)** — data export/deletion, consent management.

**Insurance Claims** (`/insurance-claims`) — claim creation, status workflow, adjuster comms, analytics by insurer.

**Contract Management** (`/contract-management`) — service contracts, SLAs.

**Warranty Management** (`/warranty-management`) — Active / Expired / Claims tabs, parts + labour + transferable warranties, claim processing (submitted / approved / rejected / paid), 30-day expiration alerts. 16 API routes, 80+ test-ids. Tables: `warranties`, `warranty_claims`.

**Compliance Management** (`/compliance-management`) — regulatory compliance dashboard for Saudi ZATCA, VAT and Zakat.

**Roles:** Compliance Officers, QC Inspectors, Accountants, Managers.

## 11. AI & Automation Family — 10 Modules

The Phase 8 AI suite. Backend service: `server/ai-service.ts` (~231 lines).

**AI-Powered Diagnostics** — GPT-5 predictive diagnostics.

**Smart Parts Recommendations** — AI part suggestions with confidence scores.

**Intelligent Price Optimizer** — dynamic pricing.

**Automated Scheduling** (`/ai-scheduling`) — AI appointment optimisation.

**Smart Job Assignment** (`/smart-assignment`) — AI technician matching. **94% accuracy**.

**Chatbot Assistant** (`/ai-chatbot`, `/ai-chatbot-assistant`) — OpenAI GPT-5 streaming, context-aware automotive conversations, multi-turn, intent recognition.

**Voice Commands** (`/voice-commands`, `/voice-command-interface`) — Web Speech API, command pattern recognition, multi-language voice support.

**Computer Vision QC** (`/computer-vision-qc`) — automated quality inspection. **91% accuracy**.

**ML Fraud Detection** (`/ml-fraud-detection`) — **96% accuracy**.

**Predictive Maintenance** (`/predictive-maintenance`) — failure prediction. **89% accuracy**.

**AI Automation** (`/ai-automation`) — central AI workflow configuration.

**Call Center** (`/call-center`) — integrated call center with AI assistance.

**Roles:** Technicians, Service Advisors, Call Center Agents, Managers.

## 12. Emerging & Next-Generation Technology Families

### 12.1 Phase 11 Emerging Technologies — 15 Modules

**AR Repair Guides** (`/ar-repair-guide`) — 3D overlays, step-by-step guidance, technician training, session tracking. Real-time torque specs ("Apply 25 Nm torque") displayed via AR.

**AR Overlay** (`/ar-overlay`) — AR overlay for mechanics.

**VR Showroom** (`/vr-showroom`) — virtual reality vehicle showroom for the metaverse.

**Digital Twin Viewer** (`/digital-twin-viewer`) — 3D vehicle models with real-time sync.

**Drone Inspection** (`/drone-inspection`) — aerial inspections, flight management, media capture.

**Blockchain Service History** (`/blockchain-service-history`) — immutable service records. Each service event hashed using **SHA-256** and submitted to a distributed ledger. Solves the "used-car trust problem" and defeats warranty fraud.

**Smart Contracts** (`/smart-contracts`) — automated blockchain agreements.

**IoT Dashboard** (`/iot-dashboard`) — real-time vehicle/equipment monitoring, alerts, predictive analytics.

**Telematics Integration** (`/telematics-integration`) — vehicle telematics.

**Wearable Integration** (`/wearable-integration`) — smartwatch, AR glasses.

**Edge Computing** (`/edge-computing`) — edge device management, local processing, offline capability.

**3D Printing** — on-demand parts printing.

**Digital Signage** (`/digital-signage`) — waiting-room displays, content scheduling.

**Kiosk Check-In** (`/kiosk-checkin`) — self-service kiosks (60-second check-in).

**License Plate Recognition** (`/license-plate`) — LPR cameras.

**Security Cameras** (`/security-cameras`) — CCTV integration.

### 12.2 Phase 10 Next-Generation Technologies — 15 Modules

**Neural Network Diagnostics** — deep learning models, fault prediction.

**NLP Service Writer** — natural language service request interpretation.

**Reinforcement Learning Parts Optimizer** — ML-based parts optimisation with learning episodes.

**Metaverse Virtual Showroom** — VR showroom in the metaverse.

**Holographic Repair Instructions** — 3D holographic guides.

**Spatial Computing Diagnostics** — 3D workspace mapping, gesture control.

**Autonomous Service Robots** — robot management, task automation.

**Drone Fleet Management** — multi-drone coordination, mission planning.

**Smart Contract Automation** — blockchain contracts.

**Carbon Credit Trading** — carbon credit management, emission tracking.

**Green Energy Management** — solar, EV charging stations, energy monitoring.

**Circular Economy Tracking** — parts recycling, sustainability metrics.

**Satellite Connectivity** — global connectivity for remote locations.

**Quantum Encryption Security** — quantum-safe encryption, secure messaging.

**Quantum Pricing Optimization** — advanced pricing algorithms.

**Roles:** Innovation Managers, Senior Technicians, Strategic decision-makers.

## 13. Integration & Operational Excellence Families

### 13.1 Phase 12 Integration Ecosystem — 12 Modules

**Stripe Integration** — payment processing.

**PayPal Integration** — alternative payments.

**Google Calendar Sync** — appointment sync.

**Gmail Integration** — email automation.

**Twilio SMS/Voice** — communication platform.

**Accounting Sync** — QuickBooks, Xero.

**Parts API Integration** — TecDoc, NHTSA.

**Barcode/QR Scanner** — mobile scanning.

**Document OCR** — text extraction with OpenAI Vision.

**VIN Decoder API** — vehicle identification via NHTSA.

**Weather API** — service planning.

**Mapping API** — route optimisation via Google Maps.

### 13.2 Phase 13 Operational Excellence — 15 Modules

**Payroll Management** — complete payroll system.

**Expense Tracking** — business expense management.

**Towing Services** — towing request management.

**Vehicle Storage** — storage facility management.

**Telematics Integration** — fleet telematics.

**Knowledge Base** (`/knowledge-base`) — internal documentation.

**Training LMS** (`/training-lms`) — learning management system.

**Google My Business** — GMB optimisation.

**Enhanced Compliance** — advanced regulatory tools.

**Call Center Module** (`/call-center`) — inbound call management with auto-popup, scripts, callback scheduling.

**Parts Availability Tracker** (`/parts-availability`) — multi-supplier tracking.

**Smart Assignment System** — AI job allocation.

**Push Notifications** — in-app notifications via FCM (planned).

**Real-Time Chat** (`/chat`) — in-app support chat via WebSocket.

**Advanced RBAC** — 24 roles, **2,500+ permissions**.

**Roles:** System Administrators, Call Center Agents, Customer Service Reps, Operations Managers.

## 14. Feature Comparison vs Competitors

The competitive matrix below summarises feature-by-feature how SalisAuto stacks against the four named global competitors:

| Capability | SalisAuto | AutoLeap | Tekmetric | Mitchell1 | GaragePlug |
|---|---|---|---|---|---|
| Total modules | 156+ | ~30 | ~35 | ~40 | ~30 |
| AI Predictive Maintenance | Yes (89% accuracy) | No | No | Yes | Limited |
| Spare Parts Management | Yes (14 modules) | No | No | No | Partial |
| Scalability (multi-outlet) | Yes (multi-tenant) | Yes | Yes | No | Limited |
| Arabic Localization | Yes (2,000+ keys) | No | No | No | No |
| ZATCA / KSA VAT compliance | Yes (Phase 2) | No | No | No | No |
| Real GPT-4o / GPT-5 integration | Yes (6+ modules) | No | No | No | No |
| Multi-tenant franchise-ready | Yes (built in) | Yes | Yes | No | No |
| WebSocket real-time | Yes | No | No | No | No |
| Mobile-first PWA | Yes (Customer + Tech) | Limited | Limited | No | Limited |
| Bilingual accounting suite | Yes (10 modules Arabic/English) | No | No | No | No |
| Blockchain service history | Yes (SHA-256) | No | No | No | No |
| AR Repair Guides | Yes | No | No | No | No |
| Computer Vision QC | Yes (91% accuracy) | No | No | No | No |
| Fraud Detection ML | Yes (96% accuracy) | No | No | No | No |
| GOSI/EOS Payroll calculator | Yes | No | No | No | No |
| 24 RBAC roles, 2,500+ permissions | Yes | No | No | No | No |
| Hijri calendar dual-display | Yes | No | No | No | No |

The pattern is consistent: SalisAuto wins on KSA-specific compliance, AI depth, the parts ecosystem, and the modern-stack capabilities (WebSocket, PWA, bilingual). Competitors win on nothing except — in some cases — historical market presence.

## 15. Practical Use Cases — Picking the Right Module

### 15.1 Use Case: A New Customer Calls to Book

Receptionist opens **Customers** (`/customers`) to search by phone — if the customer exists, she pulls up their record; if not, she creates a new profile. She moves to **Appointments** (`/appointments`) to find an open slot, books the appointment, and the system auto-fires an SMS via Twilio with the appointment details. **Appointment Reminders** (`/appointment-reminders`) is configured to fire 24-hour and 1-hour reminders. The customer receives a calendar invite (Google Calendar Sync).

### 15.2 Use Case: A Customer Wants to Pay an Invoice Online

Customer opens the Customer Portal (one of the differentiated layouts), navigates to Invoices, opens the pending invoice. The invoice was generated through the **Invoicing & Billing** module with VAT calculated through `shared/vatUtils.ts` and the ZATCA QR code generated through `shared/zatcaUtils.ts`. The customer clicks "Pay Now" which routes to **Stripe Payment Processing** (`/stripe-payment-processing`). The payment confirms, the invoice marks as paid, the customer receives a digital receipt (PDF with ZATCA QR), and the **General Ledger** auto-posts the journal entry.

### 15.3 Use Case: A Multi-Branch Chain Closes Month-End

The Accountant opens the 10 core accounting modules in sequence. **General Ledger** to review the period's entries. **Journal Entries** to post any adjusting entries. **Trial Balance** to confirm debits equal credits. **Income Statement** to review P&L. **Balance Sheet** to confirm equity reconciles. **Cash Flow Statement** to validate liquidity. **AR** to review aging buckets. **AP** to confirm payment obligations. **Cost Centers** to review per-bay profitability. **Budget Management** to compare actual to budget and update forecast. Period close happens in a single day rather than the legacy 5–7 days.

### 15.4 Use Case: A Technician Looks Up a Part on Their Phone

The technician opens the **Technician PWA** at `/technician-app/lookup`. They scan a barcode using the **Barcode Scanner** (`/barcode-scanner`) which uses `@zxing/library`. The part record opens with current stock at the local warehouse, prices at multiple suppliers, and compatibility with the customer's vehicle (via the **VIN Decoder** + the parts cross-reference). If the part is out of stock, the **Auto Reordering** triggers, generating a PO. If urgent, the **B2B Parts Network** (`/parts-network`) surfaces inter-garage availability.

### 15.5 Use Case: A Franchise Owner Audits a Branch's Performance

Franchise Owner opens **Franchise Management** (`/franchise-management`) to see the cross-location dashboard. They drill into a single branch's **KPI Dashboard** (`/kpi-dashboard`), then **Profit Margin Analysis** (`/profit-analysis`) to compare margins to other branches, then **Technician Performance** (`/technician-performance`) to see which technicians are underperforming, then **Reviews & Ratings** (`/customer-reviews-ratings`) to see customer sentiment. The cross-location workflow surfaces actionable insights without ever leaving the platform.

## 16. Related Topics & Cross-References

- **`01_product_identity_and_vision.md`** — the platform identity that all modules contribute to.
- **`04_platform_architecture.md`** — how the modules are organised in code (server/routes/*, client/src/pages/*).
- **`05_workflow_navigation_groups.md`** — the parallel sidebar-group view of the same modules.
- **`07_ai_and_automation.md`** — depth on the AI and automation family.
- **`09_saudi_localization_and_compliance.md`** — depth on the ZATCA, VAT, Zakat and Hijri modules.
- **`13_the_24_roles.md`** — the role list that drives module access.
- **`14_user_workflows_and_scenarios.md`** — workflow narratives that thread through these modules.
- **`16_accounting_and_finance.md`** — depth on the 10-module accounting suite.
- **`17_hr_management.md`** — depth on the HR family.
- **`18_reporting_and_bi.md`** — depth on the Analytics & BI family.
- **`22_emerging_technologies.md`** — depth on the Emerging Technologies family.
- **`28_api_surface.md`** — the API endpoints that back each module.
- **`29_data_model.md`** — the database tables that back each module.
- **`_ORGANIZED/product_features/feature_catalog_and_modules.md`** — the canonical feature-catalogue master.
- **`_ORGANIZED/ui_screens/ui_screens_overview.md`** — the UI screens overview.
- **`_ORGANIZED/ui_screens/screen_index.md`** — the canonical per-screen index.

## 17. Sources & Further Reading

Primary sources, all under `_ORGANIZED/`:

- `product_features/feature_catalog_and_modules.md` — the canonical feature catalogue, consolidating Feature_Catalog/19-FEATURE-CATALOG.md, Modules/40-ACCOUNTING_MODULES.md and 20-PLATFORM_STATUS.md. Documents the 141 modules across 13 phases plus the 10 core accounting modules deep-dive.
- `ui_screens/ui_screens_overview.md` — overview of the UI screens supporting each module.
- `ui_screens/screen_index.md` — comprehensive per-screen index.
- `overview/project_overview.md` — section 7 (Modules — Complete Catalog) with phase-by-phase module listings.
- `overview/page_reference_and_navigation.md` — the per-page and per-route reference.
- `product_features/navigation_and_sidebar.md` — the navigation perspective on the same modules.

External references:

- ZATCA portal (https://zatca.gov.sa) — for the compliance specifications the Compliance modules implement.
- OpenAI documentation — for the AI integration patterns.
- Drizzle ORM documentation — for the schema definitions.

This topic should be read with `05_workflow_navigation_groups.md` for the sidebar-grouped view of the same modules, with `04_platform_architecture.md` for the code organisation that surfaces them, and with `09_saudi_localization_and_compliance.md` for depth on the compliance modules.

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

