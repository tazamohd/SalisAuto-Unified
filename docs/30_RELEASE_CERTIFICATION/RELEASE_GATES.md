<!-- GENERATED FILE — DO NOT EDIT BY HAND.
     Generator: tools/docs/generators/governance.mjs
     Regenerate: node tools/docs/generate.mjs
     Derived from:
       - project-control/RELEASE_GATES.json
-->

# Release gates

**Status:** GENERATED · **Sources as of:** 2026-09-27

14 gates: 6 passing, 7 failing, 1 uncheckable.

## Uncheckable is not passing

1 gates cannot be evaluated, because the artefact they check against does not exist in this repository — no defect tracker, no production telemetry, no signed acceptance record. A gate with nothing to check is not evidence for a release decision, and counting it as a pass is how a gate becomes ceremony. They are reported separately here for that reason.

## All gates

| ID | Gate | Status | Evidence |
| --- | --- | --- | --- |
| RB-01 | No P0 defect open | PASS | No open item is graded P0. project-control/SEVERITY_MAPPING.json (ratified 2026-09-23 by tazamohd (repository owner), in session https://claude.ai/code/session_01TtSXSfU5axpgbRK5nngwzf) grades BLOCKER→P0, read across project-control/BLOCKERS.json (1 open: 1 HIGH) and project-control/FINDINGS.json (0 |
| RB-02 | No P1 defect open | PASS | No open item is graded P1. project-control/SEVERITY_MAPPING.json (ratified 2026-09-23 by tazamohd (repository owner), in session https://claude.ai/code/session_01TtSXSfU5axpgbRK5nngwzf) grades CRITICAL→P1, read across project-control/BLOCKERS.json (1 open: 1 HIGH) and project-control/FINDINGS.json ( |
| RB-03 | No critical golden-path failure | PASS | project-control\GOLDEN_PATHS.json reports all 23 golden paths PASSING. |
| RB-04 | No cross-tenant access in the RBAC lab | FAIL | `node node_modules/vitest/vitest.mjs run --reporter=json --outputFile=<tmp> (in server/)` — 36 of 36 mapped assertion(s) failed: tests/rbac-lab.test.ts › RBAC persona lab (§50) probed a real, non-trivial matrix of surfaces (skipped); tests/rbac-lab.test.ts › RBAC persona lab (§50) finds no cell wher |
| RB-05 | No unauthorized financial operation | FAIL | `node node_modules/vitest/vitest.mjs run --reporter=json --outputFile=<tmp> (in server/)` — 53 of 59 mapped assertion(s) failed: tests/authz-sod.test.ts › Perform repair / Pass quality check refuses the quality gate to the person who performed the repair (skipped); tests/authz-sod.test.ts › Perform  |
| RB-06 | No financial calculation corruption | FAIL | `node node_modules/vitest/vitest.mjs run --reporter=json --outputFile=<tmp> (in server/)` — 22 of 33 mapped assertion(s) failed: tests/estimate-money.test.ts › F-029 · the estimate money fields are on the wire presents subtotal, tax, discount and total, summing to the seeded gross (skipped); tests/e |
| RB-07 | No inventory corruption | FAIL | `node node_modules/vitest/vitest.mjs run --reporter=json --outputFile=<tmp> (in server/)` — 34 of 38 mapped assertion(s) failed: tests/inventory-enforcement.test.ts › idempotency is mandatory on movements refuses a movement with no Idempotency-Key with 400, applying nothing (skipped); tests/inventor |
| RB-08 | No authentication bypass | FAIL | `node node_modules/vitest/vitest.mjs run --reporter=json --outputFile=<tmp> (in server/)` — 54 of 54 mapped assertion(s) failed: tests/auth.test.ts › POST /auth/login returns an access token, a refresh token and the user (skipped); tests/auth.test.ts › POST /auth/login embeds exactly the claims API_ |
| RB-09 | No critical security vulnerability | PASS | `npm audit --json` in app/, server/ and packages/contract/ — app: 0 critical, 2 high, 8 moderate, 0 low; server: 0 critical, 0 high, 6 moderate, 0 low. No critical advisory anywhere and no high advisory reaching a production dependency. Failing rule: any critical advisory anywhere, or any high advis |
| RB-10 | No exposed secret (three chat-exposed PATs rotated) | PASS | built-in prefix rules (gitleaks is not installed here) over the working tree only, not git history (5590 files, 78.5 MB, rules: github-pat, github-fine-grained-pat, aws-access-key-id, private-key-block, slack-token, google-api-key, stripe-live-key, npm-token) — 0 finding(s). CI secret scanning is co |
| RB-11 | No major data loss path | FAIL | `node node_modules/vitest/vitest.mjs run --reporter=json --outputFile=<tmp> (in server/)` — 7 of 7 mapped assertion(s) failed: tests/api.test.ts › audit records actor, role, entity, before and after for every mutation (skipped); tests/api.test.ts › audit cannot be edited, deleted or truncated, even  |
| RB-12 | Backup restore drill passed | UNCHECKABLE | No drill record: looked for project-control\BACKUP_RESTORE_DRILL.json, project-control\RESTORE_DRILL.json, docs\restore-drill.md, docs\backup-restore-drill.md. Run the drill against the database to be certified — `cd server && PG_BIN=/usr/lib/postgresql/16/bin DATABASE_ADMIN_URL=<owner or backup rol |
| RB-13 | No broken critical mobile workflow | PASS | All 6 phone- and kiosk-facing golden path(s) pass in the mobile project (390x840) of the Playwright suite, per project-control\GOLDEN_PATHS.json (projects: desktop, mobile). Note this covers workflow completion at a phone viewport, not layout quality: tablet width is covered separately and is not op |
| RB-14 | Invoice and payment workflows intact | FAIL | `node node_modules/vitest/vitest.mjs run --reporter=json --outputFile=<tmp> (in server/)` — 19 of 25 mapped assertion(s) failed: tests/api.test.ts › invoices and payments computes the total from the lines and ignores anything the client claims (skipped); tests/api.test.ts › invoices and payments rep |
