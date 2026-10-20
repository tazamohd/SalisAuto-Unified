# Salis Platform V4 Capability Audit

**Audit date:** 2026-10-15  
**Scope:** Read-only review of `tazamohd/SalisAuto-Unified`, plus the locally available `SALIS-GMS` and `SlClNe` checkouts.  
**Authoritative revision reviewed:** `tazamohd/SalisAuto-Unified` `origin/main` `4a8498df70fdf9388605acd17c1b6f6e194cefef` — `feat(rbac): honour the tenant's effective matrix in client-side access checks (#117)` (2026-10-15 04:17 +03:00).

## Verdict

The unified repository contains a real, modern multi-tenant platform: Fastify, Drizzle/PostgreSQL RLS, a shared contract package, a large route surface, migrations, component/API tests, and a sophisticated CI pipeline. It is not release-certifiable at the reviewed revision.

The immediate reasons are current failed CI gates (client tests, server typecheck, server test gate, documentation consistency, Android build), a large fixture/API seam that is not uniformly closed, and missing real external government/insurer connectors. Existing UI screens, seeded demo entities, enum values, documentation, and legacy GMS code are **not** counted as end-to-end delivery unless an active route, durable schema, and current passing verification support them.

## Status Legend

- **DONE** — active implementation plus current passing automated evidence for the material behavior.
- **NEEDS OWNERSHIP FIX** — code exists, but authority, source of truth, CI, or lifecycle ownership is conflicted/broken.
- **MVP GAP** — required platform behavior is absent or only partially wired.
- **EXTERNAL DEPENDENCY** — requires credentials, contracts, sandbox/production access, or a provider decision; no provider readiness is claimed.
- **POST-MVP** — sensible product capability that should not hold the core launch.
- **FUTURE** — intentionally later scope or a placeholder/vision capability.

## Evidence Rules

1. **Implemented** means current remote source has a durable schema/contract/API path; this is weaker than tested production behavior.
2. **Tested** means a named test or GitHub Actions job passed on `4a8498d` on 2026-10-15. A test file merely existing is not a pass.
3. **Current CI overrides stale ledgers.** `project-control/BLOCKERS.json` says zero blockers (generated 2026-10-08), but the latest CI run failed. The legacy `TEST_STATUS.json` is also stale and conflicts with the current test inventory.

## Capability Matrix

| Capability | Status | Implemented evidence | Tested / current evidence | Gap or release decision |
|---|---|---|---|---|
| Unified registration, organization kinds, tenant creation | **NEEDS OWNERSHIP FIX** | `app/src/screens/auth/Register.tsx`, `app/src/data/organization-kinds.ts`, `server/src/routes/organization.ts`, `server/src/db/schema.ts` | Live browser/API/PostgreSQL E2E passed in CI job `116194428316`; the primary client suite is red | Registration ownership is split across organization/profile/admin flows. Define one platform onboarding lifecycle and acceptance test per kind (garage, fleet, insurer, supplier/store). |
| CR/VAT capture and invoice identity | **NEEDS OWNERSHIP FIX** | `organizations.vatNumber` / `crNumber`, `GET /organization`, `PATCH /organization` in `server/src/routes/org-admin.ts`, invoice/ZATCA paths | `app/e2e-live/admin-settings.spec.ts` exists; current Live E2E job passed | Values are recorded and VAT format is validated/stamped; no authoritative CR or VAT registration verification connector is present. |
| CR/VAT authoritative verification | **EXTERNAL DEPENDENCY** | Only recording/format behavior found; no active CR/VAT verification adapter in `server/src/integrations/` | No provider verification proof | Requires a Saudi source, legal basis, credential, consent/data-retention design, sandbox test, and production acceptance. |
| Tenant boundary, RBAC, audit, security | **NEEDS OWNERSHIP FIX** | `server/src/db/tenant.ts`, `server/src/security/*`, RLS schema/policies, `packages/contract/src/rbac.ts`, audit routes | DAST, secrets/dependency audit, live E2E, and backup drill passed; server typecheck failed at `server/tests/rbac-matrix-enforcement.test.ts:586` | Strong foundation but the failing RBAC-matrix typecheck blocks certifying current effective-permission behavior. Resolve before any pilot. |
| Shared module 1 — workshop/job cards, estimates, QC, delivery | **NEEDS OWNERSHIP FIX** | `server/src/routes/workshop.ts`, `workshop-ops/*`, `estimates.ts`, `quality-control.ts`; job-card/estimate/invoice tables | Live E2E passed; server suite gate failed | Retain as core MVP only after server suite becomes green and customer approval/payment lifecycle is re-proven. |
| Shared module 2 — customers, vehicles, appointments | **NEEDS OWNERSHIP FIX** | collections, appointment, inspection, VIN and vehicle routes; `customers`, `vehicles`, `appointments` tables | Live E2E passed; client suite red | Reconcile fixture-backed customer/vehicle detail screens with API source of truth. |
| Shared module 3 — inventory and warehousing | **NEEDS OWNERSHIP FIX** | `inventory.ts`, `reorder.ts`, schema movement/part tables, contract inventory rules | Inventory enforcement and API tests exist; current server test gate failed | Keep movement-derived stock and concurrency rules server-owned; certify after the failing server suite is repaired. |
| Shared module 4 — procurement and supplier management | **NEEDS OWNERSHIP FIX** | `procurement.ts`, `payables.ts`, requisition/purchase-order/supplier schema, `packages/contract/src/rules/procurement.ts` | Procurement tests exist; current server test gate failed | Core requisition/PO flow is present, but supplier-network commercial lifecycle is not yet one owned product flow. |
| Shared module 5 — accounting, invoicing, payments, ZATCA | **NEEDS OWNERSHIP FIX** | finance, invoices, payments, bank, budgets, payables, `server/src/zatca/*` | Backup drill, DAST and Live E2E passed; server suite gate failed | ZATCA code is substantial, but production clearance/reporting readiness is unproven. Do not represent a provider connection as live without verified tenant credentials. |
| Shared module 6 — CRM, marketing, loyalty and messaging | **NEEDS OWNERSHIP FIX** | `crm.ts`, `crm-loyalty-common.ts`, `marketing-automation.ts`, `messaging.ts`, `chat.ts` and CRM schema | Current client suite red; source-specific tests exist | Formalize customer/lead ownership and close fixture-to-API paths before commercial CRM/marketing promises. |
| Shared module 7 — HR, payroll, scheduling and time clock | **NEEDS OWNERSHIP FIX** | `payroll.ts`, `leave.ts`, `time-clock.ts`, `performance-reviews.ts`, employee/payroll/timesheet schema | `coverage-technicians`, `staff-scheduling`, `time-clock`, and `hr-timesheet-summary` tests exist; overall server gate red | Solid operational core. Skills and time data exist, but direct labour cost/revenue attribution must be proven through job-card → timesheet → estimate/invoice reporting. |
| Shared module 8 — fleet and contracts | **MVP GAP** | `fleets.ts`, fleet table, fleet screens and CRM fleet tests | Tests exist; server suite currently red | Fleet entities/operations exist, but a complete fleet-to-garage contract, SLA, eligibility and employee-benefit model was not found in active source. |
| Shared module 9 — insurance and loans | **NEEDS OWNERSHIP FIX** | `insurance-claims.ts`, `insurance-incidents.ts`, policies/claims/loans tables, shared insurance contracts | `insurance-loans.test.ts` exists; current server gate red | Internal claim/incident lifecycle is implemented; insurer-as-tenant portal and real external case exchange remain incomplete. |
| Shared module 10 — BI/reporting | **NEEDS OWNERSHIP FIX** | `bi-reports.ts`, finance/CRM/HR/procurement/workshop report routes; saved reports schema | Report tests exist; current server gate red | Reporting routes are real, but no current green consolidated reporting certification. |
| Shared module 11 — AI/automation | **POST-MVP** | `ai.ts`, `ai-reports.ts`, `predictive.ts`, AI schemas/screens | DAST passed; no model/provider readiness proof | Keep AI assistance/recommendations non-authoritative; it cannot approve claims, post finance, or make legal/regulatory decisions. |
| Shared module 12 — portals (customer, supplier, technician, public) | **NEEDS OWNERSHIP FIX** | `customer-app.ts`, `portal.ts`, `parts-network.ts`, `app/src/screens/customer-app/*`, vendor/technician portal screens | Live E2E passed; client suite red | Product has portal surfaces, but tenant/actor ownership and API-backed coverage are incomplete across all personas. |
| Branding, tenant document templates and printing | **NEEDS OWNERSHIP FIX** | `document-templates.ts`, `documents.ts`, `app/src/screens/admin/Templates.tsx`, `PrintLayout.tsx` | Template preview endpoint exists; no focused current green workflow evidence | Only preview endpoint was directly confirmed. Establish template CRUD, tenant scope, render/print/PDF regressions and legal invoice layout acceptance. |
| GMS end-to-end | **NEEDS OWNERSHIP FIX** | Historical GMS lives in `legacy/salis-gms/`; dedicated legacy CI job `116194427991` passed typecheck/lint/tests/build | Standalone `C:\Users\Salisco\SALIS-GMS` is on dirty `salvage/uncommitted-2026-09-09`, not an active release branch | Treat GMS as legacy/reference until an explicit migration map names an owner and a cutover/deprecation decision. Do not ship overlapping GMS and Unified behavior. |
| Technician skills, shifts, timing, labour cost/revenue | **NEEDS OWNERSHIP FIX** | technician profile/leaderboard, `staff_schedules`, `timesheets`, `time-clock`, diagnostic labour and estimate-line data | Detailed scheduling/time-clock/timesheet tests exist; server suite gate red | Build a single labour ledger and margin report; current evidence does not prove skills-to-assignment or labour revenue/cost reconciliation end to end. |
| Spare-parts supplier/storefront/network RFQ → order → delivery | **MVP GAP** | `parts-network.ts`, `procurement.ts`, `delivery.ts`, supplier and PO tables | `parts-network` acceptance route exists; suite gate red | The active route confirms quotation acceptance, not the full supplier onboarding, catalogue/storefront, RFQ broadcast, order, fulfilment, proof-of-delivery and settlement lifecycle. |
| Fleet-to-garage contracts and employee benefits | **MVP GAP** | Fleet entity/routes and HR/payroll foundations | No active contract/benefit domain route or schema was located | Needs dedicated contract, price-book/SLA, driver eligibility, benefit entitlement and billing/approval models. |
| Vehicle insurance and insurer dropdown | **NEEDS OWNERSHIP FIX** | policies/claims schema, insurance screens/contracts, seeded insurer names | Claim routes exist; current server gate red | A dropdown/seed is not a governed insurer master. Create an organization-backed insurer directory with status, licensing, and tenant-safe selection. |
| Insurer portal: sales, claims, evidence, garage approval | **MVP GAP** | claim approval/reject/pay/authorize/supplement endpoints, incidents, evidence/video paths | No insurer-actor portal E2E proof; active provider adapters absent | Internal workflow ≠ insurer portal. Implement insurer tenant roles, case inbox, evidence access, garage authorization, commercial/sales tools, audit and outbound events. |
| Customer app | **NEEDS OWNERSHIP FIX** | wallet, notifications, marketplace, insurance and incident API routes; `CustomerApp*.tsx` | Current Live E2E passed; several customer-app/component tests exist | It is a credible app surface, but current client suite failure prevents release evidence; claims UI correctly describes external filing as unavailable. |
| B2B network and contracts | **MVP GAP** | supplier/parts network, procurement, delivery and franchise routes | No current contract lifecycle proof | Need a canonical B2B party, contract, commercial terms, credit/settlement and dispute model—not parallel CRM/procurement/portal records. |
| Integrations | **EXTERNAL DEPENDENCY** | `server/src/integrations/{email,http,messaging,obd,otp-delivery,payments,templates,vision}.ts`, ZATCA service, OBD and messaging routes | DAST and Live E2E passed locally; no live provider/production proof | Real connector readiness is unknown. Najm, Taqdeer and Moroor occur as insurance source enums/text; no active backend adapters were found. |
| Security, privacy and compliance | **NEEDS OWNERSHIP FIX** | argon2/JWT, RLS, audit trail, idempotency, security routes, headers and migration checks | Latest DAST, secrets/dependency and backup/restore jobs passed | Retain passed evidence but do not call the release secure while primary server typecheck/tests are red and legacy PAT-rotation/legal items remain unresolved in SRS docs. |
| BI/AI | **POST-MVP** | BI/AI route families and screens, reporting tables | DAST passed only; no reliability/model-evaluation evidence | Deliver BI using governed reporting first. AI must stay assistive until data quality, evaluation, access controls and provider readiness are owned. |
| Deployment and test evidence | **NEEDS OWNERSHIP FIX** | `.github/workflows/`, Docker/deploy files, `project-control/*`, Playwright/Vitest suites | Latest CI failed; Mobile failed because `./gradlew` is not executable; deployment workflows were skipped | Release is blocked until the red CI gates are repaired and a fresh all-green run on the intended commit is retained. |

## Duplicate and Ownership Findings

1. **Three competing histories:** Unified active platform, embedded `legacy/salis-gms`, and a dirty standalone SALIS-GMS salvage checkout. The legacy job passing proves legacy build health, not Unified ownership or migration completion.
2. **Old SlClNe is not auditable as a current delivery source:** its local Git HEAD/index is unusable, and prior direction identifies it as retired. It should not re-enter the product dependency graph.
3. **Control artifacts drift:** `BLOCKERS.json` reports zero open blockers while the latest CI is red; legacy `TEST_STATUS.json` describes absent suites despite hundreds of current tests. App-generated registry, docs, and CI must have one owner and a freshness gate.
4. **Portal/domain overlap:** customer, insurer, supplier, fleet and CRM functions are spread across generic collections, domain routes, portal routes and screens. Adopt one canonical party/organization model plus explicit role/contract relationships.
5. **Provider-name illusion risk:** Najm/Taqdeer/Moroor terms in contracts, screens and seed data are not provider integrations. The current backend search found source enums and validation language, not external clients.

## Current CI Evidence — 2026-10-15

Run: [CI #38664885873](https://github.com/tazamohd/SalisAuto-Unified/actions/runs/38664885873) on `4a8498d`.

**Passed**

- `legacy/salis-gms / Typecheck, test and build`
- Backup and restore drill
- Secrets and dependencies
- Live E2E (browser + API + PostgreSQL)
- Security licence audit
- Security DAST (ZAP)

**Failed / blocked**

- Client suite: 8 failed, 5,507 passed, 1 expected failure. Failures include account deletion/profile duplicate calls and Arabic coverage ratchets (1,587 stale overrides against a ceiling of 1,550 plus orphan supplement keys).
- Server typecheck: `server/tests/rbac-matrix-enforcement.test.ts:586` has TS2698 (spread from a non-object type).
- Server test gate failed; do not infer the root from expected database-constraint log entries. Its machine-readable result must be repaired and re-run.
- Documentation consistency check has one failure.
- Mobile Android build: `./gradlew: Permission denied` (exit 126); signing secrets were also absent, producing only an unsigned debug path.
- Downstream route/behaviour, golden, axe, RTL, tablet and live API jobs were skipped after the client gate failed.

## Prioritized Sprint Backlog

### Sprint 0 — restore a trustworthy release signal

| Priority | Owner | Exact work | Evidence / exit |
|---|---|---|---|
| P0 | App quality owner | Repair the 8 client failures: account-delete/profile request-count contracts and Arabic coverage/supplement ratchets. | `app` test suite green; no test loosening without matching source removal. |
| P0 | API/RBAC owner | Correct TS2698 in `server/tests/rbac-matrix-enforcement.test.ts:586`; then identify and repair the actual server-suite failures from the structured result. | Server typecheck and unit-test jobs green on one commit. |
| P0 | Docs/control owner | Fix the single documentation-check failure; regenerate the capability/registry/ledger artifacts. Replace or retire stale `TEST_STATUS.json`. | Documentation job green; `BLOCKERS.json`, registry and CI tell the same truth. |
| P0 | Mobile/release owner | Make Gradle executable in CI and decide debug vs signed release policy. Do not add secrets until release authority approves them. | Android debug build green; signed path separately proven only after credentials are authorized. |

### Sprint 1 — platform ownership and core commercial flows

| Priority | Owner | Exact work | Evidence / exit |
|---|---|---|---|
| P1 | Platform architect | Publish one ownership map: Unified is active; legacy GMS is reference/migration-only; SlClNe retired. Name the source of truth per domain and cutover/deprecation date. | ADR plus generated route/schema ownership map; no duplicate writer for a business fact. |
| P1 | Identity/tenant owner | Make registration a state machine: organization kind → legal profile → verification state → tenant/branch/admin → enabled modules. | API + RLS + browser E2E for garage, fleet, insurer, supplier/store; failure/retry/audit cases. |
| P1 | Finance/compliance owner | Separate CR/VAT recording/format validation from verified status. Block regulated actions on the right state without claiming an external verification. | Migration, API contract, UI and test matrix; legal approval for data/source policy. |
| P1 | Workforce/workshop owner | Implement canonical skill/certification, shift, time-clock, labour-cost and labour-revenue attribution. | Technician assignment and job margin report reconcile from immutable source rows. |
| P1 | Parts/network owner | Deliver a bounded RFQ lifecycle: approved supplier → RFQ → quotes → acceptance → PO → delivery/receipt → invoice/settlement. | Cross-tenant authorization, idempotency, audit and E2E test path. |

### Sprint 2 — contracts and insurer network

| Priority | Owner | Exact work | Evidence / exit |
|---|---|---|---|
| P1 | Fleet/B2B owner | Add fleet-garage contracts, SLA/rate cards, employee/driver benefits and billing eligibility as first-class records. | Contract acceptance, benefit redemption, service approval and invoice tests. |
| P1 | Insurance owner | Build insurer organization directory, insurer roles, case inbox, evidence/evaluation, garage authorization and supplement workflow. | Insurer/garage/customer actor E2E with tenant isolation and approval audit. |
| P2 | Template/brand owner | Turn document-template preview into governed template lifecycle with tenant branding, versioning and render tests. | Invoice/estimate/contract print/PDF visual and legal-layout acceptance. |

### Sprint 3 — integrations and intelligence

| Priority | Owner | Exact work | Evidence / exit |
|---|---|---|---|
| P1 | Integration owner + legal/commercial | Select providers and implement adapter contracts for ZATCA, payments, messaging, OBD and (only if contracted) Najm/Taqdeer/Moroor. | Sandbox credentials, contract tests, idempotent webhook replay, audit retention and production readiness sign-off. |
| P2 | Data/BI owner | Establish a governed reporting semantic layer and freshness/quality controls before expanding AI. | Reconciled KPI tests and access-controlled dashboards. |
| P3 | AI owner | Add evaluation, provenance, prompt/data boundaries and human approval controls. | Safety and quality acceptance; no privileged autonomous side effects. |

## Release Blockers

1. Latest Unified CI is red; a release cannot rely on earlier passing runs.
2. Server RBAC test typecheck fails, so current authorization changes are not certifiable.
3. Client suite has 8 failures, including Arabic quality ratchets and account/profile behavioral contracts.
4. Server test gate failure and docs check failure need diagnosis and a green rerun; do not suppress gates.
5. Android CI fails before packaging because `gradlew` lacks execute permission; signing remains unconfigured.
6. CR/VAT and Najm/Taqdeer/Moroor are not verified live providers. Do not market them as integrations.
7. Insurer portal, fleet-to-garage contract/benefit lifecycle, and end-to-end B2B network contract/RFQ/delivery/settlement are MVP gaps, not merely missing screens.
8. Legacy GMS ownership/cutover and stale control artifacts must be resolved to prevent duplicate implementation and false release reporting.

## High-Value Source Map

- Architecture and requirements: `docs/MASTER_ARCHITECTURE.md`, `docs/MASTER_SRS.md`.
- Current domain schema and tenant controls: `server/src/db/schema.ts`, `server/src/db/tenant.ts`.
- Shared contracts and RBAC: `packages/contract/src/entities/*`, `packages/contract/src/rbac.ts`.
- API registration and domain routes: `server/src/app.ts`, `server/src/routes/*`.
- Integration boundary: `server/src/integrations/*`, `server/src/zatca/*`.
- Client data seam and routes: `app/src/data/repository/*`, `app/src/routes/index.tsx`.
- Current automation and control state: `.github/workflows/*`, `project-control/MASTER_REGISTRY.json`, `project-control/BLOCKERS.json`, `project-control/BASELINE.json`.

## Limitations

- The referenced ChatGPT conversation did not expose the generated Version 4.0 master-architecture artifact itself. This audit therefore uses the user-specified capability list and the checked-in `docs/MASTER_ARCHITECTURE.md` / `docs/MASTER_SRS.md` as the explicit comparison baseline.
- GitHub access to standalone `tazamohd/SALIS-GMS` and `tazamohd/SlClNe` returned unavailable through the connected app. Local checkout evidence was used only to establish their state, never to claim remote parity.
- No external provider credentials, live API accounts, production deployment, or mobile device were used; corresponding statuses remain external/unverified.
