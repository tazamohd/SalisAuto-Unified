# The 18 Navigation Groups

| | |
|---|---|
| **Audience** | Product managers, UX designers, technical writers, trainers, support agents |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | [01_module_reference_summary.md](01_module_reference_summary.md) · [03_module_documentation_template.md](03_module_documentation_template.md) · [../Help Center/Articles/01_getting_started_with_salis_auto.md](../Help%20Center/Articles/01_getting_started_with_salis_auto.md) |

## Summary

The sidebar organises 156+ modules across 121 unique routes into 18 collapsible groups ordered by the natural garage sequence: Dashboard → Intake → Vehicle → Inspection → Diagnostics → Planning → Parts → Execution → Quality → Billing → Analytics → CX → HR → Compliance → Enterprise → Emerging → AI → Settings. Each group is role-filtered and, for some groups, plan-gated. This document lists every group, its purpose, its main routes, and who uses it, so that documentation and training use the same map as the product.

## 1. Design facts

| Item | Value |
|---|---|
| Groups | 18 (expanded from 11 on 2025-10-17) |
| Previous design | Flat list of 28 items, replaced for findability |
| Sidebar width | 200 px minimum, 280 px default, 400 px maximum, persisted in local storage |
| Default state | Groups expanded; collapsible with chevrons, animated |
| Visual hierarchy | Uppercase muted group headers; indented items with icons; blue active background; grey hover |
| Accessibility | Keyboard navigation, ARIA labels, visible focus, mobile slide-in overlay that auto-closes on navigation |
| Implementation | shadcn/ui Collapsible with Lucide chevrons and React state |

## 2. Role filtering

| Role | Groups shown |
|---|---|
| Admin / Super Admin | All |
| Technician | Dashboard, Service Execution, Parts & Inventory |
| Purchase Agent | Dashboard, Parts & Inventory, Billing |
| HR Manager | Dashboard, Team & HR, Billing |
| Accountant | Dashboard, Billing, Analytics |
| Service Advisor | Dashboard, Customer Intake, Vehicle, Service Planning, Billing |

Plan gating in the current build: Emerging Technologies needs the mid tier or above; Enterprise & Franchise needs the top tier. Finance groups appear for ADMIN, MANAGER, ACCOUNTANT; Team & HR for ADMIN and MANAGER.

## 3. The groups

| # | Group | Purpose | Key routes | Primary users |
|---|---|---|---|---|
| 1 | Dashboard & Overview | Start-of-day command | `/dashboard`, `/kpi-dashboard`, `/service-bay-dashboard` (real-time bays), `/automated-reordering`, `/loyalty-program` | Everyone, role-customised |
| 2 | Customer Intake & Appointments | Booking and schedule planning | `/customers`, `/appointments`, `/calendar`, `/appointment-reminders`, `/kiosk-checkin` | Receptionists, advisors, managers |
| 3 | Vehicle Management | Check-in, history, fleet | `/vehicles`, `/vehicle-history`, `/vin-decoder`, `/fleet-management`, `/fleet-tracking`, `/loaner-vehicles` | Advisors, technicians, fleet managers |
| 4 | Inspection & Check-In | Arrival and pre-service | `/vehicle-inspections`, `/vehicle-checklist`, `/digital-vehicle-walkaround`, `/security-cameras`, `/license-plate` | Receptionists, advisors, technicians |
| 5 | Diagnostics & Assessment | Find the fault | `/diagnostics-obd`, `/smart-damage-assessment`, `/vehicle-health-monitoring`, `/predictive-maintenance`, `/predictive-diagnostics`, `/document-ocr` | Technicians, diagnosticians |
| 6 | Service Planning & Scheduling | Plan and quote the work | `/job-cards`, `/tasks`, `/service-templates`, `/workshop-calendar`, `/ai-scheduling`, `/smart-assignment`, `/estimates`, `/video-estimates`, `/smart-parts-recommendations`, `/intelligent-price-optimizer` | Service managers, advisors, foremen |
| 7 | Parts & Inventory | 14 modules for stock and supply | `/inventory-management`, `/spare-parts`, `/tools`, `/parts-auto-reorder`, `/smart-inventory-forecasting`, `/suppliers`, `/vendor-supplier-portal`, `/purchase-agent`, `/purchase-orders`, `/parts-marketplace`, `/parts-supply-network`, `/parts-network`, `/barcode-scanner`, `/internal-warehouse` | Parts managers, purchasers, technicians |
| 8 | Service Execution & Operations | Do the work | `/technician-portal`, `/technician-management`, `/technician-leaderboards`, `/technician-performance`, `/towing-services`, `/towing-assistance`, `/vehicle-storage`, `/tire-management`, `/routing-optimizer`, `/task-management` | Technicians, managers |
| 9 | Quality & Delivery | Prove and hand over | `/contract-management`, `/warranty-management`, `/equipment-calibration`, `/iso-quality`, `/knowledge-base` | Managers, QC |
| 10 | Billing & Payments | About 30 routes: invoicing, payments, and the bilingual accounting suite | Invoices, Financial Settings, Refunds, Accounting Sync, Expense Tracking, Payroll, Stripe Payment Processing, Bank Accounts, Loss Account; Chart of Accounts (شجرة الحسابات), General Ledger (دفتر الأستاذ), Journal Entries (القيود اليومية), Trial Balance (ميزان المراجعة), Income Statement (قائمة الدخل), Balance Sheet (الميزانية), Cash Flow (التدفقات النقدية) | Accountants, managers, owners |
| 11 | Analytics & Business Intelligence | Decide with numbers | `/reports`, `/custom-reports`, `/business-intelligence`, `/business-intelligence-dashboard`, `/profit-analysis`, `/customer-ltv-analysis`, `/business-heatmaps`, `/ml-fraud-detection` | Owners, managers, accountants |
| 12 | Customer Experience & Growth | 19 modules for retention and marketing | Marketing Hub, Marketing Automation, Email, Loyalty, Referrals, Reviews, Feedback, Live Tracking, `/video-consultations`, Social, Google My Business, Chat, `/ai-chatbot`, `/ai-chatbot-assistant`, AI Service Advisor, Voice | Marketing, advisors, managers |
| 13 | Team & HR Management | People | `/hr-management`, `/timeclock-payroll`, `/timesheet-management`, `/staff-performance-review`, `/training-lms` | Managers, HR |
| 14 | Compliance & Safety | Stay legal and safe | `/environmental-compliance`, `/safety-incidents`, `/insurance-claims`, `/compliance-management` (ZATCA, VAT, Zakat) | Owners, compliance |
| 15 | Enterprise & Franchise | Multi-site and OEM | `/franchise-management`, `/oem-software`, `/globalization`, `/telematics-integration`, `/blockchain-service-history`, `/smart-contracts` | Franchise owners, IT |
| 16 | Emerging Technologies | Frontier features | AR Repair Guide, AR Overlay, VR Showroom, Drone Inspection, Wearables, `/digital-twin-viewer`, `/computer-vision-qc`, IoT Dashboard, Edge Computing, `/nextgen-technologies`, `/sustainable-energy-monitoring` | Innovation leads |
| 17 | AI & Automation Hub | Automation controls | `/ai-automation`, `/call-center`, `/parts-availability` | Managers |
| 18 | System & Settings | Configure | `/settings`, `/security`, `/data-backup`, `/dashboard-widgets`, `/profile`, `/notifications`, `/document-management`, `/data-import-export`, `/integrations`, `/digital-signage` | Admins, everyone for Profile |

## 4. Portals outside the main sidebar

| Portal | Route | Who |
|---|---|---|
| Customer Portal | `/customer-portal` and `/client/*` (9 sub-routes) | Garage customers |
| Public tracking | `/track/:token` (no login) | Customers with a tracking link |
| Technician desktop | `/technician-portal/*` | Technicians |
| Technician mobile | `/technician-mobile` | Technicians on the floor |
| Vendor/Supplier | `/vendor-supplier-portal` | Suppliers |
| Purchase Agent | `/purchase-agent` | Purchasing |
| Kiosk Check-In | `/kiosk-checkin` | Walk-in customers |
| Platform Administration | `/platform-admin/*` | PLATFORM_ADMIN |

## 5. Using this map in documentation

- Write menu paths as `Group → Item` and include the route in code style once per section.
- Group order in the manual, training, and help centre follows the sidebar order.
- When a route moves between groups, update this document first, then the manual chapter, then the article.

## Open items

- The user manual describes a shorter group set (Overview, Operations, Customers & Vehicles, Inventory, Team, Finance, Finance & Accounting, System & Settings). Confirm whether the 18-group sidebar is the shipped default for all tenants or a plan-dependent layout.
- Confirm the plan-gate labels (STARTER / PRO / ENTERPRISE vs Basic / Standard / Premium).
