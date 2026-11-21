<!-- GENERATED FILE — DO NOT EDIT BY HAND.
     Generator: tools/docs/generators/governance.mjs
     Regenerate: node tools/docs/generate.mjs
     Derived from:
       - project-control/RELEASE_GATES.json
-->

# Release gates

**Status:** GENERATED · **Sources as of:** 2026-11-19

14 gates: 3 passing, 4 failing, 7 uncheckable.

## Uncheckable is not passing

7 gates cannot be evaluated, because the artefact they check against does not exist in this repository — no defect tracker, no production telemetry, no signed acceptance record. A gate with nothing to check is not evidence for a release decision, and counting it as a pass is how a gate becomes ceremony. They are reported separately here for that reason.

## All gates

| ID | Gate | Status | Evidence |
| --- | --- | --- | --- |
| RB-01 | No P0 defect open | PASS | No open item is graded P0. project-control/SEVERITY_MAPPING.json (ratified 2026-09-23 by tazamohd (repository owner), in session https://claude.ai/code/session_01TtSXSfU5axpgbRK5nngwzf) grades BLOCKER→P0, read across project-control/BLOCKERS.json (3 open: 1 HIGH, 2 MEDIUM) and project-control/FINDIN |
| RB-02 | No P1 defect open | PASS | No open item is graded P1. project-control/SEVERITY_MAPPING.json (ratified 2026-09-23 by tazamohd (repository owner), in session https://claude.ai/code/session_01TtSXSfU5axpgbRK5nngwzf) grades CRITICAL→P1, read across project-control/BLOCKERS.json (3 open: 1 HIGH, 2 MEDIUM) and project-control/FINDI |
| RB-03 | No critical golden-path failure | UNCHECKABLE | project-control\GOLDEN_PATHS.json is not a record of this checkout: the golden-path record carries no releaseSha, so it cannot be attributed to a commit; the golden-path record is lane (none) / mode (none), expected fixture/fixture. A green run from another commit or the other lane is not evidence f |
| RB-04 | No cross-tenant access in the RBAC lab | UNCHECKABLE | The server suite did not run, so this gate was not decided. the operator passed --skip-server-suite Command: `node node_modules/vitest/vitest.mjs run --reporter=json --outputFile=<tmp> (in server/)`. |
| RB-05 | No unauthorized financial operation | UNCHECKABLE | The server suite did not run, so this gate was not decided. the operator passed --skip-server-suite Command: `node node_modules/vitest/vitest.mjs run --reporter=json --outputFile=<tmp> (in server/)`. |
| RB-06 | No financial calculation corruption | UNCHECKABLE | The server suite did not run, so this gate was not decided. the operator passed --skip-server-suite Command: `node node_modules/vitest/vitest.mjs run --reporter=json --outputFile=<tmp> (in server/)`. |
| RB-07 | No inventory corruption | UNCHECKABLE | The server suite did not run, so this gate was not decided. the operator passed --skip-server-suite Command: `node node_modules/vitest/vitest.mjs run --reporter=json --outputFile=<tmp> (in server/)`. |
| RB-08 | No authentication bypass | UNCHECKABLE | The server suite did not run, so this gate was not decided. the operator passed --skip-server-suite Command: `node node_modules/vitest/vitest.mjs run --reporter=json --outputFile=<tmp> (in server/)`. |
| RB-09 | No critical security vulnerability | FAIL | `npm audit --json` in app/, server/ and packages/contract/ — app: 0 critical, 8 high, 6 moderate, 3 low; server: 0 critical, 7 high, 13 moderate, 0 low; packages/contract: 0 critical, 7 high, 0 moderate, 0 low. 3 blocking advisory/advisories: app/zod (high, production) — Zod can exhaust memory while |
| RB-10 | No exposed secret (three chat-exposed PATs rotated) | FAIL | built-in prefix rules (gitleaks is not installed here) over the working tree only, not git history (12066 files, 323.7 MB, rules: github-pat, github-fine-grained-pat, aws-access-key-id, private-key-block, slack-token, google-api-key, stripe-live-key, npm-token) — 3 finding(s): audit-2026-11-14\10-de |
| RB-11 | No major data loss path | FAIL | The server suite did not run, so this gate was not decided. the operator passed --skip-server-suite Command: `node node_modules/vitest/vitest.mjs run --reporter=json --outputFile=<tmp> (in server/)`. Schema scan of server/drizzle (165 migrations): 457 foreign keys, 6 with ON DELETE CASCADE, 0 destru |
| RB-12 | Backup restore drill passed | FAIL | drill overdue: last passed 44 days ago (2026-10-05T14:25:47.447Z, against salis@localhost:5445/salis_drill_scale); the cadence is at most 30 days. Re-run `cd server && PG_BIN=/usr/lib/postgresql/16/bin DATABASE_ADMIN_URL=<owner or backup role with BYPASSRLS> DATABASE_URL=<app role> npm run ops:resto |
| RB-13 | No broken critical mobile workflow | PASS | All 6 phone- and kiosk-facing golden path(s) pass in the mobile project (390x840) of the Playwright suite, per project-control\GOLDEN_PATHS.json (projects: desktop, mobile). Note this covers workflow completion at a phone viewport, not layout quality: tablet width is covered separately and is not op |
| RB-14 | Invoice and payment workflows intact | UNCHECKABLE | The server suite did not run, so this gate was not decided. the operator passed --skip-server-suite Command: `node node_modules/vitest/vitest.mjs run --reporter=json --outputFile=<tmp> (in server/)`. |
