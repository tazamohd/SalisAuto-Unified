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
| `project-control/STATUS.json` | 432 capabilities; 432 rendered; 432 E2E/content asserted; 302 API-backed; **1 no backend**; 432 Arabic verified; 432 tablet verified; 23/23 golden paths passing; 24 production-ready. |
| `project-control/BLOCKERS.json` | 1 open blocker: `BLK-013`, HIGH, **1 rendered capability has no backend collection yet**: `F-056` Parts Auto Reorder (`/parts-auto-reorder`). |
| `project-control/DEFECTS.json` | **0 open defects.** DEF-001 (P0) closed 2026-10-01 on recorded owner decisions; DEF-090 (P2, Workshop Calendar hardcoded bay schedule) closed 2026-10-01 on live-data implementation + component test evidence. |
| `project-control/RELEASE_GATES.json` | **2026-10-02 re-run: 13 PASS, 0 FAIL, 1 UNCHECKABLE (RB-12 drill).** RB-01 and RB-10 PASS. Suite-backed gate mappings PASS under `salis_app` with RLS, but the full server run still reports 96 non-gate failures. |
| `docs/00_DOCUMENT_CONTROL/DOCUMENTATION_GAP_REPORT.md` | 37/37 required docs present; the endpoint catalogue documents the full API surface (count lives in the registry, not this snapshot); path-matched tests cover a subset; 39/77 lifecycles declare transition tables; 41 authenticated endpoints need guard confirmation; endpoint paths unmatched by tests tracked in the gap report. |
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
| `BLK-013` 1 no-backend product capability | Final backend implementation gap: `F-056` Parts Auto Reorder (`/parts-auto-reorder`). | 1 reduced to 0, with registry regenerated and screen/API tests linked. |
| ~~`DEF-090` Workshop Calendar hardcoded bay schedule~~ | Closed 2026-10-01. | ~~Bay grid reads real appointments/job cards with bay/time, or honest gap state; component/live test blocks literal slots.~~ Done: `WorkshopCalendar` reads `serviceBays` + `appointments` + `jobs`; `app/tests/component/workshop-calendar-honesty.test.tsx` (5 tests) pins that `JC-2026-0481..0484` cannot render. |
| ~~Arabic verification gap~~ | Closed: 432/432 Arabic verified and 0 RTL hazards. | Keep it green while final screens change. |
| Endpoint traceability gap | Current docs report 888/1175 endpoint paths unmatched by tests; this over-reports but is still actionable. | Path-matched endpoint tests added/pruned until remaining unmatched routes are documented exceptions. |
| Lifecycle guard gap | Current docs report 39/77 lifecycles declare transition tables. | 77/77 declared or each exception documented with handler-level guard evidence. |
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
- Verify the per-screen `BLK-013` inventory from `BLOCKERS.json`; current inventory is 1 screen: `F-056` Parts Auto Reorder.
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

### Sprint NS3: Final BLK-013 Closure - Parts Auto Reorder

**Goal:** close the last no-backend product capability.

Only screen still in scope from `BLK-013`:

| ID | Screen | Route | Purpose |
| --- | --- | --- | --- |
| `F-056` | Parts Auto Reorder | `/parts-auto-reorder` | Automatic purchasing based on threshold levels. |

Tasks:
- Define the reorder-rule contract: threshold, target stock, supplier preference, branch/org scope, approval behavior, and audit trail.
- Implement or wire the backend collection/route/repository that serves Parts Auto Reorder.
- Wire `/parts-auto-reorder` to real API data with honest loading, empty, error, and permission states.
- Add focused server/component tests for threshold detection, branch isolation, permission boundaries, and no fake fixture rows.
- Regenerate registry, blockers, API docs, and status so `noBackend` becomes 0.

Checkpoint:
- `BLK-013` closed; `project-control/STATUS.json` reports `noBackend: 0`; `project-control/BLOCKERS.json` reports `open: 0` or no release-blocking no-backend item.

### Sprint NS4: Arabic, RTL, Accessibility, And UI State Ratchet

**Goal:** move verified user experience from broad sweep to release-grade proof.

Tasks:
- Keep Arabic verification at 432/432 while Parts Auto Reorder changes.
- Keep RTL hazards at 0.
- Raise loading/error/empty state coverage where product screens remain below release expectations.
- Run accessibility and responsive checks after the last no-backend screen is wired.

Checkpoint:
- PR-10 passes; generated status shows Arabic 432/432 and no RTL hazards.

### Sprint NS5: Endpoint Traceability And Lifecycle Controls

**Goal:** close the documentation/test/control gaps that still weaken certification.

Tasks:
- Triage 888 path-unmatched endpoints into true gaps and parser false positives.
- Add path-matched tests for money, stock, auth, tenant, export, and write routes first.
- Confirm the 41 authenticated endpoints with no parser-visible guard.
- Declare transition tables for the remaining 38 lifecycles or document handler-level guards with tests.
- Decide and record the foreign-key strategy for the 251 convention-only relationships.

Checkpoint:
- PR-12 and PR-14 pass or remaining exceptions are explicit, reviewed, and non-release-blocking.

### Sprint NS6: Server Suite Failure Triage

**Goal:** separate real product failures from host/tooling prerequisites in the non-gate server-suite failures.

Tasks:
- Triage the 96 non-gate server-suite failures from the 2026-10-02 release-gates run.
- Group failures by root cause: storage/media expectations, `pg_dump` PATH, `openssl` PATH, seeded data, or product regression.
- Fix product regressions in code.
- Document host prerequisites for tool/path failures, with smoke checks that fail clearly.
- Re-run the smallest relevant suites, then the release-gates runner.

Checkpoint:
- Full server suite is green, or remaining failures are documented host prerequisites outside product behavior.

### Sprint NS7: Restore Drill And Operations Certification

Tasks:
- Run the backup restore drill against the database intended for certification.
- Commit the generated `project-control/BACKUP_RESTORE_DRILL.json` if it contains no secrets.
- Verify FORCE RLS, row counts, migration journal, and app-role isolation in restored scratch DB.
- Update release certification with restore evidence.

Checkpoint:
- `RB-12` PASS.

### Sprint NS8: Requirements Baseline And Owner Sign-Off

**Goal:** prove the product matches business intent, not only implementation shape.

Tasks:
- Create stakeholder-approved requirements baseline.
- Map requirements to capabilities, endpoints, roles, workflows, and tests.
- Mark unimplemented requirements as deferred, accepted, or blocking.
- Obtain owner countersignature for certification scope.

Checkpoint:
- PR-15 passes; release candidate scope is signed and auditable.

### Sprint NS9: Final Release Candidate

**Goal:** produce the release decision package.

Tasks:
- Run full server suite, app tests, golden paths, release gates, docs checks, audit scan, and registry generation.
- Confirm `BLOCKERS.json` open count is 0 or every open item is explicitly accepted outside the release scope.
- Confirm release gates are all PASS.
- Produce final certification note with tested scope, untested scope, and residual risks.

Checkpoint:
- Owner can make a release/no-release decision from evidence, not claims.

## 6. Recommended Execution Order

1. NS0 first, to keep the control files synchronized with the large amount of current workspace change.
2. NS1 and NS2 remain complete unless fresh evidence reopens their gates or defects.
3. NS3 next, because only `F-056` Parts Auto Reorder remains under `BLK-013`.
4. NS4 runs immediately after NS3, to keep Arabic/RTL/a11y and UI states green after the last screen changes.
5. NS5 follows once the endpoint surface is stable.
6. NS6 follows in parallel where possible, but product regressions must be fixed before release-candidate claims.
7. NS7 runs when the target database and restore credentials are available.
8. NS8 and NS9 are last, after implementation, controls, and operations evidence are stable enough to sign.

## 7. Agent Handoff Notes

- Do not treat generated docs as editable truth. Change source/control files, then regenerate.
- Do not mark a sprint done from route rendering alone. Require API wiring, tests, registry regeneration, and release-gate impact.
- Do not count public/static/reference/external screens as `BLK-013` backend work unless the registry classifies them as product no-backend.
- Preserve tenant/RLS boundaries. Server tests must run under the app role, not a superuser/BYPASSRLS role.
- Do not publish release readiness as unconditional while `RB-12`, `BLK-013`, untriaged server-suite failures, or requirements sign-off remain open.
