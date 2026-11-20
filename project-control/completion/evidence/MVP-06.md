# MVP-06 — Evidence: staging configuration checklist for DEF-092

**Outcome: needs_human — the checklist, the value-blind pre-flight and the workflow guards are built and verified on the tree; every acceptance check that needs a secret or a dispatched run is prepared but NOT executed, because repository secrets are write-only and no agent may read or reconstruct them. Nothing here claims a connectivity, role or UAT pass.**
**Release SHA: `6bc9b601ded951e609e62ba8aff4f144e753be7e` on `main` at the final runs — the session began at `30d0c1681` and another lane merged `origin/main` into the tree at 09:18:53 +0300 (§8). No commit was made by this task.**
**Environment: Windows 11, PowerShell 5.1, Node v24.20.0, npm 11.19.0, OneDrive-synced shared working tree being written to by other lanes throughout the session (§8). PostgreSQL is unreachable at `localhost:55432`; the server suite refuses rather than reporting skips (§6).**
**Test mode: fixture/unit only. No staging database, provider, government or payment endpoint was contacted; the checker opens no socket at all. No secret value was read, printed, hashed or written.**
**Recorded 2026-10-25 11:05 +0300.**

---

## 1. What this file is

MVP-06 prepares the repair of DEF-092: the repository secrets
`STAGING_DATABASE_ADMIN_URL` and `STAGING_DATABASE_URL` hold a truncated
connection string, `STAGING_UAT_PASSWORD` does not exist, and a stray secret
named `NEW` needs an owner decision. Repository secrets are write-only, so the
authorized operator must supply the values; this task builds everything up to
that boundary and makes the boundary checkable:

1. **`deploy/staging/CONFIGURATION_CHECKLIST.md`** — the operator sequence:
   what to supply, in which names, the local pre-flight, the order of
   dispatches, the exact evidence line each step must print, the failure
   diagnosis, and the owner's obsolete-name worksheet. It contains no value and
   says so.
2. **`tools/staging/staging-config-check.mjs`** — a pre-flight the operator
   runs on their own machine and the workflows run before `psql`. It validates
   connection-string shape (scheme, user, password, host, database,
   percent-encoding), role separation, the UAT password policy, and reconciles
   the secret names the workflows read against an inventory. It is value-blind:
   every message is static text plus booleans.
3. **`tools/staging/staging-config-check.test.mjs`** — 18 `node:test` cases,
   including the exact DEF-092 shape, the policy-drift guard against
   `server/src/auth/password.ts`, and an assertion that no fixture value reaches
   the report.
4. **Workflow guards** — `staging-db-setup.yml` (MVP-03) runs the shape check
   before `psql` and now asserts `rolcreatedb = f`, `rolcreaterole = f` and an
   append-only `audit_log`; `staging-uat-tenant.yml` (MVP-09) runs the shape and
   UAT-password check before any staging write.
5. **CI wiring** — one step in `ci.yml` runs the new suite, so the guard cannot
   rot silently.

No route, schema, migration, dependency, `.env` value or `BASELINE.json` change.
No government or payment integration is involved (§9).

## 2. Re-check before changing anything

The brief says historical failures may already be fixed, so this was checked
first, and the prerequisite evidence was read rather than inferred from queue
order:

| Prerequisite | What the tree actually holds | Conclusion |
|---|---|---|
| **MVP-03** — staging database set up and verified | `.github/workflows/staging-db-setup.yml` exists and is committed (`5e2d99c7e`, 2026-10-14). DEF-092's evidence says every dispatch since 2026-10-14 failed at the malformed secret, and **no successful run is recorded anywhere in the tree** (`project-control/`, `docs/`, the workflow itself). | Workflow present; **no evidence the staging database was ever migrated**. §7. |
| **MVP-05** (queue task) — restores CI and prepares branch protection | Its work is in the tree: the `contract` job in `ci.yml`, the ruleset text in `docs/29_OPERATIONS_DEVOPS/BRANCH_PROTECTION.md`, the DEF-091 support package `docs/29_OPERATIONS_DEVOPS/GITHUB_ACTIONS_OUTAGE_DEF-091.md`, and its own evidence `project-control/completion/evidence/MVP-05.md` — outcome **needs_human**, DEF-091 re-confirmed live on 2026-10-25 and branch protection needing a plan decision. | Present and evidence-backed; it shares `ci.yml` with this task and the two edits coexist. It does **not** include the cross-origin CSP change. |
| **Cross-origin CSP** — `deploy/staging/README.md` §7 labels this "MVP-05" | `app/security-headers.mjs:77` still ships `connect-src 'self'`; the README says "Not done yet". The queue's MVP-05 is the CI task above, so the label in the README collides with a different task number. | **Not implemented.** It does not block the database/UAT checks (the workflow's login proof is `curl`), but it blocks a browser UAT on another origin. §7.6. |
| **MVP-09** — UAT tenant | `.github/workflows/staging-uat-tenant.yml` exists (`3d4531d29`). Its own `Config present` guard requires `STAGING_UAT_PASSWORD`, which DEF-092 records as absent. | Cannot pass until the operator sets the secret. |
| **DEF-091** — Actions cannot start | Still failing on the newest evidence in the tree: a manual dispatch of `ci.yml` on 2026-10-25 06:19Z (run `40168706031`) is `startup_failure` with **zero jobs**, after the re-registration commit and both permission toggles. `docs/29_OPERATIONS_DEVOPS/GITHUB_ACTIONS_OUTAGE_DEF-091.md` is the support package. | **Not fixed.** No staging workflow can run until GitHub re-registers this repository's workflows. §7.5. |

Two repairs were already in place and were reused rather than rebuilt: the
`Config present` guards and the two-role read-path verification in
`staging-db-setup.yml`, and the UAT generator's own refusal of a missing or weak
`UAT_PASSWORD` (`server/scripts/uat-tenant.ts`, `assertUatPassword`). MVP-06
adds the checks that fail *before* those, with a message that names the
component instead of libpq's hostname error.

The brief's master reference **C018** does not appear anywhere in the
repository (`project-control/**`, `docs/**` searched); like the C001/C008/C014
refs MVP-01 recorded, it is orchestrator-external and is not treated as an
in-repo acceptance condition.

## 3. Why the shape check is the right guard for DEF-092

The stored admin URL lost its `postgresql://<user>:<password>@` head. libpq then
parsed it as a keyword/value string and reported:

```
could not translate host name "88>@aws-0-ap-southeast-1.pooler.supabase.com" to address
```

That message names neither the secret nor the missing part. Node's `URL` alone
does not catch it either: `owner:password@host:5432/db` parses as a URL with the
scheme `owner:`. The checker therefore tests the scheme explicitly against
`postgresql://` / `postgres://` before parsing, and reports the missing component
("does not start with postgresql:// … DEF-092"), never a fragment of the value.
It also compares the raw userinfo, because `new URL()` silently percent-encodes
a raw `@` in a password — which is what a bad paste looks like.

The negative case was run with fixture values: exit 1, and the JSON report was
searched for each fixture string (`fixture_owner`, `fixture_app`,
`owner-Fixture-9x`, `app-Fixture-9x`, `fixture-Uat-Passphrase-9x`,
`db.fixture.invalid`) — every search returned `False` (§5).

## 4. Acceptance criteria — where each stands

| Criterion | Where it is addressed | State |
|---|---|---|
| **Admin/app connectivity checks pass** | `staging-db-setup.yml` — `Connection string shape (MVP-06)` then `Connectivity (admin role)`; `staging-uat-tenant.yml` — shape/password check then `Connectivity (staging, admin role)`. The checklist says exactly which lines are the evidence. | **Prepared, NOT executed.** Needs the owner's secret and a dispatch. No pass is claimed. |
| **App-role restrictions pass** | `staging-db-setup.yml` `Verify read path as salis_app`: `rolsuper`, `rolbypassrls`, **`rolcreatedb`, `rolcreaterole`** all false; `audit_log` UPDATE/DELETE not granted; rows readable only under tenant context. | **Prepared, NOT executed.** Same reason. |
| **Staging UAT config checks pass** | `staging-uat-tenant.yml` `Config present` + new `Connection string and UAT password shape (MVP-06)` + the generator and login proof. The checker enforces the same 12–200-character policy as `server/src/auth/password.ts`. | **Prepared, NOT executed.** `STAGING_UAT_PASSWORD` does not exist (DEF-092). |
| **Obsolete secret names are reviewed by the owner** | Checklist §6 worksheet: `NEW` (remove/rename), `STAGING_DEMO_PASSWORD` (keep/unset), the optional VPS-deploy group. Procedure: compare GitHub's list with `--inventory`. | **PENDING — needs the owner.** No agent signed it; the signature line is blank. |
| **Evidence contains no secrets** | The checker's output is value-blind and tested for it; the checklist and this file contain names, booleans and fixture-only values. | **Met for everything this task produced.** A future operator record must follow §6 of the checklist. |
| DEF-092 close condition 1 (both URLs complete and encoded) | Local pre-flight + workflow shape step | Pending operator |
| DEF-092 close condition 2 (dispatch reaches `Connectivity (admin role)` and prints the version) | `staging-db-setup.yml` step unchanged in intent; the shape step now precedes it | Pending operator + Actions |
| DEF-092 close condition 3 (`STAGING_UAT_PASSWORD` set if MVP-09 runs) | `staging-uat-tenant.yml` guard | Pending owner |
| DEF-092 close condition 4 (`NEW` renamed or removed) | Checklist §6 | Pending owner |

**No acceptance claim is made.** The task's acceptance is a set of *runtime*
facts about a staging database and a secret store this session cannot read.
Saying "checks pass" would be inventing evidence; the honest outcome is
`needs_human`.

## 5. Commands run, with real output

| Package / location | Command | Result |
|---|---|---|
| repository | `node --test tools/staging/staging-config-check.test.mjs` | **exit 0 — 18 tests, 18 pass, 0 fail** |
| repository | `node tools/staging/staging-config-check.mjs --inventory` | exit 0 — **25 names referenced by a workflow, 25 in the inventory**; no unknown, no unused |
| repository | fixture run of the checker with a DEF-092-shaped admin URL | **exit 1**, `STAGING_DATABASE_ADMIN_URL` FAIL with the scheme/DEF-092 message; `STAGING_DATABASE_URL` PASS; no fixture string in the JSON output (six searches, all `False`) |
| repository | structural lint of the three edited workflows (step-marker indentation, no tabs, known step keys) | OK for `staging-db-setup.yml`, `staging-uat-tenant.yml`, `ci.yml`. No YAML parser exists in the toolchain and none was added; a real parse happens only when GitHub registers the file (DEF-091). |
| app | `npm run gates` | **exit 0 on the final tree** — every gate in the chain passed: registry, expand-assertions, no-fake, tokens, ux-ratchet, i18n, a11y, headers, permissions, icons, native, store. Two earlier attempts in the same session are recorded because they are the shared-tree history, not the final state: the first attempt (started 09:26) stopped at `check-i18n` with 3 keys missing from another lane's in-flight Arabic shard split (§6.1), and a retry at 10:38 hit a transient Windows `UNKNOWN: unknown error, open … i18n-coverage.ts` while OneDrive held the file; the next attempt passed |
| app | `npm run typecheck` | **exit 0** |
| app | `npm test` | **exit 0 — 299 files, 5924 passed + 1 expected fail of 5925, no failures** (final run 10:40–10:44). An earlier run at 09:29, on the tree before that lane finished its shard split, was red on `tests/unit/i18n-coverage.test.ts` (`expected 6547 to be 6550`, the same three keys); §6.1 records why |
| packages/contract | `npm run typecheck` | exit 0 |
| packages/contract | `npm test` | **exit 0 — `test/envelope.test.ts`, 11/11 passed** |
| server | `npm run typecheck` | **exit 2 — six errors, none from this task.** At 09:37 the only error was `tests/obd-live-bridge.test.ts(17,10): TS2724: '"../src/integrations/obd"' has no exported member named 'liveObdBridge'` (MVP-01 §4.3, the lost OBD lane). The 10:58 re-run, after other lanes added work, reports that one plus five more: `scripts/check-rls-coverage.ts(389,7)` and `(421,30)` (`staleExceptions` not in `CoverageRecord`), `tests/job-assignment-response.test.ts(174,7)` (`asTechB` unused), `tests/loop-tables-isolation.test.ts(38,25)` (`Env` not exported) and `(95,9)` (a role map missing `org`). All are in other lanes' in-flight files; this task edits none of them |
| server | `npm test` | **refused, exit 1**: `The server suite needs PostgreSQL and could not reach it: tried: postgres://postgres:***@localhost:55432/salis_auto`. **No server test result is claimed.** |
| server | `npm run check-migrations` | **exit 0 twice.** At 09:37: 137 migrations, journal and files in step, tip snapshot `0136_snapshot.json`. At 10:58, after other lanes added migrations 0137–0138: **139 migrations**, tip snapshot `0138_snapshot.json`, still in step, generate reports no schema changes |
| server | migration written by this task? | **No.** This task changes no schema and allocates no number; the tip moved only because other lanes wrote 0137–0138 |

## 6. What is not verified, and why

### 6.1 An earlier app-gate red, resolved by its own lane during the session

When this task ran the app gate at 09:26 (it ran until 09:33), it stopped at
`check-i18n`: three literal keys had no Arabic entry in the working tree's new,
untracked `ar-overrides-1/2/3.ts` shards.

- `app/src/screens/crm/CampaignSendModal.tsx` — "An SMS needs this text. WhatsApp uses it as the template variable; left empty, the campaign name is used."
- `app/src/screens/crm/campaigns.tsx` — "accepted by the provider", "refused".

The committed single-file dictionary did contain them
(`git show HEAD:app/src/data/ar-overrides.ts` matches those substrings), so the
gap was in the in-flight shard split (MVP-02 §6.1 recorded the same refactor),
not in the CRM screens. The app suite was red for the same three keys
(`tests/unit/i18n-coverage.test.ts`: `expected 6547 to be 6550`).

**The owning lane finished the split during this session**: `ar-overrides-3.ts`
was rewritten at 10:34:55, `check-i18n` then reported **6553/6553 covered**, and
the final runs in §5 are green — gates exit 0, suite 5924 passed + 1 expected
fail. Nothing was edited or reverted by this task: both the source shards and
`app/src/data/generated/i18n-coverage.ts` are their lane's, and the generated
file was left as the gate wrote it (now 6553/6553). The earlier red is kept in
this record because it explains the first results and the two timestamps, not
because it is still open.

A second, transient failure was environmental: a retry of `npm run gates` at
10:38 died in `build-registry.mjs` with
`UNKNOWN: unknown error, open … i18n-coverage.ts` while OneDrive held the file;
the next attempt passed. No file was changed to work around it.

### 6.2 No staging fact was observed

No connection was made to staging. The admin role, the app role, RLS, the UAT
tenant and the login proof are all facts that only a dispatched run can
establish, and DEF-092 records that every dispatch has failed so far. Nothing in
this file asserts otherwise.

### 6.3 The workflow edits are unexecuted

The new steps are syntactically consistent and linted structurally, but no
GitHub run has executed them. The `psql` additions (`rolcreatedb`,
`rolcreaterole`, `has_table_privilege` on `audit_log`) were not run against any
database — the server suite's own harness cannot start here. They are written to
fail closed: any privilege or grant gap raises an exception and fails the job.

`node tools/docs/check.mjs` was **not** run: it regenerates the documentation
tree as part of its comparison, and the tree already carries another lane's
uncommitted regeneration plus the pre-existing red recorded by MVP-02 (1332
problems). This task adds no file under `docs/` except the one-line correction
and the register note, and neither is generated, so the check has nothing new
to say about it.

### 6.4 The checker does not prove a credential works

It proves *shape*. A complete, well-formed URL can still hold the wrong
password; that is what the connectivity step is for. The checklist says so
instead of implying the pre-flight is a login test.

## 7. External action still needed (owner / operator)

1. **Re-set the two database secrets** with complete, percent-encoded
   `postgresql://` strings — the operator, from the provider dashboard, through
   the secret store. Not an agent, and never by reconstruction.
2. **Set `STAGING_UAT_PASSWORD`** if MVP-09 is to run (12–200 characters).
3. **Review and decide the obsolete names** — `NEW` (remove or rename),
   `STAGING_DEMO_PASSWORD` (keep only for a supervised pilot), the optional
   `STAGING_SSH_*` / `API_DOMAIN` / `STAGING_AUTO_DEPLOY` group. Checklist §6 has
   the worksheet; the owner signs it, no agent.
4. **Dispatch** `Staging DB setup (MVP-03)`, then `Staging UAT tenant (MVP-09)`,
   and record the run URLs and the quoted evidence lines in this file or its
   successor. Close DEF-092 only then.
5. **DEF-091** — **the dispatch cannot run yet.** The newest evidence in the
   tree is a manual dispatch of `ci.yml` at 2026-10-25 06:19Z (run
   `40168706031`) failing with `startup_failure` and zero jobs. The owner files
   the GitHub Support ticket from
   `docs/29_OPERATIONS_DEVOPS/GITHUB_ACTIONS_OUTAGE_DEF-091.md`; no repository
   change fixes it. Steps 1–4 stay blocked on GitHub until then.
6. **Cross-origin CSP** — decide whether the pilot's browser app will reach the
   API same-origin through a proxy (no CSP change) or cross-origin (requires the
   `connect-src` change and `npm run gen:headers`). Until then a browser UAT on
   another origin cannot work, whatever the secrets say. Note the label
   collision: `deploy/staging/README.md` §7 calls this "MVP-05", while the
   queue's MVP-05 is the CI/branch-protection task.
7. **Server typecheck** — the OBD orphan (§6) still needs its owner's decision,
   and the other lanes' in-flight errors in `scripts/check-rls-coverage.ts` and
   two new tests need addressing by their own owners; together they keep
   `server npm run typecheck` red for everyone.

## 8. Shared-tree conditions this task worked under

- HEAD moved during the session: it began at `30d0c1681` and another lane merged
  `origin/main` into the tree at **09:18:53 +0300**, producing `6bc9b601d`. The
  final command results in §5 are against the later tree; the files this task
  edited were untouched by that merge.
- Other lanes were writing continuously: `app/src/data/ar-overrides*.ts` and its
  scripts (§6.1), `docs/**` and `project-control/*.json` regenerated by MVP-02's
  documentation work, `sites/salisauto/*`, `motaz/conductor-state/*`. The
  `docs/gov-access/REGISTER.md` file this task appended to already carried
  MVP-02's uncommitted note; the append is at the end and rewrites nothing.
- `git status` therefore shows many paths this task did not touch. The list in
  §10 is exhaustive for this task. Of the generated files, the final gate run
  rewrote `app/src/data/generated/i18n-coverage.ts` (09:27, again 10:38) and
  `project-control/TEST_STATUS.json` (10:39 — its app/server test-file counts
  rose by other lanes' new suites: 290 → 292 and 279 → 281).
  `project-control/MASTER_REGISTRY.json` and `STATUS.json` were already modified
  at 09:17 by the other lane's documentation run, and this task's registry step
  found them unchanged. No generated file was hand-edited.
- No `git add`, `commit` or `push` was run; no dependency was added; no
  `BASELINE.json` change; no `.env*` or secret was opened.

## 9. Government-access register

`docs/gov-access/REGISTER.md` gained the **MVP-06 checked** note: none found.
The work touches no authority — the checker opens no socket, the workflows reach
only the project's own staging PostgreSQL, and a database connection string is
infrastructure, not an integration. G-02 (shared integration status and
credentials) was checked as the nearest row and deliberately not widened; G-06
(ZATCA) is untouched because no invoice is read or written; G-01/G-03 are not
used. Searched `server/src/gov/`, `server/src/integrations/`, `docs/gov-access/`
and every `staging-*.yml` for a step that would ask an authority or payment
provider: none found.

## 10. Files changed by MVP-06

**New**

- `deploy/staging/CONFIGURATION_CHECKLIST.md` — the operator checklist (§1).
- `tools/staging/staging-config-check.mjs` — the value-blind pre-flight and inventory.
- `tools/staging/staging-config-check.test.mjs` — 18 `node:test` cases.
- `project-control/completion/evidence/MVP-06.md` — this file.

**Edited**

- `.github/workflows/staging-db-setup.yml` — new `Connection string shape (MVP-06)` step; `rolcreatedb`/`rolcreaterole` and `audit_log` grant assertions; evidence summary lines.
- `.github/workflows/staging-uat-tenant.yml` — new `Connection string and UAT password shape (MVP-06)` step before any staging write.
- `.github/workflows/ci.yml` — one step running the new test suite.
- `deploy/staging/README.md` — §3 points at the checklist and its pre-flight.
- `docs/29_OPERATIONS_DEVOPS/ENVIRONMENTS_AND_DEPLOYMENT.md` — the stale "Staging … no configuration of any kind" row corrected, and the checklist added to related documents. **The rest of this document still claims no API deployment or database-migration mechanism exists (§1, §8); see §11.**
- `docs/gov-access/REGISTER.md` — one appended checked note (the file also carries MVP-02's pre-existing uncommitted note).
- `app/src/data/generated/i18n-coverage.ts` — regenerated by the mandated `npm run gates`; not hand-edited (§6.1).
- `project-control/TEST_STATUS.json` — regenerated by the same gate run; its counts rose with other lanes' new test files, not this task's (292 app test files, 281 server specs; §8).

**Not changed:** any route, schema, migration, contract entity, screen, i18n
catalog, dependency, `BASELINE.json`, `.env*`, secret or `DEFECTS.json` status.
DEF-092 stays `open`.

**Commit scope on `mvp-06/staging-config`:** the branch commits the MVP-06
authored paths only — in `ci.yml` and `REGISTER.md` exactly the MVP-06 hunks, in
the shared files nothing else. The two generated files above, and the other
lanes' hunks in those shared files, are left uncommitted for their owners.

## 11. New gaps and next eligible task

- **New, documentation:** `docs/29_OPERATIONS_DEVOPS/ENVIRONMENTS_AND_DEPLOYMENT.md`
  still says in §1 and §8 that no API deployment or database-migration mechanism
  exists, and §5.3 names `HOSTINGER_SERVER_DIR`, which no workflow reads. Only
  the staging row and the related-docs table were corrected here; the rest is a
  documentation-repair task, not this one.
- **New, external:** DEF-091 (Actions registration) is live on the newest evidence
  (2026-10-25 06:19Z, zero jobs) and gates any dispatch; DEF-092's four close
  conditions remain open until the operator acts.
- **Closed in this session, app lane:** the three missing Arabic keys that made
  `app npm run gates` and `app npm test` red at 09:26 were fixed by their own
  lane at 10:34–10:38; the final runs are green (§6.1).
- **New, server lane:** `server npm run typecheck` is red for other lanes' in-flight
  files — the orphaned `tests/obd-live-bridge.test.ts` (MVP-01 §4.3), two errors
  in a mid-edit `scripts/check-rls-coverage.ts`, and three in new tests
  (`job-assignment-response`, `loop-tables-isolation`). None is this task's; the
  OBD decision is still the oldest (§6).
- **New, dependency:** the cross-origin CSP item (labelled "MVP-05" in
  `deploy/staging/README.md` §7, but a different task from the queue's MVP-05)
  is not implemented, so a browser UAT on another origin cannot reach the
  staging API. The label collision is recorded for the orchestrator.
- **New, evidence:** no record anywhere shows a successful MVP-03 run; the
  staging database's actual state is unknown until the first successful
  dispatch.

**Next eligible task:** MVP-06's next step is **human** (owner secrets + owner
review + operator dispatches). Behind it, agent-eligible work that needs neither
staging secrets nor PostgreSQL is the documentation repair above and the CRM
Arabic completion; any task whose acceptance is a staging or UAT pass stays
blocked until DEF-092 and DEF-091 are cleared and the server database is
reachable. Queue order alone is not completion.

## 12. Final report (short form)

| Item | Value |
|---|---|
| Outcome | **needs_human** |
| Release SHA | `6bc9b601ded951e609e62ba8aff4f144e753be7e` (`main`; session start `30d0c1681`) |
| Environment | Windows 11 / PowerShell 5.1 / Node 24.20.0 / npm 11.19.0; shared OneDrive tree |
| Mode | fixture/unit only; **no live staging, provider, government or payment call** |
| New evidence | 18/18 checker tests; 25/25 name inventory; negative DEF-092 shape fails closed with no value in output |
| Not verified | Any staging connectivity, app-role or UAT fact; the two workflow edits unexecuted; server suite refused (no PostgreSQL) |
| Local checks | app `gates` exit 0, `typecheck` exit 0, `test` 5924 passed + 1 expected fail; contract `typecheck`/`test` green (11/11); server `typecheck` red on six other-lane errors, `test` refused (no PostgreSQL), `check-migrations` green at 139 migrations / tip 0138 |
| External action | Owner re-sets 3 secrets and reviews `NEW`; operator dispatches two workflows (blocked on DEF-091); DEF-091 Support ticket; cross-origin CSP decision; OBD and CRM decisions |
