# Certification report — 2026-10-05 (Batch 12, RC4)

**Status:** MEASUREMENT · **Generated from:** `project-control/release-gates.mjs` (2026-10-05T06:28:50Z) on commit `80d8917c3` · **Owner:** tazamohd (repository owner) · **Gates:** **14/14 PASS** · **Certified:** **no**. The gates hold, but the human sign-offs are not recorded, and Batch 12 adds two performance and security findings for the owner to decide.

This is the Batch 12 (H.12) certification run (RC4). It is built from measured output only. What the gates measure, the suites measure, and RC1–RC3 found are reported side by side, so no figure can stand in for another. Agents do not mark human sign-offs done. Per H.12, `productionReady` is set and the `v1.0.0` tag prepared only when 14/14 gates pass **and** every [H] sign-off is recorded. The second condition is not met, so neither has been done.

## 1. Gate result

**14 PASS · 0 FAIL · 0 UNCHECKABLE**. Live record: `project-control/RELEASE_GATES.json`. Snapshot: `evidence/2026-10-05/RELEASE_GATES.80d8917c3.json`.

| ID | Gate | Status | Evidence (summary) |
| --- | --- | --- | --- |
| RB-01 | No P0 defect open | **PASS** | No open item grades P0 (`SEVERITY_MAPPING.json`, `DEFECTS.json`) |
| RB-02 | No P1 defect open | **PASS** | No open item grades P1. The defects opened in this batch are P2/P3 (§4) |
| RB-03 | No critical golden-path failure | **PASS** | `GOLDEN_PATHS.json`: 23/23 passing |
| RB-04 | No cross-tenant access in the RBAC lab | **PASS** | 37 mapped assertions across 8 suites, under `salis_app` (no superuser, no BYPASSRLS) |
| RB-05 | No unauthorized financial operation | **PASS** | 59 mapped assertions |
| RB-06 | No financial calculation corruption | **PASS** | 33 mapped assertions |
| RB-07 | No inventory corruption | **PASS** | 38 mapped assertions |
| RB-08 | No authentication bypass | **PASS** | 54 mapped assertions |
| RB-09 | No critical security vulnerability | **PASS** | `npm audit`: app 0 critical, 5 high (all dev-only: the braces chain through tailwindcss 3); server 0 critical, 0 high; contract clean |
| RB-10 | No exposed secret | **PASS** | Built-in prefix scan of the working tree: 0 findings. gitleaks over this PR's history: no leaks |
| RB-11 | No major data loss path | **PASS** | 78 migrations, 0 `ON DELETE CASCADE`, 0 destructive statements. **Fixed in this batch:** see §3.1 |
| RB-12 | Backup restore drill passed | **PASS** | Drill of a 1.6 GB, about 3.0M-row database (RC3): row counts equal on 221 tables, FORCE RLS on every tenant table, app role saw 0 cross-tenant rows, journal 78/78 |
| RB-13 | No broken critical mobile workflow | **PASS** | 6/6 phone and kiosk golden paths in the mobile project |
| RB-14 | Invoice and payment workflows intact | **PASS** | 25 mapped assertions; core invoice and payment screens data-backed |

The run's first pass came back **7 PASS · 1 FAIL · 6 UNCHECKABLE**, and both causes were real.

**RB-11 was a true failure.** Main's `0071_device_tokens_push.sql` (merged after RS6) added two `ON DELETE CASCADE` foreign keys. They were fixed (§3.1) before the re-run.

**Six gates were UNCHECKABLE because the server suite never ran.** The spawn was killed by a 20-minute timeout (`ETIMEDOUT`): the suite has grown to 2,926 tests and takes about 24 minutes on the 4-core host. The limit is now 45 minutes and can be overridden with `RELEASE_GATES_SUITE_TIMEOUT_MS`. No gate was decided from a partial run.

## 2. Whole-suite results (not gates, but material)

| Suite | Result | Notes |
| --- | --- | --- |
| Server (`server/`, vitest, real PostgreSQL 16 UTF-8, app role `salis_app`) | **2926 / 2926** passed, 182 files, 1460 s | Inside the gate run. The 21 environment reds RS6 recorded are gone on this host and this commit |
| App (`app/`, vitest) | **5424 / 5424** passed, 255 files | Run on this branch before the e2e and i18n ports, which add no app tests |
| Live E2E (`playwright.live.config.ts`) | The two specs that were failing on main pass, 6/6 | Ported from #87 plus a segregation-of-duties fixture fix (§3.2). CI holds the whole-suite answer |
| Node tooling (`tools/security`, `tools/uat`) | 8/8 and 10/10 | |
| Documentation (`tools/docs/check.mjs`) | **PASSED**: 594 documents, 3331 links, 37/37 required | Warnings unchanged in kind: 231/995 endpoints unmatched, 26/73 lifecycles without transitions, stale registers |

**CI state.** GitHub Actions runs again on this PR (it was billing-blocked until 2026-10-05). Three checks were red on main and are ported into this branch (§3.2). The CI result on the final head is the authority. This report does not claim it in advance.

## 3. Changes made during the run

### 3.1 RB-11: push tables' user foreign keys (DB)
`device_tokens.user_id` and `notification_preferences.user_id` referenced `users ON DELETE CASCADE`. Users are soft-deleted, so a hard delete should be refused, not allowed to silently take rows with it.
- `0071` now says `RESTRICT`, so fresh databases never get the cascade. No production database exists yet.
- `0077_push_user_fk_restrict.sql` recreates both constraints for any database that applied the original text. Applied to a database built with the old `0071`, both constraints read `confdeltype = 'r'`.
- `schema.ts` matches, `check-migrations` passes, and push-notification and schema-parity tests pass 30/30.

### 3.2 Main's red checks, ported so this PR can go green
| Check | Cause, on main | Port |
| --- | --- | --- |
| Secrets and dependencies | braces GHSA-vfj7-8cjw-p6xm (high, dev-only, no patched release) | `tools/ci/audit-gate.mjs` from #86, unchanged |
| Live E2E | Specs predate the S3-T3 lifecycle and the AI2 rework | Two specs from #87, plus the QC sign-off #87 still misses |
| Route, behaviour and brand checks | Four strings without Arabic | Four `AR_SUPPLEMENT` entries from #85 |

Each port becomes a no-op once its source PR merges.

## 4. What Batch 12 found (RC1–RC3)

| Item | Severity | Source | State |
| --- | --- | --- | --- |
| **DEF-012:** at production-like volume, six list and summary endpoints scan whole tables. p95 is 0.5–1.7 s for one user and 8–38 s at 20 concurrent users | P2 | RC3 load test (`LOAD_TEST.json`) | Open. Batch 13 V14 input. **Recommended release-blocking if the first tenant is a multi-branch group of the modelled size** |
| **DEF-011:** CSP `style-src 'unsafe-inline'` (ZAP 10055, Medium) | P2 | RC1 DAST baseline scan of the app | Open. Triaged in `DAST_TRIAGE.json` as a tracked accepted risk, which is **proposed, not ratified** |
| **DEF-013:** wrong Arabic for Welcome, Decline, Title and Auto Financing | P3 | RC2, while writing the UAT scripts | Open |
| ZAP API scan | — | RC1 | 113 rules PASS, 2 Low (expected 503s from unconfigured providers, CSV content types) |
| Adversarial sweep (19 re-attacks over HTTP) | — | RC1 | All refused |
| Licence audit | — | RC1 | PASS on all three workspaces, against a **proposed** allow-list |
| Scaled restore drill | — | RC3 | PASSED: dump 10.6 s, restore 32.7 s, verify 16.2 s for 1.6 GB and about 3.0M rows (dump 59 MB; real data compresses less) |
| Load test, seed volume | — | RC3 | 10/10 endpoints PASS at concurrency 20 |

## 5. Production readiness (generated, `PRODUCTION_READINESS.md`)

**10 / 15**, down from 13/15 in RS6. The drop comes from main after the #81 integration, not from this batch:

| Criterion | State |
| --- | --- |
| PR-04: screens wired to the live API | **no**: 302 of 435 wired. 435 screens are registered now, against 430 at RS6 |
| PR-10: Arabic verified on every screen | **no**: 407 of 435 |
| PR-12: every endpoint has a matched test | **no**: 231 of 995 unmatched (RS6: 618/1219 by its older count) |
| PR-13: no open release blocker | **no**: BLK-013 still lists 4 rendered capabilities with no backend collection |
| PR-14: money and stock lifecycles declare transitions | **no**: 47 of 73 |

## 6. Human sign-offs (not recorded; agents cannot record them)

| Item | Where | State |
| --- | --- | --- |
| Countersign `REQUIREMENTS_BASELINE.json` (carried over from RS6) | `REQUIREMENTS_BASELINE_SIGNOFF.md` | **PENDING** |
| External penetration test | `docs/19_SECURITY/PENTEST_SCOPE.md` | **Not commissioned** |
| UAT with a pilot workshop, and the exit report signed | `docs/27_TESTING_VALIDATION/UAT/` | **Not run** |
| Go/no-go meeting | `docs/29_OPERATIONS_DEVOPS/GO_LIVE_RUNBOOK.md` | **Not held** |
| `v1.0.0` tag | — | **Not prepared**: blocked by the rows above |

## 7. Owner decisions requested

| Decision | Options | Notes |
| --- | --- | --- |
| DEF-012 before go-live? | ☐ Fix first (Batch 13 V14) / ☐ Accept for a small first tenant | Depends on the first tenant's size; the modelled sizing is a proposal |
| DEF-011 accepted risk | ☐ Ratify / ☐ Fix before go-live | `DAST_TRIAGE.json` entry is marked PROPOSED |
| Licence allow-list | ☐ Ratify / ☐ Amend | `LICENCE_ALLOWLIST.json` `ratifiedBy: null` |
| Load-test thresholds and SLOs (p95 500 ms, errors < 1 %) | ☐ Accept / ☐ Set others | `LOAD_TEST.json` `thresholds.status` |
| On-call response targets and alert thresholds | ☐ Ratify | `ON_CALL.md` §3, marked [D] proposed |
| Accept residual risks R1–R8 from RS6, plus DEF-011–013 | ☐ Accept / ☐ Defer | |

**Agent position:** the gates hold at 14/14 on `80d8917c3`. The suites are green on this host. The blockers to certification are the human sign-offs in §6, plus the owner decisions in §7. DEF-012 is the one this run recommends deciding before cutover.

## 8. Evidence index

| Artefact | Path |
| --- | --- |
| Release gates (live / snapshot) | `project-control/RELEASE_GATES.json` · `evidence/2026-10-05/RELEASE_GATES.80d8917c3.json` |
| Restore drill (scaled) | `project-control/BACKUP_RESTORE_DRILL.json` |
| Load test (scaled, c=20) | `project-control/LOAD_TEST.json` |
| Load test (scaled, c=1; seed volume, c=20) | `evidence/2026-10-05/LOAD_TEST.scaled.c1.json` · `evidence/2026-10-05/LOAD_TEST.seed-volume.c20.json` |
| DAST triage / licence allow-list | `project-control/DAST_TRIAGE.json` · `project-control/LICENCE_ALLOWLIST.json` |
| Defects | `project-control/DEFECTS.json` (DEF-011, DEF-012, DEF-013) |
| Pentest scope / UAT kit / go-live / on-call | `docs/19_SECURITY/PENTEST_SCOPE.md` · `docs/27_TESTING_VALIDATION/UAT/` · `docs/29_OPERATIONS_DEVOPS/GO_LIVE_RUNBOOK.md` · `docs/29_OPERATIONS_DEVOPS/ON_CALL.md` |
| Prior report | `CERTIFICATION_REPORT_2026-10-03.md` |
