# Lane 10 — DevOps, CI/CD, release readiness and repository hygiene

Snapshot reviewed (read twice during the review; HEAD moved once):
- First read: HEAD `1f32e0070516ce17ae66366c3acc7204a2a1eb11`, ~32 uncommitted entries.
- Final read: `git rev-parse HEAD` = `805b98d38459cf546873ada65c0cbc16a81849b5` ("feat(app,server): registration is the only way in, and the demo logins are gone", 2026-11-14 07:06). Branch is `ahead 1` of `origin/feature/port-16-boards`. `git status --short` = 55 entries: 1 modified (`M server/src/routes/system-status.ts`) and 54 untracked. The status list is saved at `audit-2026-11-14/_work/lane10/status-snapshot.txt`.
- Consequence: the demo-login removal, docker-compose and vercel.json changes that the briefing calls "uncommitted" were committed by another session in `805b98d38` while I worked. Everything below about them is now committed but unpushed and unreviewed by CI.

## 1. Verdict

The repository can build and test locally, but nothing between a commit and a running release has been proven.
1. **CI evidence is unavailable.** `gh` is not authenticated, and the unauthenticated API returns 404 (private repo). Pass/fail history, open PRs and required checks are NOT VERIFIED. Workflow headers record that every workflow hit `startup_failure` from 2026-10-20 (DEF-091). The docs call it open; no re-check was possible.
2. **HEAD does not typecheck on the server.** `tsc` stops at a syntax error in a committed test, `server/tests/ledger-invariants.test.ts:465`. Once that is bypassed, 14 more errors appear, including prototype files (`src/auth/jwt.ts`, `src/db/seed.ts`, `src/routes/diagnostics.ts`) that were flagged for discard on 2026-11-10 and were then committed on 2026-11-12. CI jobs `server-typecheck` and `server-test` therefore cannot pass.
3. **"241 ahead of main" is measured against a stale local `main`.** Local `main` is 205 commits behind `origin/main`. Against `origin/main` the branch is 50 ahead and 13 behind (diverged), so it cannot fast-forward.
4. **The production path is not built.** The API deploy path is a one-VPS Docker/Caddy stack that is unexecuted. The SPA relies on Vercel Git integration whose project settings I cannot see. The committed Vercel configs never declare `SALIS_BUILD_KIND`, which `app/scripts/check-api-config.mjs` demands for every build.
5. **Release gates are stale.** `RELEASE_GATES.json` is from 2026-10-27 (18 days old). The restore drill is 40 days old against a 30-day limit, and was run at roughly half the current schema.
6. **The repository is badly cluttered.** `.git` is 2.8 GB. 847.5 MB is tracked across 17,573 files. 24 zero-byte shell-fragment files are tracked and 29 more are untracked. The T00 snapshot commit added 5,589 files in one commit.
7. **Several other Claude sessions are writing into this worktree concurrently** (see §5.5).

## 2. Scoreboard

| Measure | Value | Source |
|---|---|---|
| Workflows | 11 files, 3,672 lines; `ci.yml` has 22 job keys (`grep -E '^  [a-z0-9-]+:$'`) | `wc -l .github/workflows/*` |
| Runtime pins | `.nvmrc` = 22; local Node v26.2.0; Dockerfiles `node:22`; every workflow uses `node-version-file: .nvmrc`; no package `engines` | `cat .nvmrc`, `node -v` |
| Branches | 294 total (49 local, 245 remote); 3 local and 43 remote merged into local `main` | `git branch` |
| Local `main` vs `origin/main` | 205 behind, 0 ahead | `git rev-list --left-right --count origin/main...main` |
| Feature branch vs local `main` | 241 ahead (reproduces the briefing number) | `git rev-list --left-right --count main...HEAD` |
| Feature branch vs `origin/main` | 50 ahead, 13 behind (merge-base `15e90da36a`, 2026-11-12) | `git rev-list --left-right --count origin/main...HEAD` |
| Unpushed commits | 1 (`805b98d38`) | `git status -sb` |
| Worktrees | 34 listed, 17 flagged prunable, 1 locked | `git worktree list` |
| Tracked files / bytes | 17,573 / 847.5 MB | `git ls-tree -r -l HEAD` |
| `.git` | 2.8 GB; 40 packs; 2.52 GiB packed; 5 garbage `tmp_pack`/`tmp_obj` files (15.12 MiB) | `git count-objects -vH`, `du -sh .git` |
| Tracked zero-byte junk at depth ≤ 2 | 24 shell-fragment files plus 6 accidental docs/audits files | §6 |
| Untracked zero-byte junk | 29 (more appeared during the review) | §6 |
| Bulk commits | `0e43e52e8d` 5,589 files / +667,800 lines; `3bb4435306` 402 files / +187,097; `5cee2b7b63` 125 files; `393fba1dba` 20 files; `9830169691` 8 files | `git show --shortstat` |
| Migrations | 156 SQL files, journal 156 entries, tip `0155`; draft `0156_rls_gap_tables.sql` untracked in `drizzle/drafts/` | `ls`, node on `_journal.json` |
| Docs | 2,398 tracked under `docs/`, of which 1,252 are `docs/_WRITING` (52%); `DOCUMENTATION_STATUS.md` says 2,074 docs | `lstree.txt`, status doc |
| Relative links | 7,278 across 886 non-`_WRITING` docs; 3 broken, 2 real (`ADR_009:97`) | `_work/lane10/linkcheck.mjs` |
| Gates (committed JSON) | 4 PASS / 3 FAIL / 7 UNCHECKABLE, dated 2026-10-27 | `RELEASE_GATES.json` |
| Server typecheck at HEAD | exit 2: 1 syntax error; 15 errors with the file bypassed | `_work/lane10/server-tsc*.txt` |
| App typecheck | exit 0 (`tsc --noEmit -p tsconfig.json`; run before `805b98d38` landed) | `_work/lane10/app-tsc.txt` |

## 3. What is done and working

- **CI covers a lot.**
  - `build` runs 20 static gates; `check-app-gates-wired` and `check-package-scripts` guard against unwired gates.
  - Separate jobs cover the contract, server typecheck, server suite (135-minute timeout, via `release-gates.mjs --report-only`), restore drill, live e2e, security (gitleaks plus `npm-audit.mjs` on all 3 workspaces, `ci.yml:1299-1307`), docs drift, licences, and main-only a11y/tablet/RTL/DAST.
  - No job is `continue-on-error`. Concurrency groups and `.nvmrc` caching are in place. Deploy workflows run after CI on main (`workflow_run`), build the tested SHA, and deploy only when relevant paths changed.
- **Deploy hardening is real.** `deploy-api-staging.yml` ships a `git archive` over SSH, pins host keys (with a warning if unset), probes `/ready` and a 401 login probe over HTTPS, and only then marks the image as the rollback baseline. It is off unless `vars.STAGING_AUTO_DEPLOY == 'true'`.
- **Build-time delivery guards exist.** `check-production-delivery.mjs` and `check-api-config.mjs` refuse a fixture build as production and refuse an API origin the CSP would block.
- **Docs link health is good:** 3 broken of 7,278 (VERIFIED, own script). Docs are split into generated and authored with banners.
- **The security-audit allowlist is written** (`tools/ci/npm-audit-allowlist.json`): three advisories, each with reason and expiry 2027-01-25.
- **Server env validation is strict** in `server/src/env.ts`. Production refuses to boot without `JWT_SECRET` (≥ 32 bytes), `PUBLIC_LEAD_ORG_ID`, `FIELD_ENCRYPTION_KEYS`, and https public `APPROVAL_LINK_URL_BASE` / `VEHICLE_HISTORY_URL_BASE`.
- **A real ops asset set exists:** `deploy/monitoring` (Prometheus, Alertmanager, Grafana, rules), `deploy/staging`, `deploy/email`.

## 4. What is incomplete, missing or unproven

### 4.1 CI/CD

- **Run history, open PRs, required checks and branch protection: NOT VERIFIED.** `gh auth status` returned "not logged in" and `curl` against the repo API returned 404.
- **`ci.yml` triggers:** `push` to main only, every `pull_request`, and dispatch. The header comment says every workflow died with `startup_failure` from 2026-10-20; the docs record DEF-091 as open (`docs/29_OPERATIONS_DEVOPS/GITHUB_ACTIONS_OUTAGE_DEF-091.md`, not read in full). Whether CI has run on `feature/port-16-boards` is unknown.
- **Scripts that exist but no workflow runs:**
  - app `coverage` (vitest thresholds; measured red on 2026-11-10 by the earlier lane, not re-run here), `check-design-coverage`, `certify`;
  - server `audit:rls-coverage`, `check:mvp-coverage`, `ops:alert-drill`, `ops:deploy-rehearsal`, `ops:load-test`.
  - Evidence: `grep -c` of each name in `ci.yml` is 0, and no other workflow references them except `uat:tenant` (staging-uat-tenant).
  - Caveat: the server suite may exercise RLS coverage inside vitest. INFERRED.
- **PR-only coverage gap:** a11y-inventory, tablet, rtl-layout and dast run only on main or dispatch (`ci.yml:592,654,700,1490`), so a PR can be green without them.
- **The "Registry is current" step** (`ci.yml:87-92`) runs `npm run registry` and fails on any diff under `project-control/` or `docs/`. Any commit with stale generated files fails it.
- **`live-e2e` seeds demo accounts:** it runs `set-demo-passwords.ts` (`ci.yml:471-475`). With the demo logins now removed (`805b98d38`), whether the live e2e specs still match the new registration-only login was not checked. NOT VERIFIED. Lane 8 owns the specs.
- **`mobile.yml` and `deploy-pages.yml` build with `SALIS_BUILD_KIND: demo`** (`mobile.yml:78,171`; `deploy-pages.yml:78`), with no `VITE_API_URL`. After `805b98d38` the fixture build has "no way to sign in at all" per the new `app/.env.example`. Both artifacts are non-functional as shipped. The Pages mirror and the mobile bundles are effectively dead demos. INFERRED from the new `.env.example` text; not executed.
- **`mobile.yml` degrades silently** to an unsigned build when signing secrets are absent (secrets are optional).
- **RB-09's gate code ignores the CI allowlist.** `grep allowlist project-control/release-gates.mjs` returns nothing. The gate still FAILs on the zod advisory that `npm-audit.mjs` tolerates. Its evidence text also still says "CI audits app/ only", while `ci.yml:1299-1307` audits all three workspaces.
- **Cadence:** `restore-drill-quarterly.yml` cron is `17 3 1 1,4,7,10 *` (next fire 2027-01-01). `staging-backup-drill.yml` is weekly (Fri 01:23 UTC) but needs `STAGING_DATABASE_*` secrets. Whether those secrets exist is NOT VERIFIED.

### 4.2 Deployment topology (what is the real path?)

| Piece | Path as the repo shows it | Status |
|---|---|---|
| SPA (app) | Vercel Git integration, outside Actions. `deploy-hostinger.yml` comment names projects `salisauto-unified` (serves salisauto.app) and `salisauto-app`. Two configs: root `vercel.json` (`cd app && npm install && npm run build`) and `app/vercel.json` | Dashboard state NOT VERIFIED |
| SPA mirror | GitHub Pages (`deploy-pages.yml`), fixture/demo build | Dead end after demo removal (§4.1) |
| SPA container | root `Dockerfile` (node:22-alpine → nginx), compose `spa` service | Local/compose only |
| API | `server/Dockerfile` (tsx at runtime, `NODE_ENV=development` in image) → `deploy/staging` (Caddy, one VPS, external PG16, host-side guarded migrator). `PRODUCTION_SETUP_CHECKLIST.md` (2026-11-12) says this is "the only deploy path the repository actually ships" | Unexecuted: "OPERATOR CHECKLIST — unexecuted" |
| Database | Managed PG16. Decision OA-14: Google Cloud Dammam via reseller CNTXT. Hostname OA-26 open | Nothing provisioned in the repo |
| Marketing sites | `site/` → Hostinger FTP/SFTP (`deploy-hostinger.yml`, secrets `HOSTINGER_FTP_*`); `sites/salisauto` has a drift/gate workflow only, no deploy workflow (published via Vercel per comments, INFERRED); `sites/salisco-next` is described as Vercel project `saleisco-com` | Not verifiable |
| Abandoned or contradictory | root `netlify.toml` is tracked (CSP differs from Vercel's: no cdnjs, no OSM tiles); `docs/DEPLOYMENT.md:70-71` says it "no longer exists". Root `docker-entrypoint.sh` and `healthcheck.sh` are not referenced by the root `Dockerfile` (it copies neither) | VERIFIED |

- **Likely first-deploy failure:** neither `vercel.json` nor `app/vercel.json` sets `SALIS_BUILD_KIND`, yet `check-api-config.mjs` fails an undeclared build in every environment. The `.env*` files that could carry it are gitignored (`app/.gitignore:29 **/.env.*`). The root `vercel.json` also has no `VITE_API_URL`, while the new `app/vercel.json` sets `"build": {"env": {"VITE_API_URL": "/api/v1"}}`. Which config each Vercel project uses depends on its Root Directory setting. NOT VERIFIED.
- **`app/.env.example` (as edited)** says "app/.env.development points at the docker-compose API". That file exists on disk (950 B) but is gitignored, so a fresh clone does not have it.
- **API rewrite target:** both Vercel configs rewrite `/api/*` to `https://api.salisauto.app`. The setup checklist calls that hostname an unresolved assumption (OA-26).
- **`server/Dockerfile` sets `NODE_ENV=development`** in the runtime image and runs TS through tsx. `docker-compose.yml` is therefore a dev stack. Production values would come from `deploy/staging/.env` on the VPS (`deploy/staging/docker-compose.yml`, not read in full).
- **Env var names (names only):**
  - Required at startup (`server/src/env.ts`): `DATABASE_URL` always. In production also `JWT_SECRET` (≥ 32 bytes), `PUBLIC_LEAD_ORG_ID` (not the demo org), `FIELD_ENCRYPTION_KEYS`, and https public `APPROVAL_LINK_URL_BASE` and `VEHICLE_HISTORY_URL_BASE`. Plus `CORS_ORIGINS`, as `docs/DEPLOYMENT.md` says.
  - `server/.env.example` documents 115 names. My crude diff (grep-based, noisy) found the schema names `HOST` and `VAT_RATE_BPS` absent from it. It also found names read by `server/src/ops/backup` (`BACKUP_*`: `BACKUP_ENCRYPTION_KEY`, `BACKUP_S3_*`, `BACKUP_OFFHOST*`, `BACKUP_RETENTION_DAYS`, `BACKUP_STATUS_FILE`, `BACKUP_WORK_DIR` and others) and `RELEASE_SHA` that are not in the example. INFERRED; I did not do a full per-file reconciliation.
  - `ACCESS_TOKEN_TTL`, `REFRESH_TOKEN_TTL` and `DEMO_PASSWORD` appear only in the dead prototype files (§5.2).

### 4.3 Release readiness (14 gates, committed 2026-10-27)

| Gate | Committed | Best current read | Evidence |
|---|---|---|---|
| RB-01 No P0 | PASS | stale; likely still PASS | `RELEASE_GATES.json` |
| RB-02 No P1 | PASS | same | same |
| RB-03 Golden paths | UNCHECKABLE | UNCHECKABLE (record unattributed to a SHA at generation) | evidence string: written for `3bb44353`, checkout `5cee2b7b` |
| RB-04…RB-08, RB-14 | UNCHECKABLE | UNCHECKABLE: server suite needs PostgreSQL | "could not reach PostgreSQL" |
| RB-09 No critical vuln | FAIL | gate logic ignores the allowlist, so it will keep failing; CI's `npm-audit.mjs` tolerates the 3 allowlisted advisories until 2027-01-25 | `release-gates.mjs:1404-1425`; `npm-audit-allowlist.json` |
| RB-10 No exposed secret | FAIL | still FAIL as written | `docs/_WRITING/02_full_topics/10_integrations.md:265` (`sk_live_xxxx…` placeholder) and `:747` (`sk_live_...`); `…/New folder/01_cicd_pipeline.md:442` (the PEM `BEGIN PRIVATE KEY` header line in a bullet). All three are documentation samples, but the files are still tracked. [Resolved 2026-11-21: all three placeholders were rewritten so the scanner's prefix rules no longer match, including the quotation in this row; no real credential was involved and none was rotated] |
| RB-11 Data-loss path | FAIL | FAIL / not decidable | json |
| RB-12 Restore drill | PASS | **would FAIL: 40 days old** (ran 2026-10-05T14:25:47Z; limit `RESTORE_DRILL_MAX_AGE_DAYS = 30`, `release-gates.mjs:1017`) | `BACKUP_RESTORE_DRILL.json` |
| RB-13 Mobile workflows | PASS | PASS on a record RB-03 rejects (no provenance check) | `release-gates.mjs` |

- **Count correction:** the committed tally of 4 PASS / 3 FAIL / 7 UNCHECKABLE is internally consistent. I count PASS = RB-01, 02, 12, 13; FAIL = RB-09, 10, 11; UNCHECKABLE = RB-03…08, 14. The 11-10 lane listed RB-11 as UNCHECKABLE. That is wrong; RB-11 is FAIL in the JSON.
- **Drill content:** 221 tables, source `salis@localhost:5445/salis_drill_scale`, a local synthetic database, 59.6 MB dump, PG16 tools. It ran before migrations 0137–0155 existed on this line. It proves the procedure, not production restorability.
- **`LOAD_TEST.json`:** 2026-10-27, verdict PASS, commit `3bb4435306`, single host (API, PG and generator together), concurrency 20, 20 s per endpoint. Its own note says "indicative baseline, not production capacity".
- **`PILOT_SLO_BUDGETS.json`:** `status: proposed`, "NOT RATIFIED; the owner has not signed it".
- **`LICENCE_ALLOWLIST.json`:** `ratifiedBy: null`, status "PROPOSED [D]", reviewed 2026-10-05.
- **`SECRET_ROTATION_LOG.json`:** updated 2026-10-01; BLK-003 plus ROT-001/002 resolved by owner confirmation. Nothing newer.
- **Production setup checklist** (`docs/29_OPERATIONS_DEVOPS/PRODUCTION_SETUP_CHECKLIST.md`, landed in `2914bb4d0a`, +38 lines):
  - Status is "OPERATOR CHECKLIST — unexecuted".
  - It lists five things to rent, secrets to generate, and the day-one providers: Unifonic SMS and SMTP.
  - Not required to boot: ZATCA, Moyasar, S3 (falls back to local disk, which sits outside the DB backup), AI (in tension with the in-Kingdom rule).
  - It needs Node ≥ 22 and `postgresql-client-16` on the VPS.
- **Staging status: NOT VERIFIED.** The repo contains staging scripts and workflows, and no committed record that a staging environment exists or passed. `MVP-30.md` per the earlier lane says "No production environment exists".

## 5. Git state

### 5.1 Branches
- **Local `main` is abandoned:** last commit 2026-10-25, 205 behind `origin/main`. It is not a usable comparison base.
- **The divergence is real:** `origin/main` has 13 commits we lack (PRs #246 TecDoc parts catalogue, #257 flow screens restyle, #259 lean sidebar, #261 control room, #266 spare-parts boards, #269 migration journal fix, #270, #271, #273, #274 finance F2-07) and we have 50 it lacks. Both sides carry design-port work (boards, sidebar), so merge conflicts are likely; the branch already merged `origin/main` once at `1cb5057ef4` (2026-11-12). Not executed.
- **Stale branches:** 49 local branches. 22 local branches have no upstream (`backup/*`, `claude/*`, `codex/*`, `feat/rbac-matrix`, `fleet/*`). The 245 remote refs include `archive/*`, many `claude/*` and `pr###`-style branches. Merged into `main` per `git branch --merged main`: 3 local, 43 remote. Whether open PRs exist is NOT VERIFIED.

### 5.2 `feature/port-16-boards` content (against `origin/main`: 50 commits; against stale `main`: 241 commits over 2026-10-25…11-14)
- **Commits per day:** 10-25: 4, 10-26: 8, 10-27: 4, 10-30: 15, 11-01: 17, 11-02: 18, 11-03: 43, 11-04: 18, 11-06: 1, 11-07: 49, 11-08: 18, 11-09: 6, 11-10: 1, 11-11: 4, 11-12: 32, 11-13: 3.
- **By area (50 unique commits):**
  - Design port of the 16 boards: check-in, inspection, estimate, job card, quality check, delivery.
  - Inventory/accounting: stock movements to the chart of accounts, receipt moving average, MISC journal, purchase-order document plus ledger.
  - Registry and coverage regenerations.
  - Ops: proxy `/api` through Vercel, production cutover doc, backup archive fix, monotonic drizzle journal.
  - Docs, plans, audit.
  - Repo flushes and a MVP-26 ON_CALL monitoring catalogue.
  - Auth: registration-only, demo logins removed (`805b98d38`).
- **The "preservation snapshot" problem:** `0e43e52e8d` (2026-11-12) committed the whole worktree, 5,589 files (+667,800 lines). It reintroduced material the 11-10 audit had marked discard: tracked `app/src/data/http/**`, tracked `server/src/auth/{jwt,rbac,rbac-data}.ts`, `src/db/{seed,seed-data,migrate}.ts` and `src/routes/diagnostics.ts` (VERIFIED by `git ls-files`). `jwt.ts` imports `jsonwebtoken` and `bcryptjs`, which are in neither `server/package.json` nor the lockfile. Also tracked now: `apps-v2/` (400 files) and `legacy/{erp-scaffold,gms-design-system}` (45 + 86 files), although the README says they were removed on 2026-09-26.
- **Server typecheck at HEAD** (command: `node node_modules/typescript/bin/tsc --noEmit -p tsconfig.json`, in `server/`):
  - Real output: `tests/ledger-invariants.test.ts(465,7): error TS1109: Expression expected.` and `exit=2`. The cause is a stray `),` / `).toBeNull()` shape from the `1cb5057ef4` merge. A syntax error masks all semantic errors.
  - With tests excluded (temp config in `_work/lane10/`), 14 errors, e.g. `src/auth/jwt.ts(4,17): error TS2307: Cannot find module 'jsonwebtoken'`, `src/db/seed.ts(46,30) … 'jobs' does not exist`, `src/routes/diagnostics.ts(15,33) … no exported member 'buildAdapterRegistry'`, `src/accounting/chart.ts(87,7): TS2769 … Property 'accountType' is missing`, `src/routes/opening-balances.ts(214,61): TS2345 … Property 'journal' is missing`. Exit 2.
  - The two non-prototype errors show that the accounting work was committed without a clean typecheck.
- **App typecheck:** exit 0 (before `805b98d38`).
- **Unpushed:** 1 commit (`805b98d38`). The earlier 49 are pushed (`origin/feature/port-16-boards` was equal to HEAD before it).
- **Commit hygiene:** at least 8 commits titled "flush", "preserve", "snapshot", "land … working-tree" or "regenerate registry" (list in §2). The bulk ones carry multi-thousand-file diffs, so reviewing or bisecting them is impractical.
- **Junk committed with features:** `55d180b069` (purchase-order commit, 2026-11-12) added shell-fragment files (`(rtl`, `a.wave`, `i` and others). `2a1642b35e` (11-08) had removed 16 such files earlier; the pattern recurred.

### 5.3 Worktrees (34 entries; none pruned, per brief)
- 17 are `prunable` (directories gone): 
  `Temp/claims-baseline-wt`, `Temp/claims-verify-wt`, `Temp/compose-validation-wt`, `Temp/main-verify-wt`, `Temp/mm02-closeout-wt`, `Temp/mm04-lane-wt`, `Temp/origin-main-verify`, `Temp/site-claims-wt`, `Temp/task-app-lane-registry`, `Temp/tsfix-lane-wt`, `Temp/wt-blk013`, `Temp/wt-main-probe`, `Temp/wt-mm08`, `Temp/wt-pricing`, `Temp/wt-shared-tree`, `Temp/wt-testid-audit`, `Temp/wt-ux-risk-review`.
- Live worktrees:
  - `Temp/wt-vitest-fixes`;
  - 9 under `.claude/worktrees/` (`agent-a1d241853c3ad5ba3`, `agent-a3416275de143ebc0`, `agitated-sutherland-5a547b`, `bold-nightingale-d4f4d9`, `docs-project-import` [locked], `gracious-bassi-432b90`, `partial-approvals`, `v5-wave0`, `zen-cori-926d59`);
  - 2 under `.fleet-worktrees/`;
  - `C:/Users/Salisco/SALIS-mvp-wt`, `sprint-a-qa-wt`, `wt-backup-drill`, `wtm`.
- Several worktrees sit inside the main worktree's directory (`.claude/worktrees`, `.fleet-worktrees`), so `.gitignore` is what keeps them out of status.
- `.git` also holds unexpected entries: `config-MotazMohd`, `config-MotazMohd-2`, `index-MotazMohd`, `opencode`, `lost-found`, `fsmonitor--daemon`.

### 5.4 LFS and `.gitattributes`
- `.gitattributes:1-12` says all media are full blobs and `git lfs ls-files` is empty. **That is no longer true.** `git lfs ls-files` lists 23 files, all `project/spec-shots/*.png` (e.g. `087-Purchase-Agent-Price-Compare.png`).
- Real content of one: `git cat-file -p HEAD:project/spec-shots/087-Purchase-Agent-Price-Compare.png` prints `version https://git-lfs.github.com/spec/v1 … size 8606`. The blob is 129 bytes, so the 23 images are pointer files, and the real images exist only if the LFS store has them (not checked, requires network).
- No `filter=lfs` attribute remains, so they do not show as modified. `filter.lfs.required=true` is set in git config.
- `platform/super-app/.gitattributes` is the only other attributes file.
- The phantom-modified-files issue does not reproduce: 14 ` M` entries earlier were real edits.

### 5.5 Concurrent writers (risk, as instructed)
- Evidence: the uncommitted-entry count rose from ~32 to ~71 during the review (per the coordinator). HEAD changed once during my review (`1f32e00705` → `805b98d384`; 55 entries at the final read). `git status` showed new zero-byte junk files created at 2026-11-14 05:03–06:40 UTC, minutes before my reads.
- Mechanism: several Claude sessions (this audit's lanes among them, plus the owner's work sessions) operate in the same worktree. Mis-quoted shell commands leave files named after the fragment (`{const`, `x.screenId`, `workflow`).
- Risks:
  - One session's `git add -A`, `commit` or "flush" captures another's half-finished edits. This is exactly how `0e43e52e8d`, `393fba1dba` and `2914bb4d0a` ("Another lane's edit, caught in the same sweep") came about.
  - Generated-file ratchets and `npm run registry` rewrite shared files, so two writers can clobber each other.
  - Branch tip moves under a reviewer: any figure here is true for the stated SHA only.
  - A `git checkout`, `reset` or `clean` by one session destroys another's uncommitted work.
  - The repo sits in OneDrive, which sync-writes files while tools read them (mtime churn, `mmap failed` errors reported on 2026-11-10).
- Mitigation: one writer per worktree (the project rules already say so), a separate `git worktree` per agent session, commit only explicit paths (`git add <path>`), and do not run generators in a shared tree.

## 6. Working-tree hygiene

### 6.1 Zero-byte junk
- **Untracked (29, all 0 bytes, all untracked; dates 2026-11-13 20:05 to 2026-11-14 06:40 UTC):** `!a.observed).length`, `!e.generated)`, `!reg.has(i)))`, `!regRoutes.has(p)`, `'`, `({id`, `0`, `22`, `SPA`, `[e.name`, `[e.screenId`, `a+r.lines`, `app/{,`, `app/{,+`, `draws`, `e.screenId))`, `e.table`, `f`, `keys.add(k))`, `server/JSON.parse(require('fs').readFileSync(n`, `server/e.tag).join('`, `server/process.exit(0)`, `workflow`, `x.join('`, `x.screenId`, `{console.log('HTTP'`, `{const`, `{for(const`, `{if(x.when`.
- **Tracked, 0 bytes (24):**
  - Root (10): `(rtl`, `` `claude-flow` ``, `a.wave`, `f.endsWith('.sql')).length)`, `i`, `jobStatusFor(job).key`, `lookupArabic(source`, `railIndexForJob(job)`, `{if(i`, and one mojibake-named file (`ÔÇö`).
  - `app/` (11): `app/(e.name+'`, `app/,`, `` app/` ``, `` app/`${r.e.name} ``, `app/expect(screen.getAllByText('Needs`, `app/expect(screen.getByText('1Needs`, `app/expect(within(header).getByText('Needs`, `app/r.unsure)`, `app/string)`, `app/{`, `app/{try{return`.
  - `server/` (3): `server/4)return`, `server/e.tag.startsWith('0083'))){console.log('already`, `server/fs.readFileSync(path.join(ROUTES_DIR`.
- **Accidental docs, tracked, 0 bytes:** `docs/2026-10-20.md`, `docs/2026-10-25.md`, `docs/salis-auto_yt_video_overview_1920x1080_en_v01.mp4, _ar_v01.mp4.md`, `audits/Create Platform Audit Report`, `audits/OCTOBER 27`. `docs/Customer Testimonials..md` (also 0 bytes), `docs/Untitled 1.base` and `docs/Untitled 1.canvas` are tracked (the two `Untitled.*` files exist on disk; their tracked state was not checked).
- **Recommendation (do not execute):** delete all of them (`git rm` for tracked, plain delete for untracked) in one reviewed commit. Then add a pre-commit or CI check that fails on tracked zero-byte files and on filenames containing `( ) { } ' "`. The 11-08 clean-up commit shows that deleting without a guard does not hold.

### 6.2 Root clutter
- **Root scripts, tracked, all committed 2026-10-19 or earlier, referenced by no script:** `analyze-drizzle.mjs`, `analyze-drizzle2.mjs`, `analyze-drizzle3.mjs`, `analyze-drizzle4.mjs`, `analyze-remote.mjs`, `analyze5.mjs`, `chain.mjs`, `fix-appointment.mjs`, `fix-drizzle.mjs`, `fix-drizzle2.mjs`, `fix-drizzle3.mjs`, `resolve-ar.mjs`, `resolve-ar2.mjs`, `verify-fixes.sh`, `activate-motaz.ps1`. I only checked a sample for references, with a grep that was effectively a no-op (`head -0`). Treat "unreferenced" as INFERRED.
- **Other root files:**
  - `SALISCO_WEBSITE_CONTENT_EN (1).md` is tracked (24,042 bytes, same family as `SALISCO_WEBSITE_CONTENT_EN.md`; byte-compare not done).
  - `firebase-debug.log` exists but is gitignored (`.gitignore:15 *.log`).
  - Root `package.json` holds only `@coderabbitai/config`, and a root `vitest.config.ts` exists (scoping config).
  - Dated reports tracked at root: `SalisAuto-*-2026-11-0x/10.md` (6 files), `salis-platform-v4-capability-audit-2026-10-15.md`, `IMPLEMENTATION_COMPLETE.md`, `SECURITY_FIXES_SUMMARY.md`, `MINIMAX_HANDOVER.md`, `SALIS_AUTO_ULTRA_LEAN_CLAUDE_CODE_MASTER_PROMPT.md`.
- **Tool directories (tracked file counts):** `.agents` 167, `.claude` 48, `.codex` 12, `.commandcode` 5, `.delegate` 1, `.swarm` 3 (including `memory.db` and `hnsw.index`, binary state tracked), `.work` 40, `.zcode` 1.
- **Ignored:** `.blitz-worktree`, `.claude-flow`, `.fleet-worktrees`, `.manus`, `_review-scratch`, `.zwork` (788 files, self-ignoring), `.pytest_cache` (self-ignoring).
- **`_blitz` is an ignored symlink** to `C:\Users\Salisco\SalisAuto-Fix-Integration`. A second checkout exists.
- **`Ollama/`:** untracked, 2 files, ignored behaviour unclear (not in status).
- **Tracked non-product trees:** `outputs` 53 and `Claude outputs` 5 (68 MB), `motaz` 28, `obsidian-starter-kit` 16, `chats` 8 (the README says chats were archived to `docs/99_ARCHIVE/design-chats/`), `apps-v2` 400, `legacy` 1,340 (1,209 in `legacy/salis-gms`), `brand-completion` 826, `marketing` 1,193, `project` 6,421.
- **Largest tracked files** (`git ls-tree -r -l`, my awk truncated names containing spaces), by size:
  1. `docs/_WRITING/_PROJECT_PLANS.zip` 23.6 MB;
  2. a `Claude outputs/…` file 23.5 MB;
  3. `docs/_WRITING/_WRITING.zip` 23.5 MB;
  4. 18.5 MB and 16.5 MB `Claude outputs/…` files;
  5. `audits/video-series/renders/demo-access-en-voice-ar-subs.mp4` 17.2 MB, `demo-access-saudi-ar.mp4` 17.2 MB, `video3-customer-journey.mp4` 13.9 MB, `video2-owner-tour.mp4` 13.9 MB, `project/2/video2ownertour.mp4` 13.9 MB;
  6. `docs/_WRITING/_WRITING.rar` 13.6 MB;
  7. `audits/video-series/renders/episode-00-story-en.mp4` 12.0 MB, `episode-00-story-ar.mp4` 11.6 MB, `episode-02-demo-access-en.mp4` 11.3 MB, `episode-02-demo-access-ar.mp4` 11.1 MB, `episode-01-welcome.mp4` 11.0 MB;
  8. `project/2/PROMO_MAX_BEST_YOU_COULD.mp4` 6.0 MB, `project/create_the_best_version_you_co.mp4` 4.6 MB;
  9. `docs/_WRITING/04_wave2_discoveries/theme_03_devops_engineering/34_report_20251025_015350.md` 6.4 MB, `project-control/ENTITY_REGISTRY.json` 2.6 MB;
  10. `.rar` archives (4.8 MB, 3.5 MB), `.pptx` files (3.3 MB, 2.4 MB).
  - Only about 28 of the top 30 are listed. The remaining ones are ≤ 2.9 MB.
- **Size by top-level:** `project` 156.9 MB, `audits` 154.5 MB, `docs` 126.6 MB, `marketing` 109.5 MB, `brand-completion` 76.5 MB, `Claude outputs` 68.0 MB, `server` 65.4 MB, `legacy` 22.5 MB, `app` 16.1 MB.
- **OneDrive and symlink risks:**
  - The repo lives under `C:\Users\Salisco\OneDrive\Desktop`. OneDrive sync can lock or rewrite files mid-operation, hydrate placeholders (file mtimes show 2026-10-16 13:17 on many untouched files, which is hydration time, not authorship), and corrupt packs. Evidence: 5 `tmp_pack` / `tmp_obj` garbage files and a 2.8 GB `.git` under sync.
  - `node_modules` (root, `app/`, `server/`) are symlinks to `C:\dev\salis-node-modules`. That keeps them out of OneDrive, but a clone elsewhere will not have them. The paths are machine-specific, and git-bash and other tools resolve them differently. `npm ci` would be a write through the symlink, so it is unsafe to run during a review.
  - Cross-checkout symlink `_blitz` → `SalisAuto-Fix-Integration` ties this tree to a second one.

## 7. Documentation system
- **Generators:** `tools/docs/generate.mjs` (128 lines) and `check.mjs` (321 lines). `check.mjs` imports `run()` from `generate.mjs`, which writes drifted files ("writes only when content differs", `check.mjs:37-39`). It is NOT read-only, so I did not run it. **Drift is NOT VERIFIED.**
- **Indirect drift evidence:**
  - `DATABASE_DESIGN.md` says "277 tables, 5088 columns, 155 migrations" with sources as of 2026-11-07. The journal and the file count now say 156.
  - `DOCUMENTATION_STATUS.md` (2026-11-12) says 2,074 docs; `git ls-tree` shows 2,398 under `docs/` (2,113 `.md`). Counts differ by the time stamp and by file type.
  - Other lanes carry the registry-drift question.
- **Counts by section** (tracked files, `docs/…`): `_WRITING` 1,252; `project-management` 162; `brand-kit` 131; root files 63; `17_API_INTEGRATION` 51; `mermaid` 46; `marketing` 46; `social-kit` 43; `system` 37; `knowledge-base` 34; `gov-access` 34; `enablement` 33; `30_RELEASE_CERTIFICATION` 31; `27_TESTING_VALIDATION` 29; `ADR` 23; `99_ARCHIVE` 22; `21_DOMAIN_DOCUMENTATION` 21; `29_OPERATIONS_DEVOPS` 12; `00_DOCUMENT_CONTROL` 13; `19_SECURITY` 8. Plus about 800 more in smaller folders (`docs/.obsidian` has 11 tracked files).
- **Stale or contradictory status docs (by reading):**
  - `docs/DEPLOYMENT.md` (last verified 2026-09-05): says there is no API manifest and compose has one service (stale against `server/Dockerfile`, a 3-service compose, and `deploy/staging`), and says `netlify.toml` no longer exists (it is tracked).
  - `docs/29_OPERATIONS_DEVOPS/ENVIRONMENTS_AND_DEPLOYMENT.md:23,24,35,37` ("Nothing. No mechanism exists", "docker-compose.yml is four lines") and `GO_LIVE_RUNBOOK.md:9` ("No production API or database exists") disagree with the code. `GO_LIVE_RUNBOOK.md:9` is true for production but not for the API-image claims.
  - `docs/BACKUP_RESTORE.md:98-100`: "Restore drill result: Not recorded", "Backup automation: not present". `ops:backup`, `BACKUP_RESTORE_DRILL.json` and `server/src/ops/backup` exist. The `BACKUP_SCHEDULE.md` that the 11-10 audit expected does not exist (`ls` fails).
  - `IMPLEMENTATION_COMPLETE.md` (root): "All 6 Security Fixes Applied" and `docs/certification-report.md` (2026-08-29 W5 report): old assertions, not tied to the current gates. `docs/MASTER_RELEASE_PLAN.md` "W0 — … nothing is releasable… 402 capabilities" is generations old (STATUS now says 464).
  - README "Removed in the batch-11 hygiene pass: apps-v2/, legacy/erp-scaffold/, legacy/gms-design-system/…" contradicted by tracked contents (§5.2).
- **Links:** `_work/lane10/linkcheck.mjs` read every tracked `docs/**/*.md` outside `_WRITING` (886 files) and checked all 7,278 relative links, not only a 200-link sample. Broken: 3, of which 2 are real (`docs/31_ARCHITECTURE_DECISIONS/ADR_009_FOREIGN_KEY_POSITION.md:97` points to `0138_ownership_reference_integrity.sql` and `0137_money_stock_reference_integrity.sql`; migrations have since been renumbered, and `0138_vehicle_history_shares.sql` is what exists) and 1 is an `obsidian://` URL.
- **Accidental files:** §6.1 plus `docs/.obsidian/` (Obsidian vault config), 3 `*_untitled*.md` under `_WRITING`.

## 8. Developer experience (clone to running app)
| Step in `README.md` / `tools/dev/local-up.sh` | Would it work on this Windows machine? |
|---|---|
| `docker compose up --build` | **No.** Docker is not running here (briefing). Compose uses `${SPA_PORT:-3000}`; now brings up no accounts (`SALIS_SEED_DEMO` default `false` after `805b98d38`). |
| `tools/dev/local-up.sh` | Bash script; needs PG16 binaries, Linux-style `PGDATA` paths (`/var/lib/postgresql`, `XDG_DATA_HOME`, `id -u`), so it is Linux/macOS or WSL only. It defaults `SALIS_SEED_DEMO=true` at line 199. INFERRED from reading its first 60 lines and grep; not run. |
| `npm install` per package | No root workspace, so each of `app/`, `server/`, `packages/contract/` installs separately. Nothing in the README states this. Here `node_modules` are symlinks to `C:\dev\…`, so a new engineer cannot reproduce that layout. |
| `app` env | `app/.env.example` (as committed in `805b98d38`) says `VITE_API_URL` is set by `app/.env.development`, which is gitignored (`.gitignore:29`). A fresh clone lacks it and falls back to fixtures with no way to sign in. |
| Build locally | `npm run build` first runs `check-api-config.mjs`, which fails unless `SALIS_BUILD_KIND` is set (`SALIS_BUILD_KIND=demo npm run build` is the documented local form). The README does not mention it. |
| Server tests | Need PostgreSQL and `DATABASE_URL`/`DATABASE_ADMIN_URL`; ~82 min on CI. No `server/README.md` existed on 2026-11-10 (not rechecked). |

**Stale demo-login instructions still in the tree after `805b98d38`:**
- `README.md:25` ("the demo login is `owner@salisauto.sa` / `Salis-Demo-2026`").
- `tools/dev/local-up.sh:12` (header) and `:409` (printed "Login owner@salisauto.sa / Salis-Demo-2026").
- `tools/dev/local-up.sh:199` still defaults `SALIS_SEED_DEMO=true`, contrary to the new compose default.
- `.github/workflows/ci.yml:471-475` seeds demo passwords for live e2e; the second CI use at `ci.yml:1572` references "the shared demo password the live server sets".
- `docs/DEPLOYMENT.md` and the staging workflows that take `STAGING_DEMO_PASSWORD` (`staging-db-setup.yml:112`, `staging-uat-tenant.yml:155`).
- I did not search `docs/` exhaustively for `Salis-Demo-2026`.

## 9. Defects and risks
| ID | Sev | Finding | Evidence | Tag | Fix |
|---|---|---|---|---|---|
| D10-01 | HIGH | Server typecheck fails at HEAD: syntax error masks the rest | `server/tests/ledger-invariants.test.ts:465` TS1109; `_work/lane10/server-tsc.txt` | VERIFIED | Repair the merge in that file; rerun typecheck |
| D10-02 | HIGH | Dead prototypes committed in the snapshot and breaking typecheck: `jsonwebtoken`/`bcryptjs` not declared, `DEMO_PASSWORD`, `jobs`, `buildAdapterRegistry` | `src/auth/jwt.ts:4-5`, `src/db/seed.ts:32,46`, `src/routes/diagnostics.ts:15` (`_work/lane10/server-tsc-src.txt`) | VERIFIED | Delete the 7 files and their 2 tests per the 11-10 plan |
| D10-03 | HIGH | Two further typecheck errors in live accounting code | `src/accounting/chart.ts:87` (`accountType` missing), `src/routes/opening-balances.ts:214` (`journal` missing) | VERIFIED | Fix before CI |
| D10-04 | HIGH | Vercel builds need `SALIS_BUILD_KIND`; no committed config sets it; the root `vercel.json` also lacks `VITE_API_URL` | `app/scripts/check-api-config.mjs:42-61`; both `vercel.json` | VERIFIED code; dashboard NOT VERIFIED | Add `SALIS_BUILD_KIND=production` and `SALIS_PRODUCTION_DELIVERY=1` to the Vercel build env, or document the dashboard values |
| D10-05 | HIGH | Local `main` is 205 behind `origin/main`; the feature branch is diverged (50 ahead / 13 behind) | `git rev-list` | VERIFIED | Fetch, then merge `origin/main` into the branch before any PR; retire local `main` or fast-forward it |
| D10-06 | HIGH | RB-12 would FAIL: drill 40 days old, 71+ migrations behind | `BACKUP_RESTORE_DRILL.json` `ranAt`; `release-gates.mjs:1017` | VERIFIED | Re-run `npm run ops:restore-drill` against a current-schema DB |
| D10-07 | MEDIUM | RB-09 gate ignores the npm-audit allowlist and carries stale "CI audits app/ only" text | `release-gates.mjs:1404-1425`; `ci.yml:1299-1307` | VERIFIED | Read the allowlist in the gate, or drop the gate's own audit |
| D10-08 | MEDIUM | RB-10 fails on doc samples that are still tracked | three lines in `docs/_WRITING` | VERIFIED | Reword the samples or add a gate allow-entry with a reason |
| D10-09 | MEDIUM | 23 `project/spec-shots/*.png` are LFS pointer text in git; `.gitattributes` says otherwise | `git lfs ls-files`; blob = 129 B | VERIFIED | Decide: recover the real images or delete the files; correct the comment |
| D10-10 | MEDIUM | 24 tracked and 29 untracked zero-byte shell-fragment files; recurring | §6.1 | VERIFIED | Remove them and add a guard |
| D10-11 | MEDIUM | Bulk "preserve/flush" commits: 5,589 files in `0e43e52e8d` reintroduced `apps-v2`, `legacy/*`, prototypes | `git show --shortstat` | VERIFIED | Stop committing with sweeps; split the next cleanup |
| D10-12 | MEDIUM | Mobile and Pages builds are fixture/demo and now have no sign-in path | `mobile.yml:78,171`; `deploy-pages.yml:78`; new `app/.env.example` | INFERRED | Decide: retire the Pages mirror or make it a labelled preview; give mobile an API URL |
| D10-13 | MEDIUM | Docs contradict the repo on deployment (no API manifest, one-service compose, netlify gone) | §7 | VERIFIED | Rewrite from files; then rerun `tools/docs/generate.mjs` |
| D10-14 | MEDIUM | `app/.env.example` points to a gitignored `.env.development` | `.gitignore:29` | VERIFIED | Commit a `.env.development.example` or fix the comment |
| D10-15 | MEDIUM | CI has no job for app coverage, RLS coverage audit, MVP coverage, alert drill, deploy rehearsal | §4.1 | VERIFIED | Wire or retire the scripts |
| D10-16 | LOW | `server/Dockerfile` runs with `NODE_ENV=development` and tsx at runtime | `server/Dockerfile:21` | VERIFIED | Document that production overrides it in `deploy/staging`; check that it does |
| D10-17 | LOW | `netlify.toml` and root `docker-entrypoint.sh`/`healthcheck.sh` unreferenced | §4.2 | VERIFIED | Delete |
| D10-18 | LOW | `.git` has stray files and 5 garbage tmp packs; 2.8 GB | `git count-objects -vH` | VERIFIED | `git gc` when no other session is running; move the repo out of OneDrive |
| D10-19 | LOW | `.swarm/memory.db` and `hnsw.index` tracked | `git ls-files .swarm` | VERIFIED | Untrack |
| D10-20 | HIGH | Concurrent writers share one worktree | §5.5 | VERIFIED (observed) | One worktree per session |

## 10. Record versus code
- `docs/DEPLOYMENT.md:14-17,54-55,70-71` vs `server/Dockerfile`, `docker-compose.yml`, `netlify.toml`, `deploy/staging/` (§7).
- `ENVIRONMENTS_AND_DEPLOYMENT.md:23,24,35,37` vs the same files (confirms the 11-10 lane's C10/C11; still unrepaired).
- `docs/BACKUP_RESTORE.md:98-100` vs `BACKUP_RESTORE_DRILL.json` and `ops:backup`.
- `.gitattributes:1-12` vs `git lfs ls-files` (23 files).
- README line about the 2026-09-26 removal of `apps-v2` and `legacy/{erp-scaffold,gms-design-system}` vs `git ls-files`: still present.
- README line 25 and `local-up.sh` vs `805b98d38` (§8).
- "241 commits ahead of main" (briefing) vs `origin/main` (50/13).
- 2026-11-10 lane 4 RB-11 "UNCHECKABLE" vs JSON "FAIL".
- `project-control/RELEASE_GATES.json` RB-09 text "CI audits app/ only" vs `ci.yml:1299-1307`.
- `PRODUCTION_SETUP_CHECKLIST.md` "the only deploy path the repository actually ships" is consistent with the files. Not a defect.

## 11. Status of the 2026-11-10 items
| Item | Status | Evidence |
|---|---|---|
| A1 Commit the merge, push, let CI run | **Changed / unknown.** The commit and push happened (branch pushed through `1f32e00705`). There is no `fix/local-integration` ref in this repo (`git for-each-ref`). CI results NOT VERIFIED. | `git branch`, `gh` unauthenticated |
| A2 Server suite against disposable PG16 | **Open** (no record; I was not asked to run it) | `RELEASE_GATES.json` still UNCHECKABLE |
| A3 Re-run restore drill at 150 migrations | **Open.** Drill still 2026-10-05; the journal is now at 156 entries (tip 0155). | `BACKUP_RESTORE_DRILL.json` |
| A4 Clear RB-10; decide RB-09 | **Partly closed.** RB-09 decision recorded as allowlist with expiry (2026-10-25, to 2027-01-25), but the gate ignores it. RB-10 strings are still there. | `npm-audit-allowlist.json`; `release-gates.mjs` |
| A5 Coverage gate | **Open.** `coverage` still absent from `ci.yml` (`grep coverage` = comment only). | `ci.yml:97` |
| A6 Stamp the golden record | **Unknown.** `GOLDEN_PATHS.json` not re-read; RB-03 still UNCHECKABLE in the JSON. | — |
| A7 Discard the stale checkout, port inventory | **Changed.** The stale checkout was not discarded; it was committed wholesale in `0e43e52e8d` (prototypes, `apps-v2`, `legacy` subtrees, `app/src/data/http`). `app/postcss.config.js` and `app/src/screens/inventory` were not found tracked (`git ls-files` returned nothing for them), so those parts were dropped or never committed. | `git ls-files`, §5.2 |

## 12. What remains (ordered)
1. **S** Fix `ledger-invariants.test.ts:465`, then delete the prototype files and fix `chart.ts:87` and `opening-balances.ts:214`; rerun server typecheck. Unblocks CI.
2. **S** `git fetch`; merge `origin/main` into the branch (13 commits including the migration-journal fix #269); resolve conflicts; push.
3. **M** Authenticate `gh` (owner), read CI history, open PRs and required checks; fix DEF-091 if still open.
4. **S** Set `SALIS_BUILD_KIND` and `SALIS_PRODUCTION_DELIVERY` on the Vercel projects; decide which of the two `vercel.json` files is live; delete the other and `netlify.toml`.
5. **M** Run the server suite against disposable PG16 (decides 7 gates) and re-run the restore drill at tip 0155.
6. **S** Make RB-09 read the allowlist; reword the RB-10 sample strings.
7. **S** Delete the 53 junk files; add a zero-byte/filename guard.
8. **M** Decide the fate of the 23 LFS pointers and the non-product trees (`apps-v2`, `legacy`, `outputs`, `Claude outputs`, `motaz`, `obsidian-starter-kit`, `chats`, `audits/video-series` media), as one reviewed commit; then `git gc` and move the repo out of OneDrive.
9. **S** Update README, `local-up.sh`, `docs/DEPLOYMENT.md` and the two 29_OPERATIONS docs for the registration-only flow and the existing API image.
10. **M** Wire or retire the orphan scripts (coverage, RLS audit, mvp coverage, alert drill).
11. **S** Prune the 17 dead worktrees; archive or delete merged and stale branches (owner decision).
12. **M** Execute the production setup checklist (rent VM and PG16, set secrets, first deploy to the staging stack, record results).

## 13. Coverage statement
**Examined:**
- Briefing; the three 2026-11-10 lane reports; `docs/DEPLOYMENT.md` in full.
- `PRODUCTION_SETUP_CHECKLIST.md` (first ~150 lines).
- Workflows: `ci.yml` header, job keys, triggers, `run:` steps and `if:` lines; `deploy-hostinger.yml`, `deploy-pages.yml`, `site.yml`, `deploy-api-staging.yml` in full; triggers and secrets of `mobile`, `pr-report`, `restore-drill-quarterly`, `staging-backup-drill`, `staging-db-setup`, `staging-uat-tenant`.
- `Dockerfile`, `server/Dockerfile`, `docker-entrypoint.sh`, `healthcheck.sh`, `netlify.toml`, both `vercel.json`, the `docker-compose.yml` diff.
- `check-api-config.mjs`, `check-production-delivery.mjs`, `server/src/env.ts` (validation section), `release-gates.mjs` (RB-09 and age logic), `tools/docs/check.mjs` (first 80 lines).
- `RELEASE_GATES.json`, `BACKUP_RESTORE_DRILL.json`, `LOAD_TEST.json`, `PILOT_SLO_BUDGETS.json`, `LICENCE_ALLOWLIST.json`, `SECRET_ROTATION_LOG.json` (summaries), `npm-audit-allowlist.json`.
- Git: branches, worktrees, merge relationships, bulk-commit stats, LFS, `count-objects`, `ls-tree` sizes, zero-byte files.
- Two typechecks (server, app). Link check over 7,278 relative links.

**Not examined, and why:**
- `docs/OPERATIONS.md`, `docs/DISASTER_RECOVERY.md`, `docs/MASTER_RELEASE_PLAN.md` (head only), `docs/REPO_DIVERGENCE_REPORT.md`, `docs/REPO_MERGE_PLAN.md`, the indexes of `docs/29_OPERATIONS_DEVOPS/` and `docs/30_RELEASE_CERTIFICATION/`, `project-control/REPO_SLIM_PLAN.md` and `SESSION_CONSOLIDATION_PLAN.md` (first ~15–25 lines only). Ran out of working time before the connection break and resume; their claims are not re-checked.
- Full `nginx.conf`, `deploy/staging/*`, `deploy/monitoring/*`, `tools/dev/local-up.sh` beyond its first 60 lines and greps, `docs/development.md`.
- CI/PR history, branch protection, Vercel/Hostinger/Pages dashboards, staging, GitHub secrets and variables: no access (`gh` unauthenticated; I did not use the Vercel MCP, to stay off deployment endpoints).
- `tools/docs/check.mjs` was not run because it writes to `docs/`. `release-gates.mjs` was not run because it writes `RELEASE_GATES.json`.
- No test suites or builds were run. The full per-name env reconciliation (§4.2) is partial. The `docs/Untitled.*` tracking state, the `Ollama/` folder purpose and the byte-comparison of `SALISCO_WEBSITE_CONTENT_EN (1).md` were not checked.
