# Readiness checks (V5-25, items P7-02..P7-10)

Recorded results of the security, isolation, performance, migration, backup and
release readiness checks. Every row names the command that produced it and the
file that records it, so any result can be reproduced and compared.

Environment for the runs recorded here: local PostgreSQL 16, Node v22, one
host (API, database and load generator together) — a regression baseline, not a
production capacity figure. Date: 2026-10-19.

| Check | Command | Recorded result | Outcome |
| --- | --- | --- | --- |
| RLS coverage — every tenant-owned table has RLS and a cross-tenant leak test | `cd server && npm run audit:rls-coverage` | [`RLS_COVERAGE.json`](RLS_COVERAGE.json) | **PASS** — 220 tenant tables, 0 failing |
| Authorization matrix over routes | `cd server && npx vitest run tests/authz-matrix.test.ts tests/authz-sod.test.ts tests/isolation.test.ts` | [`AUTHZ_MATRIX.md`](AUTHZ_MATRIX.md) | **PASS** |
| Performance — load test of the ten most-used endpoints | `cd server && npm run ops:load-test` against the live-lane API on the scaled drill dataset | [`LOAD_TEST.json`](LOAD_TEST.json), [`PERFORMANCE.md`](PERFORMANCE.md) | see `PERFORMANCE.md` |
| Migration checks | `cd server && npm run check-migrations` (and `tests/migrate-guard.test.ts`, `tests/deploy-migrate.test.ts`) | [`MIGRATION_CHECKS.md`](MIGRATION_CHECKS.md) | **PASS** |
| Backup restore drill | `cd server && npm run ops:restore-drill` | [`BACKUP_RESTORE_DRILL.json`](BACKUP_RESTORE_DRILL.json) | **PASS** |
| Monitoring and alert list | review of `/metrics`, `/health`, `/ready` and `ON_CALL.md` §5 | [`MONITORING_ALERTS.md`](MONITORING_ALERTS.md) | recorded — alert stack is **[H]** not yet provisioned |
| Deployment procedure | review of `deploy/staging/` and the deploy workflows | [`DEPLOYMENT_PROCEDURE.md`](DEPLOYMENT_PROCEDURE.md) | recorded |
| Release approval checklist | — | [`RELEASE_APPROVAL_CHECKLIST.md`](RELEASE_APPROVAL_CHECKLIST.md) | recorded — approval is a human action |
| Full server suite (context for the rows above) | `cd server && npx vitest run` | this row | **PASS** — 218 files, 3614 tests, 1145 s |

The restore-drill record in this directory is the readiness-run evidence; the
operational record CI and RB-12 read stays at
`project-control/BACKUP_RESTORE_DRILL.json` (see
`docs/29_OPERATIONS_DEVOPS/BACKUP_RESTORE_DRILL.md`).
