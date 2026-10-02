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
| Registered capabilities | 435 | `STATUS.json` |
| Rendering | 435 of 435 | `STATUS.json` |
| Wired to the API | 264 of 435 | `STATUS.json` |
| Reading design fixtures | 0 of 435 | `STATUS.json` |
| Product screens still to connect | 42 of 435 | `MASTER_REGISTRY.json` |
| End-to-end covered | 435 of 435 | `STATUS.json` |
| Golden paths passing | 23 of 23 | `GOLDEN_PATHS.json` |
| Arabic verified | 407 of 435 | `STATUS.json` |
| Tablet verified | 435 of 435 | `STATUS.json` |
| API endpoints | 826 | the route files |
| Test cases | 4225 | the spec files |
| Open risks | 9 of 11 | `RISK_REGISTER.json` |
| Open blockers | 3 | `BLOCKERS.json` |
| Unresolved findings | 0 of 49 | `FINDINGS.json` |
| Release gates passing | 11 of 14 | `RELEASE_GATES.json` |

## The one number that matters most

**42 of 435 product screens are still not connected to the API** (42 with no backend collection, 0 on design fixtures). Everything else on this dashboard looks healthier than the project is, because "renders and is asserted" is a genuine achievement that is not the same as "works against the server". Read every other row against that one.

## Open blockers

| ID | Severity | Title | What to do | Owner |
| --- | --- | --- | --- | --- |
| BLK-013 | HIGH | 42 rendered capabilities have no backend collection yet | They show an honest empty state naming the missing collection rather than fixture data. Cleared per capability as the API grows to serve it. | 05 |
| BLK-012 | HIGH | 3 rendering capabilities are visited but assert nothing | The route is checked but no content assertion covers it. A visit with no assertion is the weakest possible test. | 07 |
| BLK-006 | HIGH | 2 built screens owe their designed mobile layout | A .Mobile.dc.html exists and is not yet implemented. Card lists, not narrowed tables. | 18 |

## Open risks

| ID | Risk | Likelihood | Impact | Status | Owner |
| --- | --- | --- | --- | --- | --- |
| R-02 | This environment cannot push to the remote | occurred | medium | open | 01 |
| R-04 | The repository is public | certain | high | open | 01 |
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
| RB-01 — No P0 defect open | **FAIL** | 1 open P0 item(s): DEF-001 [DEFECTS.json] (P0) Production-shaped database dump (370 user rows with password hashes, phones, addresses, vehicles) published in the public repository. project-control/SEVERITY_MAPPING.json ( |
| RB-02 — No P1 defect open | pass | No open item is graded P1. project-control/SEVERITY_MAPPING.json (ratified 2026-09-23 by tazamohd (repository owner), in session https://claude.ai/code/session_01TtSXSfU5axpgbRK5nngwzf) grades CRITICAL→P1, read across pr |
| RB-03 — No critical golden-path failure | pass | project-control/GOLDEN_PATHS.json reports all 23 golden paths PASSING. |
| RB-04 — No cross-tenant access in the RBAC lab | pass | `npx vitest run --reporter=json --outputFile=<tmp> (in server/)` — 36 mapped assertion(s) passed across 8 suite file(s) (tests/api.test.ts, tests/approvals-queue.test.ts, tests/estimate-money.test.ts, tests/export.test.t |
| RB-05 — No unauthorized financial operation | pass | `npx vitest run --reporter=json --outputFile=<tmp> (in server/)` — 59 mapped assertion(s) passed across 8 suite file(s) (tests/api.test.ts, tests/approvals-queue.test.ts, tests/authz-matrix.test.ts, tests/authz-sod.test. |
| RB-06 — No financial calculation corruption | pass | `npx vitest run --reporter=json --outputFile=<tmp> (in server/)` — 33 mapped assertion(s) passed across 4 suite file(s) (tests/api.test.ts, tests/estimate-money.test.ts, tests/finance-reports.test.ts, tests/rules.test.ts |
| RB-07 — No inventory corruption | pass | `npx vitest run --reporter=json --outputFile=<tmp> (in server/)` — 38 mapped assertion(s) passed across 4 suite file(s) (tests/api.test.ts, tests/inventory-enforcement.test.ts, tests/procurement.test.ts, tests/rules.test |
| RB-08 — No authentication bypass | pass | `npx vitest run --reporter=json --outputFile=<tmp> (in server/)` — 54 mapped assertion(s) passed across 4 suite file(s) (tests/api.test.ts, tests/auth.test.ts, tests/isolation.test.ts, tests/security.test.ts); whole run  |
| RB-09 — No critical security vulnerability | pass | `npm audit --json` in app/, server/ and packages/contract/ — app: 0 critical, 0 high, 8 moderate, 0 low; server: 0 critical, 0 high, 4 moderate, 0 low; packages/contract: 0 critical, 0 high, 0 moderate, 0 low. No critica |
| RB-10 — No exposed secret (three chat-exposed PATs rotated) | **FAIL** | built-in prefix rules (gitleaks is not installed here) over the working tree only, not git history (5564 files, 75.4 MB, rules: github-pat, github-fine-grained-pat, aws-access-key-id, private-key-block, slack-token, goog |
| RB-11 — No major data loss path | pass | `npx vitest run --reporter=json --outputFile=<tmp> (in server/)` — 7 mapped assertion(s) passed across 3 suite file(s) (tests/api.test.ts, tests/authz-matrix.test.ts, tests/writes.test.ts); whole run 2290/2290 passed, 0  |
| RB-12 — Backup restore drill passed | _uncheckable_ | No drill record: looked for project-control/BACKUP_RESTORE_DRILL.json, project-control/RESTORE_DRILL.json, docs/restore-drill.md, docs/backup-restore-drill.md. Run the drill against the database to be certified — `cd ser |
| RB-13 — No broken critical mobile workflow | pass | All 6 phone- and kiosk-facing golden path(s) pass in the mobile project (390x840) of the Playwright suite, per project-control/GOLDEN_PATHS.json (projects: desktop, mobile). Note this covers workflow completion at a phon |
| RB-14 — Invoice and payment workflows intact | pass | `npx vitest run --reporter=json --outputFile=<tmp> (in server/)` — 25 mapped assertion(s) passed across 5 suite file(s) (tests/api.test.ts, tests/collections.test.ts, tests/finance-reports.test.ts, tests/rules.test.ts, t |

**1 gates are uncheckable**, which is not the same as passing. A gate with no artefact to check against cannot be evidence for a release decision, and treating it as a pass is how a gate becomes ceremony.

## Delivery waves

_No wave plan recorded._
