# Functional Requirements by Module

| | |
|---|---|
| **Audience** | Product managers, engineers, QA, RFP responders |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | [01_product_requirements_summary.md](01_product_requirements_summary.md) · [04_user_stories_and_acceptance_criteria.md](04_user_stories_and_acceptance_criteria.md) · `../../2/prd.md` · `../../2/srs.md` · `../../f/3-Product and Module Documentation_/` |

## Summary

This document lists the functional requirements of SALIS AUTO grouped by the 18 workflow-based navigation groups that structure the product, cross-referenced to the 13 PRD domains and the 28 RBAC modules. It states what each area must do, not how it is built. Use it as the feature checklist for RFP responses, acceptance testing and onboarding.

## How the groupings relate

| PRD domain | Navigation groups | RBAC modules |
|---|---|---|
| Workshop | 2 Intake, 4 Inspection, 5 Diagnostics, 6 Planning, 8 Execution, 9 Quality | `jobcards`, `appointments`, `estimates`, `kiosk` |
| Registry | 3 Vehicle Management, 2 Intake | `customers`, `vehicles` |
| Finance and Accounting | 10 Billing and Payments | `invoices`, `payments`, `accounting` |
| CRM and Marketing | 12 Customer Experience and Growth | `crm` |
| Parts and Inventory | 7 Parts and Inventory | `inventory`, `procurement`, `network` |
| Team and HR | 13 Team and HR | `hr`, `technicians` |
| Reports | 11 Analytics and BI | `reports`, `execreports` |
| AI Platform | 17 AI and Automation Hub, 16 Emerging | `ai` |
| Call Center | 17 AI and Automation Hub | `callcenter` |
| Compliance | 14 Compliance and Safety | `audit` |
| Enterprise | 15 Enterprise and Franchise | `admin` |
| Administration and Auth | 18 System and Settings | `admin`, `settings`, `approvals` |
| Portals | Separate layouts | `portaltech`, `portalcustomer`, `portalsupplier`, `portalprocure` |

Permission actions on every module: view, create, edit, delete (soft), approve, export.

## Operations groups (intake to delivery)

| Group | The system must |
|---|---|
| Dashboard and Overview | Show a role-personalised dashboard, KPI dashboard, real-time service bay monitor (WebSocket occupancy), auto-reordering summary and loyalty overview |
| Customer Intake and Appointments | Create and search customers; book, reschedule and cancel appointments; show calendar; send reminders via SMS/WhatsApp; support kiosk self check-in |
| Vehicle Management | Register vehicles with Saudi plate validation and VIN decode; keep service history timeline; manage fleets, GPS fleet tracking and loaner vehicles |
| Inspection and Check-In | Run multi-section inspection checklists with photo grids; capture digital walkaround photo/video; integrate security cameras and licence plate recognition |
| Diagnostics and Assessment | Ingest OBD data; AI damage assessment from photos; vehicle health monitoring; predictive maintenance and predictive diagnostics; OCR of documents |
| Service Planning and Scheduling | Manage job cards through the state machine; tasks; service templates; drag-and-drop workshop calendar; AI scheduling and smart technician assignment; estimates and video estimates; AI parts recommendation and price optimisation |
| Service Execution and Operations | Technician portal with job queue, time clock, parts requests; technician management, leaderboards and performance; towing and roadside; vehicle storage; tire management; mobile-service route optimisation |
| Quality and Delivery | QC pass/fail checklist with SOD enforcement; delivery checklist with customer signature; contracts, warranties, equipment calibration, ISO 9001 QMS records; knowledge base |

### Job card requirements

1. Every job card belongs to exactly one tenant and one branch and carries a unique code per tenant.
2. State transitions follow Draft, Pending Approval, In Progress, QC Check, Ready, Completed; invalid transitions are rejected.
3. Each transition writes an audit entry in the same transaction and emits a `job_status` WebSocket event.
4. Estimates carry labour and parts lines, compute VAT at 15% in halalas, and require customer e-signature via SMS OTP before repair starts.
5. Parts requested from a job card reserve stock and create a requisition when stock is insufficient.

## Commercial and financial groups

| Group | The system must |
|---|---|
| Parts and Inventory (14 modules) | Track stock levels, reorder points and SKUs per tenant; barcode/QR scanning; supplier catalogues; purchase orders with approval chain and SAR ceilings; inter-branch transfers; internal warehouse; B2B parts network and marketplace; AI demand forecasting |
| Billing and Payments (~30 routes) | Issue ZATCA-compliant invoices (standard, simplified, credit and debit notes); record payments across cash, card, Mada, Apple Pay, Stripe, PayPal; refunds; recurring invoices and payment plans; expense tracking; bank accounts; financial settings |
| Core accounting (10 modules) | General ledger with chart of accounts; journal entries (draft, posted, approved; standard, adjusting, closing, reversing); trial balance; income statement; balance sheet; cash flow (indirect); AR with aging buckets and DSO; AP with 3-way matching and DPO; cost centres; budgets vs actuals. Every module bilingual with PDF and Excel export |
| Analytics and BI | Standard and custom reports, scheduled delivery, BI dashboards, profit analysis, customer LTV, heat maps, ML fraud detection; all exports bilingual |
| Customer Experience and Growth (19 modules) | Marketing hub and automation, email and SMS campaigns, loyalty (Bronze, Silver, Gold, Platinum), referrals, reviews and feedback with sentiment analysis, live tracking, video consultations, social media, chat, AI chatbot and assistant, voice commands |

### Accounting access tiers

| Role | Accounting access |
|---|---|
| Owner, Accountant, Finance Manager | Full create, read, update, delete |
| General Manager | View and reports |
| Branch Manager | View own branch |
| Service Advisor | Limited view |

## People, compliance and platform groups

| Group | The system must |
|---|---|
| Team and HR | Employee records, time clock and timesheets, shift scheduling, payroll preparation with GOSI and end-of-service calculation, leave types per Saudi labour law (annual, sick, Hajj, maternity, paternity, bereavement, marriage), performance reviews, training LMS and certifications, Iqama expiry alerts 60 days ahead |
| Compliance and Safety | Environmental compliance, safety incident reporting, insurance claims, compliance management for ZATCA, VAT and Zakat, audit trails, data privacy controls |
| Enterprise and Franchise | Franchise management with brand controls, OEM software subscriptions, globalisation settings, telematics, blockchain service history, smart contracts |
| Emerging Technologies | AR repair guides, VR showroom, drone inspection, wearables, digital twin, computer-vision QC, IoT dashboard, edge computing, energy monitoring |
| AI and Automation Hub | AI automation workflows, call centre with queues and IVR, parts availability tracker |
| System and Settings | Settings, security (MFA, sessions, lockout), data backup, dashboard widgets, profile, notifications, document management, import/export, integrations, digital signage |

### Administration requirements

1. Tenant setup captures garage profile, commercial registration number, branches, subscription plan, payment gateway, SMS and email providers and feature flags.
2. Role management exposes the full permission matrix; changes are audited.
3. Users can be scoped to branches, given access end dates and required to enable two-factor authentication.
4. Integrations (payments, messaging, calendar, email, OpenAI, accounting sync) are configured per tenant with credentials stored server-side only.

## Portals

| Portal | Must provide |
|---|---|
| Customer Portal and mobile PWA | Dashboard, vehicles, appointments, invoices, history, live tracking, reviews, estimate approval with e-signature, online payment with loyalty accrual |
| VIP / corporate client | Fleet view with consolidated billing |
| Technician (desktop and mobile) | My jobs, time clock, parts, profile, docs, attendance, guides |
| Purchase Agent | Orders, quotes, suppliers, prices, inventory, tracking, reports |
| Vendor / Supplier | Order management, catalogue publishing |
| Parts Network | Inter-garage parts sharing |
| Kiosk | Self check-in without login |
| Public tracking | Job status by reference without login |

## Open items

- Screen counts per domain in the PRD are approximate ("~20", "~22"); a definitive route inventory should be generated from the router `[to confirm]`.
- The Phase 10 "next-generation" catalogue (quantum, holographic, robotics) is aspirational; treat it as roadmap, not committed functional scope.
