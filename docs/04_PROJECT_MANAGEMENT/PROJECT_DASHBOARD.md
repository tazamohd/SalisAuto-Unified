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

**Status:** GENERATED · **Sources as of:** 2026-10-05

A view over the canonical registers. Nothing here is entered by hand; if a number looks wrong, the register is wrong.

## Where the project is

| Measure | Value | Source |
| --- | --- | --- |
| Registered capabilities | 431 | `STATUS.json` |
| Rendering | 431 of 431 | `STATUS.json` |
| Wired to the API | 302 of 431 | `STATUS.json` |
| Reading design fixtures | 0 of 431 | `STATUS.json` |
| Product screens still to connect | 0 of 431 | `MASTER_REGISTRY.json` |
| Screens with no backend collection (BLK-013) | 0 | `BLOCKERS.json` / `MASTER_REGISTRY.json` |
| End-to-end covered | 431 of 431 | `STATUS.json` |
| Golden paths passing | 23 of 23 | `GOLDEN_PATHS.json` |
| Arabic verified | 431 of 431 | `STATUS.json` |
| Tablet verified | 431 of 431 | `STATUS.json` |
| API endpoints | 1219 | the route files |
| Test cases | 4345 | the spec files |
| Open risks | 8 of 11 | `RISK_REGISTER.json` |
| Open blockers | 0 | `BLOCKERS.json` |
| Unresolved findings | 0 of 49 | `FINDINGS.json` |
| Release gates passing | 7 of 14 | `RELEASE_GATES.json` |

## The one number that matters most

**0 of 431 product screens are still not connected to the API** (0 with no backend collection, 0 on design fixtures). Everything else on this dashboard looks healthier than the project is, because "renders and is asserted" is a genuine achievement that is not the same as "works against the server". Read every other row against that one.

## Open blockers

_None open._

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
| RB-04 — No cross-tenant access in the RBAC lab | _uncheckable_ | The server suite did not run, so this gate was not decided. could not verify the application role: could not reach PostgreSQL to read pg_roles: write CONNECT_TIMEOUT localhost:55432 Command: `node node_modules/vitest/vit |
| RB-05 — No unauthorized financial operation | _uncheckable_ | The server suite did not run, so this gate was not decided. could not verify the application role: could not reach PostgreSQL to read pg_roles: write CONNECT_TIMEOUT localhost:55432 Command: `node node_modules/vitest/vit |
| RB-06 — No financial calculation corruption | _uncheckable_ | The server suite did not run, so this gate was not decided. could not verify the application role: could not reach PostgreSQL to read pg_roles: write CONNECT_TIMEOUT localhost:55432 Command: `node node_modules/vitest/vit |
| RB-07 — No inventory corruption | _uncheckable_ | The server suite did not run, so this gate was not decided. could not verify the application role: could not reach PostgreSQL to read pg_roles: write CONNECT_TIMEOUT localhost:55432 Command: `node node_modules/vitest/vit |
| RB-08 — No authentication bypass | _uncheckable_ | The server suite did not run, so this gate was not decided. could not verify the application role: could not reach PostgreSQL to read pg_roles: write CONNECT_TIMEOUT localhost:55432 Command: `node node_modules/vitest/vit |
| RB-09 — No critical security vulnerability | pass | `npm audit --json` in app/, server/ and packages/contract/ — app: 0 critical, 5 high, 8 moderate, 0 low; server: 0 critical, 0 high, 6 moderate, 0 low; packages/contract: 0 critical, 0 high, 0 moderate, 0 low. No critica |
| RB-10 — No exposed secret (three chat-exposed PATs rotated) | pass | built-in prefix rules (gitleaks is not installed here) over the working tree only, not git history (5640 files, 79.8 MB, rules: github-pat, github-fine-grained-pat, aws-access-key-id, private-key-block, slack-token, goog |
| RB-11 — No major data loss path | _uncheckable_ | The server suite did not run, so this gate was not decided. could not verify the application role: could not reach PostgreSQL to read pg_roles: write CONNECT_TIMEOUT localhost:55432 Command: `node node_modules/vitest/vit |
| RB-12 — Backup restore drill passed | pass | Drill record project-control/BACKUP_RESTORE_DRILL.json: ran 2026-10-03T13:24:02.298Z (1 days ago) against postgres@localhost:55432/salis_auto, 196 tables row counts equal, FORCE RLS on every tenant table, app role salis_ |
| RB-13 — No broken critical mobile workflow | pass | All 6 phone- and kiosk-facing golden path(s) pass in the mobile project (390x840) of the Playwright suite, per project-control\GOLDEN_PATHS.json (projects: desktop, mobile). Note this covers workflow completion at a phon |
| RB-14 — Invoice and payment workflows intact | _uncheckable_ | The server suite did not run, so this gate was not decided. could not verify the application role: could not reach PostgreSQL to read pg_roles: write CONNECT_TIMEOUT localhost:55432 Command: `node node_modules/vitest/vit |

**7 gates are uncheckable**, which is not the same as passing. A gate with no artefact to check against cannot be evidence for a release decision, and treating it as a pass is how a gate becomes ceremony.

## Delivery waves

_No wave plan recorded._
