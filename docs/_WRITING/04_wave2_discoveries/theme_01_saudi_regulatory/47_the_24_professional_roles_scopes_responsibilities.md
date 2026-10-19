# The 24 Professional Roles Scopes Responsibilities

_Wave-2 discovery doc drafted on 2026-06-18 for theme `theme_01_saudi_regulatory`. Source: `_ORGANIZED/overview/the_24_professional_roles_scopes_responsibilities_portals_rbac_v3.md`. Target ~2500 words. This sub-topic is NEW to the theme - watcher detected the gap; this doc explains why it matters now._

## Executive summary

SalisAuto / SLIS-GMS ships with a 24-role catalogue (25 if Apprentice Technician is counted as a distinct sub-role of Technician) that covers every persona involved in a multi-branch garage operation, from the System Administrator who configures the platform down to the technician who turns the wrench and the customer who books a service through the portal. The catalogue is stratified into four scopes — **SYSTEM**, **GARAGE**, **BRANCH**, and **FRANCHISE** — and is supplemented by an external portal-role layer that includes Vendor / Supplier users, Customer Portal users, VIP Client Portal users, B2B Parts Network members, and External Compliance Officers. Each professional role maps to a primary portal route (for example `/dashboard`, `/technician-portal`, `/hr-management`, `/accounting-dashboard`, `/client/dashboard`), a default personalized dashboard, a set of responsibilities, and an RBAC permission template. Roles attach to users at the branch level through the `userRoleBranch` joi

## Why this sub-topic matters now

The watcher detected `_ORGANIZED/overview/the_24_professional_roles_scopes_responsibilities_portals_rbac_v3.md` as material that belongs in theme `theme_01_saudi_regulatory` but was not yet covered by any wave-1 expansion. This doc surfaces the sub-topic so future curation can decide whether to merge it into an existing expansion, promote it to its own expansion, or quarantine it.

## Source-document core facts

This document is the authoritative reference for that catalogue. Role Catalogue Overview & Scoping Model 2. System-Level Roles 3. Garage-Level Roles — Executive, Finance, HR, Marketing, Inventory 4.

## Connection to the parent theme

Branch-Level Roles — Service Operations, Quality, Customer-Facing 5. Specialized & Analytics Roles 6. External Portal Roles 7. Role-Permission Matrix 8.

## Differences from existing wave-1 expansions

Branch-Level Scoping, Multi-Role Users, Permission Overrides 9. Seeded Demo Roster (70 Staff + 200 Customers) 10. Role-Filtered Navigation and Plan Gating 11. Implementation Use Cases 12.

## Open questions raised

Cross-References & Sources --- SalisAuto's 24-role catalogue is the canonical source of truth for RBAC across the platform. The catalogue is intentionally exhaustive: rather than rely on a few generic roles like "Admin / Manager / Technician / Customer" (the legacy 4-role view documented in `ADMINISTRATOR_GUIDE.md` for backward compatibility), the production system distinguishes 24 professional roles so that permissions, dashboards, and portal experiences can be tuned per real-world job function. The reason this matters operationally is that a single garage might employ a Garage Manager, a Service Manager, a Service Advisor, a Lead Technician, and several Technicians — and each of those people has different needs, different data they should see, and different actions they are authorized to take. Collapsing them into "Manager" or "Technician" loses fidelity and creates security gaps.

## Recommended next steps

Roles are stratified into four scopes that determine the breadth of data and configuration each role can touch: | Scope | Meaning | Example Roles | |---|---|---| | **SYSTEM** | Platform-wide, cross-tenant | System Administrator | | **GARAGE** | All branches of one garage / tenant | Business Owner, General Manager, Garage Manager, HR Manager, Finance Manager, Accountant, Marketing Manager, Warehouse Manager, Parts Manager, Purchase Agent (in some configurations), Compliance Officer, Data Analyst, AI Automation Specialist, Customer Success Manager, Fleet Manager | | **BRANCH** | One physical location | Branch Manager, Service Manager, Service Advisor, Lead Technician, Technician, Apprentice Technician, Inventory Controller, Receptionist, Call Center Agent, BDC Specialist, Customer Service Representative, Assistant, QC Inspector | | **FRANCHISE** | Multi-branch enterprise oversight | Franchise Manager / Franchise Owner | Scope determines which `garageId`, `branchId`, or `franchiseId` filters are automatically applied to every database query a user can execute. A Garage Manager's queries are auto-scoped to their `garageId`; a Branch Manager's queries are further restricted to their `branchId`; a Franchise Manager's queries can span all garages within their franchise. For convenience and to avoid repeating long role lists in route guards, SalisAuto exposes nine **role groups** that act as cross-role matchers: ``` ADMIN → System Administrator MANAGEMENT → Business Owner, GM, Garage Manager, Branch Manager, Service Manager, Franchise Manager SERVICE_OPERATIONS → Service Manager, Service Advisor, Lead Technician, Technician, Apprentice Technician FINANCE → Finance Manager, Accountant HR → HR Manager INVENTORY → Warehouse Manager, Parts Manager, Inventory Controller, Purchase Agent CUSTOMER_FACING → Service Advisor, Receptionist, Call Center Agent, Customer Service Representative, BDC Specialist, Customer Success Manager ANALYTICS → Data Analyst, Business Analyst COMPLIANCE → Compliance Officer, QC Inspector TECHNOLOGY → AI Automation Specialist ``` These groups are used both by frontend `<RoleGuard roles={[...]}>` components and by backend `requireRole([...])` middleware so that, for example, every page under `/accounting/*` can be gated by `FINANCE` without enumerating both Finance Manager and Accountant on every route. Every role has a personalized landing dashboard that is rendered automatically on first login.

## Practical use case

**Curation triage.** A knowledge owner reviewing the `theme_01_saudi_regulatory` theme should use this doc to decide:
1. Is this sub-topic substantive enough to promote to a wave-1 expansion?
2. Should it be merged into an existing expansion?
3. Or should it be quarantined as low-signal?

## Sources

- `_ORGANIZED/overview/the_24_professional_roles_scopes_responsibilities_portals_rbac_v3.md`

## Related topics

- Theme overview: `_WRITING/03_wave1_expansion/theme_01_saudi_regulatory/00_theme_overview.md`
- Wave-1 expansions in the same theme: `_WRITING/03_wave1_expansion/theme_01_saudi_regulatory/`

## Audiences

- Knowledge owners curating wave-2 discoveries.
- Theme leads deciding promotion/merge/quarantine.
- Watcher operators auditing the discovery pipeline.
