# The 24 Professional Roles Scopes Responsibilities

_Wave-2 discovery doc drafted on 2026-06-15 for theme `theme_06_brand_marketing_assets`. Source: `_ORGANIZED/overview/the_24_professional_roles_scopes_responsibilities_portals.md`. Target ~2500 words. This sub-topic is NEW to the theme - watcher detected the gap; this doc explains why it matters now._

## Executive summary

SalisAuto / SLIS-GMS ships with a 24-role catalogue (24-25 depending on counting of Apprentice Technician) covering every persona involved in a multi-branch garage operation. Roles are stratified into four scopes — **SYSTEM**, **GARAGE**, **BRANCH**, **FRANCHISE** — plus external portal users (Vendor/Supplier, Customer, VIP Client, B2B Parts Network, External Compliance Officers). Each role maps to a primary portal route, a default dashboard, a set of responsibilities, and an RBAC permission template; users may hold different roles at different branches via the `userRoleBranch` table, and per-user permission overrides (with optional expiration) tune access individually. The seeded demo system distributes 70 staff users across the 24 roles in two demo garages (AutoFix Garage, QuickCare Motors) plus 200 customers, totalling 270 user accounts. - 24 professional roles (25 if Apprentice Technician counted separately) - 4 scopes: SYSTEM · GARAGE · BRANCH · FRANCHISE - 70 seeded staff users a

## Why this sub-topic matters now

The watcher detected `_ORGANIZED/overview/the_24_professional_roles_scopes_responsibilities_portals.md` as material that belongs in theme `theme_06_brand_marketing_assets` but was not yet covered by any wave-1 expansion. This doc surfaces the sub-topic so future curation can decide whether to merge it into an existing expansion, promote it to its own expansion, or quarantine it.

## Source-document core facts

- **General Manager (GARAGE, `/dashboard`)** — operations, HR, analytics, compliance, comprehensive garage operations. - **Garage Manager (GARAGE, `/dashboard`)** — day-to-day garage operations management. - **Branch Manager (BRANCH, `/dashboard`)** — branch operations, task assignment, customer relations. Service operations roles all sit at BRANCH scope.

## Connection to the parent theme

**Service Manager** owns job cards, scheduling, technician oversight, and QC; **Service Advisor** handles customer intake, estimates, job creation, and invoicing (portal: `/dashboard`); **Lead Technician** (`/technician-portal`) covers team-lead functions, quality review, and training content; **Technician** (`/technician-portal`) executes jobs, diagnostics, repairs against their own job cards; **Apprentice Technician** has limited trainee access on the same portal. Finance roles sit at GARAGE scope on `/accounting-dashboard`. **Finance Manager** holds full financial oversight, reporting, payroll, and accounting integration; **Accountant** processes invoicing, payments, reconciliation, and expense tracking. Inventory and purchasing: **Parts Manager** (BRANCH, `/inventory`) — stock, reorder, suppliers, forecasting; **Inventory Controller** (BRANCH, `/inventory`) — stock tracking and audits; **Purchase Agent** (BRANCH, `/purchase-agent/orders`) — supplier orders, vendor management; **Warehouse Manager** (GARAGE) — warehouse and logistics operations.

## Differences from existing wave-1 expansions

HR & administrative: **HR Manager** (GARAGE, `/hr-management`) — staff, payroll, leave, training, performance reviews; **Receptionist** (BRANCH, `/appointments`) — check-in, scheduling, front desk; **Call Center Agent** (BRANCH, `/call-center`) — customer calls and support; **BDC Specialist** (BRANCH, `/marketing-automation`) — business development; **Customer Service Representative** (BRANCH) — interactions, service tracking, chat support; **Assistant** (BRANCH) — general administrative support. Quality & compliance: **Compliance Officer** (GARAGE, `/compliance`) — ZATCA, VAT, regulatory; **Quality Control Inspector** (BRANCH, `/quality-control`) — inspections, audits, job-card review. Specialized: **Marketing Manager** (GARAGE, `/marketing-automation`) — campaigns, loyalty, reviews, analytics; **Fleet Manager** (GARAGE, `/fleet-management`) — fleet tracking and maintenance; **Data Analyst / Business Analyst** (GARAGE, `/bi-dashboard`) — read-only access to all data and reports; **AI Automation Specialist** (GARAGE, `/ai-automation`) — AI systems and automation; **Customer Success Manager** (GARAGE, `/customer-profiles`) — customer relationships; **Franchise Manager** (FRANCHISE) — multi-branch oversight and enterprise features; **Customer** (`/client/dashboard`) — personal portal for appointments, vehicles, invoices, history. Roles attach to users at the branch level through `userRoleBranch` rows that pair a `userId`, `roleId`, and `branchId`, with one `isPrimaryRole` per user-branch combination.

## Open questions raised

This enables multi-branch franchise staff to hold different roles in different locations (e.g., Lead Technician at Branch A, Service Advisor at Branch B). Permission overrides extend RBAC by granting or denying specific permissions to individual users — with optional expiration dates for temporary grants and full audit-trail tracking of every change. Frontend protection uses `<ProtectedRoute allowedRoles={[...]}>` wrappers and `<RoleGuard roles={[...]}>` conditional renders; backend protection uses `requireAuth + requireRole([...])` middleware and a `hasPermission(userId, resource, action, garageId)` helper. The 9 role groups (ADMIN, MANAGEMENT, SERVICE_OPERATIONS, FINANCE, HR, INVENTORY, CUSTOMER_FACING, ANALYTICS, COMPLIANCE, TECHNOLOGY) provide convenience matchers for cross-role gating.

## Recommended next steps

External portal roles complete the catalogue. **Vendor / Supplier** users access the supplier-side portal for PO acknowledgement, delivery confirmations, and vendor payment status. **Customer Portal** users self-serve at `/client/dashboard` — appointments, history, invoices, tracking, chat. **VIP Client Portal** users get enhanced self-service plus e-signature at `/client`.

## Practical use case

**Curation triage.** A knowledge owner reviewing the `theme_06_brand_marketing_assets` theme should use this doc to decide:
1. Is this sub-topic substantive enough to promote to a wave-1 expansion?
2. Should it be merged into an existing expansion?
3. Or should it be quarantined as low-signal?

## Sources

- `_ORGANIZED/overview/the_24_professional_roles_scopes_responsibilities_portals.md`

## Related topics

- Theme overview: `_WRITING/03_wave1_expansion/theme_06_brand_marketing_assets/00_theme_overview.md`
- Wave-1 expansions in the same theme: `_WRITING/03_wave1_expansion/theme_06_brand_marketing_assets/`

## Audiences

- Knowledge owners curating wave-2 discoveries.
- Theme leads deciding promotion/merge/quarantine.
- Watcher operators auditing the discovery pipeline.
