# Core Operations Modules

| | |
|---|---|
| **Audience** | Product managers, trainers, implementation consultants, sales engineers running demos |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | `01_module_catalogue_by_navigation_group.md`, `../02_User Docs/02_daily_workflows_by_role.md`, `03_finance_and_hr_modules.md` |

## Summary

Core operations are the modules that move a vehicle from intake to delivery: appointments and check-in, vehicle records, inspection and diagnostics, job cards and scheduling, parts and inventory, execution on the shop floor, and quality control. This document describes each module family, the workflow primitives that connect them, and the AI features embedded in them, following the top-level customer journey of Intake, Service, Quality, Delivery.

## The customer journey

```
INTAKE                SERVICE                 QUALITY            DELIVERY
Appointment  ->  Check-in  ->  Job card  ->  Execution  ->  QC  ->  Invoice  ->  Payment  ->  Gate pass
   CRM           LPR, walk-    Smart         Parts,         Vision   VAT 15%,     Stripe,      Paid-only
                 around, AI    assignment    technician     QC       ZATCA QR     Mada, cash   release
                 damage        94%           portal         91%
```

Cross-role handoffs: Service Advisor, then Customer approval, then Technician, then Purchase Agent when parts are needed, then QC Inspector, then Accountant.

## Intake and appointments

| Module | What it does |
|---|---|
| Customers | Full CRM record with history, communication preference (WhatsApp, SMS, in-portal chat), +966 phone enforcement |
| Appointments and Calendar | Four channels (walk-in, phone through the call centre, online portal, mobile PWA and WhatsApp); flow of request, slot check, bay and technician assignment, creation, SMS confirmation; Google Calendar sync; conflict checks against technician and garage availability |
| Appointment Reminders | Automated WhatsApp, SMS, and email reminders; documented 98%+ delivery and 40 to 60% no-show reduction |
| Kiosk Check-In | Tablet self-service; pulls an appointment by plate or QR, prints a job reference, notifies staff |
| AI slot optimisation | Weighs historical duration, vehicle type, complexity, bay availability, technician schedules, and parts availability; quick services in the morning, complex jobs in the afternoon |

Appointment status transitions: Scheduled to Confirmed or Cancelled; Confirmed to In Progress, Cancelled, or No Show; In Progress to Completed or Cancelled; Cancelled and No Show back to Scheduled through reschedule.

## Vehicle management

| Module | What it does |
|---|---|
| Vehicles | Registry with make, model, year, plate, optional VIN; unique indexes on plate and VIN |
| VIN Decoder | NHTSA lookup fills vehicle details |
| Vehicle History | Per-vehicle service timeline; hash-chained blockchain record optional |
| Fleet Management and Fleet Tracking | Commercial fleets with GPS tracking and consolidated billing through the VIP client portal |
| Loaner Vehicles | Courtesy car allocation and return |
| Vehicle Storage and Tire Management | Long-term storage and seasonal tyre handling |

## Inspection, check-in, and diagnostics

Check-in runs: plate recognition scan, digital walkaround with photos and video, AI damage assessment, customer signature on the signature pad. Inspection checklists are customisable per service type.

Diagnostics modules: Diagnostics & OBD (fault codes), Smart Damage Assessment (multi-angle photos to panel, damage type, severity, area, cost estimate, PDF report), Vehicle Health Monitoring, Predictive Maintenance (89% accuracy from mileage, OBD, and history), Predictive Diagnostics (cross-references current codes with history), Document OCR (registration and insurance documents).

## Service planning and job cards

The job card is the centre of operations. The workflow engine defines six states with a handoff at each transition:

| State | Trigger | Handoff |
|---|---|---|
| Draft | Estimate created | Advisor |
| Pending Approval | Estimate sent | Customer approves through portal, WhatsApp, or SMS |
| In Progress | Approval received | Technician working; start time stamped |
| QC Check | Work complete | Inspection |
| Ready | QC passed | Customer notified |
| Completed | Delivered | Invoice created |

The live Job Cards screen exposes five statuses (pending, assigned, in_progress, completed, cancelled) and four priorities (low, medium, high, urgent); service types are Maintenance, Repair, Diagnostic, Inspection, and Bodywork. Estimates convert to a job card or an invoice only when Approved and not already converted.

Supporting modules: Tasks and Task Management, Service Templates (pre-built job definitions), Workshop Calendar (drag and drop), AI Scheduling, Smart Assignment, Estimates and Video Estimates, Intelligent Price Optimizer.

**Smart Technician Assignment** (94% accuracy, under 1 s) scores skill match and certifications, current workload, historical performance on similar jobs, availability, and bay, and routes routine work to junior staff and complex work to specialists. Triggered by a new job card or a technician becoming available.

## Parts and inventory

Parts ordering decision: part required, check stock; in stock reserves against the job; otherwise multi-supplier query, purchase order, receive and QC, assign to job card.

| Module | What it does |
|---|---|
| Inventory Management and Spare Parts | Stock levels, locations, unique part numbers |
| Smart Parts Recommendations and AI Parts Recommender | 96% accuracy over 10M+ parts in under 500 ms; combines vehicle analysis, service analysis, and stock check; OEM versus aftermarket alternatives; one-click add to job |
| Smart Inventory Forecasting and Auto Reorder | Daily or weekly demand prediction with seasonality (winter tyres, summer air conditioning, fleet spikes); reorder triggers |
| Suppliers and Purchase Orders | Supplier records, POs, goods receipt, 3-way match with AP |
| Vendor/Supplier Portal | PO acknowledgement, delivery confirmation, payment status |
| Purchase Agent Portal | Orders, quotes, suppliers, prices, inventory, tracking, reports |
| Parts Marketplace, Parts Supply Network, B2B Parts Network | Transactional marketplace and inter-garage sharing with competitive multi-supplier quoting |
| Barcode Scanner and Internal Warehouse | Camera-based scanning, bin management |
| Tools | Tool inventory and usage tracking |
| Parts Availability | Cross-location availability tracker in the AI hub |

TecDoc catalogue integration supplies OEM part data.

## Service execution

| Module | What it does |
|---|---|
| Technician Portal (desktop) and Technician Mobile | Assigned jobs only; status updates with timestamps; parts and tasks; photo and video upload; service guides; GPS-verified clock in and out; work timer on mobile |
| Technician Management, Performance, Leaderboards | Levels, rates, specialities, certifications (read-only to the technician); productivity metrics |
| Service Bay Monitor | Real-time occupancy through WebSockets |
| Towing Services and Roadside Assistance | Dispatch and tracking |
| Route Optimizer | Mobile-service routing |
| Voice Commands | Hands-free shop floor: new job card, find customer, check stock, clock in, next appointment, bay status, log consumables to a job |

## Quality and delivery

| Module | What it does |
|---|---|
| Quality Control | Customisable checklist per service type; pass or fail per item, photos, sign-off by a manager or above; results permanently attached to the job card |
| Computer Vision QC | 91% accuracy in under 3 s on tyre tread, brake pads, fluid levels, damage, corrosion |
| Warranty Management and Contract Management | Warranty terms and claims; service agreements and SLAs |
| Equipment Calibration | Calibration schedules for lifts, alignment machines, balancers |
| ISO 9001 QMS | Quality management records |
| Knowledge Base | Internal how-to articles |
| Live Tracking and Public Tracking | Six customer-visible statuses (Pending, In Progress, On Hold, Quality Check, Ready for Pickup, Delivered); no-login link by SMS token; ETA updates |
| Gate Pass | Issued only when the invoice is Paid; idempotent; verified at the exit by Admin, Manager, or Advisor |

## Documented operational outcomes

Early-adopter deployments report 20 to 30% administrative overhead reduction, 40% fewer scheduling conflicts, 15% higher bay utilisation, and 60% fewer no-shows. The 2026 business plan cites estimate approval reduced from 48 hours to 4 hours, invoice processing from 15 minutes to 2 minutes, throughput up 25%, and procurement cycle down 40%.

## Open items

- Whether the six-state workflow-engine lifecycle or the five-status Job Cards screen is the target for the next UI revision `[to confirm]`.
- Offline mode for the technician mobile portal is planned but not documented as live.
