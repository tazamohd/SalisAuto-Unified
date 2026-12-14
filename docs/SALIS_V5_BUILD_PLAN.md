# SALIS AUTO — v5.0 Build Plan

**Status:** proposed, not yet approved
**Baseline:** `origin/main` at `d289cd01c`, CI run `38761161512` (red)
**Scope source:** SALIS Platform Master Document v5.0 (October 2026)
**Companion evidence:** `docs/99_ARCHIVE/session-records/salis-platform-v4-capability-audit-2026-10-15.md`, `project-control/*.json`

This plan turns the gap comparison into an ordered build. It keeps the ledger's ID scheme: release blockers as `BLK-`, findings as `F-`, risks as `R-`. New IDs are proposed here and get assigned when the plan is adopted. Owners are named by domain. Map each domain to its owner number in `project-control/OWNERSHIP.json` before work starts.

---

## 1. Where we are

- **Real and in the code:** shared business systems, garage operations, time clock, tool register, customer app, insurance claims and incidents, parts-network and procurement routes, fleet entity, towing, and a tenant-scoped database with RLS.
- **Missing against v5.0:** labor-cost calculation, standard job times, job guides and tool requirements per job, Mini ERP, the insurer portal, fleet-to-garage contracts and employee benefits, the full B2B parts lifecycle, live integrations, and governed registration.
- **Blocking everything:** CI is red on main. A release cannot be certified until it's green on one commit.

---

## 2. Wave 0 — release gate (do first, nothing else merges around it)

### G0-1 · Server: row-level-security policy gate fails (1 of 3,560 tests)

- **Failing test:** `server/tests/rls-initplan.test.ts`. It requires every `app_*()` context function to be called as a scalar subquery, not per row.
- **Flagged policies:** `workflow_builder.r_external`, `rbac_matrix.p_tenant`, `rbac_matrix.r_branch`, `emerging_technologies.p_tenant`, `emerging_technologies.r_branch`, `emerging_technologies.r_self`, `next_gen_technologies.p_tenant`.
- **Root cause:** migrations `0079`, `0080` and `0081` call `app_scope()`, `app_org()` and `app_branch()` directly inside `USING` and `WITH CHECK`.
- **Fix:** do not edit the shipped migrations. Add a new forward migration that drops and recreates these policies with `(select app_scope())`-style subqueries and identical predicates.
- **Acceptance:**
  - `rls-initplan` test passes.
  - Tenant-isolation and RBAC matrix tests pass before and after the migration, with identical results.
  - Migration applies cleanly on a copy of the production schema.
- **Review:** `salis-db-guard` must review the migration before commit. It touches RLS and tenant boundaries.
- **Owner:** platform database owner.

### G0-2 · Client: eight account and profile tests fail

- **Failing tests:**
  - `tests/account-deletion.test.tsx`, three tests: the request count is one higher than expected.
  - `tests/admin-profile.test.tsx`, five tests: the same call-count pattern, plus `Cannot read properties of undefined (reading 'text')` in the profile form.
- **Rule:** no test loosening without a matching source change. For each test, decide whether the component makes a duplicate call (fix the component) or the expectation is stale (fix the test, with a comment that says why).
- **Acceptance:** `app` test suite green, with no skipped or deleted assertions.
- **Owner:** app quality owner.

### G0-3 · Control artifacts agree with CI

- `project-control/RELEASE_GATES.json` reports 14 of 14 passing. It must stay that way after G0-1 and G0-2.
- `project-control/BLOCKERS.json` reports zero open blockers while CI is red. Regenerate it from the gate results. Retire `project-control/TEST_STATUS.json` or regenerate it, since the audit found it stale.
- The "Documentation matches the implementation" job must stay green. This plan file must be listed in the docs index if the check requires that.

### G0-4 · Full CI runs, not a subset

The jobs that were skipped after the client gate failed must run and pass on the same commit: route and behaviour checks, RTL layout sweep, axe accessibility, live API end-to-end, camera and scanning fallbacks, tablet sweep, and golden paths.

**Exit criterion for Wave 0:** one green CI run on `main`, with every required job passing, retained as evidence in `project-control`.

---

## 3. Wave 1 — garage economics and workshop operations (v5.0 Phase 1)

### WS1 · Labor ledger and job economics (largest gap)

**Goal:** every job shows labor cost, labor revenue and labor contribution, calculated from immutable source rows and kept separate from employee pay figures.

| Item | What to build | Source |
|---|---|---|
| 1.1 Time guide | Table of job types with standard hours and target efficiency (default 90%). Versioned, tenant-owned, editable only by the admin role. | New table. Seed from the planning defaults in the job guide. |
| 1.2 Standard hours on the job | Each estimate and job-card labour line carries standard hours, copied from the time guide at creation. | `canned_job_lines` and estimate lines get an `std_hours` column. |
| 1.3 Hourly technician cost | Derived per technician per period: fully loaded monthly cost ÷ paid hours. Stored with its inputs, so a change of wage doesn't rewrite history. | Payroll and attendance data. |
| 1.4 Hour categories | Every booked hour is attendance, actual hands-on, indirect or rework, tied to the job card number. | `time-clock` entries. Add a category and a job reference. |
| 1.5 Labour ledger | Append-only ledger of labour events per job: hours, category, technician, rate used, cost. | New table. Reconcile `diag_labour` into it or replace it. |
| 1.6 Margin report | Per job and per period: labour revenue, labour cost, contribution, efficiency, overrun, utilisation, idle time, rework rate. | Derived from the ledger and invoices. |

**Acceptance:**
- For a seeded job with known hours, labour cost equals hands-on hours × hourly cost, to the halala.
- Contribution equals revenue minus cost, and the report total equals the sum of its job rows.
- Warranty jobs record zero labour revenue but full labour cost, under the warranty cost centre.
- Reports reconcile to the invoice totals for the same jobs.
- Pay figures (salary, take-home) never appear in margin reports.

**Tests:** formula unit tests; ledger reconciliation tests; tenant-isolation tests on every new table; one end-to-end test from job card through timer through invoice to margin report.

**Review:** `salis-db-guard` for every new table and money column.

### WS2 · Job guides, tools and procedures

| Item | What to build | Source |
|---|---|---|
| 2.1 Job type | Job types link to the time guide (WS1.1), a tool requirement list and a job guide. | New table, linked to the time guide. |
| 2.2 Tool requirements | Each job type lists the tools it needs, referencing `workshop_tools` by category or by specific tool. | `workshop-tools` already has the register and checkout log. |
| 2.3 Tool check at job start | On job start, the system shows which required tools are out or in calibration. It warns; a supervisor can override with a reason. | Checkout log. |
| 2.4 Job guide content | Steps, torque-spec references (the value stays in the manufacturer's manual, the guide stores the reference and the value the workshop recorded), QC checklist. | New content table with versioning. |
| 2.5 Technician knowledge base | Replace fixture-backed knowledge-base screens with API reads. | Existing UI screens. |

**Acceptance:** a job of a given type shows its required tools and its guide; the job-start check blocks nothing silently; torque values recorded on the job card match the guide reference.

### WS7 · Mini ERP — decision first

Decide whether Mini ERP is a real module (requests, approvals, cost centres, internal tasks) or a coordination view over existing modules. Record the decision as an ADR in `docs/`. Build only after the decision. This is a decision for you (see section 6).

---

## 4. Wave 2 — shared systems and registration (v5.0 Phase 2)

### WS3 · Registration and verification state machine

**Goal:** a business moves through a defined state machine, and restricted actions stay locked until each required state is reached.

`organization kind → legal profile → verification state → tenant, branch and admin → enabled modules`

- Each state transition writes an audit row.
- Restricted actions (invoicing with VAT, insurer work, parts settlement) check the verification state, not a flag.
- CR and VAT are recorded and format-checked today. Official verification needs a Saudi source, a legal basis, credentials and a sandbox. That is an external dependency, so the workflow must support a "recorded, not verified" state and must never display "verified" without evidence.
- **Acceptance:** API plus row-level-security plus browser end-to-end for garage, fleet, insurer and supplier/store kinds, including failure, retry and audit cases.

### WS9 · Documents and branding

Turn the document-template preview into a governed lifecycle: create, version, publish, render, PDF. Tenant branding applies to every printed document. Invoice and estimate layouts must pass a legal-layout acceptance check, since ZATCA-stamped invoices have fixed fields.

**Acceptance:** visual regression for invoice, estimate and contract templates across Arabic and English; a tenant's brand appears only on its own documents.

### Mini ERP build (if WS7 decides "module")

Build after WS7's decision. Scope: internal requests and approvals, cost centres, assets, internal tasks. It coordinates existing modules and does not duplicate accounting, HR, sales, procurement or inventory.

---

## 5. Wave 3 onward — networks, contracts and insurers (v5.0 Phases 3 to 6)

### WS6 · Spare parts B2B lifecycle (Phase 3)

Bounded lifecycle: approved supplier → RFQ → quotes → acceptance → purchase order → delivery → receipt → invoice → settlement.

- Cross-tenant authorisation on every step; a supplier sees only the RFQs it's invited to.
- Idempotent writes for order and receipt actions.
- Stock reservation at order acceptance, using the inventory movement ledger.
- **Acceptance:** one end-to-end test across two tenants, plus an authorisation test for each step.

### WS5 · Fleet-to-garage contracts and employee benefits (Phase 4)

First-class contract records:

- Parties, validity, renewal and termination.
- Rate card and SLA.
- Driver and employee eligibility, checked at transaction time.
- Benefit redemption recorded against the contract.
- Billing eligibility: which party pays for which service.

**Acceptance:** the document's example works end to end. Company A signs with Garage B, an eligible employee books, SALIS applies the benefit and records it under the contract, and an ineligible employee is refused.

### WS4 · Insurer tenant and claims (Phase 5)

- Insurer organisation directory: governed, with status and licensing, replacing the seeded dropdown.
- Insurer roles and a case inbox.
- Evidence access by role.
- Garage authorisation and supplement workflow, with audit.
- Najm, Taqdeer and Moroor stay external until an adapter exists and a contract is signed. Do not describe them as integrated.

**Acceptance:** insurer, garage and customer actor end-to-end test with tenant isolation, and an approval audit trail.

### WS8 · Integrations and go-live proof (runs in parallel from Wave 2)

Live providers, in this order: ZATCA clearance and reporting, payments (mada-enabled provider), messaging (WhatsApp Business with SMS fallback). Each needs sandbox credentials, a contract test, idempotent webhook replay, retention rules and a production readiness sign-off. Lead time is set by the providers, so start the access requests now.

### Phase 6 · Customer app

Existing customer-app screens get API-backed data and the v5.0 status path: booked, received, inspection, quote pending, approved, in repair, quality check, ready, completed. Progress reflects recorded events only.

### Phase 7 · Platform readiness

End-to-end tests, security tests, tenant-isolation validation, performance, backup and restore, operational readiness, release approval.

---

## 6. Decisions needed before Wave 1 starts

1. **Mini ERP:** a real module, or a coordination view over existing modules?
2. **Labour rate source:** a billing rate per job type, or per technician, or both? The planning defaults assume a rate per job type.
3. **Standard hours source:** the garage's own time guide, or a licensed book-time dataset? A licensed dataset needs a contract.
4. **Target efficiency and review threshold:** the defaults are 90% and 20% overrun. Confirm or change.
5. **Rental and ride-share:** the master document lists rental as future and does not mention ride-share. Confirm they stay out of v5.0.
6. **Insurer portal in MVP:** is the insurer tenant in the first release, or after the garage launch?
7. **Provider access:** who owns the ZATCA, payments and messaging contracts, and when can sandbox access start?

---

## 7. Sequencing summary

| Wave | Scope | Depends on | Owner domains |
|---|---|---|---|
| 0 | G0-1 to G0-4, green CI | none | database, app quality, control artifacts |
| 1 | WS1 labour ledger, WS2 job guides and tools, WS7 decision | Wave 0 | workforce, workshop, architecture |
| 2 | WS3 registration state machine, WS9 documents, Mini ERP build | Wave 0; WS7 | identity and tenant, documents |
| 3 | WS6 parts B2B; WS8 integrations start | WS3 | parts and network, integrations |
| 4 | WS5 fleet contracts and benefits | WS1 pricing, WS3 | fleet and B2B |
| 5 | WS4 insurer tenant and claims | WS3 | insurance |
| 6 | Customer app on live data | WS1, WS3, WS6 | customer app |
| 7 | Readiness and release approval | all above | platform, security, operations |

Waves 1 and 2 can overlap once Wave 0 is green. WS8 runs in parallel from Wave 2, because external lead times dominate it.

---

## 8. Agents and how work is routed

| Work | Agent |
|---|---|
| Any schema, migration, RLS policy, money column or tenant-read helper | `salis-db-guard` must review before commit |
| Any frontend change under `app/src` | `salis-gate-keeper` before push |
| Cross-boundary work, or unclear ownership | `salis` (default) |
| Hardening sprints with their own safety rules | `salis-sprint-runner` |
| Marketing copy for the launch | `salis-marketing` |

Rules that apply to every workstream:
- One writer per file at a time. Shared paths in `OWNERSHIP.json` go through the arbiter.
- Money is stored in integer halalas. Never use floating-point for money.
- Every new table is tenant-scoped with row-level security, and has a tenant-isolation test.
- No commit or push without explicit approval.

---

## 9. Risks

| ID | Risk | Mitigation |
|---|---|---|
| R-A | Policy rewrite in G0-1 changes who can read a row | Tenant-isolation and RBAC tests before and after; `salis-db-guard` review; apply to a schema copy first |
| R-B | Labour figures disagree with invoices | Reconciliation test from job card to invoice is a Wave 1 acceptance gate |
| R-C | Legacy GMS and the unified platform keep duplicate writers | Owner map and cutover decision in Wave 0 documentation work |
| R-D | Provider lead times delay live integrations | Start access requests in Wave 2; keep everything behind adapters |
| R-E | Local clone drifts from `origin/main` | Do not pull over uncommitted work. Review the 34 local changes and stashes first, then reset the clone deliberately |
| R-F | Insurer and government names are shown as integrated before they are | Keep the status "external" until a contract and adapter exist |

---

## 10. Definition of done (per workstream)

1. Behaviour matches the acceptance criteria above.
2. Unit, integration and browser tests exist and pass on one commit.
3. Tenant-isolation test covers every new read and write path.
4. Money fields reconcile to invoices, with a test.
5. Required CI jobs are green on the commit.
6. Ledger entries (`BLK-`, `F-`, `R-`) are updated.
7. Review by the relevant specialist agent is recorded.
