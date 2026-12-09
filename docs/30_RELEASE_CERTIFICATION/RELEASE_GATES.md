<!-- GENERATED FILE — DO NOT EDIT BY HAND.
     Generator: tools/docs/generators/governance.mjs
     Regenerate: node tools/docs/generate.mjs
     Derived from:
       - project-control/RELEASE_GATES.json
-->

# Release gates

**Status:** GENERATED · **Sources as of:** 2026-12-09

14 gates: 12 passing, 1 failing, 1 uncheckable.

## Uncheckable is not passing

1 gates cannot be evaluated, because the artefact they check against does not exist in this repository — no defect tracker, no production telemetry, no signed acceptance record. A gate with nothing to check is not evidence for a release decision, and counting it as a pass is how a gate becomes ceremony. They are reported separately here for that reason.

## All gates

| ID | Gate | Status | Evidence |
| --- | --- | --- | --- |
| RB-01 | No P0 defect open | PASS | No open item is graded P0. project-control/SEVERITY_MAPPING.json (ratified 2026-09-23 by tazamohd (repository owner), in session https://claude.ai/code/session_01TtSXSfU5axpgbRK5nngwzf) grades BLOCKER→P0, read across project-control/BLOCKERS.json (0 open: none) and project-control/FINDINGS.json (0 u |
| RB-02 | No P1 defect open | PASS | No open item is graded P1. project-control/SEVERITY_MAPPING.json (ratified 2026-09-23 by tazamohd (repository owner), in session https://claude.ai/code/session_01TtSXSfU5axpgbRK5nngwzf) grades CRITICAL→P1, read across project-control/BLOCKERS.json (0 open: none) and project-control/FINDINGS.json (0  |
| RB-03 | No critical golden-path failure | UNCHECKABLE | project-control/GOLDEN_PATHS.json is not a record of this checkout: the golden-path record was written for release 1301ba980c4b69893733920bf195fbcc1264b39b, this checkout is 8e90fdfcc67bd82cd5604bca752c871337079fbf. A green run from another commit or the other lane is not evidence for this tree. Run |
| RB-04 | No cross-tenant access in the RBAC lab | PASS | `node node_modules/vitest/vitest.mjs run --reporter=json --outputFile=<tmp> (in server/)` — 37 mapped assertion(s) passed across 8 suite file(s) (tests/api.test.ts, tests/approvals-queue.test.ts, tests/estimate-money.test.ts, tests/export.test.ts, tests/finance-reports.test.ts, tests/history-read.te |
| RB-05 | No unauthorized financial operation | PASS | `node node_modules/vitest/vitest.mjs run --reporter=json --outputFile=<tmp> (in server/)` — 59 mapped assertion(s) passed across 8 suite file(s) (tests/api.test.ts, tests/approvals-queue.test.ts, tests/authz-matrix.test.ts, tests/authz-sod.test.ts, tests/collections.test.ts, tests/finance-reports.te |
| RB-06 | No financial calculation corruption | PASS | `node node_modules/vitest/vitest.mjs run --reporter=json --outputFile=<tmp> (in server/)` — 33 mapped assertion(s) passed across 4 suite file(s) (tests/api.test.ts, tests/estimate-money.test.ts, tests/finance-reports.test.ts, tests/rules.test.ts); whole run 5892/5893 passed, 0 failed, 1 skipped in 1 |
| RB-07 | No inventory corruption | PASS | `node node_modules/vitest/vitest.mjs run --reporter=json --outputFile=<tmp> (in server/)` — 38 mapped assertion(s) passed across 4 suite file(s) (tests/api.test.ts, tests/inventory-enforcement.test.ts, tests/procurement.test.ts, tests/rules.test.ts); whole run 5892/5893 passed, 0 failed, 1 skipped i |
| RB-08 | No authentication bypass | PASS | `node node_modules/vitest/vitest.mjs run --reporter=json --outputFile=<tmp> (in server/)` — 58 mapped assertion(s) passed across 4 suite file(s) (tests/api.test.ts, tests/auth.test.ts, tests/isolation.test.ts, tests/security.test.ts); whole run 5892/5893 passed, 0 failed, 1 skipped in 1462.2s. Row-l |
| RB-09 | No critical security vulnerability | PASS | `npm audit --json` in app/, server/ and packages/contract/ — app: 0 critical, 0 high, 2 moderate, 0 low; server: 0 critical, 1 high, 8 moderate, 1 low; packages/contract: 0 critical, 0 high, 0 moderate, 0 low. No critical advisory anywhere and no high advisory reaching a production dependency that i |
| RB-10 | No exposed secret (three chat-exposed PATs rotated) | PASS | built-in prefix rules (gitleaks is not installed here) over the working tree only, not git history (11087 files, 253.4 MB, rules: github-pat, github-fine-grained-pat, aws-access-key-id, private-key-block, slack-token, google-api-key, stripe-live-key, npm-token) — 0 finding(s). CI secret scanning is  |
| RB-11 | No major data loss path | FAIL | `node node_modules/vitest/vitest.mjs run --reporter=json --outputFile=<tmp> (in server/)` — 7 mapped assertion(s) passed across 3 suite file(s) (tests/api.test.ts, tests/authz-matrix.test.ts, tests/writes.test.ts); whole run 5892/5893 passed, 0 failed, 1 skipped in 1462.2s. Row-level security was in |
| RB-12 | Backup restore drill passed | PASS | Drill record project-control/BACKUP_RESTORE_DRILL.json: ran 2026-12-09T14:27:36.858Z (0 days ago) against salis@localhost:5432/salis_live_s7b, 327 tables row counts equal, FORCE RLS on every tenant table, app role salis_app saw 0 cross-tenant rows, journal intact, 5746 ms. The record names the datab |
| RB-13 | No broken critical mobile workflow | PASS | All 6 phone- and kiosk-facing golden path(s) pass in the mobile project (390x840) of the Playwright suite, per project-control/GOLDEN_PATHS.json (projects: desktop, mobile). Note this covers workflow completion at a phone viewport, not layout quality: tablet width is covered separately and is not op |
| RB-14 | Invoice and payment workflows intact | PASS | `node node_modules/vitest/vitest.mjs run --reporter=json --outputFile=<tmp> (in server/)` — 25 mapped assertion(s) passed across 5 suite file(s) (tests/api.test.ts, tests/collections.test.ts, tests/finance-reports.test.ts, tests/rules.test.ts, tests/writes.test.ts); whole run 5892/5893 passed, 0 fai |
