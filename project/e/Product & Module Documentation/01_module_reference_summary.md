# Module Reference Summary

| | |
|---|---|
| **Audience** | Product managers, solution engineers, technical writers, implementation consultants, sales engineers |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | [02_navigation_groups.md](02_navigation_groups.md) · [03_module_documentation_template.md](03_module_documentation_template.md) · `PROJECT/2/product-overview.md` · `PROJECT/2/feature-highlights.md` |

## Summary

SALIS AUTO ships 156+ feature modules across 235 UI pages, backed by a schema of 407 database tables and more than 1,000 API endpoints, with 24 professional roles and 18 workflow-based navigation groups. This summary groups the modules by family and implementation phase so that anyone can locate a capability, name its route, and know which deeper document to open. Counts below come from the module catalogue and its latest engineering audit; where sources differ, the more recent figure is used and the older one noted.

## 1. Scale reference

| Measure | Value | Note |
|---|---|---|
| Modules | 156+ | Earlier catalogue listed 141 across 13 phases |
| UI pages | 235 | Earlier audit: 174 |
| Database tables | 407 (schema) | Earlier: 290+ / 320+ |
| API endpoints | 1,000+ documented | Legacy monolith ~1,100; modular catalogue ~483 across ~110 route files |
| Roles | 24 professional roles; RBAC with 2,500+ permissions | Six operational role badges shown to end users |
| Navigation groups | 18 | Expanded from 11 on 2025-10-17 |
| UI languages | 7 | English, Arabic (RTL primary), French, Spanish, German, Chinese, Hindi |
| Core accounting modules | 10, bilingual, Saudi GAAP aligned | Released December 2025 |

## 2. Phases at a glance

| Phase | Name | Modules |
|---|---|---|
| 1 | Core Foundation | 12: user and role management, garage and branch, customer profiles, vehicles, job cards, appointments and calendar, service templates, spare parts, inventory control, invoicing and billing, payment processing, basic reporting |
| 2 | Operations Excellence | 10: inspections, tasks, technician profiles, work order tracking, service history, customer comms, estimates and quotes, service reminders, warranty, quality control |
| 3 | Financial Management | 19 plus the 10 core accounting modules |
| 4 | Customer Experience | 11 |
| 5 | Team Management | 8 |
| 6 | Analytics and Intelligence | 10 |
| 7 | Franchise and Enterprise | 12 |
| 8 | Advanced Automation (AI) | 10 |
| 9 | Compliance and Safety | 8 |
| 10 | Marketing and Growth | 9 |
| 11 | Emerging Tech | 15 |
| 12 | Integration Ecosystem | 12 |
| 13 | Operational Excellence | 15 (including 24-role RBAC) |

## 3. Module families

### Customer and vehicle

Customer Profiles (CRM with history), Customer Portal, Loyalty (Bronze, Silver, Gold, with Platinum on the CX side), Referrals, Reviews and Ratings, Customer Feedback (NPS), Live Service Tracking, Video Consultations, Digital Signatures, Customer LTV, segmentation. Vehicle Management, Vehicle History, VIN Decoder (NHTSA), Fleet Management and Fleet Tracking (GPS), Loaner Vehicles, Inspections, Checklist, Digital Walkaround, License Plate Recognition, Vehicle Storage, Tire Management, Towing, Telematics.

### Service and job execution

Job Cards, Tasks, Service Templates, Workshop Calendar (drag-and-drop), AI Scheduling, Smart Job Assignment, Estimates and Video Estimates, Smart Parts Recommendations, AI Parts Recommender, Intelligent Price Optimizer, Technician Portal and Management, Technician Leaderboards and Performance, Service Bay Monitor (WebSocket real-time). Diagnostics: OBD, Smart Damage Assessment (computer vision), Vehicle Health Monitoring, Predictive Maintenance, Predictive Diagnostics, Document OCR.

### Parts and inventory (14 modules)

Inventory Management, Spare Parts Catalog, Tools, Auto-Reordering, Smart Inventory Forecasting, Suppliers, Vendor/Supplier Portal, Purchase Agent Portal, Purchase Orders, Parts Marketplace, Parts Supply Network, B2B Parts Network, Barcode/QR Scanner, Internal Warehouse.

### Finance and accounting (29+ modules)

Invoicing and Billing, Payment Processing (Stripe, PayPal, Mada, Apple Pay, Google Pay), Recurring Invoices, Payment Plans, Refunds and Credits, Expense Tracking, Commission Tracking, Tax Management, Financial Reports, Accounting Integration (QuickBooks, Xero, Sage, FreshBooks), Bank Accounts, Loss Account. The 10 core accounting modules: General Ledger, Journal Entries, Trial Balance, Income Statement, Balance Sheet, Cash Flow Statement, Accounts Receivable, Accounts Payable, Cost Centers, Budget. Accounting RBAC: Owner, Accountant, Finance Manager full CRUD; General Manager view and reports; Branch Manager own branch; Service Advisor limited view.

### HR and team

HR Management, Payroll (GOSI and end-of-service calculator), Attendance (Time Clock and Timesheets), Shift Scheduling, Performance Reviews, Training and Certifications (LMS), Staff Portal, Commission Rules, Productivity Tracker, Leave Requests (annual, sick, Hajj, maternity, paternity, bereavement, marriage), Iqama tracking with 60-day alerts.

### Marketing and growth (9 modules)

Marketing Hub, Marketing Automation, Email Marketing, SMS Campaigns, Social Media Integration, Google My Business, Social Monitoring, Customer Segmentation, A/B Testing, Marketing Analytics.

### Analytics and BI (10 modules)

KPI Dashboard, Business Intelligence, BI Dashboard, Custom Reports, Profit Margin Analysis, Customer LTV, Inventory Analytics, Technician Performance, Service Type Analysis, Heat Maps, Predictive Analytics, ML Fraud Detection.

### Compliance and safety (8 modules)

Environmental Compliance, Safety Incident Reporting, ISO 9001 QMS, Equipment Calibration, ZATCA E-Invoicing, VAT Management (15%), Audit Trails, Data Privacy, Insurance Claims, Contract Management, Warranty Management.

### AI and emerging tech

Phase 8 AI: AI Diagnostics, Smart Parts, Price Optimizer, Automated Scheduling, Smart Assignment, Chatbot Assistant, Voice Commands, Computer Vision QC, ML Fraud Detection, Predictive Maintenance. Phase 11: AR Repair Guides, VR Showroom, Digital Twin, Drone Inspections, Blockchain Service History (SHA-256), Smart Contracts, IoT Dashboard, Telematics, Wearables, Edge Computing, 3D Printing, Digital Signage, Kiosk Check-In, LPR, Security Cameras.

### Integration and operations

Phase 12: Stripe, PayPal, Google Calendar, Gmail, Twilio SMS/Voice, Accounting Sync, Parts API (TecDoc/NHTSA), Barcode/QR, Document OCR, VIN Decoder API, Weather API, Mapping API. Phase 13: Payroll, Expense Tracking, Towing, Vehicle Storage, Telematics, Knowledge Base, Training LMS, Google My Business, Enhanced Compliance, Call Center, Parts Availability, Smart Assignment, Push Notifications, Real-Time Chat, Advanced RBAC.

## 4. Where sample data still shows

Several screens ship with representative sample figures until connected to live accounts: Profit Analysis, Customer LTV Analysis, Business Heat Maps, the BI Dashboard, Marketing Hub, Email and Social, and the technician Pay, Leave, Field, Extra, and Loan tabs. Reports and Advanced Reports carry real numbers. Document this state in every module page (see the template).

## 5. Accuracy claims to quote carefully

The catalogue quotes model accuracies (Smart Job Assignment 94%, Predictive Maintenance 89%, Computer Vision QC 91%, ML Fraud Detection 96%). Treat these as catalogue statements; module pages should cite the evaluation source or mark `[to confirm]`.

## Open items

- Reconcile the module count (141 vs 156+), page count (174 vs 235), and table count (290+ vs 320+ vs 407) into one published figure per release.
- Confirm which Phase 10 "next-generation" modules are shipped versus roadmap.
