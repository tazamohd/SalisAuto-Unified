# PRIORITY-01 — Restore live verification and resolve CI/staging failures

**Outcome:** needs_human (local verification lane restored and green; GitHub-side and owner-secret gates remain) · **Date:** 2026-10-27 · **SHA:** `3bb4435306757beb693fe2b56691f30975f2968c` (branch `mvp-06/staging-config`) · **origin/main:** `56851bbf802713e74972bb34d958e0ce5ed7a304`

## Environment

- Windows (win32 10.0.26300), Git Bash, Node via npm; `gh` authenticated as `tazamohd` (scopes incl. `repo`, `workflow`).
- **Disposable PostgreSQL 16.10** (EDB official binaries zip `postgresql-16.10-1-windows-x64-binaries.zip`, unpacked to a temp dir outside the repo): cluster `initdb`'d with scram-sha-256, listening on `127.0.0.1:55432` only. Docker Desktop's engine cannot start on this machine ("Docker Desktop is unable to start"); WSL Ubuntu 26.04 ships no PG16 and the PGDG noble package conflicts on libicu — both routes recorded as blockers, EDB portable chosen. The machine's installed PostgreSQL 16.14 service was left untouched; its client tools satisfy `PG_BIN` (16.14 client vs 16.10 server, same major).
- **Mode:** all database results below are LIVE against that throwaway cluster (not fixtures). No production, no staging, no government/payment endpoints.

## What was done

### 1. Current-SHA evidence, local vs staging vs production

- Local: SHA above, working tree carries the multi-session snapshot (pre-existing modifications preserved untouched; verified `0139_snapshot.json` unchanged and `_journal.json` timestamp drift from `npm run db:snapshot` reverted).
- Staging: no staging environment is reachable from this session — every staging workflow is blocked by DEF-091 (below). DEF-092's truncated secrets are unchanged (API secret NAMES/timestamps only: both DB secrets last written 2026-10-14; `STAGING_UAT_PASSWORD`, `STAGING_DEMO_PASSWORD` absent; stray `NEW` from 2026-09-23 still present).
- Production: none exists yet; no production claim is made anywhere in this record.

### 2. DEF-091 recheck — diagnosis refined, still open

- Fresh dispatch of `staging-db-setup.yml` today: run `40501514386` (2026-10-27 12:09Z) → `startup_failure`. Link: https://github.com/tazamohd/SalisAuto-Unified/actions/runs/40501514386
- Push of the current SHA produced CI run `40417636470` — `event: push`, `run_attempt: 1`, **0 jobs** — although `ci.yml`'s `on.push` has been `branches: [main]` since the 2026-10-05 cost guard: GitHub is firing a stale trigger definition. Plus anonymous run `40417638156`.
- The anonymous `BuildFailed` runs resolve to a concrete deleted registry record: workflow id `390288753`, `path: "BuildFailed"`, `state: "deleted"`, created 2026-10-20 08:05Z.
- All of this is appended to the owner's support package: `docs/29_OPERATIONS_DEVOPS/GITHUB_ACTIONS_OUTAGE_DEF-091.md` (§ "Recheck 2026-10-27").

### 3. DEF-092 recheck — unchanged; operator checklist refreshed

- Secret state identical to the 2026-10-23 record (names/timestamps only; values are write-only and were never read).
- `deploy/staging/CONFIGURATION_CHECKLIST.md` — the value-blind operator checklist — verified current against the code (`staging-config-check.mjs` pre-flight exists; `VITE_API_URL` may be origin-relative per `app/src/data/repository/http.ts:40`; CSP `connect-src 'self'` at `app/security-headers.mjs:77`; `CORS_ORIGINS` empty default → `origin: false` in `server/src/app.ts:469` — the same-origin design agrees end to end). Its DEF-091 state row refreshed to today's run numbers.

### 4. Disposable database, restricted role, migrations — verified live

- Created `salis_auto_p01` (UTF8, timezone UTC) on the disposable cluster.
- `DATABASE_ADMIN_URL` (local owner) + `DATABASE_URL` (role `salis_app`, random 24-byte password generated into a temp file outside the repo, never printed) → `npm run db:migrate` → "migrations applied".
- Role properties (live query): `salis_app` = `rolsuper f, rolcreaterole f, rolcreatedb f, rolbypassrls f, rolcanlogin t`; `postgres` = all true (contrast). 289 of 296 public tables carry RLS.
- Connectivity as `salis_app`: connects to `salis_auto_p01` @ PostgreSQL 16.10; RLS gate proven — `select count(*) from organizations` returns **0** without scope.
- `npm run db:snapshot` + `npm run check-migrations`: OK — 140 migrations, journal/files in step, tip `0139_snapshot.json`; the snapshot's journal-timestamp normalization was reverted (not this task's change).

### 5. Full server suite under the intended restricted role — GREEN (live)

`DATABASE_ADMIN_URL=postgres://<local-owner>@127.0.0.1:55432/postgres`, `DATABASE_URL=postgres://salis_app:<random>@127.0.0.1:55432/salis_auto`; the harness provisions `salis_auto_test` itself and the app under test connects as `salis_app`.

```
Test Files  297 passed (297)
     Tests  4890 passed | 1 expected fail | 1 skipped (4892)
  Duration  3459.61s   exit code 0
```

No demonstrated failure to repair — the suite is red-free under the restricted role on the current SHA.

### 6. Remaining gates per AGENTS.md

| Package | Command | Result |
|---|---|---|
| app | `npm run gates` | OK (permissions, icons, native, store) |
| app | `npm run typecheck` | clean |
| app | `npm test` | run 1: 5941 passed / **1 failed**; runs 2 and 3: **300/300 files green** (exit 0). The single first-run failure did not reproduce twice; its name was cut by output buffering. Recorded as an unreproduced flake, not a pass. |
| server | `npm run typecheck` | clean |
| server | `npm test` | green (above) |
| packages/contract | `npm run typecheck` + `npm test` | clean; 2 files, 22/22 tests |

### 7. Required checks / branch protection

`docs/29_OPERATIONS_DEVOPS/BRANCH_PROTECTION.md` verified current: all 10 required-check job names exist verbatim in `ci.yml` at this SHA. Applying it needs the plan upgrade — `rulesets` API still answers 403 ("Upgrade to GitHub Pro or make this repository public"), re-tested today. The deliberately-failing-candidate rejection therefore cannot be demonstrated until (a) DEF-091 is fixed and (b) the ruleset exists; both are owner actions.

## Files changed (this task only)

1. `docs/29_OPERATIONS_DEVOPS/GITHUB_ACTIONS_OUTAGE_DEF-091.md` — appended "Recheck 2026-10-27" section (deleted phantom workflow, stale trigger, zero-job run, fresh dispatch link).
2. `deploy/staging/CONFIGURATION_CHECKLIST.md` — refreshed the DEF-091 state row with today's runs.
3. `project-control/DEFECTS.json` — appended dated recheck evidence to DEF-091 and DEF-092 (statuses untouched; both remain open; pre-existing working-tree edits preserved).
4. `project-control/completion/evidence/PRIORITY-01.md` — this record.

No migrations authored; no dependencies added; no BASELINE.json, `.env*`, or secret values touched; nothing staged/committed/pushed. Unrelated working-tree changes preserved.

## Remaining blockers (all owner/operator)

1. **DEF-091 (GitHub-side):** owner files the Support ticket using `GITHUB_ACTIONS_OUTAGE_DEF-091.md` (now including the deleted-workflow and stale-trigger API evidence). Until GitHub re-registers the workflows, no Actions job can run and no required check can block anything.
2. **DEF-092 (owner secrets):** set complete URL-encoded `STAGING_DATABASE_ADMIN_URL`/`STAGING_DATABASE_URL`, decide `STAGING_UAT_PASSWORD`, remove/rename stray `NEW` — exactly per `deploy/staging/CONFIGURATION_CHECKLIST.md`, then dispatch the two staging workflows and paste the value-blind outputs.
3. **Branch protection:** apply `BRANCH_PROTECTION.md` (needs GitHub Pro or public repo — rulesets API 403 today), then verify a deliberately failing candidate is rejected.
4. **Staging candidate:** after 1+2, deploy via `deploy-api-staging.yml` dispatch (VPS secrets also owner-supplied); `VITE_API_URL=/api/v1` same-origin (or the documented cross-origin alternative) and run the live preflight/persistence checks. This session cannot reach any staging host.

## Residual gaps / honesty notes

- The app suite's first run had 1 non-reproducing failure (two subsequent full runs green). If it recurs, capture the name before it scrolls away.
- `salis_app`'s grants were exercised only through the suite's own coverage; no additional negative-privilege drill was invented here.
- The disposable cluster and its generated password were destroyed after the run (temp dir outside the repo); nothing secret was written to the tree.

## Next eligible task

PRIORITY-02 (Arabic bundle gate + booking-notes persistence) is executable now with the same disposable-cluster recipe; PRIORITY-03/04 additionally depend on the owner actions above.
