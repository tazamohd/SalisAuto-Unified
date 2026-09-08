# Multi-Branch Management

| | |
|---|---|
| **Audience** | Owners and general managers of multi-branch operators and franchise networks, platform administrators, implementation consultants, customer-success managers |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | `01_management_dashboard_and_kpis.md`, `02_approvals_workflow_and_audit_trail.md`, `../Admin & Maintenance/`, `../../b/08_Deployment & Maintenance/` |

## Summary

SALIS AUTO is multi-tenant by design: one platform serves many garages, and a garage may have many branches. This document explains the tenant, garage, and branch model, the Platform Administration console that provisions and governs tenants, the branch filters a head office uses in daily management, the five-phase onboarding playbook for chains and enterprise fleets, and the white-label branding that lets a franchise run under its own name. It is the companion to the single-garage documents and assumes the reader already runs at least one location.

## The tenancy model

| Level | What it is | Who governs it |
|---|---|---|
| Platform | The whole SALIS AUTO installation across all customers | `PLATFORM_ADMIN` |
| Tenant / garage | One customer account, identified by `garageId`; isolation is enforced at storage, API, session, and database layers | Garage `ADMIN` |
| Branch | A physical location inside a tenant; the tenant's Max Branches limit is set at creation (1 to 500) | Branch Manager role inside the tenant |

Practical consequences:

- Data never crosses tenants. A chain with a head office is one tenant with several branches, not several tenants.
- Roles are scoped to a tenant. Of the canonical role codes, only `PLATFORM_ADMIN` spans tenants; `ADMIN`, `MANAGER`, `ADVISOR`, `TECHNICIAN`, `ACCOUNTANT`, `PURCHASE_AGENT`, `HR_MANAGER`, and `CUSTOMER` are single-tenant.
- Plan tiers unlock modules and limits per tenant. The console uses `STARTER`, `PRO`, and `ENTERPRISE`; commercial documents describe Basic, Standard, and Premium plus bespoke Enterprise. Treat these as the same ladder with different labels and confirm the mapping for your contract.

## Provisioning a tenant (platform administrators)

1. Sign in as `PLATFORM_ADMIN` and open Platform Administration → Garages.
2. Click New Garage and complete: garage name, owner name, email, phone (required); VAT/TRN number (needed for ZATCA e-invoicing); address, city, country; subscription plan; Max Branches.
3. Click Create Garage. The tenant is active immediately.
4. Check the Billing tab shows the garage at the intended tier. Use Override only if the plan was wrong at creation.
5. Hand the owner their `ADMIN` credentials and require 2FA setup on first login.

The full onboarding checklist, including role setup, staff invitations, and supplier linking, is in the platform administration chapter of the user manual and repeated in `../Admin & Maintenance/`.

## Running several branches day to day

### Branch filters

- Technicians (`/technician-management`): the Filters card has a Garage selector defaulting to All Garages. Pick a branch to see only its technicians.
- Business Intelligence: the Garage selector is mandatory; the first garage loads automatically. Analyse one branch at a time and compare results in a spreadsheet or in Custom Reports.
- HR Management → Employees: filter by department; headcount by branch appears on the HR dashboard.
- Reports and Advanced Reports honour the garage and date filters and are the source of truth for real numbers.

### Head-office roles

| Need | Role | Notes |
|---|---|---|
| See everything, change settings | `ADMIN` (one or two people) | Owns Role Management and Security |
| Run a branch | Branch Manager (custom role built on `MANAGER`) | Approve leave, assign work, read branch analytics |
| Consolidated books | `ACCOUNTANT` | Sees all branches' financials; submits ZATCA |
| Central purchasing | `PURCHASE_AGENT` | Uses the Purchase Agent portal and Parts Network |
| People operations | `HR_MANAGER` | Staff directory, leave, payroll across branches |

Build branch-specific roles in Role Management by copying a default role and trimming permission groups (Dashboard, Customers, Vehicles, Job Cards, Inventory, Finance, HR, Settings) rather than editing System Administrator.

### Branch comparison pack (weekly)

1. Business Intelligence per branch, last 7 days: utilisation, peak hours, profit by service.
2. Reports → Revenue per branch, week on week.
3. Advanced Reports executive summary: low-stock alerts per branch.
4. HR dashboard: pending leave and reviews per branch.
5. One page per branch, one line per KPI, red/amber/green against the targets agreed in the steering committee.

## Onboarding a chain or fleet: the five-phase playbook

From the multi-branch and enterprise onboarding plan:

| Phase | Timing | Key outputs |
|---|---|---|
| 0 Discovery and contracting | Week 0 | Stakeholder map, current-state audit, signed success criteria, wave plan, steering committee charter, master agreement plus per-branch order forms |
| 1 Pilot branch | Weeks 1 to 3 | Tenant and branch provisioned, branding, users, roles, data migrated, Arabic on-site training, two-week shadow period, go-live readiness sign-off |
| 2 Wave rollout | Weeks 4 to 10 | 1 to 2 branches per week; per branch: 2 days data prep, 1 day configuration, 1 day training plus go-live, 2 days shadow support; local champion per branch |
| 3 Stabilisation | Weeks 11 to 13 | All branches live, daily health monitoring, weekly check-ins, issue burn-down |
| 4 Optimisation and business review | Months 4 to 6 | First QBR, branch KPIs, expansion and pricing alignment, renewal positioning |
| 5 Steady state | Month 7 onward | Monthly CSM check-in, quarterly QBR, annual strategic review |

Pilot selection rule: choose the branch with strong management and medium complexity, not the easiest and not the hardest.

### Data migration

- Mandatory: customers, vehicles, parts master, suppliers.
- Optional: historical job cards and historical invoices, imported read-only.
- ZATCA: only future invoices are issued from SALIS AUTO; historical archives remain at the source system.
- Tools: CSV and Excel import templates, connector for Zoho Books and Excel exports, custom ETL where needed.

### Integration topics for head office

- SSO (SAML or OIDC) for head-office users; Active Directory groups mapped to roles.
- Accounting export to the head-office system (Odoo, Zoho, SAP named in the plan).
- File-storage integration and custom reporting when required by the customer.

### Governance during rollout

Steering committee, rollout-specific risk register, issue log, weekly status to the project owner and monthly to the executive sponsor, and change requests routed through the steering committee.

### Failure modes and responses

| Symptom | Response |
|---|---|
| Branch manager resists | Escalate to project owner and executive sponsor |
| Branch IT delays | On-site presence and concrete date commitments |
| Data migration breaks | Roll back, clean-room re-import |
| Politics between branches | Steering committee mediation |
| Sponsor turnover | Immediate re-engagement of the replacement |

### Rollout KPIs

| KPI | Target |
|---|---|
| Pilot branch activation time | Under 21 days |
| All-branch activation (4 branches) | Under 90 days |
| QBR delivered on time | 100% |
| Net revenue retention, multi-branch | 105% or more in year 1 |
| Logo retention, chain and enterprise | 95% or more in year 1 |
| Go-live to first ZATCA-cleared invoice | Under 5 days |
| Sponsor retention on steering committee | 90% or more in year 1 |
| Chains willing to be a published reference | 50% or more |

## White-label branding for franchises

The white-label brief describes per-tenant branding stored in four tables (`tenantBranding`, `tenantFeatures`, `customPages`, `tenantEmailTemplates`) and applied at runtime by a theme loader that sets CSS variables, swaps the logo, updates the favicon, and rewrites the page title.

- Assets: main logo, light-mode logo, dark-mode logo, favicon.
- Colours: primary, secondary, accent, edited live in a colour-scheme editor.
- Typography: a font family with an optional separate heading font, chosen from Inter, Roboto, Open Sans, Lato, Montserrat, Poppins, and Playfair Display.
- Custom domain: a DNS CNAME to the platform host, plus a custom-domain row on the tenant; server middleware resolves the hostname to the tenant.
- Feature toggles per tenant: AI Chatbot, Predictive Maintenance, Parts Marketplace, Video Estimates, Barcode Scanner, Customer Portal.
- Branded invoice PDFs and branded email templates use the tenant logo and primary colour. A "Powered by" mark is on by default and can be switched off.

The brief marks the white-label system as planned v1.0 (dated 2025-11-03). Confirm which parts are live in your deployment before promising a franchise partner a custom domain.

## Open items

- Confirm the mapping between console plan codes (`STARTER`, `PRO`, `ENTERPRISE`) and commercial tiers (Basic, Standard, Premium, Enterprise) for contracts `[to confirm]`.
- Confirm whether SSO and Active Directory mapping are available in the current build or are delivered as enterprise integration work `[to confirm]`.
- Confirm live status of white-label custom domains and feature toggles per tenant.
