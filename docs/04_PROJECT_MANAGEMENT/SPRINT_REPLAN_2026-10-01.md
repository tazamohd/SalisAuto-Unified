# SALIS AUTO Sprint Replan

**Date:** 2026-10-01  
**Branch reviewed:** `main`  
**Git state at review:** clean working tree, `main` ahead of `origin/main` by 3 commits  
**Purpose:** replace the stale sprint ledger with an execution plan based on the current generated control artefacts.

## 1. Current Change Review

The current checkout is clean. The three local commits ahead of `origin/main` are not product sprint work:

| Commit | Scope | Sprint impact |
| --- | --- | --- |
| `247c1ca11` | Adds SALIS AUTO pitch-generator audio/video/image render artefacts under `audits/video-series/renders/pitch-generator/` | Marketing/media evidence only; no production app capability closed. |
| `b059c51cf` | Adds `.agents/skills/image-to-code/` skill and references | Agent/tooling support only; no production app capability closed. |
| `10ef5478c` | Merge commit | No independent sprint closure beyond the two commits above. |

No uncommitted code changes were present at the time of this replan.

## 2. Evidence Snapshot

These are the authoritative files used for this replan:

| Evidence | Current reading |
| --- | --- |
| `project-control/STATUS.json` | 432 capabilities; 432 rendered; 432 E2E/content asserted; 261 API-backed; 42 no backend; 432 Arabic verified; 432 tablet verified; 23/23 golden paths passing; readiness 10/15 after NS7. |
| `project-control/BLOCKERS.json` | 1 open blocker: `BLK-013`, HIGH, 42 rendered capabilities have no backend collection yet. |
| `project-control/DEFECTS.json` | **0 open defects.** DEF-001 (P0) closed 2026-10-01 on recorded owner decisions; DEF-090 (P2, Workshop Calendar hardcoded bay schedule) closed 2026-10-01 on live-data implementation + component test evidence. |
| `project-control/RELEASE_GATES.json` | **2026-10-01 re-run after DEF-090 closure: 13 PASS, 0 FAIL, 1 UNCHECKABLE (RB-12 drill).** RB-01 and RB-10 PASS after DEF-001 closure and completed rotations. Suite-backed gates PASS under `salis_app` with RLS. CI still cannot run runners (OA-10). |
| `docs/00_DOCUMENT_CONTROL/DOCUMENTATION_GAP_REPORT.md` | 37/37 required docs present; 1175 endpoints documented; only 287/1175 path-matched tests; 39/77 lifecycles declare transition tables; 41 authenticated endpoints need guard confirmation; 888 endpoint paths unmatched by tests. |
| `docs/30_RELEASE_CERTIFICATION/PRODUCTION_READINESS.md` | Generated readiness is current at 10/15; PR-10 Arabic is met at 432/432. Remaining unmet: PR-04, PR-12, PR-13, PR-14, PR-15. |
| `docs/04_PROJECT_MANAGEMENT/PROJECT_DASHBOARD.md` | Generated dashboard says "No wave plan recorded"; this document fills that planning gap. |

## 3. What Is Covered

The old sprint ledger should not be read literally as the delivery state. The generated controls show these areas are effectively covered:

| Area | Coverage decision | Evidence |
| --- | --- | --- |
| Screen rendering and route presence | Covered | 432/432 rendered, 0 placeholders, 0 orphan screen files, 0 unregistered designs. |
| Basic E2E/content assertion | Covered | 432/432 E2E covered and content asserted. |
| Golden paths | Covered | 23/23 passing, 0 failing, 0 unwritten. |
| Tablet sweep | Covered | 432/432 tablet verified. |
| Fixture removal | Covered | 0 mock-only screens. |
| Tenant isolation, RBAC, SoD, audit immutability | Covered by current server-suite evidence | Release gates RB-04 through RB-08 and RB-11 pass on the 2026-10-01 re-run under `salis_app` with RLS in force (suite 2263/2290; mapped assertions all passed). |
| Finance/inventory/invoice-payment workflows | Covered by current server-suite evidence | RB-05, RB-06, RB-07, RB-14 pass on the same run. |
| Critical/high dependency advisories | Covered for current audit scope | RB-09 passes: no critical; app high advisories are non-production (brace-expansion, undici); moderate advisories remain. |
| Media/pitch assets | Covered as marketing artefacts | Local commits add pitch-generator renders and previews. |

## 4. What Is Not Covered

These are the remaining release-relevant gaps. They are sprint inputs, not background noise.

| Gap | Why it matters | Primary close condition |
| --- | --- | --- |
| ~~`DEF-001` P0 public data dump~~ | Closed 2026-10-01 on recorded owner decisions. | ~~Repo/history exposure remediated or contained, affected credentials reset, GitHub/cache/PR refs cleared or risk accepted by owner, PDPL decision recorded.~~ Done; residual history risk accepted; PDPL notify decision recorded (filing reference still owed). |
| ~~`RB-10` secret rotation gate~~ | Cleared 2026-10-01. | ~~Every item in `project-control/SECRET_ROTATION_LOG.json` has `rotatedAt` and `confirmedBy`; run release gates again.~~ `pending: []`; RB-10 PASS. |
| `BLK-013` 42 no-backend product capabilities | Main product implementation gap. Screens render, but do not work against the API. | 42 reduced to 0, with registry regenerated and screen/API tests linked. |
| ~~`DEF-090` Workshop Calendar hardcoded bay schedule~~ | Closed 2026-10-01. | ~~Bay grid reads real appointments/job cards with bay/time, or honest gap state; component/live test blocks literal slots.~~ Done: `WorkshopCalendar` reads `serviceBays` + `appointments` + `jobs`; `app/tests/component/workshop-calendar-honesty.test.tsx` (5 tests) pins that `JC-2026-0481..0484` cannot render. |
| Arabic verification gap | 404/432 verified; 28 still not verified. | 432/432 Arabic verified; no RTL hazards remain. |
| Endpoint traceability gap | 537/820 endpoint paths unmatched by tests; this over-reports but is still actionable. | Path-matched endpoint tests added/pruned until remaining unmatched routes are documented exceptions. |
| Lifecycle guard gap | 39/60 lifecycles declare transition tables. | 60/60 declared or each exception documented with handler-level guard evidence. |
| Permission guard confirmation | 41 authenticated endpoints have no parser-visible permission guard. | Human/code audit classifies each as guarded by helper/preHandler or fixes missing guards. |
| Backup restore drill (RB-12) | Only remaining UNCHECKABLE gate. | `project-control/BACKUP_RESTORE_DRILL.json` generated by the documented drill and RB-12 passes (OA-14 → OA-15). |
| 27 unmapped server-suite failures | Suite is not green outside gate mappings (storage/media, pg_dump PATH, openssl PATH). | Triage each cluster; fix product defects or document host prerequisites. |
| CI runners down (OA-10) | No GitHub-side gate evidence until Actions billing is fixed. | Owner restores Actions billing; CI re-runs release-gates. |
| Requirements baseline | Current requirements are implementation-derived. | Stakeholder-approved baseline created and mapped to capabilities. |

## 5. New Sprint Plan

### Sprint NS0: Register Reconciliation And Release Truth

**Goal:** make the control plane consistent enough that every agent works from the same facts.

Tasks:
- Regenerate docs/control artefacts from the current source.
- Verify whether `PRODUCTION_READINESS.md` still reports 9/15 after current release-gate evidence.
- Produce a per-screen `BLK-013` inventory from `MASTER_REGISTRY.json` or update the generator so the 42 no-backend screens are explicitly listable.
- Re-run `project-control/release-gates.mjs` after any register updates.

Checkpoint:
- Dashboard, readiness doc, status, blockers, defects, and release gates agree on counts and blockers.

### Sprint NS1: Stop-Ship Security And Exposure Closure

**Goal:** clear release gates `RB-01` and `RB-10`.

**Status (2026-10-01): COMPLETE on evidence.**

Tasks:
- ~~Resolve `DEF-001` exposure handling~~ — owner decisions recorded 2026-10-01 (private repo verified; residual history risk accepted; ROT-001 decommissioned; ROT-002/003/004 confirmed; PDPL notify decision recorded). DEF-001 closed.
- ~~Complete `SECRET_ROTATION_LOG.json` for `ROT-001` through `ROT-004`~~ — `pending: []`.
- ~~Re-run secret scan and release gates~~ — RB-10 PASS; full gates 13 PASS / 0 FAIL / 1 UNCHECKABLE (RB-12).
- ~~Record owner/security sign-off in release certification docs~~ — `docs/30_RELEASE_CERTIFICATION/CERTIFICATION_REPORT_2026-10-01.md`.

Checkpoint:
- ~~`RB-01` PASS, `RB-10` PASS, no open P0/P1 release defect.~~ **Met 2026-10-01.**

### Sprint NS2: Workshop Calendar And Live Data Honesty

**Goal:** eliminate the known hardcoded live screen.

Tasks:
- ~~Replace `WorkshopCalendar` invented bay schedule with real appointment/job-card source data, or show an explicit not-configured state.~~ Done 2026-10-01: bay columns from `serviceBays` (or bay labels on bookings); occupied cells from open `appointments` (bay + time); `jobs` only backs Active Jobs KPI. Honest gap states when no bays/bookings or when the role cannot view appointments.
- ~~Add a component test proving the literal `JC-2026-0481..0484` schedule cannot render in live mode.~~ `app/tests/component/workshop-calendar-honesty.test.tsx` — 5 tests, all passing.
- ~~Add/adjust API contract only if bay/time fields are missing from current sources.~~ Not needed: `appointments` already presents `bay`, `time`, `startMinute`, `mins`; `serviceBays` presents `name`/`code`/`status`.
- ~~Regenerate registry/status and close `DEF-090`.~~ `DEF-090` closed 2026-10-01 in `project-control/DEFECTS.json`; gates re-run 13 PASS / 0 FAIL / 1 UNCHECKABLE (RB-12).

Checkpoint:
- ~~`DEF-090` closed with test evidence and no fake slot/KPI data visible.~~ **Met 2026-10-01.**

### Sprint NS3: Parts, Inventory, And Procurement Backend Fill

**Goal:** close the procurement and parts no-backend screens first because they connect directly to stock availability, supplier ordering, and purchase-agent workflows.

Screens in scope from `BLK-013`:

| ID | Screen | Route |
| --- | --- | --- |
| `F-060` | Automated Reordering | `/automated-reordering` |
| `F-056` | Parts Auto Reorder | `/parts-auto-reorder` |
| `F-083` | Purchase Agent Delivery | `/purchase-agent-delivery` |
| `F-087` | Purchase Agent Price Compare | `/purchase-agent-price-compare` |
| `F-080` | Purchase Agent Tasks | `/purchase-agent-tasks` |
| `F-070` | Vendor Supplier Portal | `/vendor-supplier-portal` |

Tasks:
- Model reorder rules, supplier quotes, delivery tracking, purchase-agent tasks, and supplier portal read/write boundaries.
- Implement backend collections/routes/repositories with permission checks and audit entries.
- Wire screens to API data with real loading/error/empty states.
- Add server tests for reorder threshold, supplier quote comparison, delivery status, and task ownership.
- Regenerate registry, blockers, API docs, and endpoint test traceability.

Checkpoint:
- These six screens are no longer counted under `BLK-013`; procurement and parts golden-path smoke remains green.

### Sprint NS4: Finance, Reporting, And BI Backend Fill

**Goal:** connect management reporting, financial analysis, and BI screens to real accounting/reporting data instead of gap states.

Screens in scope from `BLK-013`:

| ID | Screen | Route |
| --- | --- | --- |
| `F-155` | Budget Management | `/budget-management` |
| `F-156` | Capital Management | `/capital-management` |
| `F-151` | Cash Flow Statement | `/cash-flow-statement` |
| `F-162` | Loss Account | `/loss-account` |
| `F-132` | Profit Analysis | `/profit-analysis` |
| `F-131` | Business Heatmaps | `/business-heatmaps` |
| `F-129` | Business Intelligence | `/business-intelligence` |
| `F-130` | Business Intelligence Dashboard | `/business-intelligence-dashboard` |
| `F-133` | KPI Dashboard | `/kpi-dashboard` |
| `F-122` | Portal Dashboard | `/portal-dashboard` |
| `F-089` | Purchase Agent Reports | `/purchase-agent-reports` |

Tasks:
- Define report contracts for cash flow, loss, profit, capital, budget, KPI, heatmap, and purchase-agent performance.
- Reuse accounting and procurement facts where possible; avoid duplicate derived numbers drifting from ledger truth.
- Implement server-side report endpoints and date/org/branch filters.
- Add tests for financial totals, empty periods, branch scoping, and tenant isolation.
- Wire BI/reporting screens and regenerate docs/status.

Checkpoint:
- These eleven screens leave `BLK-013`; finance/reporting numbers are backed by tested API endpoints.

### Sprint NS5: Customer, Portal, CRM, Workshop, And Compliance Fill

**Goal:** connect user-facing portal work and operational quality/compliance workflows before moving to speculative integrations.

Screens in scope from `BLK-013`:

| Module | IDs and screens |
| --- | --- |
| Customer Portal | `F-112` Client Portal Profile; `F-115` Client Portal Reminders; `F-116` Client Portal Review Chat |
| CRM & Customer Success | `F-011` Customer LTV Analysis |
| Workshop / Technician / Quality | `F-188` ISO Quality Management; `F-045` Quality Control; `F-101` Technician Performance; `F-094` Technician Portal Documentation; `F-093` Technician Portal Parts; `F-098` Technician Portal Software |
| Governance & Compliance | `F-182` Compliance Management; `F-187` Environmental Compliance |
| Fleet / Tracking | `F-088` Purchase Agent Tracking |

Tasks:
- Wire customer profile, reminders, review chat, and LTV to customer/appointment/job-card/service history data.
- Implement quality, ISO, technician performance, documentation, technician parts, and diagnostic software data flows.
- Implement compliance and environmental compliance registers with owner, due date, evidence, and audit trail.
- Implement purchase-agent tracking from delivery/shipment events.
- Add component/server tests for portal privacy, technician permissions, compliance auditability, and branch scoping.

Checkpoint:
- These thirteen screens leave `BLK-013`; customer/technician/compliance workflows are backed by permissioned APIs.

### Sprint NS6: Advanced Pricing, Partners, Workflow, And External Integrations

**Goal:** settle the remaining advanced or integration-heavy no-backend screens honestly: build the core ones, feature-flag external ones, or reclassify accepted future scope.

Screens in scope from `BLK-013`:

| ID | Screen | Route |
| --- | --- | --- |
| `F-170` | Contract Management | `/contract-management` |
| `F-066` | Dynamic Pricing | `/dynamic-pricing` |
| `F-202` | Emerging Technologies | `/emerging-technologies` |
| `F-189` | Equipment Calibration | `/equipment-calibration` |
| `F-067` | Intelligent Price Optimizer | `/intelligent-price-optimizer` |
| `F-203` | NextGen Technologies | `/next-gen-technologies` |
| `F-163` | Partners Current Account | `/partners-current-account` |
| `F-065` | Parts Marketplace | `/parts-marketplace` |
| `F-126` | Portal Communications | `/portal-communications` |
| `F-186` | Safety Incidents | `/safety-incidents` |
| `D-WorkflowBuilder` | WorkflowBuilder | `/workflow-builder` |
| `F-055` | Parts Availability | `/parts-availability` |

Tasks:
- Classify each screen as build-now, feature-flagged integration, external dependency, or future/reference.
- Build core internal modules: contracts, partners current account, safety incidents, equipment calibration, portal communications, workflow builder, and parts availability.
- Put dynamic pricing, intelligent price optimizer, marketplace, emerging technologies, and next-gen technology surfaces behind explicit contracts or feature flags if external inputs are needed.
- Add adapter contract tests and documented environment/vendor requirements.
- Regenerate registry and blockers until `BLK-013` reaches 0 or only owner-accepted out-of-release scope remains.

Checkpoint:
- `BLK-013` is closed or every remaining item is explicitly reclassified outside the release scope with owner acceptance.

### Sprint NS7: Arabic, RTL, Accessibility, And UI State Ratchet

**Goal:** move verified user experience from broad sweep to release-grade proof.

Tasks:
- Raise Arabic verification from 404/432 to 432/432.
- Keep RTL hazards at 0.
- Raise loading/error/empty state coverage where product screens remain below release expectations.
- Run accessibility and responsive checks after the no-backend tranches.

Checkpoint:
- PR-10 passes; generated status shows Arabic 432/432 and no RTL hazards.

### Sprint NS8: Endpoint Traceability And Lifecycle Controls

**Goal:** close the documentation/test/control gaps that still weaken certification.

Tasks:
- Triage 537 path-unmatched endpoints into true gaps and parser false positives.
- Add path-matched tests for money, stock, auth, tenant, export, and write routes first.
- Confirm the 41 authenticated endpoints with no parser-visible guard.
- Declare transition tables for the remaining 21 lifecycles or document handler-level guards with tests.
- Decide and record the foreign-key strategy for the 251 convention-only relationships.

Checkpoint:
- PR-12 and PR-14 pass or remaining exceptions are explicit, reviewed, and non-release-blocking.

### Sprint NS9: Restore Drill And Operations Certification

**Goal:** make operations evidence checkable instead of assumed.

Tasks:
- Run the backup restore drill against the database intended for certification.
- Commit the generated `project-control/BACKUP_RESTORE_DRILL.json` if it contains no secrets.
- Verify FORCE RLS, row counts, migration journal, and app-role isolation in restored scratch DB.
- Update release certification with restore evidence.

Checkpoint:
- `RB-12` PASS.

### Sprint NS10: Requirements Baseline And Owner Sign-Off

**Goal:** prove the product matches business intent, not only implementation shape.

Tasks:
- Create stakeholder-approved requirements baseline.
- Map requirements to capabilities, endpoints, roles, workflows, and tests.
- Mark unimplemented requirements as deferred, accepted, or blocking.
- Obtain owner countersignature for certification scope.

Checkpoint:
- PR-15 passes; release candidate scope is signed and auditable.

### Sprint NS11: Final Release Candidate

**Goal:** produce the release decision package.

Tasks:
- Run full server suite, app tests, golden paths, release gates, docs checks, audit scan, and registry generation.
- Confirm `BLOCKERS.json` open count is 0 or every open item is explicitly accepted outside the release scope.
- Confirm release gates are all PASS.
- Produce final certification note with tested scope, untested scope, and residual risks.

Checkpoint:
- Owner can make a release/no-release decision from evidence, not claims.

## 6. Recommended Execution Order

1. NS0 first, because agents need synchronized evidence and the dashboard currently says no wave plan exists.
2. NS1 next, because `DEF-001` and `RB-10` are stop-ship security gates.
3. NS2 in parallel with NS1 if a frontend/backend pair is available, because it is a small known fake-data defect.
4. NS3 through NS6 in module tranches, regenerating registry/blockers after each tranche.
5. NS7 alongside NS3-NS6, but final Arabic/a11y proof only after the no-backend screens stop changing.
6. NS8 after the backend surface stabilizes.
7. NS9 when the target database and credentials are available.
8. NS10 and NS11 last, after the evidence is stable enough to sign.

## 7. Agent Handoff Notes

- Do not treat generated docs as editable truth. Change source/control files, then regenerate.
- Do not mark a sprint done from route rendering alone. Require API wiring, tests, registry regeneration, and release-gate impact.
- Do not count public/static/reference/external screens as `BLK-013` backend work unless the registry classifies them as product no-backend.
- Preserve tenant/RLS boundaries. Server tests must run under the app role, not a superuser/BYPASSRLS role.
- Do not publish release readiness as unconditional while `DEF-001`, `RB-10`, `RB-12`, or `BLK-013` remain open.
