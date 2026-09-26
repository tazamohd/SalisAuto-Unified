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

**Status:** GENERATED · **Sources as of:** 2026-09-26

A view over the canonical registers. Nothing here is entered by hand; if a number looks wrong, the register is wrong.

## Where the project is

| Measure | Value | Source |
| --- | --- | --- |
| Registered capabilities | 435 | `STATUS.json` |
| Rendering | 435 of 435 | `STATUS.json` |
| Wired to the API | 304 of 435 | `STATUS.json` |
| Reading design fixtures | 0 of 435 | `STATUS.json` |
| End-to-end covered | 435 of 435 | `STATUS.json` |
| Golden paths passing | 23 of 23 | `GOLDEN_PATHS.json` |
| Arabic verified | 407 of 435 | `STATUS.json` |
| Tablet verified | 435 of 435 | `STATUS.json` |
| API endpoints | 862 | the route files |
| Test cases | 3291 | the spec files |
| Open risks | 9 of 11 | `RISK_REGISTER.json` |
| Open blockers | 2 | `BLOCKERS.json` |
| Unresolved findings | 0 of 49 | `FINDINGS.json` |
| Release gates passing | 4 of 14 | `RELEASE_GATES.json` |

## The one number that matters most

**0 of 435 screens still read design fixtures rather than the API.** Everything else on this dashboard looks healthier than the project is, because "renders and is asserted" is a genuine achievement that is not the same as "works against the server". Read every other row against that one.

## Open blockers

| ID | Severity | Title | What to do | Owner |
| --- | --- | --- | --- | --- |
| BLK-013 | HIGH | 4 rendered capabilities have no backend collection yet | They show an honest empty state naming the missing collection rather than fixture data. Cleared per capability as the API grows to serve it. | 05 |
| BLK-006 | HIGH | 5 built screens owe their designed mobile layout | A .Mobile.dc.html exists and is not yet implemented. Card lists, not narrowed tables. | 18 |

## Open risks

| ID | Risk | Likelihood | Impact | Status | Owner |
| --- | --- | --- | --- | --- | --- |
| R-02 | This environment cannot push to the remote | occurred | medium | open | 01 |
| R-04 | The repository is public | certain | medium | open | 01 |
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
| RB-01 — No P0 defect open | _uncheckable_ | No defect tracker exists in this repository, and no artefact in it uses P0 severity. The nearest two are project-control/BLOCKERS.json (1 open: 1 HIGH) and project-control/FINDINGS.json (0 unresolved: none). BLOCKERS.jso |
| RB-02 — No P1 defect open | _uncheckable_ | No defect tracker exists in this repository, and no artefact in it uses P1 severity. The nearest two are project-control/BLOCKERS.json (1 open: 1 HIGH) and project-control/FINDINGS.json (0 unresolved: none). BLOCKERS.jso |
| RB-03 — No critical golden-path failure | pass | project-control/GOLDEN_PATHS.json reports all 23 golden paths PASSING. |
| RB-04 — No cross-tenant access in the RBAC lab | _uncheckable_ | The server suite did not run, so this gate was not decided. DATABASE_URL and JWT_SECRET not set. The suite needs a real PostgreSQL with two roles — an owner in DATABASE_ADMIN_URL for the migrations and a non-superuser ro |
| RB-05 — No unauthorized financial operation | _uncheckable_ | The server suite did not run, so this gate was not decided. DATABASE_URL and JWT_SECRET not set. The suite needs a real PostgreSQL with two roles — an owner in DATABASE_ADMIN_URL for the migrations and a non-superuser ro |
| RB-06 — No financial calculation corruption | _uncheckable_ | The server suite did not run, so this gate was not decided. DATABASE_URL and JWT_SECRET not set. The suite needs a real PostgreSQL with two roles — an owner in DATABASE_ADMIN_URL for the migrations and a non-superuser ro |
| RB-07 — No inventory corruption | _uncheckable_ | The server suite did not run, so this gate was not decided. DATABASE_URL and JWT_SECRET not set. The suite needs a real PostgreSQL with two roles — an owner in DATABASE_ADMIN_URL for the migrations and a non-superuser ro |
| RB-08 — No authentication bypass | _uncheckable_ | The server suite did not run, so this gate was not decided. DATABASE_URL and JWT_SECRET not set. The suite needs a real PostgreSQL with two roles — an owner in DATABASE_ADMIN_URL for the migrations and a non-superuser ro |
| RB-09 — No critical security vulnerability | pass | `npm audit --json` in app/, server/ and packages/contract/ — app: 0 critical, 0 high, 8 moderate, 0 low; server: 0 critical, 0 high, 4 moderate, 0 low; packages/contract: 0 critical, 0 high, 0 moderate, 0 low. No critica |
| RB-10 — No exposed secret (three chat-exposed PATs rotated) | pass | built-in prefix rules (gitleaks is not installed here) over the working tree only, not git history (5136 files, 72.4 MB, rules: github-pat, github-fine-grained-pat, aws-access-key-id, private-key-block, slack-token, goog |
| RB-11 — No major data loss path | _uncheckable_ | The server suite did not run, so this gate was not decided. DATABASE_URL and JWT_SECRET not set. The suite needs a real PostgreSQL with two roles — an owner in DATABASE_ADMIN_URL for the migrations and a non-superuser ro |
| RB-12 — Backup restore drill passed | _uncheckable_ | A restore drill is an operation against real infrastructure — take a backup of the production database, restore it into a clean instance, and verify the restored data — and no part of it can be decided from source. No dr |
| RB-13 — No broken critical mobile workflow | pass | All 6 phone- and kiosk-facing golden path(s) pass in the mobile project (390x840) of the Playwright suite, per project-control/GOLDEN_PATHS.json (projects: desktop, mobile). Note this covers workflow completion at a phon |
| RB-14 — Invoice and payment workflows intact | _uncheckable_ | The server suite did not run, so this gate was not decided. DATABASE_URL and JWT_SECRET not set. The suite needs a real PostgreSQL with two roles — an owner in DATABASE_ADMIN_URL for the migrations and a non-superuser ro |

**10 gates are uncheckable**, which is not the same as passing. A gate with no artefact to check against cannot be evidence for a release decision, and treating it as a pass is how a gate becomes ceremony.

## Delivery waves

_No wave plan recorded._
