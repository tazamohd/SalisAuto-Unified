# The 18 Workflow-Based Navigation Groups

SalisAuto's sidebar reorganises 28 flat menu items into 18 collapsible, workflow-ordered groups that follow the natural garage operational sequence — Dashboard → Intake → Vehicle → Inspection → Diagnostics → Planning → Parts → Execution → Quality → Billing → Analytics → CX → HR → Compliance → Enterprise → Emerging → AI → Settings. Each group is role-filtered, resizable (200–400 px, default 280 px), and totals 156+ modules across 121 unique routes.

## Key facts

- **18 workflow-based navigation groups** (originally 11, expanded to 18 — October 17, 2025).
- **156+ total modules** across **121 unique routes**.
- **Sidebar width:** 200 px min · 280 px default · 400 px max, persisted in `localStorage`.
- **Groups default to expanded**; collapsible with chevron icons (▼ / ►), animated.
- **Tech implementation:** shadcn/ui Collapsible + Lucide ChevronDown/ChevronRight + React `useState` (`expandedGroups`).
- **Role-filtered:** Admin/Super Admin see all; Technician sees Dashboard, Service Execution, Parts & Inventory; Purchase Agent sees Dashboard, Parts & Inventory, Billing; HR Manager sees Dashboard, Team & HR, Billing; Accountant sees Dashboard, Billing, Analytics; Service Advisor sees Dashboard, Customer Intake, Vehicle, Service Planning, Billing.
- **Accessibility:** keyboard navigation, ARIA labels, visible focus states, mobile slide-in overlay with auto-close on navigation.
- **Visual hierarchy:** UPPERCASE muted group headers; indented items with icons; blue active background; gray hover.
- **Pre-redesign:** flat list of 28 items — superseded for findability.

## Group inventory

**1. Dashboard & Overview.** Central command — Dashboard (`/dashboard`), KPI Dashboard (`/kpi-dashboard`), Service Bay Monitor (`/service-bay-dashboard` — real-time WebSocket bay occupancy), Auto Reordering (`/automated-reordering`), Loyalty Program (`/loyalty-program`). Used by everyone, role-customized; start-of-day.

**2. Customer Intake & Appointments.** Customers (`/customers`), Appointments (`/appointments`), Calendar (`/calendar`), Appointment Reminders (`/appointment-reminders`), Kiosk Check-In (`/kiosk-checkin`). Receptionists, Service Advisors, Managers; booking and schedule planning.

**3. Vehicle Management.** Vehicles (`/vehicles`), Vehicle History (`/vehicle-history`), VIN Decoder (`/vin-decoder`), Fleet Management (`/fleet-management`), Fleet Tracking (`/fleet-tracking`), Loaner Vehicles (`/loaner-vehicles`). Service Advisors, Technicians, Fleet Managers; check-in, history lookup, fleet monitoring.

**4. Inspection & Check-In.** Vehicle Inspections (`/vehicle-inspections`), Vehicle Checklist (`/vehicle-checklist`), Vehicle Walkaround (`/digital-vehicle-walkaround` — photo/video documentation), Security Cameras (`/security-cameras`), Plate Recognition (`/license-plate` — LPR). Receptionists, Service Advisors, Technicians; vehicle arrival and pre-service.

**5. Diagnostics & Assessment.** Diagnostics & OBD (`/diagnostics-obd`), Smart Damage Assessment (`/smart-damage-assessment` — AI), Vehicle Health Monitoring (`/vehicle-health-monitoring`), Predictive Maintenance (`/predictive-maintenance`), Predictive Diagnostics (`/predictive-diagnostics`), Document OCR (`/document-ocr`). Technicians, Service Advisors, Diagnosticians.

**6. Service Planning & Scheduling.** Job Cards (`/job-cards`), Tasks (`/tasks`), Service Templates (`/service-templates`), Workshop Calendar (`/workshop-calendar` — drag-and-drop), AI Scheduling (`/ai-scheduling`), Smart Assignment (`/smart-assignment`), Estimates (`/estimates`), Video Estimates (`/video-estimates`), Smart Parts (`/smart-parts-recommendations`), AI Parts Recommender (`/smart-parts-recommender`), Intelligent Price Optimizer (`/intelligent-price-optimizer`). Service Managers, Service Advisors, Shop Foremen.

**7. Parts & Inventory.** 14 modules — Inventory (`/inventory-management`), Spare Parts (`/spare-parts`), Tools (`/tools`), Auto Reordering (`/parts-auto-reorder`), Smart Inventory Forecasting (`/smart-inventory-forecasting`), Suppliers (`/suppliers`), Vendor/Supplier Portal (`/vendor-supplier-portal`), Purchase Agent Portal (`/purchase-agent`), Purchase Orders (`/purchase-orders`), Parts Marketplace (`/parts-marketplace`), Parts Network (`/parts-supply-network`), B2B Parts Network (`/parts-network`), Barcode Scanner (`/barcode-scanner`), Internal Warehouse (`/internal-warehouse`). Parts Managers, Technicians, Service Advisors, Purchasers.

**8. Service Execution & Operations.** Technician Portal (`/technician-portal`), Technician Management (`/technician-management`), Technician Leaderboards (`/technician-leaderboards`), Technician Performance (`/technician-performance`), Towing Services (`/towing-services`), Towing & Roadside (`/towing-assistance`), Vehicle Storage (`/vehicle-storage`), Tire Management (`/tire-management`), Route Optimizer (`/routing-optimizer`), Task Management (`/task-management`).

**9. Quality & Delivery.** Contract Management (`/contract-management`), Warranty Management (`/warranty-management`), Equipment Calibration (`/equipment-calibration`), ISO 9001 QMS (`/iso-quality`), Knowledge Base (`/knowledge-base`).

**10. Billing & Payments.** Includes the full 10-module core accounting suite plus invoicing and payments — ~30 routes (Invoices, Financial Settings, Refunds, Accounting Sync, Expense Tracking, Payroll, Stripe Payment Processing, Bank Accounts, Loss Account) and the Arabic-named accounting modules: Assets (الأصول), Liabilities (الخصوم), Sales (المبيعات), Expenses (المصروفات), Equity (حقوق الملكية), Capital (رأس المال), Partners Account (جاري الشركاء), Retained Earnings (الاحتياطات), Chart of Accounts (شجرة الحسابات), General Ledger (دفتر الأستاذ), Journal Entries (القيود اليومية), Trial Balance (ميزان المراجعة), Income Statement (قائمة الدخل), Balance Sheet (الميزانية), Cash Flow (التدفقات النقدية), Accounts Receivable (المدينين), Accounts Payable (الدائنين), Cost Centers (مراكز التكلفة), Budget Management (الميزانية التقديرية).

**11. Analytics & Business Intelligence.** Reports (`/reports`), Custom Reports (`/custom-reports`), Business Intelligence (`/business-intelligence`), BI Dashboard (`/business-intelligence-dashboard`), Profit Analysis (`/profit-analysis`), Customer LTV (`/customer-ltv-analysis`), Heat Maps (`/business-heatmaps`), Fraud Detection (`/ml-fraud-detection`).

**12. Customer Experience & Growth.** 19 modules — Marketing Hub, Marketing Automation, Email Marketing, Customer Loyalty, Referral Program, Reviews & Ratings, Customer Feedback, Live Tracking, Video Calls (`/video-consultations`), Social Media + Monitoring, Google My Business, Chat, AI Chatbot (`/ai-chatbot`), AI Assistant (`/ai-chatbot-assistant`), AI Service Advisor, Voice Commands + Voice Interface, Sales Guide.

**13. Team & HR Management.** HR Management (`/hr-management`), Time & Payroll (`/timeclock-payroll`), Timesheet Management (`/timesheet-management`), Performance Review (`/staff-performance-review`), Training & Certifications (`/training-lms`).

**14. Compliance & Safety.** Environmental (`/environmental-compliance`), Safety Incidents (`/safety-incidents`), Insurance Claims (`/insurance-claims`), Compliance Management (`/compliance-management` — Saudi ZATCA, VAT, Zakat).

**15. Enterprise & Franchise.** Franchise Management (`/franchise-management`), OEM Software (`/oem-software`), Globalization (`/globalization`), Telematics Integration (`/telematics-integration`), Blockchain History (`/blockchain-service-history`), Smart Contracts (`/smart-contracts`).

**16. Emerging Technologies.** AR Repair Guide, AR Overlay, VR Showroom, Drone Inspection, Wearable Devices, Digital Twin (`/digital-twin-viewer`), Vision QC (`/computer-vision-qc`), IoT Dashboard, Edge Computing, NextGen Tech (`/nextgen-technologies`), Energy Monitoring (`/sustainable-energy-monitoring`).

**17. AI & Automation Hub.** AI Automation (`/ai-automation`), Call Center (`/call-center`), Parts Availability (`/parts-availability`).

**18. System & Settings.** Settings (`/settings`), Security (`/security`), Data Backup (`/data-backup`), Dashboard Widgets (`/dashboard-widgets`), Profile (`/profile`), Notifications (`/notifications`), Document Management (`/document-management`), Data Import/Export (`/data-import-export`), Integrations (`/integrations`), Digital Signage (`/digital-signage`).

## Design rationale and behaviour

Before the redesign, the sidebar carried 28 flat items — hard to scan, no logical grouping, overwhelming for new users. The redesigned 18-group layout collapses related features under uppercase group headers, with chevron toggles, smooth animations, and per-group expansion state. Visual hierarchy uses muted-text uppercase group labels, indented icon-prefixed menu items, a blue active background for the current page, and subtle gray hover. The components are shadcn/ui `Collapsible` with Lucide chevrons and React `useState` for `expandedGroups`; all groups default to expanded.

Responsive behaviour: desktop keeps the sidebar always-visible with optional keyboard shortcuts; mobile turns it into a slide-in overlay that auto-closes on navigation, with touch-sized tap targets. Width is drag-resizable from 200 px to 400 px (default 280 px) and persisted to `localStorage`. Accessibility covers keyboard nav, ARIA labels, and visible focus states.

## Role-based filtering

The sidebar uses a `roleNavigationMap` to filter which groups appear per role. Admin and Super Admin see all 18. Technician sees only Dashboard & Overview, Service Execution & Operations, and Parts & Inventory — matching the technician portal workflow. Purchase Agent sees Dashboard, Parts & Inventory, and Billing & Payments. HR Manager sees Dashboard, Team & HR Management, and Billing & Payments. HR Officer sees Dashboard and Team & HR. Accountant sees Dashboard, Billing & Payments, and Analytics & BI. Service Advisor sees Dashboard, Customer Intake, Vehicle Management, Service Planning, and Billing & Payments. Call Center Agent sees Dashboard, Customer Intake, Customer Experience & Growth, and AI & Automation Hub.

## Future enhancements

Roadmap items: per-user persisted expand/collapse state, search within sidebar, role-based group filtering refinements, Favorites/Pinned items, Recent items, badge indicators for pending tasks and notifications, drag-and-drop group reordering, and a compact icons-only mode.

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

## Sources

- `_ORGANIZED/product_features/navigation_and_sidebar.md`

## Audiences

- Product managers and UX designers
- Onboarding and training team
- Sales engineers building demos
- New users (orientation reference)
