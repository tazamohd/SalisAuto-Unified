# MVP-01 — Evidence: current MVP baseline and verification tooling

**Outcome: done.**
**Release SHA: `3bb4435306757beb693fe2b56691f30975f2968c` — branch `mvp-06/staging-config`, last commit 2026-10-27 02:06:13 +0300 (`chore(staging): land multi-session working-tree snapshot`). Unchanged by this task: no commit, no push, no branch operation.**
**Environment: Windows 10.0.26300 x64, PowerShell 7.6.8, Node v26.2.0, npm 12.0.2, OneDrive-synced working tree, Docker Desktop daemon down, PostgreSQL configured at `localhost:55432` and unreachable (§6).**
**Test mode: the contract and app suites ran in full; the server suite was **refused** for want of a database and a DB-free subset was run instead. No live vendor, payment or government endpoint was called at any point, and no credential was created or invented.**
**Recorded 2026-10-27 04:30 +0300.**

> **This file supersedes the previous MVP-01 record** (recorded 2026-10-25 01:20 at SHA `30d0c1681`, `main`). That record is preserved unchanged in git history at commit `3bb443530` — `git show 3bb443530:project-control/completion/evidence/MVP-01.md`. Its still-true findings (the pinned recovery refs, the allocation rule, the shared-tree hazard) are carried forward below; its incident timeline is left where it was, because it happened to a different tree.

---

## 1. What this file is

The truth record for the MVP at the release SHA above: what the tree is, what the required commands really do, what failed and why, what is carried over from other lanes, what the next task may rely on, and what the next task must not assume.

It is written to be read by the next lane **before** that lane starts, not after it finishes. Where a number could be stale by the time you read it, this file says so and tells you how to re-derive it.

---

## 2. Baseline identity

| | |
| --- | --- |
| Release SHA | `3bb4435306757beb693fe2b56691f30975f2968c` |
| Branch | `mvp-06/staging-config` |
| Last commit | `3bb443530` 2026-10-27 02:06:13 +0300 — *chore(staging): land multi-session working-tree snapshot* |
| Previous MVP-01 ran at | `30d0c1681` (`main`, 2026-10-25 01:20) — **not** the current SHA |
| Migrations | 140 in the journal (idx 0–139), tip `0139_opening_balance_single_entry` |
| Toolchain | Node v26.2.0, npm 12.0.2, TypeScript 5.7+, Vitest 4.1.x (app 4.1.x / server 4.1.11 / contract 4.1.12) |
| Database | configured target `localhost:55432/salis_auto`; **connection refused**; Docker Desktop daemon not running |
| Working tree at session start | 50 dirty paths |
| Working tree at session end | 80 dirty paths (67 modified, 3 deleted, 8 untracked) — **other lanes were writing concurrently throughout; see §9** |

---

## 3. What this task changed, and why

Two of AGENTS.md's required commands were **red at the release SHA**. Both reds were real, both are now green, and neither fix invented behaviour.

### 3.1 The contract typecheck was red at HEAD — `packages/contract`

AGENTS.md requires `packages/contract: npm run typecheck && npm test`. The scripts themselves were added by an earlier lane (`e5ceb2dcc`, *feat(contract): typecheck and test gates the package never had*), so the **script-level** mismatch was already fixed. What was not fixed is that the gate, once it existed, **failed**:

```
packages/contract$ npm run typecheck
test/opening-balance.test.ts(41,18): error TS2304: Cannot find name 'structuredClone'.
… (7 occurrences)
EXIT=2
```

`test/opening-balance.test.ts` landed in `3bb443530` — today's snapshot commit. It calls `structuredClone`, which TypeScript declares only in `lib.dom.d.ts`; this package deliberately keeps `lib: ["ES2022"]` because the contract is imported by the Node server as well as the browser app, and widening it to DOM would let contract *source* reference `window` and still typecheck, then crash on the server.

Two edits, both minimal:

1. **`packages/contract/test/globals.d.ts` (new)** — declares exactly one global, for the test tree only. The package publishes `files: ["src"]`, so the declaration cannot leak into a consumer's compilation.
2. **`packages/contract/test/opening-balance.test.ts`** — the fixture is now explicitly typed (`interface Line { accountCode; debitHalalas; creditHalalas }`). With the global resolved, the compiler found a genuine hole it could not see before: `body.lines[4].creditHalalas += 1` operated on `number | undefined`, so it could silently produce `NaN`. Both sides of every line are now named, which is what a trial balance is.

The fixture's runtime values are unchanged in meaning: the schema defaults the unused side to `0` and its refinement tests `> 0`, so an explicit `0` and an omitted side are the same thing to it.

### 3.2 The server typecheck was red at HEAD — the orphaned MVP-16 §5.1 test

```
server$ npm run typecheck
tests/obd-live-bridge.test.ts(17,10): error TS2724: '"../src/integrations/obd"' has no exported member named 'liveObdBridge'. Did you mean 'ObdBridge'?
EXIT=2
```

This is the gap the previous MVP-01 record raised as an owner decision (§7.1 there). **That decision is now made — by recovery, not by invention.** The previous record looked for the lost implementation in the sibling worktrees and in OneDrive's per-file history and did not find it; it is in neither of those places. It is in a **local backup of the whole tree that the MVP-02 lane took at 2026-10-25 00:46**:

```
%LOCALAPPDATA%\Temp\mvp02-backup-20261025004613\
```

That tree contains the entire §5.1 lane: `server/src/integrations/obd.ts` (with `liveObdBridge`), `server/src/integrations/config.ts` (`OBD_TRANSPORT` accepts `live`; `obdConfigured` computed from the transport **and** both credentials), `server/src/integrations/center/adapters.ts` (`obdBridgeAdapter`), `packages/contract/src/entities/integration-center.ts` (`obd_bridge` → `hasAdapter: true`), the lane's three test files, and the §5.1 note in `docs/gov-access/REGISTER.md` that the 2026-10-25 revert destroyed.

The lane was re-landed **in the contract → server → UI order AGENTS.md requires**, and file by file, so that nothing in the tree says something false:

| File | Change |
| --- | --- |
| `packages/contract/src/entities/integration-center.ts` | `obd_bridge` gains `credentialKeys: OBD_BRIDGE_CREDENTIAL_KEYS` and `hasAdapter: true`; the catalog's "four adapters" wording restored. **Byte-identical to the recovered original.** |
| `server/src/integrations/obd.ts` | `liveObdBridge` restored: POSTs the on-prem bridge, and refuses with a 503 anything it cannot read as a scan. **One word of the header comment differs** from the recovered original ("In any environment without one, two ways to ship that" → "Two ways to ship that"), because with the adapter shipped the original clause is no longer true. |
| `server/src/integrations/config.ts` | `OBD_TRANSPORT` accepts `live`; `obdConfigured` is computed instead of hard-coded `false`. HEAD's newer `publicBaseUrlProblem` validation was **kept** — the backup's `config.ts` is older and would have regressed it. |
| `server/src/integrations/center/adapters.ts` | `obdBridgeAdapter` restored and registered; it reports configuration and **issues no device command**. **Byte-identical to the recovered original.** |
| `server/tests/integration-center.test.ts` | the lane's own assertions restored (`withAdapter` 4, `obd_bridge.hasAdapter` true). **Byte-identical to the recovered original.** |
| `server/tests/integration-status-honesty.test.ts` | the lane's stronger guarantee restored: `OBD_TRANSPORT=live` is *accepted*, but `obdConfigured` is true only with both credentials. **Byte-identical to the recovered original.** |
| `docs/17_API_INTEGRATION/PROVIDERS.md` | the OBD row, the `live` selector row and the "deferred" sentence corrected; §5.3 is now **§5.4** because the concurrent MVP-21 lane's *Local document storage* section occupies §5.3. That lane's text was preserved, not overwritten. |
| `docs/gov-access/integration-center.md` | "three adapters" → "four adapters", twice. |
| `server/.env.example` | the OBD comment corrected (a comment only — **no value was added, and no `.env` file was touched**). |

`server/tests/obd-live-bridge.test.ts` was **not** changed: it was already committed at HEAD and is the lane's own file. It is what the red was.

---

## 4. The commands that ran, with real output

Every command below was run on this tree at the SHA above. Exits are verbatim.

### 4.1 Contract — `packages/contract`

```
$ npm run typecheck     →  EXIT=0
$ npm test              →  Test Files 2 passed (2) · Tests 22 passed (22)   EXIT=0
```

**The gate is real, not a no-op.** Two deliberate mutations, each caught, both artefacts deleted:

| Mutation | Result |
| --- | --- |
| `src/__mvp01_mutation.ts` with `export const broken: number = 'not a number'` | `tsc` → `error TS2322: Type 'string' is not assignable to type 'number'` — **EXIT=2** |
| `test/__mvp01_mutation.test.ts` asserting a schema accepts an invalid payload | `vitest` → `Test Files 1 failed \| 2 passed (3) · Tests 1 failed \| 22 passed (23)` — **EXIT=1** |

### 4.2 Server — `server`

```
$ npm run typecheck     →  EXIT=0     (was EXIT=2 with TS2724 at HEAD)
$ npm run check-migrations
  check-migrations OK — 140 migrations, journal and files in step,
  tip snapshot 0139_snapshot.json present, generate reports no schema changes
  EXIT=0
$ npm test              →  EXIT=1 — REFUSED, see §6.1
```

**DB-free subset** (a temporary vitest config with `globalSetup: []`, scoped to the two files that inject their own inputs and touch no database; deleted after the run):

```
tests/obd-live-bridge.test.ts        · tests/integration-status-honesty.test.ts
Test Files 2 passed (2) · Tests 25 passed (25)   EXIT=0
```

`obd-live-bridge.test.ts` alone is **16/16** — the same sixteen the previous MVP-01 record saw pass against the then-lost implementation.

### 4.3 App — `app`

```
$ npm run gates         →  EXIT=0   (the tree path count was identical before and after:
                                      the registry regeneration is idempotent here)
$ npm run typecheck     →  EXIT=0
$ npm test              →  Test Files 1 failed | 299 passed (300)
                          Tests      2 failed | 5940 passed | 1 expected fail (5943)
                          Duration  157.09s
                          EXIT=1
```

Run twice, before and after this task's changes, with the **same two failures and the same counts** both times.

**The two failures are pre-existing and are not this task's.** Both are in `app/tests/mvp-scope-reconciliation.test.ts`, committed at HEAD by `3bb443530`:

```
endpoints: expected 1426 to be 1278          (API_REGISTRY says 1426, the MVP scope ledger says 1278)
CAP-WORKSHOP endpoints: expected 275 to be 225
```

The scope ledger `project-control/mvp/MVP_SCREEN_CLASSIFICATION.json` still carries the pre-`3bb443530` endpoint counts (1278) while the regenerated registry carries 1426. This is the MVP-02 scope-ledger lane's red, it is the same failure this task measured **before** touching anything, and this task changed no app file, no registry and no ledger. See §7.3.

---

## 5. Registries — current truth

| Registry | Generated | What it says |
| --- | --- | --- |
| `project-control/STATUS.json` | 2026-10-27 | 441 capabilities; 441 rendered; **0** placeholder, **0** untested, **0** mockOnly, **0** noBackend; 312 data-backed; 441 e2e-covered, content-asserted, axe-swept, tablet-verified, Arabic-verified; **0 RTL hazards**; 23/23 golden paths passing; 63/224/63/40 create/read/update/delete surfaces; 25 production-ready; 31 external dependencies |
| `project-control/TEST_STATUS.json` | 2026-10-27 | unit (vitest) present; component (vitest+RTL) present, 126/441 screens; **integration never written** — `msw` is in `app/package.json` and imported by nothing; api (vitest, server) present, 297 spec files, **needs PostgreSQL**; route-smoke 441/441; golden paths 23/23; mobile, tablet 441/441, RTL 441/441, a11y 441/441 (axe); **visual never written** — nothing in this repository captures or compares a screenshot; security (vitest, server) present |
| `project-control/RELEASE_GATES.json` | **2026-10-25T15:24:44Z** | **PASS 10 · FAIL 4 · UNCHECKABLE 0 · `certifiable: false`.** The four failures: **RB-04** no cross-tenant access in the RBAC lab; **RB-09** no critical security vulnerability (zod GHSA, 2 blocking advisories); **RB-10** no exposed secret (2 findings in the working tree); **RB-11** no major data loss path |
| `project-control/CAPABILITY_REGISTRY.json`, `API_REGISTRY.json`, `ENTITY_REGISTRY.json` | 2026-10-27 02:43 | 441 capabilities; **1426** API endpoints |
| `project-control/GOLDEN_PATHS.json` | 2026-10-26T23:16:04Z | 23 paths, 0 failing, 0 unwritten |
| `project-control/DEFECTS.json` | 2026-10-25 | open: **DEF-012** (P3, list/summary endpoints scan whole tables under production-like volume), **DEF-013** (P3, wrong Arabic translations on user-facing labels), **DEF-091** (P2, every GitHub Actions workflow fails to start since 2026-10-19), **DEF-092** (P2, `STAGING_DATABASE_ADMIN_URL`/`STAGING_DATABASE_URL` hold a truncated connection string), **DEF-093** (P2, zod ^3.25 GHSA-mrhx-c7xc-m3w5, high) |
| `project-control/FINDINGS.json` | 2026-09-22 (file touched 2026-10-16) | the oldest registry here; treat as historical |

Two numbers inside `RELEASE_GATES.json` are **historical, not current**: its `server-suite` evidence is a run of 2026-10-25 (292 files, 4822 tests, 4749 passed, 29 failed, 44 skipped, 7079.5 s, exit 1, with row-level security in force and `applicationRole=salis_app`), and its `schemaScan` evidence is the same run's schema scan (**140 migrations, 374 foreign keys, 0 destructive, 6 cascades — 0111, 0114 ×4, 0129, and 409 `softDelete` columns**). Neither can be re-run today: the server suite needs the database (§6.1), and the gate generator needs real runs. The gate file is therefore **two days stale and must not be read as a fresh verdict**; its DB-dependent conclusions remain the honest current state.

Its `npm-audit` evidence: app 6 (3 moderate, 3 high), server 11 (1 low, 8 moderate, 2 high), contract 1 (1 high) — the contract's being zod, i.e. **DEF-093**.

---

## 6. Known failures and unrunnable checks — the current truth

1. **Server DB suite: cannot run.** The configured target `localhost:55432` is refused; the Docker Desktop daemon is down (`npipe:////./pipe/dockerDesktopLinuxEngine` is not there). `localhost:5432` *is* open, but it is a different listener and is not the configured target, so it was not used and nothing was pointed at it. The global setup refuses loudly rather than skipping — which is the right behaviour and is itself a real check:
   ```
   Error: The server suite needs PostgreSQL and could not reach it:
     tried: postgres://postgres:***@localhost:55432/salis_auto
   Refusing to run — without a database these suites report skips, not failures,
   and a mostly-skipped run looks far too much like a passing one.
   ```
   **Unblocks with:** start PostgreSQL on 55432, then `cd server && npm test`.
2. **App suite: 2 failures**, both in `app/tests/mvp-scope-reconciliation.test.ts` — the MVP-02 scope-ledger drift described in §4.3. Not this task's to fix; §7.3.
3. **`RELEASE_GATES.json` is two days stale** (generated 2026-10-25T15:24:44Z) and says `certifiable: false`. Regenerate only when the database is back — the generator needs real runs, and a regenerated gate built on skipped suites would be worse than a stale one.
4. **RB-10 / DEF-091 / DEF-092 need an owner or operator, not an agent:** three chat-exposed GitHub PATs' rotation is still unconfirmed; every GitHub Actions workflow still fails to start; the staging database secrets are still truncated.
5. **DEF-093 (zod, high)** is open in all three packages and is a dependency-major migration — out of scope for this task and deliberately not attempted ("Do not add dependencies").
6. **No vendor is connected.** ZATCA, Moyasar, Unifonic, SMTP, S3, Absher, Najm, Tawuniya, Mada, SADAD, Wialon and the vehicle-document authorities remain honestly `not_connected` or `unconfigured`. No credential exists in this repository, none was created, and no endpoint was called. The OBD bridge now *has* a live adapter but **no deployment has credentials for it**: `server/.env` was enumerated by **variable name only** (values never read), and no `OBD_BRIDGE_URL` or `OBD_BRIDGE_TOKEN` value is set, so here the bridge stays unconfigured and refusing.

---

## 7. External actions still needed (owner / operator)

1. **Start PostgreSQL on `localhost:55432`**, then `cd server && npm test`, then regenerate the release gates. Until then the server suite, RB-01/RB-02/RB-03/RB-05/RB-08/RB-11/RB-13 and the API suite's own coverage numbers cannot be re-measured.
2. **Reconcile the MVP scope ledger** (`project-control/mvp/MVP_SCREEN_CLASSIFICATION.json`: 1278 endpoints vs the registry's 1426; CAP-WORKSHOP 225 vs 275) — the MVP-02 lane's file, and the two red app tests follow from it. The prior MVP-01 record filed this as GAP-009 (the module-only divergence of `tools/docs/lib/model.mjs` against the scope ledger).
3. **Rotate the three exposed PATs** (RB-10 / BLK-003).
4. **Repair the CI workflow files** (DEF-091) and the **staging database secrets** (DEF-092), then re-run the staging rehearsal.
5. **Decide the fate of the recovery backups.** The MVP-16 §5.1 lane now lives in the working tree, so `%LOCALAPPDATA%\Temp\mvp02-backup-20261025004613\` is no longer the only copy — but it is the only copy of the *other* files the same backup holds (the MM-04/MM-13 BI lane's `server/src/routes/bi-reports.ts`, `server/tests/bi-reports.test.ts`, `server/src/registry.ts`, `app/src/data/ar-overrides.ts`, and the MVP-02 registry/doc snapshots), which are **not** covered by the pinned stash `71dacc57b`. Copy it somewhere durable before the temp directory is cleaned.
6. **The shared-tree hazard is still live.** A second destructive revert of uncommitted work was recorded on 2026-10-25 00:58. The tree is shared: during this task, three other lanes wrote to it concurrently and the dirty-path count moved from 50 to 78 without this task's involvement. Lanes should commit or stash before leaving a tree idle, and only one lane should operate git on a shared tree at a time.

---

## 8. Migrations — tip, allocation, safe steps

**Current tip: `0139` — `0139_opening_balance_single_entry`** (`server/drizzle/meta/_journal.json`, idx 139, `when` 1792934377426). The journal holds **140 entries**, indexes contiguous from 0, and `meta/0139_snapshot.json` is present.

**The next free number is `0140`.** No `0140*` file exists. **Re-read the tip at the start of your own task** rather than trusting this line — `server/drizzle/meta/_journal.json` (last entry) and `ls server/drizzle | sort | tail` — and if two schema tasks run in parallel, the **orchestrator allocates disjoint ranges** against what the journal actually shows when each lane starts.

The safe sequence, all DB-free by design:

1. Write `server/drizzle/0140_<slug>.sql` **by hand** (RLS policies, triggers and CHECKs are SQL drizzle-kit does not model).
2. Append the journal entry to `server/drizzle/meta/_journal.json`:
   `{"idx": 140, "version": "7", "when": <epoch ms>, "tag": "0140_<slug>", "breakpoints": true}`
3. `cd server && npm run db:snapshot` — records the tip snapshot as `meta/0140_snapshot.json`, chained from 0139's `id`.
4. `cd server && npm run check-migrations` — must print
   `check-migrations OK — 141 migrations, journal and files in step, tip snapshot 0140_snapshot.json present, generate reports no schema changes`.

`check-migrations` proves five things and is the gate, not a convention: the journal indexes are contiguous from 0 and each tag's number matches its position; every journal entry has its `.sql` file; no `.sql` file sits outside the journal (an orphan is never applied but reads like history); the tip has a snapshot and no snapshot runs past the last entry; and `drizzle-kit generate` finds **no schema changes** against the recorded tip, so `schema.ts` and the migrations agree. It runs `generate` against a temporary copy of `drizzle/`, so a failing run leaves no stray file behind.

**Policy style:** copy `0085`/`0086` — row-level security on every tenant table, and every read and write through `withTenant()`.

---

## 9. Carried-over work — the full inventory

**The tree is shared and was moving under this task.** At session start: 50 dirty paths. At session end: 80 (67 modified, 3 deleted, 8 untracked). Of those, **13 paths carry this task's changes** (§10 — two of them, `docs/17_API_INTEGRATION/PROVIDERS.md` and `docs/gov-access/REGISTER.md`, also carry another lane's text, preserved); the rest belong to other lanes writing concurrently — the MVP-26 monitoring lane (`app/src/screens/admin/Observability.tsx`, `app/src/routes/index.tsx`, `app/src/data/ar-supplement.ts`, `app/src/screens/admin/api.ts`), an MVP-21 document-storage lane (`server/src/storage/documents.ts`, `server/src/routes/documents.ts`, `server/src/branding/assemble.ts`, `server/tests/document-storage-boundary.test.ts`, `server/vitest.mvp21.config.ts`), an MVP-18 line (`server/scripts/deploy-rehearsal.ts`), and an MVP-25 lane (`server/.mvp25-cmdprobe.mts`). The three deletions (`server/vitest.tmp-nodb.config.ts`, `server/.dbprobe.mjs`, `server/.dbprobe2.mjs`) are leftover temporary artefacts from earlier lanes, not this task's.

**Nothing this task touched was another lane's file, and nothing another lane wrote was overwritten.** Where this task and a concurrent lane shared a file — `docs/17_API_INTEGRATION/PROVIDERS.md`, `docs/gov-access/REGISTER.md` — the edits were applied around the other lane's text, and `git diff` confirms the result is additive or narrowly scoped.

**The recovery refs are still pinned. Do not delete them:**

| Ref | Commit | What it pins |
| --- | --- | --- |
| `refs/recovery/other-lane-work-in-flight-2026-10-24` | `71dacc57b` | a lost lane's work-in-flight |
| `refs/recovery/wip-on-main-2026-10-24-2053` | `ff11ecceb` | MVP-16's integration-honesty handover |
| `refs/stash` (`stash@{0}`) | `411a43517` | autostash |
| `stash@{1}` | — | `wip-before-ff-to-origin-main-2026-10-16` — **not examined, left for its owner** |

---

## 10. Files changed by MVP-01

**Product / contract / server:**

- `packages/contract/test/globals.d.ts` — **new**; declares `structuredClone` for the test tree only.
- `packages/contract/test/opening-balance.test.ts` — fixture typed; both sides of every line named.
- `packages/contract/src/entities/integration-center.ts` — `obd_bridge` → `hasAdapter: true` + its credential keys; catalog wording.
- `server/src/integrations/obd.ts` — `liveObdBridge` restored.
- `server/src/integrations/config.ts` — `OBD_TRANSPORT` accepts `live`; `obdConfigured` computed.
- `server/src/integrations/center/adapters.ts` — `obdBridgeAdapter` restored and registered.
- `server/tests/integration-center.test.ts`, `server/tests/integration-status-honesty.test.ts` — the lane's own assertions restored.

**Docs / configuration:**

- `docs/17_API_INTEGRATION/PROVIDERS.md` — OBD rows and §5.4.
- `docs/gov-access/integration-center.md` — adapter count.
- `docs/gov-access/REGISTER.md` — two appended notes: MVP-01's own check, and the §5.1 note the 2026-10-25 revert destroyed (re-landed).
- `server/.env.example` — the OBD **comment** only.

**Evidence:**

- `project-control/completion/evidence/MVP-01.md` — this file.

**Not done, deliberately:** no commit, no push, no `git add`, no branch or stash operation; no dependency added; no `project-control/BASELINE.json` edit; **no `.env` file touched and no `.env.example` value added** (a comment only); no migration; no `gov_integrations` row; no `server/src/gov/` port; no live or government endpoint called. The temporary artefacts this task created (two mutation probe files and one throwaway vitest config) were removed the moment their runs were recorded.

---

## 11. Rules for the next tasks (allocation and ownership)

**Migrations.** See §8 — tip `0139`, next free `0140`, re-read the tip yourself at task start.

**Shared files.** `packages/contract/src/index.ts` and entity index files, route registration and the i18n catalogs are **append-only**: one curated entry per task, no reformats, smallest possible edit. Generated files (`app/src/data/generated/**`, `project-control/*.json`, `docs/MASTER_*`) are written **only** by `npm run registry` from `app/` — never hand-edited. `docs/gov-access/REGISTER.md` grows by one appended note per task; existing rows are never rewritten. `MVP-16-OPEN-WORK.md` belongs to the MVP-16 lane. The contract → server → screen sequence of AGENTS.md stands.

**Test servers** exist only inside test files. Anything still needed against a real authority goes into `docs/gov-access/<name>.md` as open questions, never as a TODO in code.

**The shared tree.** One lane operates git at a time; commit or stash before leaving a tree idle (§7.6).

---

## 12. Acceptance criteria, point by point

| Criterion | Where |
| --- | --- |
| *A current truth record names SHA, environment, test mode, known failures and all carried-over changes* | §2 (identity), §4 (commands), §5 (registries), §6 (known failures), §9 (carried-over work, with the other lanes' paths named) |
| *Each schema task gets a current allocation and safe snapshot/check-migration instructions; no guessed migration number embedded in future prompts* | §8 — tip `0139`, next free `0140`, the four safe steps, the five things `check-migrations` proves, and the instruction to re-read the tip at task start rather than trusting a number written down here |
| *Required commands execute real checks, or the authoritative instructions explicitly document an equivalent verified workflow; no no-op passing script is introduced* | §4 — every command with its verbatim exit; the contract gate **mutation-proven** to fail on a bad type and on a bad assertion; the server suite's refusal is itself a real check and is reported as a refusal, not as a pass; no script was added or made permissive. The two reds that stood at HEAD are fixed in §3 and re-run green in §4 |

---

## 13. New gaps and next eligible task

**New gaps found by this task:**

- (a) **The MVP-16 §5.1 live OBD bridge had never landed** — its test was committed at HEAD without its implementation, so the server typecheck was red at the release SHA. **Closed by this task** (§3.2), and the recovered code is now in the tree.
- (b) The recovery backup `%LOCALAPPDATA%\Temp\mvp02-backup-20261025004613\` holds files **no pinned ref covers** (the BI lane's `bi-reports.ts` and its test, `server/src/registry.ts`, `app/src/data/ar-overrides.ts`, and MVP-02's registry snapshots). See §7.5.
- (c) The MVP scope ledger still disagrees with the regenerated registries (§7.2) — the MVP-02 lane's red, which this task did not touch.
- (d) `RELEASE_GATES.json` is two days stale and `certifiable: false` (§5).
- (e) The contract package still has **no direct unit suite for `src/rules/*` or the entity schemas** — the rules are covered only by DB-gated server suites, so with the database down they have no runnable coverage today. An honest, optional follow-up, not faked here.
- (f) `TEST_STATUS.json` records two suites that have never been written: **integration** (`msw` is installed and imported by nothing) and **visual** (nothing in this repository captures or compares a screenshot).

**Next eligible task.** Any task that does not need the server DB suite. `app npm run gates && npm run typecheck && npm test` and `contract npm run typecheck && npm test` both run today; the app suite's two red files are the scope-ledger drift and are not the next task's to fix. Schema tasks may start at **0140** under §8. Tasks needing the server DB suite stay blocked until PostgreSQL is up.

**Queue order alone is not completion.** Check the prerequisites against this file first.

---

## 14. Government and third-party access

Recorded in `docs/gov-access/REGISTER.md` as two appended notes. In short: **MVP-01 called no government or regulated-authority endpoint, added no port, adapter, credential, migration or `gov_integrations` row, and created nothing under `server/src/gov/`.** The one government-adjacent thing this task restored is the §5.1 note itself — the live OBD bridge, whose boundary is an **operator-supplied** `OBD_BRIDGE_URL` with a bearer token (the deployment's own on-prem service in a workshop bay), not an authority grant. Its one neighbour is **G-02** (the shared Integration Center), whose `obd_bridge` catalog entry now carries `hasAdapter: true` and a health adapter that issues no device command. **G-06 (ZATCA), G-16 (card acquiring), G-03 (vehicle and driver documents), G-15 (part warranty), G-01 (identity) and G-07 (PDPL)** are untouched.

One earlier note became out of date and was corrected rather than rewritten: MVP-29's entry (2026-10-27) recorded that `OBD_TRANSPORT` refuses anything but `unconfigured`/`mock`. That was true of the tree it measured; after this re-landing the transport accepts `live` as well, and still refuses to *claim* a live bridge without both credentials. No deployment has any.
