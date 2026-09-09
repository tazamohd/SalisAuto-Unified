# Access Model by Role

| | |
|---|---|
| **Audience** | Documentation lead, security and compliance officer, platform configurator, writers setting `roles:` |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | `02_confidentiality_classes.md`, `../Platforms/02_publishing_pipeline.md`, `../../Phase 2/Structure/02_metadata_and_tagging_scheme.md`, `../../../2/MASTER_RBAC_MATRIX.md` |

## Summary

The knowledge base has three audiences that must never be confused: the public, tenant users inside a garage (staff across 24 professional roles plus the garage's customers and suppliers), and internal SALIS AUTO staff. This document sets the visibility rule for each role, how tenant scoping and subscription plan gating apply, and where the rules are enforced. It does not change product permissions; it mirrors them so that an article is never shown to someone who cannot use the feature it describes.

## Three audience tiers

| Tier | Who | Authentication | Sees |
|---|---|---|---|
| Public | Anyone on the web, search engines, prospects | None | `public` class only |
| Tenant | Users signed in to a garage: the 24 professional roles, end customers, VIP clients, suppliers, purchase agents, parts-network members | Product session (Passport.js sessions, scoped by `garageId`) | `public` plus `tenant` class filtered by `roles:` and `plan_min` |
| Internal | SALIS AUTO employees and contractors: support, customer success, engineering, product, compliance | SSO to the internal surface | Everything except `restricted`, which needs an explicit grant |

Partners (resellers, integration partners, BNPL and insurance partners) are a fourth, narrow audience with a `partner` class; they authenticate to a partner space `[to confirm]` and see `public` plus `partner`.

## Role visibility table

Roles and scopes follow the 24-role catalogue (brief 13). The "Sees" column lists the KB categories a role reaches by default; `roles:` on an article can narrow further but never widen beyond the tier.

| Role | Scope | Primary portal | Sees (KB categories) |
|---|---|---|---|
| System Administrator | SYSTEM | Main dashboard | All tenant content; platform administration articles |
| Business Owner / Franchise Owner | GARAGE | Main dashboard | All tenant content |
| General Manager | GARAGE | Main dashboard | All tenant content |
| Garage Manager | GARAGE | Main dashboard | All tenant content |
| Branch Manager | BRANCH | Main dashboard | All tenant content except platform administration |
| Franchise Manager | FRANCHISE | Main dashboard | All tenant content plus multi-branch and franchise articles |
| Service Manager | BRANCH | Main dashboard | Start, Operations, Parts (read), Finance (invoicing), People (technicians), Growth (reports) |
| Service Advisor | BRANCH | Main dashboard | Start, Operations, Finance (estimates, invoices, payments), Growth (reviews) |
| Lead Technician | BRANCH | Technician portal | Start, Operations (technician portal, job cards, QC), Parts (lookup, request) |
| Technician | BRANCH | Technician portal | Start, Operations (technician portal), Parts (lookup, request) |
| Apprentice Technician | BRANCH | Technician portal | Start, Operations (technician portal, limited) |
| Quality Control Inspector | BRANCH | Quality control | Start, Operations (QC, job-card review) |
| Finance Manager | GARAGE | Accounting dashboard | Start, Finance, Growth (reports), Admin (subscription, billing) |
| Accountant | GARAGE | Accounting dashboard | Start, Finance, Growth (reports) |
| Parts Manager | BRANCH | Inventory | Start, Parts, Operations (job-card parts) |
| Inventory Controller | BRANCH | Inventory | Start, Parts |
| Purchase Agent | BRANCH | Purchase agent portal | Start, Parts (purchasing, suppliers), portal articles |
| Warehouse Manager | GARAGE | Inventory | Start, Parts |
| HR Manager | GARAGE | HR management | Start, People, Admin (users) |
| Receptionist | BRANCH | Appointments | Start, Operations (appointments, check-in, kiosk), Finance (record payment) |
| Call Center Agent | BRANCH | Call centre | Start, Operations (appointments, customers), Growth (campaign follow-up) |
| BDC Specialist | BRANCH | Marketing automation | Start, Growth (marketing, loyalty) |
| Customer Service Representative | BRANCH | Main dashboard | Start, Operations (customers, tracking), Growth (reviews) |
| Assistant | BRANCH | Main dashboard | Start; other categories per `roles:` |
| Compliance Officer | GARAGE | Compliance | Start, Finance (ZATCA, VAT, Zakat), Admin (compliance, PDPL, audit) |
| Marketing Manager | GARAGE | Marketing automation | Start, Growth |
| Fleet Manager | GARAGE | Fleet management | Start, Operations (fleet, vehicles), Growth (reports) |
| Data Analyst / Business Analyst | GARAGE | BI dashboard | Start, Growth (analytics, custom reports) |
| AI Automation Specialist | GARAGE | AI automation | Start, Platform (AI, automation) |
| Customer Success Manager | GARAGE | Customer profiles | Start, Operations (customers), Growth (loyalty, reviews) |

External portal users:

| User | Portal | Sees |
|---|---|---|
| Customer | Customer portal, customer mobile PWA, kiosk | `public` plus tenant articles tagged `persona:end-customer` |
| VIP client | VIP portal | As Customer plus VIP articles |
| Vendor / Supplier | Vendor portal | `public` plus tenant articles tagged `persona:supplier` |
| B2B Parts Network member | Parts network | `public` plus parts-network articles |
| External Compliance Officer | Compliance (read) | Compliance articles marked for external auditors `[to confirm]` |

The live RBAC matrix (generated 2026-08-30) enforces 14 roles across 28 modules, and the user manual names 6 application roles; the 24-role catalogue is the product description. The KB tags with the 24-role vocabulary and the pipeline maps each to the enforced role at publish time `[to confirm]` mapping table.

## Tenant scoping

1. Tenant-class articles are served only inside an authenticated session; the session's `garageId` is not used to vary content, because articles are not tenant-specific.
2. Tenant-specific notes (custom configuration, deal terms, integration credentials) are never KB articles; they are `restricted` internal records.
3. White-label or custom-domain tenants `[to confirm]` may hide the SALIS AUTO help centre branding but see the same tenant content.

## Plan gating

`plan_min` on an article hides it from users whose garage is on a lower tier, mirroring the product's sidebar filtering by role and minimum subscription plan. Tiers per the fact sheet: Basic, Standard, Premium, plus bespoke Enterprise. An article about a Premium feature is still discoverable in search results for lower tiers with an "available on Premium" marker, so that the KB supports upgrade decisions rather than hiding features.

## Enforcement points

| Point | Mechanism |
|---|---|
| Authoring | Front-matter validation rejects `confidentiality` and `roles` combinations that are inconsistent (Phase 2 rules) |
| Build | Separate builds per tier; internal content is never in the public build artefact |
| Serve (in-app) | The help centre route checks session role and plan before returning an article; deep links to hidden articles return the category page, not a 404 that confirms existence |
| Serve (web) | Public site has no authentication; tenant and internal content is not present in it |
| Search | Each tier has its own index; the AI assistant retrieves only from indexes the requesting role can see |
| Audit | Quarterly sample of 20 articles per tier checked for correct class and role tags |

## Requests and exceptions

- A writer who needs an article visible to a role outside the default table adds the role to `roles:` and names the reason in the pull request.
- Widening an article from tenant to public follows the sanitisation protocol in `02_confidentiality_classes.md`.
- Access to `restricted` content is granted per person by the content owner and logged.

## Open items

- `[to confirm]` Mapping table from the 24 catalogue roles to the 14 enforced roles.
- `[to confirm]` Partner authentication surface.
- `[to confirm]` Whether external compliance officers get a KB view or only a document room.
- `[to confirm]` White-label tenants and help-centre branding.
