<!-- GENERATED FILE — DO NOT EDIT BY HAND.
     Generator: tools/docs/generators/governance.mjs
     Regenerate: node tools/docs/generate.mjs
     Derived from:
       - project-control/RELEASE_GATES.json
-->

# Release gates

**Status:** GENERATED · **Sources as of:** 2026-11-20

14 gates: 5 passing, 2 failing, 7 uncheckable.

## Uncheckable is not passing

7 gates cannot be evaluated, because the artefact they check against does not exist in this repository — no defect tracker, no production telemetry, no signed acceptance record. A gate with nothing to check is not evidence for a release decision, and counting it as a pass is how a gate becomes ceremony. They are reported separately here for that reason.

## All gates

| ID | Gate | Status | Evidence |
| --- | --- | --- | --- |
| RB-01 | No P0 defect open | PASS | No open item is graded P0. project-control/SEVERITY_MAPPING.json (ratified 2026-09-23 by tazamohd (repository owner), in session https://claude.ai/code/session_01TtSXSfU5axpgbRK5nngwzf) grades BLOCKER→P0, read across project-control/BLOCKERS.json (2 open: 2 MEDIUM) and project-control/FINDINGS.json  |
| RB-02 | No P1 defect open | PASS | No open item is graded P1. project-control/SEVERITY_MAPPING.json (ratified 2026-09-23 by tazamohd (repository owner), in session https://claude.ai/code/session_01TtSXSfU5axpgbRK5nngwzf) grades CRITICAL→P1, read across project-control/BLOCKERS.json (2 open: 2 MEDIUM) and project-control/FINDINGS.json |
| RB-03 | No critical golden-path failure | UNCHECKABLE | project-control\GOLDEN_PATHS.json is not a record of this checkout: the golden-path record was written for release ff238dacfcfcfacdcdfcd84848645a8dc75e39d4, this checkout is 9b3665fd2fb4ef46c2422466c38d7afebdfe300f. A green run from another commit or the other lane is not evidence for this tree. Run |
| RB-04 | No cross-tenant access in the RBAC lab | UNCHECKABLE | The server suite did not run, so this gate was not decided. DATABASE_URL and JWT_SECRET not set. The suite needs a real PostgreSQL with two roles — an owner in DATABASE_ADMIN_URL for the migrations and a non-superuser role in DATABASE_URL for the API, because a superuser bypasses row-level security  |
| RB-05 | No unauthorized financial operation | UNCHECKABLE | The server suite did not run, so this gate was not decided. DATABASE_URL and JWT_SECRET not set. The suite needs a real PostgreSQL with two roles — an owner in DATABASE_ADMIN_URL for the migrations and a non-superuser role in DATABASE_URL for the API, because a superuser bypasses row-level security  |
| RB-06 | No financial calculation corruption | UNCHECKABLE | The server suite did not run, so this gate was not decided. DATABASE_URL and JWT_SECRET not set. The suite needs a real PostgreSQL with two roles — an owner in DATABASE_ADMIN_URL for the migrations and a non-superuser role in DATABASE_URL for the API, because a superuser bypasses row-level security  |
| RB-07 | No inventory corruption | UNCHECKABLE | The server suite did not run, so this gate was not decided. DATABASE_URL and JWT_SECRET not set. The suite needs a real PostgreSQL with two roles — an owner in DATABASE_ADMIN_URL for the migrations and a non-superuser role in DATABASE_URL for the API, because a superuser bypasses row-level security  |
| RB-08 | No authentication bypass | UNCHECKABLE | The server suite did not run, so this gate was not decided. DATABASE_URL and JWT_SECRET not set. The suite needs a real PostgreSQL with two roles — an owner in DATABASE_ADMIN_URL for the migrations and a non-superuser role in DATABASE_URL for the API, because a superuser bypasses row-level security  |
| RB-09 | No critical security vulnerability | PASS | `npm audit --json` in app/, server/ and packages/contract/ — app: 0 critical, 1 high, 6 moderate, 0 low; server: 0 critical, 1 high, 8 moderate, 1 low. No critical advisory anywhere and no high advisory reaching a production dependency that is not already decided about in writing. Failing rule: any  |
| RB-10 | No exposed secret (three chat-exposed PATs rotated) | PASS | gitleaks 8.30.1 over the working tree and git history — 0 finding(s). CI secret scanning is configured in .github/workflows/ci.yml (job: security). Rotation is recorded: BLK-003 is closed and RISK_REGISTER.json R-03 is mitigated. |
| RB-11 | No major data loss path | FAIL | The server suite did not run, so this gate was not decided. DATABASE_URL and JWT_SECRET not set. The suite needs a real PostgreSQL with two roles — an owner in DATABASE_ADMIN_URL for the migrations and a non-superuser role in DATABASE_URL for the API, because a superuser bypasses row-level security  |
| RB-12 | Backup restore drill passed | FAIL | drill overdue: last passed 46 days ago (2026-10-05T14:25:47.447Z, against salis@localhost:5445/salis_drill_scale); the cadence is at most 30 days. Re-run `cd server && PG_BIN=/usr/lib/postgresql/16/bin DATABASE_ADMIN_URL=<owner or backup role with BYPASSRLS> DATABASE_URL=<app role> npm run ops:resto |
| RB-13 | No broken critical mobile workflow | PASS | All 6 phone- and kiosk-facing golden path(s) pass in the mobile project (390x840) of the Playwright suite, per project-control\GOLDEN_PATHS.json (projects: desktop, mobile). Note this covers workflow completion at a phone viewport, not layout quality: tablet width is covered separately and is not op |
| RB-14 | Invoice and payment workflows intact | UNCHECKABLE | The server suite did not run, so this gate was not decided. DATABASE_URL and JWT_SECRET not set. The suite needs a real PostgreSQL with two roles — an owner in DATABASE_ADMIN_URL for the migrations and a non-superuser role in DATABASE_URL for the API, because a superuser bypasses row-level security  |
