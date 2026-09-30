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

**Status:** GENERATED · **Sources as of:** 2026-09-27

A view over the canonical registers. Nothing here is entered by hand; if a number looks wrong, the register is wrong.

## Where the project is

| Measure | Value | Source |
| --- | --- | --- |
| Registered capabilities | 435 | `STATUS.json` |
| Rendering | 435 of 435 | `STATUS.json` |
| Wired to the API | 194 of 435 | `STATUS.json` |
| Reading design fixtures | 0 of 435 | `STATUS.json` |
| End-to-end covered | 435 of 435 | `STATUS.json` |
| Golden paths passing | 23 of 23 | `GOLDEN_PATHS.json` |
| Arabic verified | 435 of 435 | `STATUS.json` |
| Tablet verified | 435 of 435 | `STATUS.json` |
| API endpoints | 552 | the route files |
| Test cases | 3168 | the spec files |
| Open risks | 9 of 11 | `RISK_REGISTER.json` |
| Open blockers | 1 | `BLOCKERS.json` |
| Unresolved findings | 0 of 49 | `FINDINGS.json` |
| Release gates passing | 4 of 14 | `RELEASE_GATES.json` |

## The one number that matters most

**0 of 435 screens still read design fixtures rather than the API.** Everything else on this dashboard looks healthier than the project is, because "renders and is asserted" is a genuine achievement that is not the same as "works against the server". Read every other row against that one.

## Open blockers

| ID | Severity | Title | What to do | Owner |
| --- | --- | --- | --- | --- |
| BLK-013 | HIGH | 115 rendered capabilities have no backend collection yet | They show an honest empty state naming the missing collection rather than fixture data. Cleared per capability as the API grows to serve it. | 05 |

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

Task status: 2 done, 0 in progress, 44 pending of 46. The canonical state is `project-control/tracker/SPRINTS.json`; the sprint policy is [the sprint plan](SPRINT_PLAN.md). Session groups A–D own the work; their agent membership is in `project-control/OWNERSHIP.json`.
