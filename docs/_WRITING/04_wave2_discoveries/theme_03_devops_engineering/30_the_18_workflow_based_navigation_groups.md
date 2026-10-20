# The 18 Workflow Based Navigation Groups

_Wave-2 discovery doc drafted on 2026-06-18 for theme `theme_03_devops_engineering`. Source: `_ORGANIZED/overview/the_18_workflow_based_navigation_groups_v4.md`. Target ~2500 words. This sub-topic is NEW to the theme - watcher detected the gap; this doc explains why it matters now._

## Executive summary

_Wave-2 discovery doc drafted on 2026-06-15 for theme `theme_01_saudi_regulatory`. Source: `_ORGANIZED/overview/the_18_workflow_based_navigation_groups_v2.md`. This sub-topic is NEW to the theme - watcher detected the gap; this doc explains why it matters now._ SalisAuto's sidebar reorganises 28 flat menu items into 18 collapsible, workflow-ordered groups that follow the natural garage operational sequence — Dashboard → Intake → Vehicle → Inspection → Diagnostics → Planning → Parts → Execution → Quality → Billing → Analytics → CX → HR → Compliance → Enterprise → Emerging → AI → Settings. Each group is role-filtered, resizable (200–400 px, default 280 px), and totals 156+ modules across 121 unique routes. - **18 workflow-based navigation groups** (originally 11, expanded to 18 — October 17, 2025). - **156+ total modules** across **121 unique routes**.

## Why this sub-topic matters now

The watcher detected `_ORGANIZED/overview/the_18_workflow_based_navigation_groups_v4.md` as material that belongs in theme `theme_03_devops_engineering` but was not yet covered by any wave-1 expansion. This doc surfaces the sub-topic so future curation can decide whether to merge it into an existing expansion, promote it to its own expansion, or quarantine it.

## Source-document core facts

- **Sidebar width:** 200 px min · 280 px default · 400 px max, persisted in `localStorage`. - **Groups default to expanded**; collapsible with chevron icons (▼ / ►), animated. The watcher detected `_ORGANIZED/overview/the_18_workflow_based_navigation_groups_v2.md` as material that belongs in theme `theme_01_saudi_regulatory` but was not yet covered by any wave-1 expansion. This doc surfaces the sub-topic so future curation can decide whether to merge it into an existing expansion, promote it to its own expansion, or quarantine it.

## Connection to the parent theme

- **Tech implementation:** shadcn/ui Collapsible + Lucide ChevronDown/ChevronRight + React `useState` (`expandedGroups`). - **Role-filtered:** Admin/Super Admin see all; Technician sees Dashboard, Service Execution, Parts & Inventory; Purchase Agent sees Dashboard, Parts & Inventory, Billing; HR Manager sees Dashboard, Team & HR, Billing; Accountant sees Dashboard, Billing, Analytics; Service Advisor sees Dashboard, Customer Intake, Vehicle, Service Planning, Billing. - **Accessibility:** keyboard navigation, ARIA labels, visible focus states, mobile slide-in overlay with auto-close on navigation. - **Visual hierarchy:** UPPERCASE muted group headers; indented items with icons; blue active background; gray hover.

## Differences from existing wave-1 expansions

- **Pre-redesign:** flat list of 28 items — superseded for findability. Dashboard & Overview.** Central command — Dashboard (`/dashboard`), KPI Dashboard (`/kpi-dashboard`), Service Bay Monitor (`/service-bay-dashboard` — real-time WebSocket bay occupancy), Auto Reordering (`/automated-reordering`), Loyalty Program (`/loyalty-program`). Used by everyone, role-customized; start-of-day. Customer Intake & Appointments.** Customers (`/customers`), Appointments (`/appointments`), Calendar (`/calendar`), Appointment Reminders (`/appointment-reminders`), Kiosk Check-In (`/kiosk-checkin`).

## Open questions raised

Receptionists, Service Advisors, Managers; booking and schedule planning. Vehicle Management.** Vehicles (`/vehicles`), Vehicle History (`/vehicle-history`), VIN Decoder (`/vin-decoder`), Fleet Management (`/fleet-management`), Fleet Tracking (`/fleet-tracking`), Loaner Vehicles (`/loaner-vehicles`). Service Advisors, Technicians, Fleet Managers; check-in, history lookup, fleet monitoring. Inspection & Check-In.** Vehicle Inspections (`/vehicle-inspections`), Vehicle Checklist (`/vehicle-checklist`), Vehicle Walkaround (`/digital-vehicle-walkaround` — photo/video documentation), Security Cameras (`/security-cameras`), Plate Recognition (`/license-plate` — LPR).

## Recommended next steps

Receptionists, Service Advisors, Technicians; vehicle arrival and pre-service. Diagnostics & Assessment.** Diagnostics & OBD (`/diagnostics-obd`), Smart Damage Assessment (`/smart-damage-assessment` — AI), Vehicle Health Monitoring (`/vehicle-health-monitoring`), Predictive Maintenance (`/predictive-maintenance`), Predictive Diagnostics (`/predictive-diagnostics`), Document OCR (`/document-ocr`). Technicians, Service Advisors, Diagnosticians. Service Planning & Scheduling.** Job Cards (`/job-cards`), Tasks (`/tasks`), Service Templates (`/service-templates`), Workshop Calendar (`/workshop-calendar` — drag-and-drop), AI Scheduling (`/ai-scheduling`), Smart Assignment (`/smart-assignment`), Estimates (`/estimates`), Video Estimates (`/video-estimates`), Smart Parts (`/smart-parts-recommendations`), AI Parts Recommender (`/smart-parts-recommender`), Intelligent Price Optimizer (`/intelligent-price-optimizer`).

## Practical use case

**Curation triage.** A knowledge owner reviewing the `theme_03_devops_engineering` theme should use this doc to decide:
1. Is this sub-topic substantive enough to promote to a wave-1 expansion?
2. Should it be merged into an existing expansion?
3. Or should it be quarantined as low-signal?

## Sources

- `_ORGANIZED/overview/the_18_workflow_based_navigation_groups_v4.md`

## Related topics

- Theme overview: `_WRITING/03_wave1_expansion/theme_03_devops_engineering/00_theme_overview.md`
- Wave-1 expansions in the same theme: `_WRITING/03_wave1_expansion/theme_03_devops_engineering/`

## Audiences

- Knowledge owners curating wave-2 discoveries.
- Theme leads deciding promotion/merge/quarantine.
- Watcher operators auditing the discovery pipeline.
