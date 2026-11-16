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

**Status:** GENERATED · **Sources as of:** 2026-11-16

A view over the canonical registers. Nothing here is entered by hand; if a number looks wrong, the register is wrong.

## Where the project is

| Measure | Value | Source |
| --- | --- | --- |
| Registered capabilities | 467 | `STATUS.json` |
| Rendering | 467 of 467 | `STATUS.json` |
| Wired to the API | 330 of 467 | `STATUS.json` |
| Reading design fixtures | 6 of 467 | `STATUS.json` |
| Product screens still to connect | 8 of 467 | `MASTER_REGISTRY.json` |
| Screens with no backend collection (BLK-013) | 2 | `BLOCKERS.json` / `MASTER_REGISTRY.json` |
| End-to-end covered | 467 of 467 | `STATUS.json` |
| Golden paths passing | 23 of 23 | `GOLDEN_PATHS.json` |
| Arabic verified | 467 of 467 | `STATUS.json` |
| Tablet verified | 467 of 467 | `STATUS.json` |
| API endpoints | 1536 | the route files |
| Test cases | 9111 | the spec files |
| Open risks | 9 of 13 | `RISK_REGISTER.json` |
| Open blockers | 6 | `BLOCKERS.json` |
| Unresolved findings | 0 of 49 | `FINDINGS.json` |
| Release gates passing | 4 of 14 (measured 2026-10-27) | `RELEASE_GATES.json` |

## The one number that matters most

**8 of 467 product screens are still not connected to the API** (2 with no backend collection, 6 on design fixtures). Everything else on this dashboard looks healthier than the project is, because "renders and is asserted" is a genuine achievement that is not the same as "works against the server". Read every other row against that one.

## Open blockers

| ID | Severity | Title | What to do | Owner |
| --- | --- | --- | --- | --- |
| BLK-004 | CRITICAL | 6 rendered capabilities are mock-only | They render, but read fixtures rather than an API. Auth and public pages read no collection by design, and honest gap states (NO_BACKEND) are counted under BLK-013, not here. Cleared per capability as G4+ lands. | 05 |
| BLK-013 | HIGH | 2 rendered capabilities have no backend collection yet | They show an honest empty state naming the missing collection rather than fixture data. Cleared per capability as the API grows to serve it. | 05 |
| BLK-012 | HIGH | 3 rendering capabilities are visited but assert nothing | The route is checked but no content assertion covers it. A visit with no assertion is the weakest possible test. | 07 |
| BLK-006 | HIGH | 2 built screens owe their designed mobile layout | A .Mobile.dc.html exists and is not yet implemented. Card lists, not narrowed tables. | 18 |
| BLK-009 | MEDIUM | 1 designs are not in the registry | Design files with no SCREEN_MAP entry: PublicPortal.Marketplace | 02 |
| BLK-010 | MEDIUM | 63 screen files are unreachable from any route | src/screens/admin/SettingsShell.tsx, src/screens/admin/useSystemIntegrations.ts, src/screens/ai/AIAutomation.tsx, src/screens/ai/AIChatbot.tsx, src/screens/ai/AIChatbotAssistant.tsx, src/screens/ai/AIServiceAdvisor.tsx, src/screens/ai/SmartPartsRecommendations.tsx, src/screens/auth/AuthFormField.tsx, src/screens/auth/OneTimeCodeInput.tsx, src/screens/auth/firstRun.ts, src/screens/dashboard/OperationalDashboard.tsx, src/screens/feature/FeatureLayouts.tsx, src/screens/feature/layouts.ts, src/screens/hr/StaffGap.tsx, src/screens/hr/payroll-modals.tsx, src/screens/hr/staff-modals.tsx, src/screens/inventory/AddPartModal.tsx, src/screens/inventory/InventoryBits.tsx, src/screens/inventory/InventoryReportPanels.tsx, src/screens/inventory/InventoryReportTable.tsx, src/screens/inventory/InventoryScreen.tsx, src/screens/inventory/MovementDrawer.tsx, src/screens/inventory/MovementHistory.tsx, src/screens/inventory/MovementModal.tsx, src/screens/inventory/PartsTable.tsx, src/screens/inventory/PricingTab.tsx, src/screens/inventory/RecordMovementModal.tsx, src/screens/inventory/ReservationModal.tsx, src/screens/inventory/ledger.ts, src/screens/inventory/movementApi.ts, src/screens/inventory/movementKinds.ts, src/screens/inventory/partFields.ts, src/screens/parts/PartsNetworkDashboardSpec.tsx, src/screens/parts/PartsNetworkIncomingRequests.tsx, src/screens/parts/PartsNetworkMyRequests.tsx, src/screens/public/Marketplace.tsx, src/screens/public/sections/CtaBanner.tsx, src/screens/public/sections/Hero.tsx, src/screens/public/sections/HowItWorks.tsx, src/screens/public/sections/LeadField.tsx, src/screens/public/sections/LeadOutcome.tsx, src/screens/public/sections/PartnerLogos.tsx, src/screens/public/sections/Testimonials.tsx, src/screens/public/sections/TrustBand.tsx, src/screens/public/sections/ValueProposition.tsx, src/screens/registry/registryShared.tsx, src/screens/workshop/CreateEstimatePanel.tsx, src/screens/workshop/EstimateCustomerPanel.tsx, src/screens/workshop/ScheduleTimeline.tsx, src/screens/workshop/VehiclePicker.tsx, src/screens/workshop/delivery-parts.tsx, src/screens/workshop/estimate-parts.tsx, src/screens/workshop/inspection-parts.tsx, src/screens/workshop/job-card-detail-parts.tsx, src/screens/workshop/stage-chrome.tsx, src/screens/workshop/vehicle-catalog/american.ts, src/screens/workshop/vehicle-catalog/german.ts, src/screens/workshop/vehicle-catalog/index.ts, src/screens/workshop/vehicle-catalog/japanese.ts, src/screens/workshop/vehicle-catalog/korean.ts, src/screens/workshop/vehicle-catalog/other.ts, src/screens/workshop/vehicle-catalog/types.ts, src/screens/workshop/workshop-qc-parts.tsx | 02 |

## BLK-013 — per-screen inventory

**2 product screens** still have no backend collection. Inventory source: `project-control/MASTER_REGISTRY.json flags:NO_BACKEND`. The same list is on `project-control/BLOCKERS.json` under `BLK-013.screens` and in `docs/MASTER_GAP_REPORT.md`.

| Screen ID | Name | Route | Surface | Module | Domain | Purpose |
| --- | --- | --- | --- | --- | --- | --- |
| F-146 | General-Ledger | `/general-ledger` | app | accounting | featuremap | — |
| F-148 | Trial-Balance | `/trial-balance` | app | accounting | featuremap | — |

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
| RB-03 — No critical golden-path failure | _uncheckable_ | project-control\GOLDEN_PATHS.json is not a record of this checkout: the golden-path record was written for release 3bb4435306757beb693fe2b56691f30975f2968c, this checkout is 5cee2b7b638687ef920887c00d53b2d36b03ac80. A gr |
| RB-04 — No cross-tenant access in the RBAC lab | _uncheckable_ | The server suite did not run, so this gate was not decided. could not verify the application role: could not reach PostgreSQL to read pg_roles:  Command: `node node_modules/vitest/vitest.mjs run --reporter=json --outputF |
| RB-05 — No unauthorized financial operation | _uncheckable_ | The server suite did not run, so this gate was not decided. could not verify the application role: could not reach PostgreSQL to read pg_roles:  Command: `node node_modules/vitest/vitest.mjs run --reporter=json --outputF |
| RB-06 — No financial calculation corruption | _uncheckable_ | The server suite did not run, so this gate was not decided. could not verify the application role: could not reach PostgreSQL to read pg_roles:  Command: `node node_modules/vitest/vitest.mjs run --reporter=json --outputF |
| RB-07 — No inventory corruption | _uncheckable_ | The server suite did not run, so this gate was not decided. could not verify the application role: could not reach PostgreSQL to read pg_roles:  Command: `node node_modules/vitest/vitest.mjs run --reporter=json --outputF |
| RB-08 — No authentication bypass | _uncheckable_ | The server suite did not run, so this gate was not decided. could not verify the application role: could not reach PostgreSQL to read pg_roles:  Command: `node node_modules/vitest/vitest.mjs run --reporter=json --outputF |
| RB-09 — No critical security vulnerability | **FAIL** | `npm audit --json` in app/, server/ and packages/contract/ — app: 0 critical, 3 high, 3 moderate, 0 low; server: 0 critical, 2 high, 8 moderate, 1 low; packages/contract: 0 critical, 1 high, 0 moderate, 0 low. 2 blocking |
| RB-10 — No exposed secret (three chat-exposed PATs rotated) | **FAIL** | built-in prefix rules (gitleaks is not installed here) over the working tree only, not git history (9484 files, 241 MB, rules: github-pat, github-fine-grained-pat, aws-access-key-id, private-key-block, slack-token, googl |
| RB-11 — No major data loss path | **FAIL** | The server suite did not run, so this gate was not decided. could not verify the application role: could not reach PostgreSQL to read pg_roles:  Command: `node node_modules/vitest/vitest.mjs run --reporter=json --outputF |
| RB-12 — Backup restore drill passed | pass | Drill record project-control/BACKUP_RESTORE_DRILL.json: ran 2026-10-05T14:25:47.447Z (22 days ago) against salis@localhost:5445/salis_drill_scale, 221 tables row counts equal, FORCE RLS on every tenant table, app role sa |
| RB-13 — No broken critical mobile workflow | pass | All 6 phone- and kiosk-facing golden path(s) pass in the mobile project (390x840) of the Playwright suite, per project-control\GOLDEN_PATHS.json (projects: desktop, mobile). Note this covers workflow completion at a phon |
| RB-14 — Invoice and payment workflows intact | _uncheckable_ | The server suite did not run, so this gate was not decided. could not verify the application role: could not reach PostgreSQL to read pg_roles:  Command: `node node_modules/vitest/vitest.mjs run --reporter=json --outputF |

**7 gates are uncheckable**, which is not the same as passing. A gate with no artefact to check against cannot be evidence for a release decision, and treating it as a pass is how a gate becomes ceremony.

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
