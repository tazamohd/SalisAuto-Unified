# Release approval checklist (P7 readiness, V5-25)

Approval is a human action by the decision owner (`tazamohd`). This checklist
is what they sign against. Every line names its evidence; nothing here is
self-attesting. A line without current evidence blocks approval — "grade up"
applies here as it does on call.

## 1. Automated gates — must all be green on the release commit

| ✔ | Gate | Evidence |
| --- | --- | --- |
| ☐ | CI workflow green on the exact commit to be deployed | GitHub Actions run for that sha |
| ☐ | The fourteen release blockers RB-01 … RB-14 all PASS (none UNCHECKABLE) | `project-control/RELEASE_GATES.json` (regenerate: `project-control/release-gates.mjs`) |
| ☐ | Server suite passes against a real PostgreSQL (no mostly-skipped run — the global setup refuses one) | CI `server-test` job / `release-gates` artifact |
| ☐ | Migration checks pass: journal ↔ files, tip snapshot, no drift | [`MIGRATION_CHECKS.md`](MIGRATION_CHECKS.md); `npm run check-migrations` |
| ☐ | RLS coverage: every tenant-owned table has RLS enabled + forced, a tenant-context policy, and a passing cross-tenant leak read | [`RLS_COVERAGE.json`](RLS_COVERAGE.json); `npm run audit:rls-coverage` |
| ☐ | Authorization matrix and isolation suites pass | [`AUTHZ_MATRIX.md`](AUTHZ_MATRIX.md) |
| ☐ | Backup restore drill ≤ 30 days old and PASSED (RB-12) | `project-control/BACKUP_RESTORE_DRILL.json`; readiness evidence [`BACKUP_RESTORE_DRILL.json`](BACKUP_RESTORE_DRILL.json) |
| ☐ | Load test run on the release candidate and compared with the previous baseline; no unexplained regression | [`LOAD_TEST.json`](LOAD_TEST.json), [`PERFORMANCE.md`](PERFORMANCE.md) |

## 2. Operational readiness — human/decision items

| ✔ | Item | Marker | Evidence |
| --- | --- | --- | --- |
| ☐ | Alerting stack provisioned and the A-01…A-19 definitions loaded | **[H]** GO_LIVE P-23 | [`MONITORING_ALERTS.md`](MONITORING_ALERTS.md) §3 |
| ☐ | External uptime check on `GET /ready` | **[H]** | same |
| ☐ | SLO thresholds ratified (p95 and error budgets; currently proposed) | **[D]** | `ON_CALL.md` §3, §5 |
| ☐ | Scheduled backups + off-host copy running on their window | **[H]** GO_LIVE E-05 | backup logs / A-17 |
| ☐ | On-call roles staffed for hyper-care week | **[H]** | `ON_CALL.md` |
| ☐ | Secrets set per environment, none shared with staging, none exposed (RB-10) | **[H]** | `project-control/SECRET_ROTATION_LOG.json` |
| ☐ | Production hosting decided and provisioned (the committed API path targets staging) | **[D]** | [`DEPLOYMENT_PROCEDURE.md`](DEPLOYMENT_PROCEDURE.md) §5 |

## 3. Sign-off

| Role | Name | Decision | Date |
| --- | --- | --- | --- |
| Decision owner | tazamohd | approve / reject | |

Rules: an UNCHECKABLE gate is a **no** until it is checked; a FAIL anywhere in
§1 is a **no** with no override; §2 items may be consciously waived **in
writing here** for a staging release, never for production go-live.
