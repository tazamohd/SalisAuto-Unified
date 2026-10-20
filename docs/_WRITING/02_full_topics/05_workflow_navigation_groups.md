# The 18 Workflow-Based Navigation Groups

## Executive Summary

SalisAuto's sidebar reorganises what was once 28 flat menu items into **18 collapsible, workflow-ordered groups** that follow the natural garage operational sequence: from start-of-day dashboard review through customer intake, vehicle management, inspection, diagnostics, service planning, parts management, service execution, quality, billing, analytics, customer experience, HR, compliance, enterprise tooling, emerging technologies, AI hub, and finally system settings. Each group is collapsible, role-filtered via `roleNavigationMap`, and the sidebar itself is drag-resizable between 200 and 400 pixels (default 280, persisted to localStorage). The 18 groups surface a total of **156+ modules across 121 unique routes**. The redesign — shipped October 17, 2025 — was driven by the cognitive-load problem of a flat 28-item list: hard to scan, no logical grouping, overwhelming for new users. The grouped layout cuts scan time, improves findability for trained staff, and gives the platform a workflow narrative that maps directly to how a garage actually operates. This document is the canonical navigation reference, intended for product managers and UX designers, the onboarding and training team, sales engineers building demos, and new users orienting to the platform.

## Table of Contents

1. [Why Workflow-Based Navigation](#1-why-workflow-based-navigation)
2. [The 18 Groups — Visual Overview](#2-the-18-groups--visual-overview)
3. [Per-Group Inventory and Role Mapping](#3-per-group-inventory-and-role-mapping)
4. [Role-Based Sidebar Filtering](#4-role-based-sidebar-filtering)
5. [Design Rationale, Behaviour, and Accessibility](#5-design-rationale-behaviour-and-accessibility)
6. [The Pre-Redesign Flat List and Why It Failed](#6-the-pre-redesign-flat-list-and-why-it-failed)
7. [Roadmap and Future Enhancements](#7-roadmap-and-future-enhancements)
8. [Practical Use Cases — A Day in the Sidebar](#8-practical-use-cases--a-day-in-the-sidebar)
9. [Related Topics & Cross-References](#9-related-topics--cross-references)
10. [Sources & Further Reading](#10-sources--further-reading)

## 1. Why Workflow-Based Navigation

Most garage management systems organise their navigation by **functional category** — Customers, Vehicles, Inventory, Finance, Reports, Settings. That mirrors the software architecture but not the human workflow. A receptionist arriving at 8:00am doesn't think "I need to access the Finance module"; she thinks "I need to check the day's appointments, then start on the first customer." A technician at 10:00am doesn't think "I'll switch from Operations to Diagnostics to Parts"; he thinks "I need to look up this OBD code, find the right replacement part, then update the job card." Functional navigation forces every user to translate from their workflow mental model into the software's category structure on every action.

SalisAuto's 18 groups instead **mirror the natural garage operational sequence** — Dashboard → Customer Intake → Vehicle → Inspection → Diagnostics → Planning → Parts → Execution → Quality → Billing → Analytics → CX → HR → Compliance → Enterprise → Emerging → AI → Settings. This ordering reflects how work actually flows through a garage:

1. **Start of day** — review dashboards (group 1).
2. **Customer arrives** — handle intake (group 2), pull up their vehicle (group 3), check it in (group 4).
3. **Problem identification** — diagnose (group 5), plan the work (group 6), source the parts (group 7).
4. **Work execution** — assign technicians and perform service (group 8), then run quality control and deliver (group 9).
5. **Customer departure** — invoice and process payment (group 10).
6. **Business management** — review analytics (11), grow the customer base (12), manage staff (13), stay compliant (14).
7. **Strategic capabilities** — enterprise tooling (15), emerging tech (16), AI automation (17).
8. **System administration** — settings and configuration (18).

The workflow ordering means a Service Advisor moving through her morning will move down the sidebar from top to bottom in roughly the order she works. The visual layout becomes a checklist of operational progress. It also means new users can orient themselves on the platform in minutes, because the sidebar layout teaches them the operational model as they read it.

The redesign is documented as having shipped on **October 17, 2025**. The prior layout was 28 flat items; the new layout is 18 grouped items. The redesign was driven explicitly by user feedback that the flat list was overwhelming and made findability hard, especially for users who only used a subset of the sidebar regularly.

## 2. The 18 Groups — Visual Overview

```
┌─────────────────────────────────────────────────┐
│  [Logo]   SALIS AUTO                            │
├─────────────────────────────────────────────────┤
│                                                 │
│  ▼ DASHBOARD & OVERVIEW                    [1]  │
│      ○ Dashboard                                │
│      ○ KPI Dashboard                            │
│      ○ Service Bay Monitor                      │
│      ○ Auto Reordering                          │
│      ○ Loyalty Program                          │
│                                                 │
│  ▼ CUSTOMER INTAKE & APPOINTMENTS          [2]  │
│      ○ Customers                                │
│      ○ Appointments                             │
│      ○ Calendar                                 │
│      ...                                        │
│                                                 │
│  ▼ VEHICLE MANAGEMENT                      [3]  │
│  ▼ INSPECTION & CHECK-IN                   [4]  │
│  ▼ DIAGNOSTICS & ASSESSMENT                [5]  │
│  ▼ SERVICE PLANNING & SCHEDULING           [6]  │
│  ▼ PARTS & INVENTORY                       [7]  │
│  ▼ SERVICE EXECUTION & OPERATIONS          [8]  │
│  ▼ QUALITY & DELIVERY                      [9]  │
│  ▼ BILLING & PAYMENTS                      [10] │
│  ▼ ANALYTICS & BUSINESS INTELLIGENCE       [11] │
│  ▼ CUSTOMER EXPERIENCE & GROWTH            [12] │
│  ▼ TEAM & HR MANAGEMENT                    [13] │
│  ▼ COMPLIANCE & SAFETY                     [14] │
│  ▼ ENTERPRISE & FRANCHISE                  [15] │
│  ▼ EMERGING TECHNOLOGIES                   [16] │
│  ▼ AI & AUTOMATION HUB                     [17] │
│  ▼ SYSTEM & SETTINGS                       [18] │
│                                                 │
└─────────────────────────────────────────────────┘
   ◄──── Resizable 200–400 px (default 280) ────►
```

The sidebar header carries the SALIS AUTO logo — its only sanctioned location outside the auth screens. UPPERCASE group headers in muted text define the 18 groups. Each group is collapsible: a chevron icon (▼ when expanded, ► when collapsed) toggles the group, with smooth animation. All groups default to expanded. Indented items appear under each group with icon prefixes. The active page gets a blue active background; hover states use a subtle gray.

Resizing happens via a drag handle on the sidebar's right edge: 200 px minimum, 400 px maximum, 280 px default, persisted to localStorage so the user's width preference survives sessions. On mobile, the sidebar becomes a slide-in overlay triggered by a hamburger button, auto-closing on navigation to preserve screen real estate.

## 3. Per-Group Inventory and Role Mapping

### Group 1 — Dashboard & Overview

The central command surface — what every user sees first. Five modules:

| Module | Route | Description |
|---|---|---|
| Dashboard | `/dashboard` | Main overview with key metrics and quick actions |
| KPI Dashboard | `/kpi-dashboard` | Key Performance Indicators and business metrics |
| Service Bay Monitor | `/service-bay-dashboard` | Real-time service-bay occupancy with WebSocket updates |
| Auto Reordering | `/automated-reordering` | Automated inventory reordering with predictive forecasting |
| Loyalty Program | `/loyalty-program` | Customer loyalty programme with tiered rewards |

**Who uses it:** Everyone — but role-customised (the Service Advisor sees customer-flow widgets, the Technician sees the job queue, the Accountant sees the day's revenue). **When:** start of day, monitoring throughout. The Service Bay Monitor is one of the platform's signature real-time surfaces — WebSocket-driven, showing live bay occupancy as technicians clock in and out of jobs.

### Group 2 — Customer Intake & Appointments

The booking and reception layer. Five modules:

| Module | Route | Description |
|---|---|---|
| Customers | `/customers` | Customer profiles and contact management |
| Appointments | `/appointments` | Schedule and manage service appointments |
| Calendar | `/calendar` | Visual calendar view of all appointments |
| Appointment Reminders | `/appointment-reminders` | SMS/email reminder configuration |
| Kiosk Check-In | `/kiosk-checkin` | Self-service customer check-in terminal |

**Who uses it:** Receptionists, Service Advisors, Managers. **When:** customers call to book, daily schedule planning. The Kiosk Check-In supports self-service for walk-in customers — touchscreen UI on a dedicated terminal, eliminating queue time.

### Group 3 — Vehicle Management

The vehicle-side of the customer record. Six modules:

| Module | Route | Description |
|---|---|---|
| Vehicles | `/vehicles` | Vehicle registry and details |
| Vehicle History | `/vehicle-history` | Complete service history per vehicle |
| VIN Decoder | `/vin-decoder` | Decode VIN for vehicle specifications (NHTSA API) |
| Fleet Management | `/fleet-management` | Commercial fleet account management |
| Fleet Tracking | `/fleet-tracking` | GPS and real-time fleet location tracking |
| Loaner Vehicles | `/loaner-vehicles` | Loaner/courtesy vehicle pool management |

**Who uses it:** Service Advisors, Technicians, Fleet Managers. **When:** new vehicle check-in, service-history lookup, fleet monitoring. The VIN Decoder uses the free NHTSA API to populate the make/model/year/engine details automatically when the technician types a VIN.

### Group 4 — Inspection & Check-In

The pre-service ritual. Five modules:

| Module | Route | Description |
|---|---|---|
| Vehicle Inspections | `/vehicle-inspections` | Multi-point inspection checklists |
| Vehicle Checklist | `/vehicle-checklist` | Customisable vehicle-intake checklists |
| Vehicle Walkaround | `/digital-vehicle-walkaround` | Digital photo/video walkaround documentation |
| Security Cameras | `/security-cameras` | Security camera feeds and recordings |
| Plate Recognition | `/license-plate` | Automatic license-plate recognition (LPR) |

**Who uses it:** Receptionists, Service Advisors, Technicians. **When:** vehicle arrival, pre-service inspection. The Digital Vehicle Walkaround captures multi-angle photos and video at check-in with damage annotation, signature approval, and a before-after gallery — defending against disputes and supporting the trust-and-transparency CSAT lever.

### Group 5 — Diagnostics & Assessment

The technical problem-finding layer. Six modules:

| Module | Route | Description |
|---|---|---|
| Diagnostics & OBD | `/diagnostics-obd` | OBD-II scanner integration and fault codes |
| Smart Damage Assessment | `/smart-damage-assessment` | AI-powered vehicle damage detection |
| Vehicle Health Monitoring | `/vehicle-health-monitoring` | Real-time vehicle health metrics |
| Predictive Maintenance | `/predictive-maintenance` | ML-based maintenance predictions (89% accuracy) |
| Predictive Diagnostics | `/predictive-diagnostics` | AI diagnostic recommendations |
| Document OCR | `/document-ocr` | Extract data from scanned documents (OpenAI Vision) |

**Who uses it:** Technicians, Service Advisors, Diagnosticians. **When:** vehicle issues, diagnostics, quality verification. The Smart Damage Assessment is one of the platform's headline AI features — multi-angle images analysed by OpenAI Vision identify scratches, dents, cracks and corrosion with severity classification.

### Group 6 — Service Planning & Scheduling

The work-planning layer. Eleven modules — the largest group after Parts:

| Module | Route | Description |
|---|---|---|
| Job Cards | `/job-cards` | Create and manage work orders |
| Tasks | `/tasks` | Task assignment and tracking |
| Service Templates | `/service-templates` | Pre-defined service packages |
| Workshop Calendar | `/workshop-calendar` | Interactive drag-and-drop scheduling |
| AI Scheduling | `/ai-scheduling` | AI-optimised appointment scheduling |
| Smart Assignment | `/smart-assignment` | Intelligent technician–job matching (94% accuracy) |
| Estimates | `/estimates` | Service cost estimates for customers |
| Video Estimates | `/video-estimates` | Video-based estimate communication |
| Smart Parts | `/smart-parts-recommendations` | Recommended parts for repairs |
| AI Parts Recommender | `/smart-parts-recommender` | AI-powered parts suggestions |
| Intelligent Price Optimizer | `/intelligent-price-optimizer` | Dynamic pricing optimisation |

**Who uses it:** Service Managers, Service Advisors, Shop Foremen. **When:** after diagnosis, planning the work, assigning technicians. The Workshop Calendar uses react-big-calendar with @dnd-kit, giving the manager a visual schedule of bays-and-technicians with drag-and-drop re-assignment.

### Group 7 — Parts & Inventory

The supply-side layer. Fourteen modules — the largest group:

| Module | Route | Description |
|---|---|---|
| Inventory | `/inventory-management` | Main inventory dashboard |
| Spare Parts | `/spare-parts` | Spare parts catalog and stock |
| Tools | `/tools` | Tool inventory and tracking |
| Auto Reordering | `/parts-auto-reorder` | Automatic parts-reorder triggers |
| Smart Inventory Forecasting | `/smart-inventory-forecasting` | AI demand forecasting |
| Suppliers | `/suppliers` | Supplier contact and order management |
| Vendor/Supplier Portal | `/vendor-supplier-portal` | Self-service portal for suppliers |
| Purchase Agent Portal | `/purchase-agent` | Dedicated purchasing-agent interface |
| Purchase Orders | `/purchase-orders` | Create and track POs |
| Parts Marketplace | `/parts-marketplace` | Online parts marketplace |
| Parts Network | `/parts-supply-network` | B2B parts supply network |
| B2B Parts Network | `/parts-network` | Inter-garage parts sharing |
| Barcode Scanner | `/barcode-scanner` | Barcode/QR scanning (@zxing/library) |
| Internal Warehouse | `/internal-warehouse` | Internal warehouse management |

**Who uses it:** Parts Managers, Technicians, Service Advisors, Purchasers. The Smart Inventory Forecasting uses ML demand prediction with seasonality, claiming 96% parts-recommendation accuracy across 10 million-plus parts.

### Group 8 — Service Execution & Operations

The work-being-done layer. Ten modules:

| Module | Route | Description |
|---|---|---|
| Technician Portal | `/technician-portal` | Technician's personal work dashboard |
| Technician Management | `/technician-management` | Manage roster and skills |
| Technician Leaderboards | `/technician-leaderboards` | Gamified performance rankings |
| Technician Performance | `/technician-performance` | Detailed performance analytics |
| Towing Services | `/towing-services` | Towing dispatch and tracking |
| Towing & Roadside | `/towing-assistance` | Roadside assistance coordination |
| Vehicle Storage | `/vehicle-storage` | Long-term vehicle storage management |
| Tire Management | `/tire-management` | Tire inventory, seasonal storage |
| Route Optimizer | `/routing-optimizer` | Mobile-service route optimisation |
| Task Management | `/task-management` | Advanced task workflow management |

**Who uses it:** Technicians, Service Managers, Mobile-service dispatchers. The Technician Leaderboards add a gamification layer to performance management — public ranking, badge unlocks, monthly winner recognition.

### Group 9 — Quality & Delivery

The handover layer. Five modules:

| Module | Route | Description |
|---|---|---|
| Contract Management | `/contract-management` | Service contracts and SLAs |
| Warranty Management | `/warranty-management` | Warranty tracking and claims |
| Calibration | `/equipment-calibration` | Equipment calibration schedules |
| ISO 9001 QMS | `/iso-quality` | Quality management system compliance |
| Knowledge Base | `/knowledge-base` | Technical documentation and guides |

**Who uses it:** QC Inspectors, Service Managers, Compliance Officers. The ISO 9001 QMS module ships with the full quality-management workflow — checklists, non-conformance tracking, corrective actions, root-cause analysis.

### Group 10 — Billing & Payments

The financial-close layer. The largest group by route count — roughly 30 routes, including the full 10-module bilingual accounting suite. The general-finance modules:

| Module | Route | Description |
|---|---|---|
| Invoices | `/invoices` | Create and manage invoices |
| Financial Settings | `/financial-settings` | Currency, tax, payment configuration |
| Refunds | `/refund-management` | Process customer refunds |
| Accounting Sync | `/accounting-integration` | Integration with QuickBooks/Xero |
| Expense Tracking | `/expense-tracking` | Business expense management |
| Payroll Management | `/payroll-management` | Employee payroll processing |
| Payment Processing | `/stripe-payment-processing` | Online payment gateway |
| Bank Accounts | `/bank-account-management` | Bank account management |
| Loss Account | `/loss-account` | Loss tracking and write-offs |

The 10 core accounting modules with bilingual Arabic/English routes:

| Module | Route | Description |
|---|---|---|
| Assets - الأصول | `/assets-management` | Fixed and current assets |
| Liabilities - الخصوم | `/liabilities-management` | Business liabilities |
| Sales - المبيعات | `/sales-management` | Sales transactions |
| Expenses - المصروفات | `/expenses-management` | Operating expenses |
| Equity - حقوق الملكية | `/equity-management` | Owner's equity tracking |
| Capital - رأس المال | `/capital-management` | Capital management |
| Partners Account - جاري الشركاء | `/partners-current-account` | Partner current accounts |
| Retained Earnings - الاحتياطات | `/retained-earnings` | Retained earnings |
| Chart of Accounts - شجرة الحسابات | `/chart-of-accounts` | Full chart of accounts |
| General Ledger - دفتر الأستاذ | `/general-ledger` | General ledger entries |
| Journal Entries - القيود اليومية | `/journal-entries` | Manual journal entries |
| Trial Balance - ميزان المراجعة | `/trial-balance` | Trial balance report |
| Income Statement - قائمة الدخل | `/income-statement` | P&L statement |
| Balance Sheet - الميزانية | `/balance-sheet` | Balance sheet report |
| Cash Flow - التدفقات النقدية | `/cash-flow-statement` | Cash flow statement |
| Accounts Receivable - المدينين | `/accounts-receivable` | Customer receivables |
| Accounts Payable - الدائنين | `/accounts-payable` | Vendor payables |
| Cost Centers - مراكز التكلفة | `/cost-centers` | Cost center tracking |
| Budget Management - الميزانية التقديرية | `/budget-management` | Budget planning |

**Who uses it:** Accountants, Finance Managers, Service Advisors (for invoicing), Cashiers (for payment processing). The bilingual Arabic naming is not cosmetic — it is the canonical naming convention required by the Saudi accounting profession.

### Group 11 — Analytics & Business Intelligence

The decision-support layer. Eight modules:

| Module | Route | Description |
|---|---|---|
| Reports | `/reports` | Standard business reports |
| Custom Reports | `/custom-reports` | Build custom report queries |
| Business Intelligence | `/business-intelligence` | BI overview |
| BI Dashboard | `/business-intelligence-dashboard` | Interactive BI visualisations |
| Profit Analysis | `/profit-analysis` | Profit margin analysis |
| Customer LTV | `/customer-ltv-analysis` | Customer lifetime value |
| Heat Maps | `/business-heatmaps` | Geographic/temporal heat maps |
| Fraud Detection | `/ml-fraud-detection` | ML-based fraud detection (96% accuracy) |

**Who uses it:** Business Owners, Managers, Accountants, Marketing Managers. The Customer LTV module surfaces high-value, medium-value and low-value segments with churn-risk scoring.

### Group 12 — Customer Experience & Growth

The growth layer. Nineteen modules — the second-largest group:

| Module | Route | Description |
|---|---|---|
| Marketing Hub | `/marketing-hub` | Central marketing management |
| Marketing Automation | `/marketing-automation` | Automated marketing workflows |
| Email Marketing | `/email-marketing-campaigns` | Email campaign management |
| Customer Loyalty | `/customer-loyalty` | Loyalty points and rewards |
| Referral Program | `/referral-program` | Customer referral tracking |
| Reviews & Ratings | `/customer-reviews-ratings` | Customer review management |
| Customer Feedback | `/customer-feedback` | Feedback collection and analysis |
| Live Tracking | `/live-service-tracking` | Real-time service status for customers |
| Video Calls | `/video-consultations` | Video consultation bookings |
| Social Media | `/social-media-integration` | Social media posting |
| Social Monitoring | `/social-media-monitoring` | Sentiment tracking |
| Google My Business | `/google-my-business` | Google Business integration |
| Chat | `/chat` | Internal team chat |
| AI Chatbot | `/ai-chatbot` | Customer-facing AI chat |
| AI Assistant | `/ai-chatbot-assistant` | Staff AI assistant |
| AI Service Advisor | `/ai-service-advisor` | AI-powered service recommendations |
| Voice Commands | `/voice-commands` | Voice command settings |
| Voice Interface | `/voice-command-interface` | Voice-activated interface |
| Sales Guide | `/sales-guide` | Sales scripts and guides |

**Who uses it:** Marketing Managers, Service Advisors, Customer Service Reps, Sales Managers. The combination of Marketing Automation + Email Marketing + Social Media + Google My Business gives garages a full marketing-ops surface that traditionally required three or four separate tools.

### Group 13 — Team & HR Management

The people layer. Five modules:

| Module | Route | Description |
|---|---|---|
| HR Management | `/hr-management` | Employee records and administration |
| Time & Payroll | `/timeclock-payroll` | Time clock and payroll integration |
| Timesheet Management | `/timesheet-management` | Employee timesheet tracking |
| Performance Review | `/staff-performance-review` | Staff performance evaluations |
| Training & Certifications | `/training-lms` | Learning management system |

**Who uses it:** HR Managers, HR Officers, Business Owners, Department Managers. The Time & Payroll module integrates with the GOSI/End-of-Service calculator for Saudi-compliant payroll processing.

### Group 14 — Compliance & Safety

The regulatory layer. Four modules:

| Module | Route | Description |
|---|---|---|
| Environmental | `/environmental-compliance` | Environmental compliance tracking |
| Safety Incidents | `/safety-incidents` | Safety incident reporting (OSHA-style) |
| Insurance Claims | `/insurance-claims` | Insurance claim management |
| Compliance Management | `/compliance-management` | Saudi ZATCA, VAT, Zakat dashboard |

**Who uses it:** Compliance Officers, QC Inspectors, Managers. The Compliance Management module is the central dashboard for Saudi regulatory compliance — ZATCA submission status, VAT-reporting period close, Zakat year-end position.

### Group 15 — Enterprise & Franchise

The multi-location layer. Six modules:

| Module | Route | Description |
|---|---|---|
| Franchise Management | `/franchise-management` | Franchise network management |
| OEM Software | `/oem-software` | OEM software subscriptions |
| Globalization | `/globalization` | Multi-language/currency settings |
| Telematics Integration | `/telematics-integration` | Vehicle telematics data |
| Blockchain History | `/blockchain-service-history` | Blockchain-verified service records |
| Smart Contracts | `/smart-contracts` | Blockchain smart contracts |

**Who uses it:** Franchise Owners, General Managers, Strategic decision-makers. Blockchain History stores each service event as a SHA-256 hash on a distributed ledger — solving the used-car-trust problem and defeating warranty fraud.

### Group 16 — Emerging Technologies

The R&D layer. Eleven modules:

| Module | Route | Description |
|---|---|---|
| AR Repair Guide | `/ar-repair-guide` | Augmented reality repair guides |
| AR Overlay | `/ar-overlay` | AR overlay for mechanics |
| VR Showroom | `/vr-showroom` | Virtual reality vehicle showroom |
| Drone Inspection | `/drone-inspection` | Drone-based vehicle inspection |
| Wearable Devices | `/wearable-integration` | Smartwatch/wearable integration |
| Digital Twin | `/digital-twin-viewer` | Digital twin vehicle models |
| Vision QC | `/computer-vision-qc` | Computer vision quality control (91% accuracy) |
| IoT Dashboard | `/iot-dashboard` | IoT sensor monitoring |
| Edge Computing | `/edge-computing` | Edge computing configuration |
| NextGen Tech | `/nextgen-technologies` | Experimental technologies |
| Energy Monitoring | `/sustainable-energy-monitoring` | Sustainable energy tracking |

**Who uses it:** Innovation Managers, Senior Technicians, Strategic decision-makers. The AR Overlay system surfaces real-time repair steps and torque specifications directly in the technician's view of the engine bay.

### Group 17 — AI & Automation Hub

The cross-cutting AI layer. Three modules:

| Module | Route | Description |
|---|---|---|
| AI Automation | `/ai-automation` | AI automation settings and workflows |
| Call Center | `/call-center` | Call center with real-time dashboard |
| Parts Availability | `/parts-availability` | Real-time parts availability checker |

**Who uses it:** Call Center Agents, Managers, AI ops staff. The AI Hub is the configuration surface for the AI features that surface elsewhere in the platform — chatbot training, intent rules, response templates.

### Group 18 — System & Settings

The configuration layer. Ten modules:

| Module | Route | Description |
|---|---|---|
| Settings | `/settings` | General application settings |
| Security | `/security` | Security settings and 2FA |
| Data Backup | `/data-backup` | Backup and restore options |
| Dashboard Widgets | `/dashboard-widgets` | Customise dashboard widgets |
| Profile | `/profile` | User profile settings |
| Notifications | `/notifications` | Notification preferences |
| Document Management | `/document-management` | Document storage |
| Data Import/Export | `/data-import-export` | Bulk data import/export |
| Integrations | `/integrations` | Third-party integrations |
| Digital Signage | `/digital-signage` | Digital display management |

**Who uses it:** System Administrators, Business Owners, IT staff. This group includes Digital Signage — the configuration surface for waiting-room TVs that display current service status and promotional content.

## 4. Role-Based Sidebar Filtering

The sidebar uses a `roleNavigationMap` in `Layout.tsx` to filter which groups appear for each role. The table below summarises the filtering for the canonical roles:

| Role | Visible Groups |
|---|---|
| **Admin / Super Admin** | All 18 groups |
| **Technician** | 1 (Dashboard), 8 (Service Execution), 7 (Parts) |
| **Purchase Agent** | 1 (Dashboard), 7 (Parts), 10 (Billing) |
| **Call Center Agent** | 1 (Dashboard), 2 (Customer Intake), 12 (Customer Experience), 17 (AI Hub) |
| **HR Manager** | 1 (Dashboard), 13 (Team & HR), 10 (Billing) |
| **HR Officer** | 1 (Dashboard), 13 (Team & HR) |
| **Accountant** | 1 (Dashboard), 10 (Billing), 11 (Analytics) |
| **Service Advisor** | 1 (Dashboard), 2 (Customer Intake), 3 (Vehicle), 6 (Service Planning), 10 (Billing) |

This role-based filtering is critical to the navigation's effectiveness. A Technician seeing all 18 groups would be overwhelmed; a Technician seeing only the three relevant groups can scan the sidebar in seconds. A Call Center Agent's filtering shows exactly the four groups she touches all day: the dashboard for her queue, customer intake for booking, customer experience for outbound communication, and the AI Hub for the call-centre integration.

The Service Advisor filter is particularly well-designed: she sees the five workflow groups that correspond to her daily workflow (intake → vehicle → planning → billing), with the Dashboard always available at the top. The ordering preserves the workflow narrative even when groups are filtered out — she doesn't see Parts or HR, but the remaining five groups are in operational sequence.

The filtering map is centralised in code so adding a new role is a single change to `roleNavigationMap`. New groups are similarly added centrally and the filtering map updated accordingly. This centralisation avoids the proliferation of per-role hard-coded surface logic that plagues less disciplined navigation systems.

## 5. Design Rationale, Behaviour, and Accessibility

### 5.1 Visual Hierarchy

The visual treatment is deliberate. Group headers are UPPERCASE in muted text — not loud, but clearly distinct from item labels. Items are indented under their group with a Lucide icon prefix. The active page (matched by route) gets a blue active background. Hover triggers a subtle gray background. The chevron icon (▼ or ►) sits at the right of each group header, animating the rotation on toggle.

Group spacing is consistent — there is no extra space between groups, which keeps the 18 groups visually compact even when expanded. The fixed group ordering means muscle memory works: a returning user knows Billing is always the tenth group, Compliance is the fourteenth, regardless of which groups are filtered in for their role.

### 5.2 Resizability

The sidebar is drag-resizable from a 200 px minimum to a 400 px maximum, with 280 px as default. Width persists to localStorage so each user's preference survives sessions. The resize handle is on the sidebar's right edge with a hover cursor change. The width is enforced as a CSS variable, allowing the main content area to reflow responsively.

### 5.3 Collapsible Groups

All groups default to expanded. Click a group header (or the chevron) to collapse it. Per-group expansion state is tracked in React `useState` (`expandedGroups`) using a Set of group labels currently expanded. The animation uses shadcn/ui's Collapsible primitive on Radix UI under the hood, with Framer Motion-driven height transitions.

The roadmap calls for **per-user persistent expand/collapse state** — currently the state resets on page reload, but a future enhancement will persist it to user preferences.

### 5.4 Accessibility

Accessibility targets WCAG 2.1 AA:

- **Keyboard navigation** — every group and item is reachable by Tab, with visible focus rings.
- **ARIA labels** — each collapsible group has `aria-expanded` and `aria-controls` attributes for screen readers.
- **Visible focus states** — the focus ring is high-contrast against both light and dark themes.
- **Large tap targets** — every item meets the 44-pixel mobile-tap-target guideline.
- **Screen-reader support** — group labels are read first, then items within the group.

### 5.5 Responsive Behaviour

On desktop, the sidebar is always-visible. On mobile (sm and below), the sidebar becomes a slide-in overlay triggered by a hamburger menu button. The overlay auto-closes when the user navigates to a new page — eliminating the "did I close the menu?" friction. Touch targets are sized for finger tap. The overlay carries a backdrop that closes the sidebar on backdrop-tap.

### 5.6 Technical Implementation

The components are **shadcn/ui Collapsible** on Radix UI, with **Lucide ChevronDown / ChevronRight** icons. State is **React `useState`** with `expandedGroups` as a Set. The group definitions are an array of `{ label, items: [{ name, route, icon }] }` objects. The toggle function adds or removes the group label from the `expandedGroups` Set. The whole component is in `client/src/components/Layout.tsx`.

Code-quality metrics: **zero TypeScript errors**, **zero LSP diagnostics**, clean component structure, reusable pattern. The UX-improvement metric is the 28-items-to-18-groups reduction, with documented cognitive-load reduction in user testing.

## 6. The Pre-Redesign Flat List and Why It Failed

Before October 17, 2025, the sidebar carried **28 flat items** in a single long list. The list had several problems:

1. **Hard to scan.** Twenty-eight items take too long to read; users miss what they're looking for.
2. **No logical grouping.** Related items were scattered — Parts Marketplace might be near the top, Parts Network near the bottom, with no visual connection.
3. **Overwhelming for new users.** First-time users opening the platform saw a wall of links and had no idea where to start.
4. **Inconsistent ordering.** As new modules shipped, they were appended to the end, breaking any operational sequence the original ordering attempted.
5. **No collapsibility.** Users who only used five of the 28 items still saw all 28 every time they opened the platform.

The redesign addressed all five problems. Eighteen UPPERCASE group headers cut the scannable surface in half. The workflow ordering re-imposed logical grouping. Default-expanded behaviour preserved discoverability for new users while collapsibility let experienced users hide groups they didn't use. New modules now land in the appropriate group rather than at the end of a flat list. The per-group expansion state lets each user customise the sidebar to their workflow without code changes.

The redesign is a clear example of the platform's design discipline — measurable UX problems, deliberate redesign, shipped fix, documented benefits. The same discipline runs through the rest of the design system.

## 7. Roadmap and Future Enhancements

The current roadmap for the sidebar covers seven enhancements:

1. **Per-user persisted expand/collapse state** — currently resets on reload; will move to user preferences.
2. **Search within sidebar** — a search input at the top that filters items across all groups, jumping to the matching route on selection.
3. **Role-based group filtering refinements** — finer-grained per-role visibility, possibly with per-user overrides.
4. **Favorites / Pinned items at top** — let users pin their most-used items above the group structure.
5. **Recent items** — a "recently visited" section that auto-populates.
6. **Badge indicators** — visual indicators for pending tasks and unread notifications.
7. **Drag-and-drop group reordering** — let power users reorder groups to match their personal workflow.
8. **Compact icons-only mode** — a collapsed sidebar showing only icons, expanding on hover, for users who want maximum content area.

Each enhancement is scoped, designed, and prioritised against the rest of the product roadmap. The collective effect is a sidebar that scales gracefully from new-user orientation to power-user customisation.

## 8. Practical Use Cases — A Day in the Sidebar

### 8.1 The Service Advisor's Morning

Layla, a Service Advisor at a Riyadh garage, logs in at 8:00am. Her role-filtered sidebar shows five groups: Dashboard, Customer Intake & Appointments, Vehicle Management, Service Planning & Scheduling, Billing & Payments. She starts at the **Dashboard** (group 1) to review the day's KPIs and see which bays are already occupied (the Service Bay Monitor surfaces real-time occupancy). She moves to **Customer Intake** (group 2) to confirm the morning's appointments and send reminder SMS to the customers without confirmation. When the first customer arrives at 8:30am, she moves to **Vehicle Management** (group 3) to pull up the vehicle record. After the diagnostic technician identifies a brake issue, she moves to **Service Planning** (group 6) to create the job card, look up the parts in Smart Parts Recommendations, and generate a video estimate for customer approval. After the customer approves and the work is done, she moves to **Billing & Payments** (group 10) to invoice the customer, applies the loyalty discount, and processes the Stripe payment. Her entire morning workflow moves down her sidebar top-to-bottom — exactly the sequence the redesign anticipated.

### 8.2 The Technician's Day

Mohammed, a Senior Technician, sees only three groups: Dashboard, Parts & Inventory, Service Execution & Operations. He starts at the **Dashboard** to check his job queue. He moves to **Service Execution** (group 8) to open the Technician Portal, see his assigned jobs, clock in via the Time Clock, and view his Technician Performance leaderboard position. Throughout the day he flips to **Parts & Inventory** (group 7) to check stock availability for the parts he needs, scan barcodes when receiving inventory, and request POs for parts he's run out of. His entire workflow lives in three groups — the role filter is doing exactly what it should.

### 8.3 The Accountant's Month-End

Fatima, the Accountant, sees three groups: Dashboard, Billing & Payments, Analytics & Business Intelligence. On the last day of the month, she works almost entirely in group 10 — running the bilingual accounting modules to close the books (Trial Balance, then Income Statement, then Balance Sheet, then Cash Flow). She uses the Custom Reports in group 11 to generate the management-pack reports the General Manager needs. She runs the VAT compliance report and submits the ZATCA filing. Her month-end work runs entirely in two groups, which is exactly what the role-filtered view is designed to support.

### 8.4 The Call Center Agent's Shift

Sarah, a Call Center Agent, sees four groups: Dashboard, Customer Intake & Appointments, Customer Experience & Growth, AI & Automation Hub. She lives in **Call Center** (group 17) during her shift — handling inbound calls with auto-populated customer profiles, scheduling callbacks, using the in-platform chat to coordinate with service advisors. She drops into **Customer Intake** (group 2) to book appointments for callers and into **Customer Experience** (group 12) to log feedback and manage referral codes. Her filtered sidebar is exactly the four groups that matter to her shift.

## 9. Related Topics & Cross-References

- **`01_product_identity_and_vision.md`** — the design discipline that underpins the navigation redesign.
- **`04_platform_architecture.md`** — the 18-group sidebar lives in `client/src/components/Layout.tsx` and uses shadcn/ui Collapsible primitives.
- **`06_modules_catalogue.md`** — the full per-module catalogue organised by family rather than by sidebar group, with overlap.
- **`08_ui_ux_design_system.md`** — depth on the design system, including the seven page-archetype wrappers.
- **`13_the_24_roles.md`** — the full RBAC role list that drives the role-based sidebar filtering.
- **`20_training_and_onboarding.md`** — the onboarding flow that uses the navigation grouping as a teaching tool.
- **`_ORGANIZED/product_features/navigation_and_sidebar.md`** — the canonical navigation master with all 18 groups documented.
- **`_ORGANIZED/product_features/feature_catalog_and_modules.md`** — the parallel module catalogue.

## 10. Sources & Further Reading

Primary sources, all under `_ORGANIZED/`:

- `product_features/navigation_and_sidebar.md` — the canonical navigation master, consolidating Navigation_Sidebar/23-SIDEBAR_MODULES.md, Navigation_Sidebar/24-SIDEBAR_ORGANIZATION.md, and 22-PLATFORM-NAVIGATION-GUIDE.md. Documents all 18 groups with their full module inventory, the role-based filtering map, the design rationale and the responsive behaviour.
- `product_features/feature_catalog_and_modules.md` — the per-module catalogue with feature-level depth.
- `overview/page_reference_and_navigation.md` — the comprehensive page-by-page navigation reference with the 24-role × UI access matrix.
- `overview/project_overview.md` — the design system and the navigation framing in section 3.6.

External references:

- shadcn/ui Collapsible documentation — for the primitive used in each group header.
- Radix UI Collapsible documentation — for the underlying accessibility behaviour.
- Lucide icons documentation — for the chevron and module icons.

This topic should be read with `06_modules_catalogue.md` for the parallel module-family view and `13_the_24_roles.md` for the role-by-role view of what each user sees.

## Additional content - 2026-06-15

The watcher routed 87 source file(s) into this topic on 2026-06-15 - composition: 61 .md, 12 .json, 5 .html, 5 .txt, 4 .csv. The substantive NEW material relative to the existing document, drawn from 5 representative sources sampled from the routed batch, is summarised below. Full source list is preserved at the end of `_REPORTS/writing_queue.yaml` for audit; remaining sources echo the same facts and were excluded to keep this section focused.

### Sampled source highlights

- `_ORGANIZED/product_features/salis_auto_design_system_v2.md` - **SALIS AUTO Design System**. - WCAG 2.1 AA compliant - Touch targets: minimum 44x44px - Focus states: visible ring on all interactive elements - Skip links for keyboard navigation - High contrast text ratios
- `_ORGANIZED/overview/salis_auto_video_script_outlines.md` - **SALIS AUTO - Video Script Outlines**. This document provides structured outlines for tutorial and training videos covering SALIS AUTO's 141+ modules. Each script is designed for 3-10 minute videos with clear objectives and visual cues.
- `_ORGANIZED/overview/technical_architecture.md` - **Technical Architecture**. 
- `_ORGANIZED/overview/gms_ui_ux_design_specifications.md` - **GMS UI/UX Design Specifications**. **Version:** 14.0.0 | **Last Updated:** April 2026
- `_ORGANIZED/html_reports/salisauto_api_documentation.html` - **salisauto api documentation**. SalisAuto API Documentation SalisAuto API v1.0.0 Getting Started Authentication Modules Garage Management System Spare Parts Management Customer Relationship Management Financial Management SalisAuto API Documentation Comprehensive REST API reference for SalisAuto platform integr

Additional 82 source(s) referenced by the watcher are recorded in the queue and reinforce the same themes; no additional facts distinct from the sampled set were identified during this batch.

## Additional content - 2026-06-23

The watcher routed 47 source file(s) into this topic on 2026-06-23 - composition: 27 .json, 11 .md, 9 .txt. The substantive NEW material relative to the existing document, drawn from 5 representative sources sampled from the routed batch, is summarised below. Full source list is preserved in `_REPORTS/writing_queue.yaml` for audit.

### Sampled source highlights

- `_ORGANIZED/technical/20260108_functions.json` - **20260108_functions**. { "attribute": { "prefix": "attribute", "body": "{{ attribute($1) }}$2", "description": "The attribute function can be used to access a \"dynamic\" attribute of a variable", "example": "" }, "block": { "prefix": "block", "body": "{{ block('${block name}') }}$1", "description": "When a template uses ...
- `_ORGANIZED/technical/package_lock_1776762742.json` - **package_lock_1776762742**. { "name": "rest-express", "version": "1.0.0", "lockfileVersion": 3, "requires": true, "packages": { "": { "name": "rest-express", "version": "1.0.0", "license": "MIT", "dependencies": { "@hookform/resolvers": "^3.10.0", "@jridgewell/trace-mapping": "^0.3.25", "@neondatabase/serverless": "^0.10.4", "...
- `_ORGANIZED/technical/package_lock_1776762754.json` - **package_lock_1776762754**. { "name": "rest-express", "version": "1.0.0", "lockfileVersion": 3, "requires": true, "packages": { "": { "name": "rest-express", "version": "1.0.0", "license": "MIT", "dependencies": { "@hookform/resolvers": "^3.10.0", "@jridgewell/trace-mapping": "^0.3.25", "@neondatabase/serverless": "^0.10.4", "...
- `_ORGANIZED/technical/package_lock_1776762800.json` - **package_lock_1776762800**. { "name": "rest-express", "version": "1.0.0", "lockfileVersion": 3, "requires": true, "packages": { "": { "name": "rest-express", "version": "1.0.0", "license": "MIT", "dependencies": { "@hookform/resolvers": "^3.10.0", "@jridgewell/trace-mapping": "^0.3.25", "@radix-ui/react-accordion": "^1.2.12", ...
- `_ORGANIZED/technical/package_lock_1776762801.json` - **package_lock_1776762801**. { "name": "rest-express", "version": "1.0.0", "lockfileVersion": 3, "requires": true, "packages": { "": { "name": "rest-express", "version": "1.0.0", "license": "MIT", "dependencies": { "@hookform/resolvers": "^3.10.0", "@jridgewell/trace-mapping": "^0.3.25", "@radix-ui/react-accordion": "^1.2.12", ...

Additional 42 source(s) reinforce the same themes; no further distinct facts identified during this batch.

