<!-- GENERATED FILE — DO NOT EDIT BY HAND.
     Generator: tools/docs/generators/governance.mjs
     Regenerate: node tools/docs/generate.mjs
     Derived from:
       - project-control/RELEASE_GATES.json
-->

# Release gates

**Status:** GENERATED · **Sources as of:** 2026-10-02

14 gates: 6 passing, 0 failing, 8 uncheckable.

## Uncheckable is not passing

8 gates cannot be evaluated, because the artefact they check against does not exist in this repository — no defect tracker, no production telemetry, no signed acceptance record. A gate with nothing to check is not evidence for a release decision, and counting it as a pass is how a gate becomes ceremony. They are reported separately here for that reason.

## All gates

| ID | Gate | Status | Evidence |
| --- | --- | --- | --- |
| RB-01 | No P0 defect open | PASS | No open item is graded P0. project-control/SEVERITY_MAPPING.json (ratified 2026-09-23 by tazamohd (repository owner), in session https://claude.ai/code/session_01TtSXSfU5axpgbRK5nngwzf) grades BLOCKER→P0, read across project-control/BLOCKERS.json (1 open: 1 HIGH) and project-control/FINDINGS.json (0 |
| RB-02 | No P1 defect open | PASS | No open item is graded P1. project-control/SEVERITY_MAPPING.json (ratified 2026-09-23 by tazamohd (repository owner), in session https://claude.ai/code/session_01TtSXSfU5axpgbRK5nngwzf) grades CRITICAL→P1, read across project-control/BLOCKERS.json (1 open: 1 HIGH) and project-control/FINDINGS.json ( |
| RB-03 | No critical golden-path failure | PASS | project-control\GOLDEN_PATHS.json reports all 23 golden paths PASSING. |
| RB-04 | No cross-tenant access in the RBAC lab | UNCHECKABLE | The server suite did not run, so this gate was not decided. DATABASE_URL and JWT_SECRET not set. The suite needs a real PostgreSQL with two roles — an owner in DATABASE_ADMIN_URL for the migrations and a non-superuser role in DATABASE_URL for the API, because a superuser bypasses row-level security  |
| RB-05 | No unauthorized financial operation | UNCHECKABLE | The server suite did not run, so this gate was not decided. DATABASE_URL and JWT_SECRET not set. The suite needs a real PostgreSQL with two roles — an owner in DATABASE_ADMIN_URL for the migrations and a non-superuser role in DATABASE_URL for the API, because a superuser bypasses row-level security  |
| RB-06 | No financial calculation corruption | UNCHECKABLE | The server suite did not run, so this gate was not decided. DATABASE_URL and JWT_SECRET not set. The suite needs a real PostgreSQL with two roles — an owner in DATABASE_ADMIN_URL for the migrations and a non-superuser role in DATABASE_URL for the API, because a superuser bypasses row-level security  |
| RB-07 | No inventory corruption | UNCHECKABLE | The server suite did not run, so this gate was not decided. DATABASE_URL and JWT_SECRET not set. The suite needs a real PostgreSQL with two roles — an owner in DATABASE_ADMIN_URL for the migrations and a non-superuser role in DATABASE_URL for the API, because a superuser bypasses row-level security  |
| RB-08 | No authentication bypass | UNCHECKABLE | The server suite did not run, so this gate was not decided. DATABASE_URL and JWT_SECRET not set. The suite needs a real PostgreSQL with two roles — an owner in DATABASE_ADMIN_URL for the migrations and a non-superuser role in DATABASE_URL for the API, because a superuser bypasses row-level security  |
| RB-09 | No critical security vulnerability | PASS | `npm audit --json` in app/, server/ and packages/contract/ — server: 0 critical, 0 high, 6 moderate, 0 low; packages/contract: 0 critical, 0 high, 0 moderate, 0 low. No critical advisory anywhere and no high advisory reaching a production dependency. Failing rule: any critical advisory anywhere, or  |
| RB-10 | No exposed secret (three chat-exposed PATs rotated) | PASS | built-in prefix rules (gitleaks is not installed here) over the working tree only, not git history (5594 files, 78.6 MB, rules: github-pat, github-fine-grained-pat, aws-access-key-id, private-key-block, slack-token, google-api-key, stripe-live-key, npm-token) — 0 finding(s). CI secret scanning is co |
| RB-11 | No major data loss path | UNCHECKABLE | The server suite did not run, so this gate was not decided. DATABASE_URL and JWT_SECRET not set. The suite needs a real PostgreSQL with two roles — an owner in DATABASE_ADMIN_URL for the migrations and a non-superuser role in DATABASE_URL for the API, because a superuser bypasses row-level security  |
| RB-12 | Backup restore drill passed | UNCHECKABLE | No drill record: looked for project-control\BACKUP_RESTORE_DRILL.json, project-control\RESTORE_DRILL.json, docs\restore-drill.md, docs\backup-restore-drill.md. Run the drill against the database to be certified — `cd server && PG_BIN=/usr/lib/postgresql/16/bin DATABASE_ADMIN_URL=<owner or backup rol |
| RB-13 | No broken critical mobile workflow | PASS | All 6 phone- and kiosk-facing golden path(s) pass in the mobile project (390x840) of the Playwright suite, per project-control\GOLDEN_PATHS.json (projects: desktop, mobile). Note this covers workflow completion at a phone viewport, not layout quality: tablet width is covered separately and is not op |
| RB-14 | Invoice and payment workflows intact | UNCHECKABLE | The server suite did not run, so this gate was not decided. DATABASE_URL and JWT_SECRET not set. The suite needs a real PostgreSQL with two roles — an owner in DATABASE_ADMIN_URL for the migrations and a non-superuser role in DATABASE_URL for the API, because a superuser bypasses row-level security  |
