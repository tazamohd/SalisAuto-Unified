# Platform at a Glance

| | |
|---|---|
| **Audience** | Executives, evaluators, sales engineers, new hires needing the shape of the system fast |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | `01_executive_summary.md`, `../2-Technical and System Specification Documents_/01_system_specification.md`, `../3-Product and Module Documentation_/01_module_catalogue.md` |

## Summary

A single reference page for the size and shape of SALIS AUTO: how much of it there is, what it is built on, who uses which interface, and what it is obliged to comply with. Every figure here is repeated consistently across the documentation set.

## Scale

| Measure | Value |
|---|---|
| Modules | 156 or more |
| Interface pages | 235 |
| Database tables | 320 or more at the original count; the shipped schema has grown to 407 |
| API endpoints | Over 1,000. The legacy monolith carries about 1,100 routes; the modular catalogue covers about 483 endpoints across roughly 110 route files |
| Professional roles | 24 |
| Navigation groups | 18, organised by workflow rather than by data type |
| Interface languages | 7, with over 2,000 translation keys |

## Technology

| Layer | Choice |
|---|---|
| Client | React 18 with TypeScript, built by Vite, styled with Tailwind and shadcn/ui components |
| Client routing and state | wouter for routing, TanStack Query version 5 for server state |
| Server | Node and Express in TypeScript, Zod for boundary validation |
| Data | PostgreSQL through Drizzle ORM, Redis for caching and sessions |
| Realtime | WebSockets for live bay occupancy, job status, and notifications |
| Identity | Passport.js with PostgreSQL-backed sessions, role-based access control across 24 roles |
| Production stack | Docker Compose with Caddy, PostgreSQL, Redis, and Uptime Kuma |
| Design system | Version 14.0.0, dark-first, targeting WCAG 2.1 AA |

## Interfaces and who uses them

| Interface | Primary user |
|---|---|
| Main dashboard | Owner, manager, service advisor, accountant, administrator |
| Technician desktop and mobile | Technicians on the workshop floor |
| Customer portal | Vehicle owners tracking a repair, approving estimates, paying |
| Customer mobile progressive web app | Vehicle owners booking and tracking from a phone |
| VIP client portal | High-value and contract customers |
| Vendor and supplier portal | Parts suppliers responding to requests and orders |
| Purchase agent workspace | Buyers running quotations, price comparison, delivery tracking |
| Parts network | Garages trading parts availability across the network |
| Kiosk check-in | Walk-in customers at reception |

Native iOS and Android applications are on the roadmap; the mobile experience today is a progressive web app.

## Intelligence layer

Assistant and chatbot for staff and customers, predictive maintenance and diagnostics, smart scheduling and technician assignment, routing optimisation, dynamic pricing and price optimisation, smart parts recommendation and inventory forecasting, computer-vision quality control, and a retrieval-augmented assistant over the platform's own documentation. Model access runs through a provider abstraction; governance follows an internal AI framework aligned to the national AI ethics principles.

## Compliance surface

| Obligation | How the platform meets it |
|---|---|
| ZATCA Phase 2 e-invoicing | Invoice validation, QR generation, and clearance submission built into the invoicing flow |
| VAT | 15 percent calculated automatically on every invoice line |
| Zakat | 2.5 percent supported in the accounting module |
| GOSI and labour law | Payroll, contracts, leave, and end-of-service handling in HR |
| Nitaqat | Saudization ratios tracked against workforce records |
| Personal data protection | Consent, retention, subject-access, and deletion handling per PDPL |
| Cybersecurity controls | Access control, logging, encryption, and monitoring mapped to national essential controls |
| Records retention | Five-year invoice archival, immutable audit trail, blockchain-backed service history using SHA-256 hashing |

## Service levels

| Tier | Uptime | Maximum monthly downtime | Service credit |
|---|---|---|---|
| Basic | 99.5 percent | About 3.6 hours | 5 percent of monthly fee |
| Standard | 99.9 percent | About 43 minutes | 10 percent |
| Premium | 99.95 percent | About 22 minutes | 15 percent |

Performance targets: initial page load under 3 seconds, average API response under 200 milliseconds, 95th percentile under 500 milliseconds, 99th percentile database query under 2 seconds.

## Open items

- The gap between the original 320-table count and the shipped 407-table schema reflects growth after the early documentation was written. Use 407 when describing the current system.
- Native mobile application timing is set in the mobile roadmap, not here. `[to confirm]`
