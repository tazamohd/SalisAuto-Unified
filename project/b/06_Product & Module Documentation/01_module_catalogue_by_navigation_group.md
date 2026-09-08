# Module Catalogue by Navigation Group

| | |
|---|---|
| **Audience** | Product managers, sales engineers, RFP responders, implementation consultants, trainers |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | `02_core_operations_modules.md`, `03_finance_and_hr_modules.md`, `04_ai_cx_and_emerging_modules.md`, `../02_User Docs/01_getting_started_guide.md` |

## Summary

SALIS AUTO's 156+ modules are reached through 18 collapsible sidebar groups ordered by the workshop workflow, covering 121 unique routes. This catalogue lists every group with its modules and routes so that a buyer's feature checklist, a trainer's curriculum, or a consultant's configuration plan can be built from one page. A second view groups the same modules into the 13 delivery-phase families used in RFP responses.

## The 18 groups

**1. Dashboard & Overview.** Dashboard (`/dashboard`), KPI Dashboard, Service Bay Monitor (real-time WebSocket occupancy), Auto Reordering, Loyalty Program. Everyone; start of day.

**2. Customer Intake & Appointments.** Customers, Appointments, Calendar, Appointment Reminders, Kiosk Check-In. Receptionists, service advisors, managers.

**3. Vehicle Management.** Vehicles, Vehicle History, VIN Decoder, Fleet Management, Fleet Tracking, Loaner Vehicles. Advisors, technicians, fleet managers.

**4. Inspection & Check-In.** Vehicle Inspections, Vehicle Checklist, Digital Vehicle Walkaround (photo and video), Security Cameras, License Plate Recognition.

**5. Diagnostics & Assessment.** Diagnostics & OBD, Smart Damage Assessment (AI), Vehicle Health Monitoring, Predictive Maintenance, Predictive Diagnostics, Document OCR.

**6. Service Planning & Scheduling.** Job Cards, Tasks, Service Templates, Workshop Calendar (drag and drop), AI Scheduling, Smart Assignment, Estimates, Video Estimates, Smart Parts Recommendations, AI Parts Recommender, Intelligent Price Optimizer. Service managers, advisors, foremen.

**7. Parts & Inventory (14 modules).** Inventory Management, Spare Parts, Tools, Parts Auto Reorder, Smart Inventory Forecasting, Suppliers, Vendor/Supplier Portal, Purchase Agent Portal, Purchase Orders, Parts Marketplace, Parts Supply Network, B2B Parts Network, Barcode Scanner, Internal Warehouse.

**8. Service Execution & Operations.** Technician Portal, Technician Management, Technician Leaderboards, Technician Performance, Towing Services, Towing & Roadside Assistance, Vehicle Storage, Tire Management, Route Optimizer, Task Management.

**9. Quality & Delivery.** Contract Management, Warranty Management, Equipment Calibration, ISO 9001 QMS, Knowledge Base.

**10. Billing & Payments (about 30 routes).** Invoices, Financial Settings, Refunds, Accounting Sync, Expense Tracking, Payroll, Stripe Payment Processing, Bank Accounts, Loss Account, plus the bilingual accounting modules: Assets, Liabilities, Sales, Expenses, Equity, Capital, Partners Account, Retained Earnings, Chart of Accounts, General Ledger, Journal Entries, Trial Balance, Income Statement, Balance Sheet, Cash Flow, Accounts Receivable, Accounts Payable, Cost Centers, Budget Management.

**11. Analytics & Business Intelligence.** Reports, Custom Reports, Business Intelligence, BI Dashboard, Profit Analysis, Customer LTV, Heat Maps, ML Fraud Detection.

**12. Customer Experience & Growth (19 modules).** Marketing Hub, Marketing Automation, Email Marketing, Customer Loyalty, Referral Program, Reviews & Ratings, Customer Feedback, Live Tracking, Video Consultations, Social Media Integration and Monitoring, Google My Business, Chat, AI Chatbot, AI Assistant, AI Service Advisor, Voice Commands and Voice Interface, Sales Guide.

**13. Team & HR Management.** HR Management, Time & Payroll, Timesheet Management, Staff Performance Review, Training & Certifications (LMS).

**14. Compliance & Safety.** Environmental Compliance, Safety Incidents, Insurance Claims, Compliance Management (ZATCA, VAT, Zakat).

**15. Enterprise & Franchise.** Franchise Management, OEM Software Subscriptions, Globalization, Telematics Integration, Blockchain Service History, Smart Contracts. Requires the enterprise plan.

**16. Emerging Technologies.** AR Repair Guide, AR Overlay, VR Showroom, Drone Inspection, Wearable Devices, Digital Twin Viewer, Computer Vision QC, IoT Dashboard, Edge Computing, NextGen Technologies, Sustainable Energy Monitoring. Requires the pro plan or above.

**17. AI & Automation Hub.** AI Automation (toggles and accuracy metrics), Call Center, Parts Availability.

**18. System & Settings.** Settings, Security, Data Backup, Dashboard Widgets, Profile, Notifications, Document Management, Data Import/Export, Integrations, Digital Signage.

## Role visibility

| Role | Groups shown |
|---|---|
| Admin, Super Admin | All 18 |
| Technician | Dashboard, Service Execution, Parts & Inventory |
| Purchase Agent | Dashboard, Parts & Inventory, Billing |
| HR Manager | Dashboard, Team & HR, Billing |
| HR Officer | Dashboard, Team & HR |
| Accountant | Dashboard, Billing, Analytics |
| Service Advisor | Dashboard, Customer Intake, Vehicle, Service Planning, Billing |
| Call Center Agent | Dashboard, Customer Intake, Customer Experience, AI Hub |

Plan gating adds a second filter: Emerging Technologies needs the pro plan; Enterprise & Franchise needs the enterprise plan; AI predictions and demand forecasting need pro.

## Portals outside the sidebar

Customer Portal (dashboard, vehicles, appointments, invoices, history, live tracking, reviews, chat), VIP Client Portal (adds e-signature and consolidated billing), Customer Mobile PWA, Technician Portal and Mobile PWA (jobs, time clock, parts, attendance, guides, docs), Purchase Agent Portal (orders, quotes, suppliers, prices, inventory, tracking, reports), Vendor/Supplier Portal, Parts Network (requests, quotations, orders, members), Kiosk, and the public tracking page.

## The 13-phase family view

| Phase | Family | Modules |
|---|---|---|
| 1 | Core Foundation | 12 |
| 2 | Operations Excellence | 10 |
| 3 | Financial Management | 19 plus 10 accounting |
| 4 | Customer Experience | 11 |
| 5 | Team Management | 8 |
| 6 | Analytics & Intelligence | 10 |
| 7 | Franchise & Enterprise | 12 |
| 8 | Advanced Automation (AI) | 10 |
| 9 | Compliance & Safety | 8 |
| 10 | Marketing & Growth | 9 |
| 11 | Emerging Tech | 15 |
| 12 | Integration Ecosystem | 12 |
| 13 | Operational Excellence | 15, including RBAC with 24 roles and 2,500+ permissions |

The catalogue sums to 141 modules; the latest engineering audit counts 156+ across 14 phases. A further "next-generation" list of 15 experimental modules (neural network diagnostics, NLP service writer, metaverse showroom, holographic instructions, autonomous robots, carbon credit trading, quantum encryption, and others) exists as an innovation backlog and should not be presented as shipped.

## Using this catalogue

- **RFP checklist:** answer by family; cite the group and route for each feature.
- **Training curriculum:** one session per group in workflow order, filtered by the trainee's role.
- **Implementation configuration:** enable groups by plan, then assign roles, then configure templates within Service Planning and Billing.
- **Screenshots:** every group has captures in `PROJECT/screens/` named after the route.

## Open items

- Reconcile 141 catalogued modules with the 156+ audit count by publishing the audit's module list.
- Confirm which next-generation modules, if any, have shipped since the catalogue was written `[to confirm]`.
