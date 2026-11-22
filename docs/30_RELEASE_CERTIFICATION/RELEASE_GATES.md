<!-- GENERATED FILE — DO NOT EDIT BY HAND.
     Generator: tools/docs/generators/governance.mjs
     Regenerate: node tools/docs/generate.mjs
     Derived from:
       - project-control/RELEASE_GATES.json
-->

# Release gates

**Status:** GENERATED · **Sources as of:** 2026-11-22

14 gates: 11 passing, 3 failing, 0 uncheckable.

## Uncheckable is not passing

0 gates cannot be evaluated, because the artefact they check against does not exist in this repository — no defect tracker, no production telemetry, no signed acceptance record. A gate with nothing to check is not evidence for a release decision, and counting it as a pass is how a gate becomes ceremony. They are reported separately here for that reason.

## All gates

| ID | Gate | Status | Evidence |
| --- | --- | --- | --- |
| RB-01 | No P0 defect open | PASS | No open item is graded P0. project-control/SEVERITY_MAPPING.json (ratified 2026-09-23 by tazamohd (repository owner), in session https://claude.ai/code/session_01TtSXSfU5axpgbRK5nngwzf) grades BLOCKER→P0, read across project-control/BLOCKERS.json (0 open: none) and project-control/FINDINGS.json (0 u |
| RB-02 | No P1 defect open | PASS | No open item is graded P1. project-control/SEVERITY_MAPPING.json (ratified 2026-09-23 by tazamohd (repository owner), in session https://claude.ai/code/session_01TtSXSfU5axpgbRK5nngwzf) grades CRITICAL→P1, read across project-control/BLOCKERS.json (0 open: none) and project-control/FINDINGS.json (0  |
| RB-03 | No critical golden-path failure | FAIL | project-control\GOLDEN_PATHS.json (written by the golden-path runner, not by this checker) reports 3 of 23 named paths FAILING: Customer estimate approval, Customer portal, Kiosk. 0 more are UNWRITTEN (), so the gate would still not be decidable even with the failure fixed: nothing has walked those  |
| RB-04 | No cross-tenant access in the RBAC lab | PASS | `node node_modules/vitest/vitest.mjs run --reporter=json --outputFile=<tmp> (in server/)` — 37 mapped assertion(s) passed across 8 suite file(s) (tests/api.test.ts, tests/approvals-queue.test.ts, tests/estimate-money.test.ts, tests/export.test.ts, tests/finance-reports.test.ts, tests/history-read.te |
| RB-05 | No unauthorized financial operation | PASS | `node node_modules/vitest/vitest.mjs run --reporter=json --outputFile=<tmp> (in server/)` — 59 mapped assertion(s) passed across 8 suite file(s) (tests/api.test.ts, tests/approvals-queue.test.ts, tests/authz-matrix.test.ts, tests/authz-sod.test.ts, tests/collections.test.ts, tests/finance-reports.te |
| RB-06 | No financial calculation corruption | PASS | `node node_modules/vitest/vitest.mjs run --reporter=json --outputFile=<tmp> (in server/)` — 33 mapped assertion(s) passed across 4 suite file(s) (tests/api.test.ts, tests/estimate-money.test.ts, tests/finance-reports.test.ts, tests/rules.test.ts); whole run 5633/5641 passed, 7 failed, 1 skipped in 5 |
| RB-07 | No inventory corruption | PASS | `node node_modules/vitest/vitest.mjs run --reporter=json --outputFile=<tmp> (in server/)` — 38 mapped assertion(s) passed across 4 suite file(s) (tests/api.test.ts, tests/inventory-enforcement.test.ts, tests/procurement.test.ts, tests/rules.test.ts); whole run 5633/5641 passed, 7 failed, 1 skipped i |
| RB-08 | No authentication bypass | PASS | `node node_modules/vitest/vitest.mjs run --reporter=json --outputFile=<tmp> (in server/)` — 58 mapped assertion(s) passed across 4 suite file(s) (tests/api.test.ts, tests/auth.test.ts, tests/isolation.test.ts, tests/security.test.ts); whole run 5633/5641 passed, 7 failed, 1 skipped in 5193.7s. Row-l |
| RB-09 | No critical security vulnerability | PASS | `npm audit --json` in app/, server/ and packages/contract/ — app: 0 critical, 1 high, 6 moderate, 0 low; server: 0 critical, 1 high, 8 moderate, 1 low; packages/contract: 0 critical, 0 high, 0 moderate, 0 low. No critical advisory anywhere and no high advisory reaching a production dependency that i |
| RB-10 | No exposed secret (three chat-exposed PATs rotated) | PASS | gitleaks 8.30.1 over the working tree and git history — 0 finding(s). CI secret scanning is configured in .github/workflows/ci.yml (job: security). Rotation is recorded: BLK-003 is closed and RISK_REGISTER.json R-03 is mitigated. |
| RB-11 | No major data loss path | FAIL | `node node_modules/vitest/vitest.mjs run --reporter=json --outputFile=<tmp> (in server/)` — 7 mapped assertion(s) passed across 3 suite file(s) (tests/api.test.ts, tests/authz-matrix.test.ts, tests/writes.test.ts); whole run 5633/5641 passed, 7 failed, 1 skipped in 5193.7s. Row-level security was in |
| RB-12 | Backup restore drill passed | PASS | Drill record project-control/BACKUP_RESTORE_DRILL.json: ran 2026-11-21T06:10:59.787Z (0 days ago) against salis@127.0.0.1:25440/salis_drill, 326 tables row counts equal, FORCE RLS on every tenant table, app role salis_app saw 0 cross-tenant rows, journal intact, 107489 ms. The record names the datab |
| RB-13 | No broken critical mobile workflow | FAIL | 3 of 7 phone- and kiosk-facing golden path(s) fail in the mobile project (390x840) of the Playwright suite, per project-control\GOLDEN_PATHS.json: Customer portal; Kiosk; Customer estimate approval. 3 fail on mobile while passing on desktop, which is a phone-specific break rather than a product-wide |
| RB-14 | Invoice and payment workflows intact | PASS | `node node_modules/vitest/vitest.mjs run --reporter=json --outputFile=<tmp> (in server/)` — 25 mapped assertion(s) passed across 5 suite file(s) (tests/api.test.ts, tests/collections.test.ts, tests/finance-reports.test.ts, tests/rules.test.ts, tests/writes.test.ts); whole run 5633/5641 passed, 7 fai |
