<!-- GENERATED FILE — DO NOT EDIT BY HAND.
     Generator: tools/docs/generators/governance.mjs
     Regenerate: node tools/docs/generate.mjs
     Derived from:
       - project-control/RISK_REGISTER.json
       - project-control/BLOCKERS.json
       - project-control/FINDINGS.json
       - project-control/RELEASE_GATES.json
       - project-control/DEPENDENCIES.json
       - project-control/tracker/SPRINTS.json
       - project-control/OWNERSHIP.json
       - project-control/STATUS.json
-->

# Project dashboard

**Status:** GENERATED · **Sources as of:** 2026-11-29

A view over the canonical registers. Nothing here is entered by hand; if a number looks wrong, the register is wrong.

## Where the project is

| Measure | Value | Source |
| --- | --- | --- |
| Registered capabilities | 486 | `STATUS.json` |
| Rendering | 486 of 486 | `STATUS.json` |
| Wired to the API | 361 of 486 | `STATUS.json` |
| Reading design fixtures | 8 of 486 | `STATUS.json` |
| Product screens still to connect | 8 of 486 | `MASTER_REGISTRY.json` |
| Screens with no backend collection (BLK-013) | 0 | `BLOCKERS.json` / `MASTER_REGISTRY.json` |
| End-to-end covered | 486 of 486 | `STATUS.json` |
| Golden paths passing | 20 of 23 | `GOLDEN_PATHS.json` |
| Arabic verified | 486 of 486 | `STATUS.json` |
| Tablet verified | 486 of 486 | `STATUS.json` |
| API endpoints | 1643 | the route files |
| Test cases | 10370 | the spec files |
| Open risks | 9 of 13 | `RISK_REGISTER.json` |
| Open blockers | 3 | `BLOCKERS.json` |
| Unresolved findings | 0 of 49 | `FINDINGS.json` |
| Release gates passing | 11 of 14 (measured 2026-11-21) | `RELEASE_GATES.json` |

## The one number that matters most

**8 of 486 product screens are still not connected to the API** (0 with no backend collection, 8 on design fixtures). Everything else on this dashboard looks healthier than the project is, because "renders and is asserted" is a genuine achievement that is not the same as "works against the server". Read every other row against that one.

## Open blockers

| ID | Severity | Title | What to do | Owner |
| --- | --- | --- | --- | --- |
| BLK-004 | CRITICAL | 8 rendered capabilities are mock-only | They render, but read fixtures rather than an API. Auth and public pages read no collection by design, and honest gap states (NO_BACKEND) are counted under BLK-013, not here. Cleared per capability as G4+ lands. | 05 |
| BLK-012 | HIGH | 4 rendering capabilities are visited but assert nothing | The route is checked but no content assertion covers it. A visit with no assertion is the weakest possible test. | 07 |
| BLK-013 | BLOCKER | 3 golden paths fail | A journey walked the path and the product could not complete it. "No critical golden-path failure" is a release blocker. | 23 |

## BLK-013 — per-screen inventory

**0 product screens** still have no backend collection. Inventory source: `project-control/MASTER_REGISTRY.json flags:NO_BACKEND`. The same list is on `project-control/BLOCKERS.json` under `BLK-013.screens` and in `docs/MASTER_GAP_REPORT.md`.

_Inventory not attached to the blocker object; the count is 0. Re-run `npm run registry` in `app/`._

## Open risks

| ID | Risk | Likelihood | Impact | Status | Owner |
| --- | --- | --- | --- | --- | --- |
| R-02 | This environment cannot push to the remote | occurred | medium | open | 01 |
| R-05 | Shared-file contention across ten concurrent product agents | likely | high | open | 01 |
| R-06 | The design bundle violates its own brand rules | occurred | low | open | 04 |
| R-07 | Estimates assume no rework | likely | medium | open | 01 |
| R-08 | Feature-map screens have no design, only a screenshot and a templated spec | certain | medium | accepted | 02 |
| R-09 | Twelve capabilities depend on hardware or paid services we do not have | certain | low | accepted | 02 |
| R-10 | Mock-to-API swap could silently change behaviour | possible | high | open | 05 |
| R-11 | Agents claiming completion without evidence | likely | high | open | 03 |
| R-13 | Release certification blocked on human sign-offs | likely | high | open | owner |

## Release gates

| Gate | Status | Evidence |
| --- | --- | --- |
| RB-01 — No P0 defect open | pass | No open item is graded P0. project-control/SEVERITY_MAPPING.json (ratified 2026-09-23 by tazamohd (repository owner), in session https://claude.ai/code/session_01TtSXSfU5axpgbRK5nngwzf) grades BLOCKER→P0, read across pro |
| RB-02 — No P1 defect open | pass | No open item is graded P1. project-control/SEVERITY_MAPPING.json (ratified 2026-09-23 by tazamohd (repository owner), in session https://claude.ai/code/session_01TtSXSfU5axpgbRK5nngwzf) grades CRITICAL→P1, read across pr |
| RB-03 — No critical golden-path failure | **FAIL** | project-control\GOLDEN_PATHS.json (written by the golden-path runner, not by this checker) reports 3 of 23 named paths FAILING: Customer estimate approval, Customer portal, Kiosk. 0 more are UNWRITTEN (), so the gate wou |
| RB-04 — No cross-tenant access in the RBAC lab | pass | `node node_modules/vitest/vitest.mjs run --reporter=json --outputFile=<tmp> (in server/)` — 37 mapped assertion(s) passed across 8 suite file(s) (tests/api.test.ts, tests/approvals-queue.test.ts, tests/estimate-money.tes |
| RB-05 — No unauthorized financial operation | pass | `node node_modules/vitest/vitest.mjs run --reporter=json --outputFile=<tmp> (in server/)` — 59 mapped assertion(s) passed across 8 suite file(s) (tests/api.test.ts, tests/approvals-queue.test.ts, tests/authz-matrix.test. |
| RB-06 — No financial calculation corruption | pass | `node node_modules/vitest/vitest.mjs run --reporter=json --outputFile=<tmp> (in server/)` — 33 mapped assertion(s) passed across 4 suite file(s) (tests/api.test.ts, tests/estimate-money.test.ts, tests/finance-reports.tes |
| RB-07 — No inventory corruption | pass | `node node_modules/vitest/vitest.mjs run --reporter=json --outputFile=<tmp> (in server/)` — 38 mapped assertion(s) passed across 4 suite file(s) (tests/api.test.ts, tests/inventory-enforcement.test.ts, tests/procurement. |
| RB-08 — No authentication bypass | pass | `node node_modules/vitest/vitest.mjs run --reporter=json --outputFile=<tmp> (in server/)` — 58 mapped assertion(s) passed across 4 suite file(s) (tests/api.test.ts, tests/auth.test.ts, tests/isolation.test.ts, tests/secu |
| RB-09 — No critical security vulnerability | pass | `npm audit --json` in app/, server/ and packages/contract/ — app: 0 critical, 1 high, 6 moderate, 0 low; server: 0 critical, 1 high, 8 moderate, 1 low; packages/contract: 0 critical, 0 high, 0 moderate, 0 low. No critica |
| RB-10 — No exposed secret (three chat-exposed PATs rotated) | pass | gitleaks 8.30.1 over the working tree and git history — 0 finding(s). CI secret scanning is configured in .github/workflows/ci.yml (job: security). Rotation is recorded: BLK-003 is closed and RISK_REGISTER.json R-03 is m |
| RB-11 — No major data loss path | **FAIL** | `node node_modules/vitest/vitest.mjs run --reporter=json --outputFile=<tmp> (in server/)` — 7 mapped assertion(s) passed across 3 suite file(s) (tests/api.test.ts, tests/authz-matrix.test.ts, tests/writes.test.ts); whole |
| RB-12 — Backup restore drill passed | pass | Drill record project-control/BACKUP_RESTORE_DRILL.json: ran 2026-11-21T06:10:59.787Z (0 days ago) against salis@127.0.0.1:25440/salis_drill, 326 tables row counts equal, FORCE RLS on every tenant table, app role salis_ap |
| RB-13 — No broken critical mobile workflow | **FAIL** | 3 of 7 phone- and kiosk-facing golden path(s) fail in the mobile project (390x840) of the Playwright suite, per project-control\GOLDEN_PATHS.json: Customer portal; Kiosk; Customer estimate approval. 3 fail on mobile whil |
| RB-14 — Invoice and payment workflows intact | pass | `node node_modules/vitest/vitest.mjs run --reporter=json --outputFile=<tmp> (in server/)` — 25 mapped assertion(s) passed across 5 suite file(s) (tests/api.test.ts, tests/collections.test.ts, tests/finance-reports.test.t |



## Delivery waves

| Wave | Name | Requires | Exit criterion |
| --- | --- | --- | --- |
| W0 | Reconnaissance | — | Registry, gap report, dependency graph, ownership and risk register exist and regenerate cleanly. |
| W1 | Foundation | W0 | Primitives, server + schema + RLS, auth and authz, test harness — all stable and merged. |
| W2 | Product | W1 | Every domain capability implemented against real endpoints. |
| W3 | Hardening | W2 partial | Sweeps current with W2 — starts as soon as any capability is reviewable, not after the last one. |
| W4 | Integration | W2, W3 | Full regression green; no regression carried forward. |
| W5 | Certification | W4 | Every gate passes; certification report generated from the registry. |

## Sprint plan

| Sprint | Window | Focus | Groups | Tasks | Exit |
| --- | --- | --- | --- | --- | --- |
| S0 — Release evidence infrastructure | week 1 | Make the 10 uncheckable release gates decidable. Nothing else in the plan can claim progress against a gate with no artefact. | A, D | 4 | RELEASE_GATES.json shows 0 UNCHECKABLE after a full CI run; defect tracker exists; strict-ratchet baselines recorded. |
| S1 — Backend fill I — finance and workshop-adjacent cluster | weeks 2-3 | First ~40 of the 115 BLK-013 capabilities. Backend is serial: B owns the shared registry/schema path; C prepares screens against contract schemas only; D writes tests as collections land. | B, C, D | 4 | Cluster capabilities DATA_BACKED; server suite green; no new registry flags. |
| S2 — Backend fill II — fleet, insurance, loans, HR cluster | weeks 4-5 | Next ~40 capabilities: fleet, insurance, loans, HR. Greenfield schema slices; C continues screen preparation in parallel. | B, C, D | 4 | Cluster capabilities DATA_BACKED; RBAC lab green on new modules. |
| S3 — Backend fill III — remaining capabilities and channel reads | weeks 6-7 | Final ~35 capabilities plus call-center, kiosk and portal reads. Closes BLK-013, the only open release blocker. | A, B, C, D | 4 | BLOCKERS.json open: 0 (PR-13 met); noBackend: 0 in STATUS.json. |
| S4 — Frontend wiring sweep and state completion | weeks 8-9 | Wire the newly backed capabilities to live endpoints (the R-10 mock-to-API swap, with before/after behaviour diffs), complete loading/error/empty states, promote the 7 capabilities one rung below PRODUCTION_READY. | B, C, D | 5 | noBackend: 0 wired; loading 435/435, error 435/435, empty 435/435; no behaviour regressions found by D. |
| S5 — Test and Arabic closeout | weeks 10-11 | Two parallel tracks: endpoint test coverage to full (PR-12) and Arabic certification to full (PR-10). | C, D | 2 | PR-12 and PR-10 both met with registry evidence. |
| S6 — Lifecycles and business rules | week 12 | Declare the legal transitions of every money/stock lifecycle (PR-14) and bind them to the executable business rules. | B, C, D | 3 | PR-14 met: 29 of 29 lifecycles with declared transitions; integrity suite all-green. |
| S7 — Hardening — performance, accessibility, security, strict gates | week 13 | Flip the ratchets to zero-gates and close performance, accessibility and security findings. | A, C, D | 3 | npm run gates green at --strict; no serious/critical axe findings; security suite green. |
| S8 — Release operations — staging, drill, adapters | week 14 | Provision staging and run the backup/restore drill against real infrastructure. External dependencies are user-provisioned; the code ships complete at EXTERNAL_DEPENDENCY regardless. | A, B, C, D | 4 | Staging deployed; restore drill passed (RB-12); adapters finalised. |
| S9 — Certification — production ready | week 15 | Close the last readiness criterion (PR-15 requirements baseline), run the final sweep, generate the certification report. | A, B, C, D | 5 | PRODUCTION READY: 15 of 15 readiness criteria; 22 certification categories >= 9.5; report generated. |
| S10 — Store release and live integrations | weeks 16-17 | Ship the mobile apps to the stores and move integrations to live as the user provisions credentials. | A, B, C, D | 4 | Submissions lodged; integrations live or explicitly EXTERNAL_DEPENDENCY with the user's provisioning status recorded. |
| S11 — Consolidation — completely done | weeks 18-19 | Repository disposition and the final convergence: every capability at the PRODUCTION_READY rung or an explicit external dependency. | A, B, C, D | 4 | COMPLETELY DONE: consolidation decided, parity confirmed, STATUS ladder converged, final evidence archived. |

Task status: 3 done, 0 in progress, 43 pending of 46. The canonical state is `project-control/tracker/SPRINTS.json`; the sprint policy is [the sprint plan](SPRINT_PLAN.md). Session groups A–D own the work; their agent membership is in `project-control/OWNERSHIP.json`.
