# Navigation and Information Architecture

| | |
|---|---|
| **Audience** | Designers, product managers, frontend engineers, trainers |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | [01_design_system_and_tokens.md](01_design_system_and_tokens.md) · [03_component_patterns_and_states.md](03_component_patterns_and_states.md) · `../02_Requirements/02_functional_requirements_by_module.md` · `../03_Architecture/03_frontend_architecture.md` |

## Summary

This document describes how SALIS AUTO organises its 156+ modules and 235 pages so that users find things by the order of a working day: the 18 workflow-based sidebar groups, how each role sees a filtered subset, the portal surfaces that sit beside the main dashboard, the personas the architecture serves, and the global wayfinding aids (command palette, search, breadcrumbs).

## The 18 workflow groups

The sidebar was redesigned from 28 flat items into 18 collapsible groups that follow the garage's operational sequence. Each group is a heading with indented, icon-prefixed items.

| # | Group | Representative modules | Primary users |
|---|---|---|---|
| 1 | Dashboard and Overview | Dashboard, KPI dashboard, Service bay monitor, Auto reordering, Loyalty | Everyone, role-personalised |
| 2 | Customer Intake and Appointments | Customers, Appointments, Calendar, Reminders, Kiosk check-in | Receptionist, Service Advisor, Manager |
| 3 | Vehicle Management | Vehicles, History, VIN decoder, Fleet management and tracking, Loaner vehicles | Advisors, Technicians, Fleet Managers |
| 4 | Inspection and Check-In | Inspections, Checklist, Digital walkaround, Security cameras, Plate recognition | Reception, Advisors, Technicians |
| 5 | Diagnostics and Assessment | OBD diagnostics, AI damage assessment, Health monitoring, Predictive maintenance and diagnostics, Document OCR | Technicians, Diagnosticians |
| 6 | Service Planning and Scheduling | Job cards, Tasks, Service templates, Workshop calendar, AI scheduling, Smart assignment, Estimates, Video estimates, Parts recommender, Price optimiser | Service Managers, Advisors, Foremen |
| 7 | Parts and Inventory (14 modules) | Inventory, Spare parts, Tools, Auto reorder, Forecasting, Suppliers, Vendor portal, Purchase agent portal, Purchase orders, Marketplace, Parts network, Barcode scanner, Warehouse | Parts Managers, Purchasers |
| 8 | Service Execution and Operations | Technician portal and management, Leaderboards, Performance, Towing, Vehicle storage, Tire management, Route optimiser, Task management | Technicians, Foremen |
| 9 | Quality and Delivery | Contracts, Warranties, Equipment calibration, ISO 9001 QMS, Knowledge base | QC, Managers |
| 10 | Billing and Payments (~30 routes) | Invoices, Refunds, Payroll, Payments, Bank accounts and the 10 bilingual accounting modules | Accountants, Finance |
| 11 | Analytics and BI | Reports, Custom reports, BI dashboards, Profit analysis, Customer LTV, Heat maps, Fraud detection | Managers, Analysts |
| 12 | Customer Experience and Growth (19 modules) | Marketing hub and automation, Email and SMS, Loyalty, Referrals, Reviews, Live tracking, Video calls, Social, Chat, AI chatbot and assistant, Voice | Marketing, Call centre |
| 13 | Team and HR | HR, Time and payroll, Timesheets, Performance review, Training LMS | HR, Managers |
| 14 | Compliance and Safety | Environmental, Safety incidents, Insurance claims, Compliance (ZATCA, VAT, Zakat) | Compliance, Owners |
| 15 | Enterprise and Franchise | Franchise management, OEM software, Globalisation, Telematics, Blockchain history, Smart contracts | Franchise operators |
| 16 | Emerging Technologies | AR guides, VR showroom, Drone inspection, Wearables, Digital twin, Vision QC, IoT, Edge, Energy | Innovation leads |
| 17 | AI and Automation Hub | AI automation, Call centre, Parts availability | Managers, Call centre |
| 18 | System and Settings | Settings, Security, Backup, Widgets, Profile, Notifications, Documents, Import and export, Integrations, Digital signage | Admins |

Total: 156+ modules across 121 unique routes in the main dashboard.

## Sidebar behaviour

| Behaviour | Rule |
|---|---|
| Width | 200 px minimum, 280 px default, 400 px maximum; drag to resize; persisted in `localStorage` |
| Groups | Collapsible with chevrons; all expanded by default; animated |
| Hierarchy | Uppercase muted group headers; indented items with icons; blue active background; subtle grey hover |
| Mobile | Slide-in overlay that closes on navigation; touch-sized targets |
| RTL | Sidebar moves to the right; chevrons and directional icons flip |
| Accessibility | Keyboard navigation, ARIA labels, visible focus |

Roadmap: per-user persisted expand state, in-sidebar search, favourites and recent items, badge counts for pending tasks, drag-and-drop group order, compact icon-only mode.

## Role-based filtering

A role-to-groups map decides which groups each role sees.

| Role | Groups shown |
|---|---|
| Admin, Super Admin | All 18 |
| Technician | Dashboard, Service Execution, Parts and Inventory |
| Purchase Agent | Dashboard, Parts and Inventory, Billing and Payments |
| HR Manager | Dashboard, Team and HR, Billing and Payments |
| HR Officer | Dashboard, Team and HR |
| Accountant | Dashboard, Billing and Payments, Analytics and BI |
| Service Advisor | Dashboard, Customer Intake, Vehicle Management, Service Planning, Billing and Payments |
| Call Center Agent | Dashboard, Customer Intake, Customer Experience, AI and Automation Hub |

Hiding a group is a usability aid; the API enforces permissions independently.

## Portal surfaces

The 24 roles map to seven portal groups, each with its own shell and information architecture:

| Portal | Roles | IA style |
|---|---|---|
| Admin and Owner | Owner, General Manager, Branch Manager, Finance Manager, Accountant | Dense data tables, configuration, 18-group sidebar |
| Operations | Service Advisor, Workshop Manager, QC Officer, Parts Manager | Workflow-centric: appointments, work orders, parts |
| Technician (desktop and mobile) | Lead Technician, Technician, Apprentice | Tablet and phone first; My Jobs, Time Clock, Parts, Profile, Docs, Attendance, Guides |
| Customer (web and PWA) | Customer, Fleet Manager | Self-service; Dashboard, Vehicles, Appointments, Invoices, History, Live Track, Reviews; bottom tab bar on mobile |
| Purchase Agent | Procurement, Purchase Agent | Orders, Quotes, Suppliers, Prices, Inventory, Tracking, Reports |
| B2B Client | Fleet Operator, Corporate Account, Insurance Partner | Account-centric, SLAs, multi-vehicle, consolidated billing |
| Parts Network | Parts Supplier, Marketplace Partner | Catalogue management, order intake, fulfilment |

Kiosk check-in and public tracking are login-free surfaces with a single task each.

## Personas the architecture serves

The UX research library defines 12 synthetic personas. The ones that drive IA decisions most:

| Persona | Need that shapes navigation |
|---|---|
| Garage owner-operator ("Abu Khalid", 10 bays, Riyadh) | End-of-month clarity; WhatsApp-level simplicity; ZATCA handled for him |
| Multi-branch owner ("Mohammed", 4 branches) | Consolidated cash view and branch switcher |
| Branch manager ("Faisal", 15 bays) | Schedule, stock-outs and job status on mobile |
| Service advisor ("Reem") | Customer history and live job status in one place |
| Technician ("Anas", phone only) | Clear assignment, parts on hand, photos to defend the work |
| Accountant ("Othman") | Bilingual ledgers, VAT and ZATCA filing |
| End customer ("Yousef"), fleet manager ("Khaled"), chain CFO ("Tariq"), insurance adjuster ("Nora") | Portal surfaces above |

## Global wayfinding

- **Command palette (Ctrl+K)** in every portal: 19 named actions across Core, Smart and Portal categories plus page jump and saved searches.
- **Global search** in the top bar for customers, vehicles, plates, job numbers and invoices.
- **Breadcrumbs and page headers** through the standard page layouts; list-to-detail navigation with tabs inside detail views.
- **Notification bell** and pending-approval inbox for approval-heavy roles.
- **Language and theme toggles** in the top bar; branch switcher for multi-branch roles.

## Open items

- The frontend guide describes an older 8-group navigation config (Overview, Operations, Customers and Vehicles, Inventory, Team, Finance, Analytics, Platform Administration); the 18-group structure is current `[to confirm]` that the config file has been fully migrated.
- The 24-role to portal mapping and the 14-role PRD model should be reconciled in one role matrix.
