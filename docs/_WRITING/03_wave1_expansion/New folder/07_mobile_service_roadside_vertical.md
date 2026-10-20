# Mobile Service & Roadside Vertical — The Van-Based Workshop Playbook

## Executive Summary

The Mobile Service & Roadside vertical is SalisAuto's **structurally most interesting wedge** — small today (~2,800 KSA operators generating SAR 0.5 billion in annual revenue), growing fast (16-22% CAGR driven by insurance-assistance partnerships, ride-hailing-driver demand, and the convenience expectations of digital-native customers), and strategically positioned as the **customer's first touchpoint** in many breakdown scenarios. A driver whose car won't start on a Riyadh ring road, or who has a flat tyre at the King Khalid International Airport long-term lot, calls roadside assistance. The dispatched mobile technician arrives in a kitted-out van, diagnoses the issue, fixes it on the spot if possible, or arranges towing and a follow-up workshop visit. The mobile service operator that owns this **first touchpoint** owns the customer relationship for the subsequent workshop work. SalisAuto's positioning for this vertical is to enable mobile operators to operate at scale through (a) **dispatch optimisation** — routing the closest available technician with the right kit to the highest-priority job, (b) **mobile-bay equipment management** — tracking each van's tooling, parts inventory, and capability, (c) **on-site invoicing** — generating ZATCA-compliant invoices in the customer's driveway, (d) **technician-by-van models** — each van is functionally a mobile service bay with a technician, (e) **response-time SLAs** — insurance-assistance contracts measure response time as the headline KPI, and (f) **partnership integration with insurance assistance providers** — Tawuniya Roadside, Najm, AAA-equivalents, OEM-roadside programmes. The vertical buyer is the **owner-founder** (most mobile operators are 1-15 vans, owner-led) or the **operations head** for the larger insurance-assistance contractors. Deal size SAR 24,000-60,000 ARR for single-operator mobile shops, SAR 180,000-480,000 for the larger contractor networks. This document is the canonical Mobile Service & Roadside vertical playbook.

## Table of Contents

1. [Vertical Landscape — The KSA Mobile Service Market](#1-vertical-landscape--the-ksa-mobile-service-market)
2. [The Mobile Operator Buyer Profile](#2-the-mobile-operator-buyer-profile)
3. [Dispatch Optimisation Algorithm](#3-dispatch-optimisation-algorithm)
4. [Mobile-Bay Equipment and Van Inventory](#4-mobile-bay-equipment-and-van-inventory)
5. [On-Site Invoicing and Payment](#5-on-site-invoicing-and-payment)
6. [Technician-by-Van Operating Model](#6-technician-by-van-operating-model)
7. [Response-Time SLAs and Insurance-Assistance Contracts](#7-response-time-slas-and-insurance-assistance-contracts)
8. [Insurance-Assistance Partnership Integration](#8-insurance-assistance-partnership-integration)
9. [Configuration Profile](#9-configuration-profile)
10. [Sales Motion](#10-sales-motion)
11. [Competitive Positioning](#11-competitive-positioning)
12. [Practical Use Cases](#12-practical-use-cases)
13. [Related Topics & Cross-References](#13-related-topics--cross-references)
14. [Sources & Further Reading](#14-sources--further-reading)
15. [Audiences](#15-audiences)

## 1. Vertical Landscape — The KSA Mobile Service Market

The KSA mobile service market splits into three structurally distinct sub-segments.

**Roadside assistance contractors.** Large operators (50-300 vans) with contracts to provide roadside assistance for insurance companies (Tawuniya Roadside, Bupa Auto, MEDGULF Roadside), OEM roadside programmes (Toyota Roadside, Hyundai Assistance, Lexus Concierge), Najm-routed assistance, and motor-club programmes (some emerging KSA motor clubs). These contractors are the volume players in the segment, handling thousands of jobs per month and operating to strict SLA terms.

**Mobile mechanic services.** Smaller operators (1-15 vans) providing planned mobile service to customers' homes and workplaces. The service mix is oil changes, tyre changes, battery replacement, brake jobs, basic diagnostics. Customer acquisition is direct-to-consumer through mobile apps, social media, and word-of-mouth. The economics are simpler than roadside but the volume is lower per van per day.

**Fleet-dedicated mobile service.** Mobile operators embedded with a specific fleet customer (e.g., a logistics company that has its own mobile maintenance team servicing the fleet on-site at the customer's depots). These are usually one-customer operations bordering on the Fleet vertical.

The Saudi mobile service market is growing rapidly because:

- Insurance-assistance product penetration is rising as motor insurance becomes more sophisticated
- Ride-hailing drivers depend on mobile service to minimise downtime (a Careem captain whose car is in a workshop for half a day loses SAR 200-400 in earnings)
- Customer convenience expectations are shifting — the workshop-visit model is increasingly seen as inconvenient
- Digital-native operators (modelled on YourMechanic, Wrench, RepairSmith in the US) are entering KSA with venture-funded growth plans
- Vision 2030's logistics-sector growth creates concentrated mobile-service demand at industrial and logistics zones

## 2. The Mobile Operator Buyer Profile

The Mobile Operator buyer profile depends on the sub-segment.

**The roadside-assistance-contractor owner.** Operates at scale, manages 50-300 vans, focuses on contract retention with the insurance partners. Their critical KPIs are response time, completion rate, customer satisfaction (because the insurance partner measures this and uses it for contract renewal), and operating cost per job. They evaluate platforms primarily on dispatch optimisation, SLA adherence, and the integration with the insurance partner's claim system.

**The mobile-mechanic founder.** Often a tech-savvy young entrepreneur scaling a digital-first business. They have an app, customers book online, technicians arrive on time, the business reviews come from Google and Trustpilot. They evaluate platforms on customer-experience polish, dispatch optimisation, and the ease of accepting on-site payment.

**The fleet-embedded mobile operations head.** Focused on the fleet customer's uptime KPIs. Evaluates platforms on integration with the fleet customer's TMS, SLA tracking, and reporting.

Across all three, the common decision criteria are:

- **Will my technicians get to the right jobs faster?** Dispatch quality is the operational lever that compounds across every other KPI.
- **Will my vans carry the right kit?** Van inventory tracking is the operational lever that determines whether a technician can complete a job on first arrival.
- **Will my customer pay quickly?** On-site invoicing and payment removes accounts-receivable friction.
- **Will my SLA reporting be defensible?** For contract operators, this is existential.

## 3. Dispatch Optimisation Algorithm

Dispatch is the operational core of the mobile vertical. A dispatch algorithm must consider:

**Job urgency.** Roadside SOS (stranded driver) vs scheduled mobile service (planned home visit). Urgency drives priority queuing.

**Technician location.** Real-time GPS position of each van. The platform integrates with each van's GPS device (typically a fleet-grade unit like Geotab, Wialon, or the in-van OBD-tied tracker).

**Technician availability.** Currently on a job, en route, available. Includes upcoming job commitments.

**Technician capability.** Each technician has skills (diesel, petrol, EV, tyre, battery, electrical, A/C) and certifications. Job requires specific skills; only capable technicians are eligible.

**Van kit and inventory.** Each van carries a specific kit of tooling and a specific inventory of common parts (batteries, common-fitment tyres, oil filters, brake pads, fuses). Job requires specific kit/parts; only adequately-kitted vans are eligible.

**Travel time.** Real-time traffic-aware travel time from technician current location to job location. Platform uses Google Maps Distance Matrix API or HERE Maps for KSA-accurate ETAs (Google has better KSA coverage than its early-2020s state).

**SLA window.** Time remaining in the job's SLA window. Jobs approaching SLA breach get priority.

**Workload balancing.** Across the day, balance jobs across technicians to avoid burnout and to match per-technician revenue expectations.

The dispatch algorithm runs continuously, re-optimising as jobs arrive, technicians complete jobs, and traffic conditions change. The output is a recommended assignment per job; the dispatcher can accept (auto-confirm), modify (assign to a different technician), or override (split a job, reassign mid-flight).

```
┌──────────────────────────────────────────────────────────────────────────┐
│            DISPATCH OPTIMISATION DASHBOARD — REAL-TIME                   │
├──────────────────────────────────────────────────────────────────────────┤
│  Active Vans: 12  |  Available: 4  |  On Job: 7  |  En Route: 1         │
│                                                                          │
│  Open Jobs (4):                                                          │
│   ▶ J-7841  Battery jump - SOS  - Tawuniya  - 18 min SLA  - REC: V-09   │
│   ▶ J-7842  Tyre puncture       - Najm      - 36 min SLA  - REC: V-12   │
│   ▶ J-7843  Oil change planned  - Direct    - 14:00 wnd   - REC: V-04   │
│   ▶ J-7844  Won't start         - OEM RSA   - 24 min SLA  - REC: V-07   │
│                                                                          │
│  At-Risk Jobs (1):                                                       │
│   ⚠ J-7837  Tyre swap          - 6 min SLA remaining     - V-03 ON SITE│
│                                                                          │
│  [ Accept All Recommendations ]  [ Manual Reassign ]                     │
└──────────────────────────────────────────────────────────────────────────┘
```

## 4. Mobile-Bay Equipment and Van Inventory

Each van is essentially a **mobile service bay** with a defined capability envelope. Tracking this capability is critical to correct dispatching.

**Van capability registry.** Each van's record carries: vehicle ID (plate, VIN), capability tags (battery service, tyre service, oil change, basic diagnostics, brake service, electrical, A/C, EV-capable, towing), tooling inventory (battery jumpers, tyre changers, OBD-II scanners, A/C recovery, etc.), and parts inventory (current quantities per SKU).

**Van inventory management.** Van inventory is treated as a stock location in SalisAuto's inventory module — distinct from the main warehouse but reportable in aggregate. Stock movements (parts used on jobs, restocks from warehouse) are tracked per van.

**Restock workflow.** Technicians flag low-stock items at end of shift; the morning restock workflow generates restock pull lists from the central warehouse to each van. Drivers/technicians pick up restock before route start.

**Tooling calibration.** Some tooling requires periodic calibration (OBD scanners, A/C recovery machines, torque wrenches). The platform tracks calibration dates per tool with renewal reminders.

**Lost/damaged tool tracking.** When tools are lost or damaged, the loss is logged against the technician's record for accountability and against the van's record for inventory reconciliation.

**Van assignment.** Each van is typically assigned to one primary technician with backup technicians. Van assignment affects dispatch eligibility — a job requiring battery service cannot be assigned to a technician whose van isn't battery-equipped.

## 5. On-Site Invoicing and Payment

The on-site invoicing workflow allows the technician to generate a ZATCA-compliant e-invoice in the customer's driveway, collect payment, and email/SMS the invoice to the customer immediately.

The workflow:

**Job confirmation.** Customer confirms work to be done; technician confirms parts and labour on the mobile app.

**Quote presentation.** The mobile app shows the customer a quote with parts list, labour, VAT, total. Customer approves digitally.

**Work execution.** Technician completes work. Mobile app captures completion photos.

**Invoice generation.** ZATCA Phase 2 e-invoice generated, including the TLV QR code, customer's TRN if business customer, and all required fields.

**Payment collection.** Tap-to-pay via the mobile app's integrated MADA/Apple Pay/Google Pay reader. For invoice-pay customers (typically business or insurance-assistance), the invoice flows to the back-office invoicing workflow.

**Receipt delivery.** Customer receives the invoice and payment confirmation via SMS, WhatsApp, and/or email immediately.

**Tip/satisfaction collection.** Optional tip and immediate satisfaction rating (1-5 stars) captured before the technician departs.

The on-site invoicing workflow is **technically demanding** — it requires reliable connectivity (the platform supports offline mode with automatic sync when connectivity returns), accurate location capture for the invoice's place-of-supply field, and integration with the payment processor.

## 6. Technician-by-Van Operating Model

The technician-by-van operating model treats each technician as a P&L unit responsible for their van's revenue, cost, and customer experience. SalisAuto's vertical configuration supports this:

**Per-technician daily target.** Revenue target, job-count target, average response time target. Visible to the technician on their mobile app.

**Per-technician performance dashboard.** Yesterday's performance, week-to-date, month-to-date. Comparison to peer technicians (anonymised).

**Per-technician earnings.** Commission-based or piece-rate compensation calculated from completed jobs. Visible to the technician in real-time.

**Per-technician schedule.** The technician's job list for the day, with order and ETAs. Adjustable through the dispatch interface but visible to the technician.

**Per-technician training and certification.** Skills, certifications, and required training tracked at the technician level. Affects dispatch eligibility (only certified technicians get certain jobs).

**Per-technician customer feedback.** Customer ratings tied to the technician; feedback patterns surfaced for coaching.

The technician's mobile app is the operational hub: it's their job list, their map, their kit checklist, their invoice generator, their customer-communication tool, and their performance dashboard.

## 7. Response-Time SLAs and Insurance-Assistance Contracts

Insurance-assistance contracts are the dominant revenue stream for the larger mobile operators. The contract structure typically specifies:

**Response-time SLA.** Time from job dispatch to technician on-site. Standard tiers: SOS (stranded with safety concern) ≤20 minutes urban / ≤45 minutes rural; standard breakdown ≤30 minutes urban / ≤60 minutes rural; non-urgent ≤90 minutes.

**Completion-time SLA.** Time from technician on-site to job completion. Varies by job type.

**First-time-fix rate.** Percentage of jobs completed on first dispatch (no tow, no follow-up workshop visit). Target typically 75-85%.

**Customer satisfaction.** Post-job customer survey result. Target typically 4.4+ on 5-point scale.

**Coverage.** Geographic coverage commitment (which cities, which times of day, which days).

**Penalties.** SLA breach penalties, typically SAR 50-200 per breach hour or a fixed amount per breach.

**Volume commitments.** Minimum volume from the insurance partner, maximum volume the operator commits to handle.

SalisAuto's SLA Tracking module enforces these in real time. The dispatch algorithm prioritises at-risk jobs; the dashboard surfaces SLA performance per contract per day; the monthly report generates the data needed for the contract performance review.

## 8. Insurance-Assistance Partnership Integration

The integration with insurance-assistance providers is the operational lifeblood of the contractor operators. Job assignments flow from the insurance partner's call centre to the operator's dispatch system; status updates flow back; invoice settlement is monthly.

SalisAuto integrates with:

**Tawuniya Roadside.** Tawuniya's roadside assistance programme is one of the largest in KSA. SalisAuto's integration handles incoming job assignments, status updates, completion confirmation, and the monthly settlement invoice.

**Najm Assistance.** Najm's broader assistance programme (beyond just accident reporting). Similar integration pattern.

**Bupa Auto Assistance.** Bupa's motor-insurance roadside programme.

**MEDGULF Roadside.** Similar.

**OEM Roadside Programmes.** Toyota Roadside, Hyundai Assistance, Lexus Concierge, Mercedes-Benz Roadside, BMW Service, etc. Each OEM programme has its own integration.

**Motor club programmes.** Emerging KSA motor clubs (analogous to AAA in the US, ADAC in Germany) have nascent programmes that may grow into significant volume sources.

The integration architecture mirrors the insurance-claim integration pattern in the body shop vertical: Tier 1 direct API for the technically mature partners, Tier 2 portal automation for partners with portals but no API, Tier 3 email-based for the long tail.

## 9. Configuration Profile

The Mobile Service & Roadside vertical configuration activates approximately 38-45 modules.

**Mandatory modules (30):** Customer & Vehicle CRM, Job Cards (mobile-tuned workflow), Mobile Technician App, Dispatch Optimisation, Van Inventory Management, Van Capability Registry, On-Site Invoicing, ZATCA E-Invoicing, VAT Module, Bilingual Accounting (10), HR with GOSI/Nitaqat, Roles & Permissions, Customer Portal, MADA payment, Apple Pay / Google Pay, SLA Tracking, Real-Time GPS Tracking, Insurance-Assistance Integration, Live Service Tracking, Customer Feedback, Per-Technician Performance Dashboard, Per-Technician Earnings, Marketing Hub (for direct-to-consumer operators).

**Recommended modules (12):** Customer Loyalty Program, Voice Commands (for hands-free technician operation), AI Service Advisor, OBD Diagnostics Integration, Predictive Maintenance (for repeat customers), Document Management, Digital Signatures, Customer Reviews, Vehicle History, VIN Decoder, Audit Log, Custom Reporting.

**Custom fields:**

- `van_id` (foreign key)
- `technician_id` (foreign key)
- `job_origin` (enum: direct-customer / insurance-routed / OEM-routed / fleet-routed)
- `urgency` (enum: SOS / urgent / standard / scheduled)
- `sla_tier` (enum, inherited from contract)
- `job_location_lat`, `job_location_lng` (decimal)
- `dispatch_eta` (timestamp)
- `on_site_timestamp` (timestamp)
- `completion_timestamp` (timestamp)
- `first_time_fix_flag` (boolean)
- `tow_required_flag` (boolean)

**Workflow customisations:** Mobile-optimised job workflow (intake → dispatch → en route → on site → in service → complete), SLA enforcement at each stage, dispatch algorithm running continuously, offline-capable mobile app.

**Dashboards exposed by default (10):** Real-Time Dispatch View, SLA Performance by Contract, Per-Technician Performance, Van Utilization, First-Time-Fix Rate, Customer Satisfaction, Insurance Partner Revenue Mix, Daily Operations View, At-Risk Jobs, Geographic Coverage Heatmap.

**Integrations activated:** Tawuniya Roadside, Najm Assistance, Bupa Auto, MEDGULF, OEM roadside programmes, Google Maps / HERE Maps for ETAs, GPS device integrations (Geotab, Wialon, Samsara, in-van OBD), MADA, Apple Pay, Google Pay, ZATCA.

## 10. Sales Motion

The Mobile Service sales cycle runs **4-8 weeks for owner-operators** and **3-5 months for contractor operators** with insurance-assistance integrations.

**Owner-operator motion.** Single demo focused on dispatch and on-site invoicing. Quick implementation (1-2 weeks). Often a single-call close after the founder sees the dispatch dashboard.

**Contractor motion.** Discovery → demo → 60-day pilot with one insurance partner → SLA reporting validation → contract.

The most powerful sales asset is a **live dispatch demo** — showing the platform routing real-looking jobs across a simulated fleet of vans in real time. Founders and operations heads watch this and immediately see operational implications.

## 11. Competitive Positioning

The Mobile Service competitive set:

**vs Paper / WhatsApp dispatch.** Most small mobile operators still run dispatch from WhatsApp groups. SalisAuto's dispatch optimisation is a transformative upgrade.

**vs ServiceTitan (or analogues).** International field-service-management platforms like ServiceTitan, Jobber, and Housecall Pro have automotive use cases but are not KSA-localised. SalisAuto wins on Arabic, ZATCA, MADA, and insurance-partner integration.

**vs OEM-specific dispatch tools.** Some OEM roadside programmes provide their own dispatch tools to contracted operators. SalisAuto's positioning is "use the OEM tool for OEM-specific reporting; use SalisAuto for managing your whole business across all your insurance and OEM partners."

**vs Custom-built dispatchers.** Some larger contractor operators run home-grown dispatch systems. SalisAuto's pitch is "modernise without losing your domain knowledge" — the platform's customisability respects the operator's existing logic.

## 12. Practical Use Cases

### Use Case 1: Tawuniya Roadside Contractor in Riyadh

A roadside-assistance contractor serving Tawuniya across Riyadh, operating 85 vans, handling 9,500+ jobs per month. Pain: SLA performance has degraded as volume grew; manual dispatch can't keep up. SalisAuto deployment configures the Mobile vertical with Tawuniya Roadside integration and dispatch optimisation. **Results in 6 months:** average response time down from 28 min to 19 min; SLA adherence up from 81% to 94%; first-time-fix up 6 points; Tawuniya contract renewed with expanded scope. **ARR:** SAR 285,000 plus SAR 95,000 implementation.

### Use Case 2: Digital-First Mobile Mechanic Startup in Jeddah

A founder-led mobile-mechanic startup in Jeddah with 6 vans, growing through direct-to-consumer app marketing. Deployment focuses on customer-experience polish, on-site invoicing, and the customer portal. **Results:** customer NPS 76; repeat-visit rate up to 38%; growth funded internally rather than requiring external capital. **ARR:** SAR 38,000 plus SAR 12,000 implementation.

### Use Case 3: Multi-OEM Roadside Contractor

An operator with concurrent contracts with Toyota Roadside, Hyundai Assistance, and Lexus Concierge, operating 120 vans across Riyadh and Jeddah. Pain: managing the different OEM workflows is administratively heavy. SalisAuto deployment configures each OEM partner as a separate dispatch source with per-partner SLA rules and per-partner reporting. **Results:** administrative time reduced 38%, OEM-partner scorecard improvement across all three. **ARR:** SAR 410,000 plus SAR 145,000 implementation.

### Use Case 4: Careem Captain Mobile Service Programme

A mobile-service operator partnered with Careem to offer Careem Captains discounted mobile service (analogous to the workshop network use case but for mobile work). SalisAuto deployment configures the Careem integration; service requests originate in the Careem app and route to the operator's dispatch. **ARR:** SAR 75,000 plus revenue share with Careem.

### Use Case 5: EV-Specific Mobile Charge Assistance

A startup focused on EV roadside assistance — flat batteries, charging-cable issues, software lockouts, towing to chargers. Niche operator, 8 vans, partnered with Lucid Roadside. SalisAuto deployment combines the Mobile vertical with elements of the EV vertical (HV safety, OEM diagnostic integration). **ARR:** SAR 42,000.

## 13. Related Topics & Cross-References

- `theme_02_vertical_plays/00_theme_overview.md`
- `theme_02_vertical_plays/01_fleet_management_vertical.md` — fleets are mobile-service customers
- `theme_02_vertical_plays/02_insurance_repair_vertical.md` — insurance partners overlap
- `theme_02_vertical_plays/03_ev_service_vertical.md` — EV mobile service
- `_TOPIC_FULL/11_mobile_apps.md` — mobile app architecture
- `_TOPIC_FULL/28_api_surface.md` — dispatch API

## 14. Sources & Further Reading

- Tawuniya Roadside Assistance — programme structure
- Najm Assistance — KSA roadside framework
- OEM Roadside programmes — Toyota, Hyundai, Lexus, Mercedes, BMW
- Google Maps Distance Matrix API documentation
- ServiceTitan / Jobber / Housecall Pro architectures (comparative reference)
- Saudi General Authority for Statistics — vehicle ownership / breakdown statistics

## 15. Audiences

- **Mobile Service & Roadside vertical sales specialists**
- **Mobile operator owners and operations heads** — primary buyer
- **Insurance partner operations teams** (Tawuniya, Najm, Bupa, MEDGULF) — secondary influencer
- **OEM roadside programme managers** — channel partners
- **Implementation consultants** — apply the mobile vertical configuration
- **CSMs** — manage the SLA performance motion
- **Marketing** — produces mobile vertical assets, often direct-to-consumer focused
- **Partner team** — manages insurance-assistance partnerships
