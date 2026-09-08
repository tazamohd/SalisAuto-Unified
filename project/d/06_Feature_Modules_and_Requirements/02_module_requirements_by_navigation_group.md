# Module Requirements by Navigation Group

| | |
|---|---|
| **Audience** | Product managers, engineers, QA, trainers, sales engineers |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | [01_product_requirements_summary.md](01_product_requirements_summary.md) · [03_user_stories_by_role.md](03_user_stories_by_role.md) · [../05_Product_Architecture_and_Design/02_design_system_and_ux.md](../05_Product_Architecture_and_Design/02_design_system_and_ux.md) · [../07_Quality_Assurance_and_Testing/02_test_cases_by_module.md](../07_Quality_Assurance_and_Testing/02_test_cases_by_module.md) |

## Summary

The sidebar organises 156+ modules (121 unique routes) into 18 workflow-ordered groups that follow the garage's operational sequence. This document lists each group, its modules, primary users, and the core requirement each module must satisfy. It is the map QA, trainers, and sales engineers use to locate any feature.

## Navigation model

- 18 groups, expanded by default, collapsible, role-filtered, resizable (200 to 400 px, default 280 px).
- Order: Dashboard → Intake → Vehicle → Inspection → Diagnostics → Planning → Parts → Execution → Quality → Billing → Analytics → CX → HR → Compliance → Enterprise → Emerging → AI → Settings.
- Role visibility examples: Technician sees Dashboard, Service Execution, Parts; Purchase Agent sees Dashboard, Parts, Billing; HR Manager sees Dashboard, Team and HR, Billing; Accountant sees Dashboard, Billing, Analytics; Service Advisor sees Dashboard, Intake, Vehicle, Planning, Billing.
- Plan gating: Emerging Technologies requires the mid tier; Enterprise and Franchise requires the top tier.

## Groups 1 to 6: intake to planning

| Group | Modules | Primary users | Core requirement |
|---|---|---|---|
| 1 Dashboard and Overview | Dashboard, KPI Dashboard, Service Bay Monitor (real-time), Auto Reordering, Loyalty Program | Everyone | Role-personalised start-of-day view; live bay occupancy via WebSocket |
| 2 Customer Intake and Appointments | Customers, Appointments, Calendar, Appointment Reminders, Kiosk Check-In | Receptionists, Service Advisors, Managers | Booking with bay capacity, reminders via SMS, WhatsApp, email; kiosk lookup by plate or QR |
| 3 Vehicle Management | Vehicles, Vehicle History, VIN Decoder, Fleet Management, Fleet Tracking, Loaner Vehicles | Advisors, Technicians, Fleet Managers | Registry with Saudi plate and VIN validation; NHTSA decode; GPS fleet view |
| 4 Inspection and Check-In | Vehicle Inspections, Checklist, Digital Walkaround (photo and video), Security Cameras, Plate Recognition | Receptionists, Advisors, Technicians | Multi-section checklist with photo grid; EXIF-stripped media |
| 5 Diagnostics and Assessment | Diagnostics and OBD, Smart Damage Assessment (AI), Vehicle Health Monitoring, Predictive Maintenance, Predictive Diagnostics, Document OCR | Technicians, Diagnosticians | Fault-code capture; AI damage panel and severity estimate with PDF report |
| 6 Service Planning and Scheduling | Job Cards, Tasks, Service Templates, Workshop Calendar (drag-and-drop), AI Scheduling, Smart Assignment, Estimates, Video Estimates, Smart Parts, AI Parts Recommender, Price Optimizer | Service Managers, Advisors, Foremen | Lifecycle state machine; estimate builder with 15% VAT and approval routing above SAR 5,000; smart assignment by skills, workload, performance |

## Groups 7 to 11: parts to analytics

| Group | Modules | Primary users | Core requirement |
|---|---|---|---|
| 7 Parts and Inventory (14) | Inventory, Spare Parts, Tools, Auto Reordering, Smart Forecasting, Suppliers, Vendor Portal, Purchase Agent Portal, Purchase Orders, Parts Marketplace, Parts Network, B2B Parts Network, Barcode Scanner, Internal Warehouse | Parts Managers, Purchasers, Technicians | Reorder points and demand forecasting with seasonality; PO approval chain; barcode and QR scanning |
| 8 Service Execution and Operations | Technician Portal, Technician Management, Leaderboards, Performance, Towing, Roadside, Vehicle Storage, Tire Management, Route Optimizer, Task Management | Technicians, Service Managers | Clock in and out per job, parts requests, photo documentation, gamification |
| 9 Quality and Delivery | Contract Management, Warranty Management, Equipment Calibration, ISO 9001 QMS, Knowledge Base | QC Inspectors, Managers | Independent QC with separation of duties; warranty and calibration records |
| 10 Billing and Payments (~30 routes) | Invoices, Financial Settings, Refunds, Accounting Sync, Expense Tracking, Payroll, Payment Processing, Bank Accounts, Loss Account, plus the bilingual accounting suite | Accountants, Owners, Advisors | ZATCA-compliant invoices with QR; Stripe, PayPal, Mada, Apple Pay, Google Pay; ten core accounting modules |
| 11 Analytics and BI | Reports, Custom Reports, Business Intelligence, BI Dashboard and related | Owners, Managers, Accountants | Custom report builder, scheduled exports, KPI dashboards |

The ten core accounting modules (December 2025 release) are General Ledger, Journal Entries, Trial Balance, Income Statement, Balance Sheet, Cash Flow Statement, Accounts Receivable, Accounts Payable, Cost Centers, and Budget Management, each bilingual with RTL and PDF and Excel export. Accounting access: Owner, Accountant, and Finance Manager full CRUD; General Manager view and reports; Branch Manager own branch; Service Advisor limited view.

## Groups 12 to 18: customer experience to settings

| Group | Modules | Primary users | Core requirement |
|---|---|---|---|
| 12 Customer Experience and Growth (19) | Marketing Hub, Marketing Automation, Email Marketing, Loyalty, Referral, Reviews, Feedback, Live Tracking, Video Calls, Social Media, Google My Business, Chat, AI Chatbot, AI Assistant, AI Service Advisor, Voice Commands, Sales Guide | Marketing, Advisors, Managers | Four-tier loyalty; sentiment-routed feedback; bilingual campaigns |
| 13 Team and HR | HR Management, Time and Payroll, Timesheets, Performance Review, Training and Certifications | HR Managers | Saudi labour-law leave types, GOSI, Iqama alerts at 60 days, end-of-service gratuity, payroll tied to time clock |
| 14 Compliance and Safety | Environmental, Safety Incidents, Insurance Claims, Compliance Management (ZATCA, VAT, Zakat) | Compliance Officers | Quarterly VAT returns, annual Zakat, GOSI by the 10th; incident reporting |
| 15 Enterprise and Franchise | Franchise Management, OEM Software, Globalization, Telematics, Blockchain History, Smart Contracts | Head office, Enterprise | Multi-tenant franchise hierarchy, multi-currency, SHA-256 hashed service records |
| 16 Emerging Technologies | AR Repair Guide, AR Overlay, VR Showroom, Drone Inspection, Wearables, Digital Twin, Vision QC, IoT Dashboard, Edge Computing, NextGen Tech, Energy Monitoring | Pilots, Premium tenants | Working UI surfaces integrated with job cards, inventory, and QC |
| 17 AI and Automation Hub | AI Automation, Call Center, Parts Availability | Managers, Agents | Per-feature toggles, accuracy and usage metrics, training-data quality |
| 18 System and Settings | Settings, Security, Data Backup, Dashboard Widgets, Profile, Notifications, Document Management, Import and Export, Integrations, Digital Signage | Admins | Tenant configuration, 2FA, backups, integrations, feature flags |

## Module phases (engineering view)

The catalogue also groups modules into implementation phases: Core Foundation (12), Operations Excellence (10), Financial Management (19 plus 10 accounting), Customer Experience (11), Team Management (8), Analytics and Intelligence (10), Franchise and Enterprise (12), Advanced Automation and AI (10), Compliance and Safety (8), Marketing and Growth (9), Emerging Tech (15), Integration Ecosystem (12), and Operational Excellence (15, including the RBAC engine). The latest audit counts 156+ modules across 14 phases.

## Cross-cutting requirements for every module

1. Bilingual Arabic and English labels with RTL layout; Arabic reviewed by a native speaker.
2. Tenant scoping by `garageId` at every layer; branch scoping where applicable.
3. Audit-log entry on every create, update, delete, export, and print.
4. Zod validation on every request body; server-owned fields stripped from client input.
5. `data-testid` on every interactive element.
6. Telemetry events defined before release; a kill criterion recorded.
7. WCAG 2.1 AA conformance and 44 px touch targets on mobile.

## Open items

- Some modules appear in two groups (for example Auto Reordering in groups 1 and 7); confirm the canonical home for each `[to confirm]`.
- Exact module count per group in the current build `[to confirm]` against the navigation configuration.
