<!-- GENERATED FILE — DO NOT EDIT BY HAND.
     Generator: tools/docs/generators/governance.mjs
     Regenerate: node tools/docs/generate.mjs
     Derived from:
       - project-control/RISK_REGISTER.json
       - project-control/BLOCKERS.json
       - project-control/FINDINGS.json
       - project-control/RELEASE_GATES.json
       - project-control/DEPENDENCIES.json
       - project-control/OWNERSHIP.json
       - project-control/STATUS.json
-->

# Project dashboard

**Status:** GENERATED · **Sources as of:** 2026-09-27

A view over the canonical registers. Nothing here is entered by hand; if a number looks wrong, the register is wrong.

## Where the project is

| Measure | Value | Source |
| --- | --- | --- |
| Registered capabilities | 432 | `STATUS.json` |
| Rendering | 432 of 432 | `STATUS.json` |
| Wired to the API | 302 of 432 | `STATUS.json` |
| Reading design fixtures | 0 of 432 | `STATUS.json` |
| Product screens still to connect | 1 of 432 | `MASTER_REGISTRY.json` |
| Screens with no backend collection (BLK-013) | 1 | `BLOCKERS.json` / `MASTER_REGISTRY.json` |
| End-to-end covered | 432 of 432 | `STATUS.json` |
| Golden paths passing | 23 of 23 | `GOLDEN_PATHS.json` |
| Arabic verified | 432 of 432 | `STATUS.json` |
| Tablet verified | 432 of 432 | `STATUS.json` |
| API endpoints | 1175 | the route files |
| Test cases | 4206 | the spec files |
| Open risks | 8 of 11 | `RISK_REGISTER.json` |
| Open blockers | 1 | `BLOCKERS.json` |
| Unresolved findings | 0 of 49 | `FINDINGS.json` |
| Release gates passing | 6 of 14 | `RELEASE_GATES.json` |

## The one number that matters most

**1 of 432 product screens are still not connected to the API** (1 with no backend collection, 0 on design fixtures). Everything else on this dashboard looks healthier than the project is, because "renders and is asserted" is a genuine achievement that is not the same as "works against the server". Read every other row against that one.

## Open blockers

| ID | Severity | Title | What to do | Owner |
| --- | --- | --- | --- | --- |
| BLK-013 | HIGH | 1 rendered capabilities have no backend collection yet | They show an honest empty state naming the missing collection rather than fixture data. Cleared per capability as the API grows to serve it. | 05 |

## BLK-013 — per-screen inventory

**1 product screens** still have no backend collection. Inventory source: `project-control/MASTER_REGISTRY.json flags:NO_BACKEND`. The same list is on `project-control/BLOCKERS.json` under `BLK-013.screens` and in `docs/MASTER_GAP_REPORT.md`.

| Screen ID | Name | Route | Surface | Module | Domain | Purpose |
| --- | --- | --- | --- | --- | --- | --- |
| F-056 | Parts-Auto-Reorder | `/parts-auto-reorder` | app | — | featuremap | Automatic purchasing based on threshold levels. |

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

## Release gates

| Gate | Status | Evidence |
| --- | --- | --- |
| RB-01 — No P0 defect open | pass | No open item is graded P0. project-control/SEVERITY_MAPPING.json (ratified 2026-09-23 by tazamohd (repository owner), in session https://claude.ai/code/session_01TtSXSfU5axpgbRK5nngwzf) grades BLOCKER→P0, read across pro |
| RB-02 — No P1 defect open | pass | No open item is graded P1. project-control/SEVERITY_MAPPING.json (ratified 2026-09-23 by tazamohd (repository owner), in session https://claude.ai/code/session_01TtSXSfU5axpgbRK5nngwzf) grades CRITICAL→P1, read across pr |
| RB-03 — No critical golden-path failure | pass | project-control\GOLDEN_PATHS.json reports all 23 golden paths PASSING. |
| RB-04 — No cross-tenant access in the RBAC lab | **FAIL** | `node node_modules/vitest/vitest.mjs run --reporter=json --outputFile=<tmp> (in server/)` — 36 of 36 mapped assertion(s) failed: tests/rbac-lab.test.ts › RBAC persona lab (§50) probed a real, non-trivial matrix of surfac |
| RB-05 — No unauthorized financial operation | **FAIL** | `node node_modules/vitest/vitest.mjs run --reporter=json --outputFile=<tmp> (in server/)` — 53 of 59 mapped assertion(s) failed: tests/authz-sod.test.ts › Perform repair / Pass quality check refuses the quality gate to t |
| RB-06 — No financial calculation corruption | **FAIL** | `node node_modules/vitest/vitest.mjs run --reporter=json --outputFile=<tmp> (in server/)` — 22 of 33 mapped assertion(s) failed: tests/estimate-money.test.ts › F-029 · the estimate money fields are on the wire presents s |
| RB-07 — No inventory corruption | **FAIL** | `node node_modules/vitest/vitest.mjs run --reporter=json --outputFile=<tmp> (in server/)` — 34 of 38 mapped assertion(s) failed: tests/inventory-enforcement.test.ts › idempotency is mandatory on movements refuses a movem |
| RB-08 — No authentication bypass | **FAIL** | `node node_modules/vitest/vitest.mjs run --reporter=json --outputFile=<tmp> (in server/)` — 54 of 54 mapped assertion(s) failed: tests/auth.test.ts › POST /auth/login returns an access token, a refresh token and the user |
| RB-09 — No critical security vulnerability | pass | `npm audit --json` in app/, server/ and packages/contract/ — app: 0 critical, 2 high, 8 moderate, 0 low; server: 0 critical, 0 high, 6 moderate, 0 low. No critical advisory anywhere and no high advisory reaching a produc |
| RB-10 — No exposed secret (three chat-exposed PATs rotated) | pass | built-in prefix rules (gitleaks is not installed here) over the working tree only, not git history (5590 files, 78.5 MB, rules: github-pat, github-fine-grained-pat, aws-access-key-id, private-key-block, slack-token, goog |
| RB-11 — No major data loss path | **FAIL** | `node node_modules/vitest/vitest.mjs run --reporter=json --outputFile=<tmp> (in server/)` — 7 of 7 mapped assertion(s) failed: tests/api.test.ts › audit records actor, role, entity, before and after for every mutation (s |
| RB-12 — Backup restore drill passed | _uncheckable_ | No drill record: looked for project-control\BACKUP_RESTORE_DRILL.json, project-control\RESTORE_DRILL.json, docs\restore-drill.md, docs\backup-restore-drill.md. Run the drill against the database to be certified — `cd ser |
| RB-13 — No broken critical mobile workflow | pass | All 6 phone- and kiosk-facing golden path(s) pass in the mobile project (390x840) of the Playwright suite, per project-control\GOLDEN_PATHS.json (projects: desktop, mobile). Note this covers workflow completion at a phon |
| RB-14 — Invoice and payment workflows intact | **FAIL** | `node node_modules/vitest/vitest.mjs run --reporter=json --outputFile=<tmp> (in server/)` — 19 of 25 mapped assertion(s) failed: tests/api.test.ts › invoices and payments computes the total from the lines and ignores any |

**1 gates are uncheckable**, which is not the same as passing. A gate with no artefact to check against cannot be evidence for a release decision, and treating it as a pass is how a gate becomes ceremony.

## Delivery waves

_No wave plan recorded._
