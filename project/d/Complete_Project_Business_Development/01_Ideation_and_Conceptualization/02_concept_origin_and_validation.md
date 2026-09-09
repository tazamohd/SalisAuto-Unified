# Concept Origin and Validation

| | |
|---|---|
| **Audience** | Founder, co-founders, investors, senior hires |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | [01_problem_statement_and_opportunity.md](01_problem_statement_and_opportunity.md), [../08_Product_or_Service_Development/02_release_history_and_phases.md](../08_Product_or_Service_Development/02_release_history_and_phases.md), <../../Lettered_Project_Structure/A Ideation and Conceptualization/> |

## Summary

This document traces how the SALIS AUTO concept was formed and tested. It covers the founder's path to the problem, the founding-team formation, the original "three-system" framing, the deliberately narrow first product, the design-partner loop used to validate it, and the first ten customers who proved the product could be sold. It exists so that the validation logic, not just the outcome, is preserved.

## The founder's path to the problem

The founder, Motaz Mohammed (the name behind the MotazMohd repository conventions), arrived at the problem through three threads of experience rather than from a desire to "build a SaaS company".

| Thread | What it contributed |
|---|---|
| Automotive operations | The ability to sit with a service manager for an hour and produce a workflow diagram the manager recognises as their real operation |
| Software engineering and product | Architectural choices that hold under scale (React + Node + PostgreSQL + Drizzle ORM), and the discipline behind 100+ modules, 24-role RBAC and the AI Governance v2.0.0 package |
| KSA enterprise sales context | The in-person meeting, the relationship network, family-business procurement, and the patience for a 9 to 12 month enterprise cycle |

The founder's own summary: ten years of watching this specific problem fail to be solved, and the reasons it failed no longer applied.

## The founding team

The company was founded in 2023 in Riyadh by the founder plus two early co-builders.

- **Co-founder / CTO**, recruited from the founder's professional network in late 2022. Owns engineering, the production stack and AI integration; chose the modular-monolith architecture and the early platform-as-a-service hosting before the migration to a KSA-resident production stack.
- **Co-founder / Head of Growth (COO)**, from a regional SaaS, dealer-group or consulting background. Owns the early customer-acquisition motion, the parts-supplier partnerships and the lead-investor relationship.
- **Early team.** Roughly 12 to 15 people by Q1 2024, 8 of the first 12 being engineers, plus one or two product designers, a head of customer success, two field sales executives and an operations coordinator. Hiring deliberately favoured Arabic fluency and Saudi context. Headcount reached 40 to 50 by Q1 2025 and 70 by the 2026 closure report.
- **Equity.** CTO and COO each hold high-single-digit stakes at founding; an ESOP of 10 to 12% was reserved at founding and topped up to 12 to 15% post-money by Series A.

## From "three systems" to one platform

The earliest planning material split the concept into three cooperating systems: GMS (garage management), SP (spare parts) and Clients (CRM), talking over internal REST with GraphQL suggested for cross-source queries. A whitepaper-era proposal went further and described a Node + MongoDB + AWS microservices estate.

The shipped product collapsed all of this into a single modular monolith (React 18 + TypeScript + Vite frontend, Express + Node backend, PostgreSQL via Drizzle ORM, Redis for cache and queues) served from one port. The consolidation was a deliberate strategic bet by a three-person engineering team in mid-2023 and is recorded as Bet 1 in the strategic-planning stage.

## The first product (Q4 2023)

The first commercial version was deliberately narrower than the product today.

| Module | Why it shipped first |
|---|---|
| Job card (VIN, customer, vehicle, complaint, technician, parts, labour) | Core operation |
| Customer (contact, vehicle ownership, service history) | Required by the job card |
| Inventory (parts master, stock, basic reorder) | Required for parts on the job card |
| Invoicing (ZATCA Phase 2 certified e-invoice with QR) | The forcing function |
| Reporting (daily revenue, jobs by status, technician utilisation) | The question every owner asks every day |
| Roles (Owner, Manager, Service Advisor, Technician, Cashier) | Minimum viable RBAC |

Not in the first product: the full bilingual accounting suite, the B2B Parts Network (Year 2), the AI Service Advisor (Q2 2024), white-label multi-tenant (Q3 2024), the HR module (Q4 2024), BNPL integrations (Q1 2025), the insurance-claims assistant (Q3 2025), native mobile apps, and the IoT and digital-twin stack that now lives in the Enterprise tier.

Launch pricing was two tiers, Basic at SAR 600 a month and Premium at SAR 1,500 a month, billed monthly with no annual commitment to lower the activation barrier. Within twelve months pricing moved to three tiers (Basic SAR 800, Premium SAR 2,000, Enterprise SAR 5,000 to 10,000) with annual contracts the default above Basic. The launch headline was "ZATCA Phase 2 certified garage management built for Saudi Arabia", not "AI-powered".

## The validation loop

The planning library prescribes a design-partner programme before any public launch, and the origin story shows the same loop in practice.

1. **Select five design partners** across Riyadh, Jeddah and Dammam: a mix of 5-, 10- and 20-bay shops, one already on competing software, one fully paper-based, and an owner willing to spend two hours a week with the team.
2. **Offer** free use through the first year, a direct line to the founder, a co-branded launch announcement and a lifetime discount on the next tier.
3. **Run a cadence** of weekly 30-minute check-ins, an on-site visit every four weeks, and a joint retrospective at the end of each phase.
4. **Test the four founding assumptions** with explicit thresholds:

| Assumption | Validation method | Decision threshold |
|---|---|---|
| Garages will pay for a mid tier (Growth at SAR 599 in the planning model) | 20 paid pilots in months 4 to 6 | At least 14 of 20 renew at month 3 |
| ZATCA Phase 2 readiness is a top-3 buying trigger | 25 owner interviews | At least 18 cite it as top-3 |
| Multi-role permissions matter above 10 bays | Pilot data | At least 70% of mid-tier pilots enable 3+ roles |
| Customer-portal usage is non-zero | Pilot telemetry | At least 30% of completed jobs get a portal view |

5. **Shorten the pilot** as the product hardens: the free pilot fell from 4 to 6 weeks to 2 to 3 weeks.

## The first ten customers

The first ten were a deliberate mix chosen to pressure-test six sub-segments before the motion was handed to a sales function.

| Customer | Profile | What it taught |
|---|---|---|
| 1 | Riyadh multi-branch independent, 4 branches, ~35 staff, owner a personal contact | Co-designed the job-card workflow; became the reference account |
| 2 | Jeddah single-branch, 8 staff, paper invoicing about to be non-compliant | The SMB prototype: full price, monthly, converted to annual after 90 days |
| 3 | Regional dealer group, 12 branches, single-branch pilot first | Six-month pilot plus six-month rollout taught multi-tenant handling |
| 4 | Workshop tied to an ~80-vehicle logistics fleet | Drove the customer-portal fleet-management features |
| 5 | Insurance-network approved workshop | Origin of the AI Insurance Claims Assistant |
| 6 to 10 | Multi-bay independents, single-brand specialists, a small commercial-vehicle operation | Six distinct use cases validated by customer ten |

The conversion pattern was consistent: founder or COO led the first meeting, the owner-operator ran the technical evaluation with the service manager present, ZATCA compliance opened the door, operational efficiency closed, and the contract was signed in person. First paying customers were live in Q1 2024; the company crossed 100 customers in November 2024 and 200 by March 2026.

## Open items

- The founder narrative describes the co-founders' prior employers as alternatives ("either... or..."); confirm the actual backgrounds before external use `[to confirm]`.
- Confirm whether the design-partner thresholds above were met as written or adjusted during 2023 to 2024 `[to confirm]`.
