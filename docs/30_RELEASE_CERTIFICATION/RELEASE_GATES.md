<!-- GENERATED FILE — DO NOT EDIT BY HAND.
     Generator: tools/docs/generators/governance.mjs
     Regenerate: node tools/docs/generate.mjs
     Derived from:
       - project-control/RELEASE_GATES.json
-->

# Release gates

**Status:** GENERATED · **Sources as of:** 2026-10-25

14 gates: 4 passing, 3 failing, 7 uncheckable.

## Uncheckable is not passing

7 gates cannot be evaluated, because the artefact they check against does not exist in this repository — no defect tracker, no production telemetry, no signed acceptance record. A gate with nothing to check is not evidence for a release decision, and counting it as a pass is how a gate becomes ceremony. They are reported separately here for that reason.

## All gates

| ID | Gate | Status | Evidence |
| --- | --- | --- | --- |
| RB-01 | No P0 defect open | PASS | No open item is graded P0. project-control/SEVERITY_MAPPING.json (ratified 2026-09-23 by tazamohd (repository owner), in session https://claude.ai/code/session_01TtSXSfU5axpgbRK5nngwzf) grades BLOCKER→P0, read across project-control/BLOCKERS.json (0 open: none) and project-control/FINDINGS.json (0 u |
| RB-02 | No P1 defect open | PASS | No open item is graded P1. project-control/SEVERITY_MAPPING.json (ratified 2026-09-23 by tazamohd (repository owner), in session https://claude.ai/code/session_01TtSXSfU5axpgbRK5nngwzf) grades CRITICAL→P1, read across project-control/BLOCKERS.json (0 open: none) and project-control/FINDINGS.json (0  |
| RB-03 | No critical golden-path failure | UNCHECKABLE | project-control\GOLDEN_PATHS.json is not a record of this checkout: the golden-path record carries no releaseSha, so it cannot be attributed to a commit; the golden-path record is lane (none) / mode (none), expected fixture/fixture. A green run from another commit or the other lane is not evidence f |
| RB-04 | No cross-tenant access in the RBAC lab | UNCHECKABLE | The server suite did not run, so this gate was not decided. DATABASE_URL and JWT_SECRET not set. The suite needs a real PostgreSQL with two roles — an owner in DATABASE_ADMIN_URL for the migrations and a non-superuser role in DATABASE_URL for the API, because a superuser bypasses row-level security  |
| RB-05 | No unauthorized financial operation | UNCHECKABLE | The server suite did not run, so this gate was not decided. DATABASE_URL and JWT_SECRET not set. The suite needs a real PostgreSQL with two roles — an owner in DATABASE_ADMIN_URL for the migrations and a non-superuser role in DATABASE_URL for the API, because a superuser bypasses row-level security  |
| RB-06 | No financial calculation corruption | UNCHECKABLE | The server suite did not run, so this gate was not decided. DATABASE_URL and JWT_SECRET not set. The suite needs a real PostgreSQL with two roles — an owner in DATABASE_ADMIN_URL for the migrations and a non-superuser role in DATABASE_URL for the API, because a superuser bypasses row-level security  |
| RB-07 | No inventory corruption | UNCHECKABLE | The server suite did not run, so this gate was not decided. DATABASE_URL and JWT_SECRET not set. The suite needs a real PostgreSQL with two roles — an owner in DATABASE_ADMIN_URL for the migrations and a non-superuser role in DATABASE_URL for the API, because a superuser bypasses row-level security  |
| RB-08 | No authentication bypass | UNCHECKABLE | The server suite did not run, so this gate was not decided. DATABASE_URL and JWT_SECRET not set. The suite needs a real PostgreSQL with two roles — an owner in DATABASE_ADMIN_URL for the migrations and a non-superuser role in DATABASE_URL for the API, because a superuser bypasses row-level security  |
| RB-09 | No critical security vulnerability | FAIL | `npm audit --json` in app/, server/ and packages/contract/ — app: 0 critical, 3 high, 3 moderate, 0 low; server: 0 critical, 2 high, 8 moderate, 1 low; packages/contract: 0 critical, 1 high, 0 moderate, 0 low. 2 blocking advisory/advisories: app/zod (high, production) — Zod can exhaust memory while  |
| RB-10 | No exposed secret (three chat-exposed PATs rotated) | FAIL | built-in prefix rules (gitleaks is not installed here) over the working tree only, not git history (8177 files, 157.7 MB, rules: github-pat, github-fine-grained-pat, aws-access-key-id, private-key-block, slack-token, google-api-key, stripe-live-key, npm-token) — 2 finding(s): docs\_WRITING\02_full_t |
| RB-11 | No major data loss path | FAIL | The server suite did not run, so this gate was not decided. DATABASE_URL and JWT_SECRET not set. The suite needs a real PostgreSQL with two roles — an owner in DATABASE_ADMIN_URL for the migrations and a non-superuser role in DATABASE_URL for the API, because a superuser bypasses row-level security  |
| RB-12 | Backup restore drill passed | PASS | Drill record project-control/BACKUP_RESTORE_DRILL.json: ran 2026-10-05T14:25:47.447Z (19 days ago) against salis@localhost:5445/salis_drill_scale, 221 tables row counts equal, FORCE RLS on every tenant table, app role salis_app saw 0 cross-tenant rows, journal intact, 35692 ms. The record names the  |
| RB-13 | No broken critical mobile workflow | PASS | All 6 phone- and kiosk-facing golden path(s) pass in the mobile project (390x840) of the Playwright suite, per project-control\GOLDEN_PATHS.json (projects: desktop, mobile). Note this covers workflow completion at a phone viewport, not layout quality: tablet width is covered separately and is not op |
| RB-14 | Invoice and payment workflows intact | UNCHECKABLE | The server suite did not run, so this gate was not decided. DATABASE_URL and JWT_SECRET not set. The suite needs a real PostgreSQL with two roles — an owner in DATABASE_ADMIN_URL for the migrations and a non-superuser role in DATABASE_URL for the API, because a superuser bypasses row-level security  |
