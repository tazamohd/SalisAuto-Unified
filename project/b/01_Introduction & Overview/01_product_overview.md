# Product Overview

| | |
|---|---|
| **Audience** | Sales engineers, onboarding leads, partners, executives, technical buyers |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | `02_vision_pillars_and_objectives.md`, `03_platform_scale_and_capabilities.md`, `../06_Product & Module Documentation/01_module_catalogue_by_navigation_group.md` |

## Summary

SALIS AUTO is a multi-tenant SaaS automotive ERP that unifies field service and full garage management for the Saudi and MENA market. This document explains who it serves, how the product is organised for daily use, which portals and integrations it exposes, and how it is positioned against the alternatives a buyer will compare it with.

## Who it is for

SALIS AUTO is a multi-sided platform. Three groups touch it directly, and several external parties reach it through dedicated portals.

| Audience | Examples | Primary surface |
|---|---|---|
| Auto-business owners and staff | Independent garages (1 to 5 locations), multi-branch operators, franchise networks, OEM service centres, fleet operators, mobile mechanics, specialty shops, insurance repair networks | Main dashboard with the 18-group sidebar |
| Service seekers | Retail vehicle owners (B2C) and corporate or fleet accounts (B2B) | Customer Portal, VIP Client Portal, customer mobile PWA, kiosk, public tracking link |
| Supply-side partners | Parts suppliers, purchase agents, B2B parts network members | Vendor/Supplier portal, Purchase Agent portal, Parts Network portal |

The primary market is the Kingdom of Saudi Arabia. Briefs describe the Saudi automotive service industry as SAR 18.5 billion in 2025 across roughly 85,000 garages, only 12% digitised, growing at 8.2% CAGR through 2030. Later planning documents use different sizing (SAR 25 to 30 billion aftermarket, about 25,000 independent garages, or 17,300 workshops with a SAR 311 million SaaS TAM); the discrepancy reflects different definitions of "garage" and should be reconciled before external use.

## How the product is organised: 18 workflow navigation groups

The sidebar follows the natural sequence of a workshop day rather than a list of features. The 28 flat menu items of the original design were regrouped on 17 October 2025 into 18 collapsible groups covering 156+ modules across 121 unique routes.

| # | Group | What a user does there |
|---|---|---|
| 1 | Dashboard & Overview | KPIs, real-time service bay monitor, auto reordering, loyalty |
| 2 | Customer Intake & Appointments | Customers, appointments, calendar, reminders, kiosk check-in |
| 3 | Vehicle Management | Vehicle registry, history, VIN decoder, fleet, loaners |
| 4 | Inspection & Check-In | Inspections, checklists, digital walkaround, cameras, plate recognition |
| 5 | Diagnostics & Assessment | OBD, AI damage assessment, health monitoring, predictive maintenance, OCR |
| 6 | Service Planning & Scheduling | Job cards, tasks, templates, workshop calendar, AI scheduling, estimates, price optimiser |
| 7 | Parts & Inventory | 14 modules from inventory and suppliers to marketplace, parts network, barcode scanning |
| 8 | Service Execution & Operations | Technician portal and management, towing, storage, tires, route optimiser |
| 9 | Quality & Delivery | Contracts, warranty, calibration, ISO 9001 QMS, knowledge base |
| 10 | Billing & Payments | Invoicing, refunds, payroll, Stripe, and the bilingual 10-module accounting suite |
| 11 | Analytics & Business Intelligence | Reports, custom reports, BI, profit and LTV analysis, heat maps, fraud detection |
| 12 | Customer Experience & Growth | 19 modules: marketing, loyalty, referrals, reviews, chat, AI chatbot, social |
| 13 | Team & HR Management | HR, time and payroll, timesheets, performance reviews, training LMS |
| 14 | Compliance & Safety | Environmental, safety incidents, insurance claims, ZATCA/VAT/Zakat compliance |
| 15 | Enterprise & Franchise | Franchise management, OEM software, globalisation, telematics, blockchain history, smart contracts |
| 16 | Emerging Technologies | AR, VR, drones, wearables, digital twin, vision QC, IoT, edge, energy |
| 17 | AI & Automation Hub | AI automation controls, call centre, parts availability |
| 18 | System & Settings | Settings, security, backup, widgets, notifications, documents, import/export, integrations, signage |

Each group is filtered by role. A technician sees only Dashboard, Service Execution, and Parts & Inventory. An accountant sees Dashboard, Billing, and Analytics. Admin and Super Admin see everything.

## Portals

The same backend serves several audiences through different layouts.

| Portal | Audience | Typical contents |
|---|---|---|
| Main Dashboard | Staff and management | Full 18-group sidebar, role-filtered |
| Technician Portal (desktop and mobile PWA) | Technicians | My Jobs, Time Clock, Parts, Attendance, Guides, Docs |
| Customer Portal | Retail customers | Vehicles, appointments, invoices, history, live tracking, reviews |
| VIP Client Portal | Corporate and fleet accounts | Enhanced self-service, e-signature, consolidated billing |
| Customer Mobile PWA | Retail customers on phones | Booking wizard, payments, tracking |
| Purchase Agent Portal | Buyers | Orders, quotes, suppliers, prices, inventory, tracking, reports |
| Vendor/Supplier Portal | Suppliers | PO acknowledgement, delivery confirmation, payment status |
| Parts Network | Member garages and suppliers | Multi-supplier quoting and inter-garage sharing |
| Kiosk Check-In | Walk-in customers | Large-button tablet check-in |
| Public Tracking | Anyone with an SMS token | No-login job status page |

## Integrations

| Category | Providers |
|---|---|
| Payments | Stripe, PayPal, Mada, Apple Pay, Google Pay; STC Pay and regional gateways on the roadmap |
| Messaging | WhatsApp Business (primary KSA channel), Twilio SMS and voice, Gmail |
| Calendar | Google Calendar sync |
| Accounting export | QuickBooks, Xero, Sage, FreshBooks |
| Vehicle data | NHTSA VIN decode, TecDoc parts catalogue |
| AI | OpenAI GPT-4o (GPT-5 referenced in some documents), GPT-4o-mini for sentiment, Whisper for voice |
| Devices | MQTT IoT sensors, OBD, barcode and QR via the browser camera |
| Government | ZATCA Fatoorah Phase 1 QR and Phase 2 clearance API |

## Positioning against alternatives

| Alternative | Where it falls short | SALIS AUTO answer |
|---|---|---|
| Legacy desktop DMS | On-premise, single-branch, no Arabic RTL, no ZATCA Phase 2 | Cloud-native, multi-tenant, Arabic-first, ZATCA-certified |
| Generic ERP (SAP, Oracle, Odoo, Zoho) | No garage workflow, expensive customisation, weak Arabic | Vertical depth built for workshops |
| Simple billing apps | Invoicing only, no operations, HR, or CRM | Full ERP from intake to delivery |
| International garage software | English-only, USD pricing, no Saudi compliance | Local compliance, SAR pricing, Hijri calendar |
| Paper, Excel, WhatsApp | No audit trail, ZATCA penalty risk | Immutable audit log, e-invoicing |

Four sales pillars summarise the pitch: industry-specific, unified ecosystem (replaces 10 to 15 tools with documented licensing savings of SAR 15,000 to 40,000 per year), faster and easier (4 to 6 week SaaS implementation), and modern technology with security (AI, cloud, PDPL).

Early-adopter deployments are documented as delivering 20 to 30% administrative overhead reduction, 40% fewer scheduling conflicts, 15% higher bay utilisation, and 60% fewer no-shows.

## Open items

- Market sizing should be reconciled into a single set of figures (85,000 garages vs 25,000 vs 17,300) before use in external material.
- STC Pay integration status (roadmap vs live) `[to confirm]`.
