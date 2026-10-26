# MVP-01 — Evidence: current MVP baseline and verification tooling

**Outcome: done — with one incident that needs a human decision (§4).**
**Release SHA: `30d0c16815fbb388503e770e191d52c9df6e89a6` (`main`, unchanged for the whole session; last commit 2026-10-24 21:00:53 +0300).**
**Environment: Windows 10.0.26300, Git Bash, Node v26.2.0, npm 12.0.2, OneDrive-synced working tree, Docker Desktop fails to start, PostgreSQL on :55432 refused / :5432 open but wrong credentials (§6).**
**Test mode: unit/fixture only. No live vendor or government endpoint was called at any point; every server DB-backed suite is refused, not skipped.**
**Recorded 2026-10-25 01:20 +0300.**

---

## 1. What this file is

The current truth record for the MVP queue: what the release is, what the
working tree holds, which commands really run and which cannot, what happened
to the carried-over work during this session, the migration allocation rule
for schema tasks, and the ownership rule for shared files. MVP-01 changed no
product code. Its deliverables are this file, one note appended to
`docs/gov-access/REGISTER.md`, and two `refs/recovery/*` refs that protect
otherwise-dangling git objects holding other lanes' work (§4.4).

## 2. Baseline identity

| Item | Value |
|---|---|
| HEAD | `30d0c16815fbb388503e770e191d52c9df6e89a6` on `main` |
| Last commit | `fix(app): guard the generated nav and spec files against curated loss` (2026-10-24 21:00:53 +0300) |
| Migration tip | `0136_customer_part_warranties` (journal idx 136; `check-migrations` reports 137 migrations, files and journal in step, tip snapshot `0136_snapshot.json` present, `generate` reports no schema changes) |
| Registries | `project-control/STATUS.json` 441/441 rendered, 0 placeholder, 0 untested; `TEST_STATUS.json` unit 6/441 direct-screen, component 126/441, integration (MSW) genuinely 0, visual genuinely 0; `RELEASE_GATES.json` says all 14 RB gates PASS but was generated **2026-10-13** — it predates the DB outage and is stale for anything DB-dependent (§6) |
| Root workspace | AGENTS.md says there is none, but a root `package.json` and `vitest.config.ts` (projects: app, server) exist. Run commands inside each package anyway; `packages/contract` has its own config precisely because the root one misfires there |
| Nested AGENTS.md | none exist (checked app/, server/, packages/, project/, docs/) |
| Master refs C001/C008/C014 | not found anywhere in-repo (searched `project-control/**`, `docs/**`); they are orchestrator-external references and are recorded here only with that caveat |

## 3. Required commands — what they really do, and today's results

Two snapshots matter because the tree changed mid-session (§4). All exit codes
verbatim.

### 3.1 Before the incident (tree = HEAD + 24 dirty files + 2 untracked, §5)

| Package | Command | Result |
|---|---|---|
| packages/contract | `npm run typecheck` | exit 0 |
| packages/contract | `npm test` | exit 0 — `test/envelope.test.ts`, **11 tests passed** (list-query coercion/caps, paged-shape refusal, error-code taxonomy, enum↔HTTP-status drift guard) |
| packages/contract | mutation check | a temporary type error written into `src/` was reported by `tsc` (TS2307, TS6133) — the typecheck is real, not a no-op; the temp file was deleted |
| server | `npm run typecheck` | exit 0 |
| server | `npm test` | **refused by global-setup**, exit 1: `The server suite needs PostgreSQL and could not reach it: tried: postgres://postgres:***@localhost:55432/salis_auto … Refusing to run — without a database these suites report skips, not failures` |
| server | unit-only subset via a temporary config with `globalSetup: []` (config deleted after) | `integration-status-honesty.test.ts` **9/9** and the then-untracked `obd-live-bridge.test.ts` **16/16** passed — 25/25 |
| server | `npm run check-migrations` | exit 0 (see §2) |
| app | `npm run gates` | exit 0 — registry, expand-assertions, no-fake, tokens, ux-ratchet, i18n (6542/6542), a11y (0 over baseline), headers (4 configs in sync), permissions, icons, native, store all OK |
| app | `npm run typecheck` | exit 0 |
| app | `npm test` | exit 0 — 298 files, **5910 passed + 1 expected fail** |

### 3.2 After the incident (tree = HEAD + untracked in-flight files)

| Package | Command | Result |
|---|---|---|
| packages/contract | `npm run typecheck` / `npm test` | exit 0 / exit 0 — 11/11 (the envelope suite does not read the reverted entity) |
| server | `npm run typecheck` | **exit 2, one error**: `tests/obd-live-bridge.test.ts(17,10): TS2724: '"../src/integrations/obd"' has no exported member named 'liveObdBridge'` — the orphaned surviving test of the lost §5.1 work (§4.3). HEAD's own sources typecheck clean |
| server | unit-only subset (same temporary-config method) | `integration-status-honesty.test.ts` (HEAD version) **9/9**; `obd-live-bridge.test.ts` **fails at import** (implementation gone) |
| app | `npm run typecheck` | exit 0 |
| app | `npm test` | exit 1 — 299 files, **5922 passed + 1 expected fail + 1 failed**. The one failure is `tests/mvp-scope-reconciliation.test.ts > keeps the module-only registry divergence to the six corrected capabilities` — an **untracked, in-flight file of a concurrently-writing lane** (§5.2), racing with that same lane's rewrite of `tools/docs/lib/model.mjs` and the registries; it passed standalone (13/13) minutes earlier. HEAD's own 298 files all pass |

### 3.3 Contract commands — the item-3 resolution

The AGENTS.md requirement (`packages/contract: npm run typecheck && npm test`)
is satisfied by real tooling that already existed when this task started; the
historical mismatch (no `test` script / runner misfire) has been fixed by an
earlier lane and **MVP-01 verified it rather than rebuilt it**:

- `typecheck`: `tsc --noEmit` over `src/` and `test/`; mutation-verified above.
- `test`: `vitest run` against the package's own `vitest.config.ts`, whose
  comment records why it must exist (the root config's `projects` list
  resolves relative to the invoking directory and explodes here). The single
  suite is behavioural, pins coercion/refusals, and contains a drift guard
  (`errorCode` enum vs `HTTP_STATUS_FOR_CODE` keys must name the same set).
- **No no-op or empty passing script was introduced by this task.** The
  remaining honest gap: the 20 `src/rules/*` modules and the entity schemas
  have no direct unit suite — they are exercised by server/app tests and the
  compiler. Writing those suites is a real (optional) follow-up, not faked here.

## 4. Incident: the working tree was externally reverted mid-session

### 4.1 Timeline (local, +03:00)

- **00:37** — session start. `git status`: **24 modified + 2 untracked** paths (§5.1). HEAD `30d0c1681`.
- **00:50–00:57** — my required `app: npm run gates` run regenerated the registry/doc artefacts (a transient 136-file diff that settled back to the same 24 + 2 — the regeneration is idempotent against the then-dirty sources).
- **00:58–00:59** — between two `git status` calls seconds apart, **all 24 tracked modifications vanished**. No new commit, no new HEAD reflog entry (last entry is 2026-10-24 21:00:53), no new stash. This session ran no git write command at all — only status/diff/log/show/fsck plus the two `update-ref` calls of §4.4 made *afterwards*. A `git restore`/`checkout -- .` or an OneDrive sync from another writer both fit; nothing in this session caused it.
- **01:06 onward** — a **concurrent lane is actively writing** to this same tree right now: new untracked `app/tests/mvp-scope-reconciliation.test.ts`, new `project-control/mvp/` artefacts (journey manifest, screen classification, builders), and a full docs/registry regeneration (162 modified paths at 01:15).

This is the second occurrence of this loss mode: MVP-16-OPEN-WORK.md §1 records the 2026-10-14 `git reset`/`git checkout` loss of the same kind of work.

### 4.2 What was in the 24 files, and where each one's content now lives

Thirteen of the 24 (the MM-04 fuel-log / MM-13 BI lane) are recoverable from a
**dangling stash commit** `71dacc57b0218cd969058cb6176b9babf5a5c81f` —
"On main: other-lane-work-in-flight-2026-10-24", taken 2026-10-24 21:00:41 +03:
`app/src/data/ar-overrides.ts`, `app/src/data/generated/i18n-coverage.ts`,
`app/src/data/generated/master-registry.ts`, `docs/MASTER_SCOPE_REGISTRY.md`,
`docs/SALIS_AUTO_MASTER_MATRIX.md`, `docs/gov-access/REGISTER.md` (+10 lines),
`project-control/MASTER_REGISTRY.json`, `STATUS.json`, `TEST_STATUS.json`,
`tracker/tracker-data.json`, `server/src/registry.ts`,
`server/src/routes/bi-reports.ts`, `server/tests/bi-reports.test.ts`.
**Caveat: that snapshot is from the previous evening and may be stale against
this morning's 00:37 state.** Restore is `git checkout 71dacc57b -- <paths>`
— for the orchestrator, not for an agent, and only after deciding whether the
owning lane has moved on.

Eleven files are in **no git object** (never staged; `git fsck` over every
dangling blob and commit finds no copy, and the sibling worktrees under
`.claude/worktrees`/`.fleet-worktrees` do not hold them either). This is the
**MVP-16 §5.1 OBD live-bridge lane**: `server/src/integrations/obd.ts`,
`server/src/integrations/config.ts`,
`server/src/integrations/center/adapters.ts`,
`packages/contract/src/entities/integration-center.ts`,
`server/.env.example` (names only), `server/tests/integration-center.test.ts`,
`server/tests/integration-status-honesty.test.ts`,
`docs/17_API_INTEGRATION/PROVIDERS.md`, `docs/gov-access/integration-center.md`,
and `MVP-16-OPEN-WORK.md`'s §4/§5 status updates (the file reverted to the
committed version, which still says §5.1 is "designed, never written").

### 4.3 What survives of the lost lane (do not delete)

- `server/tests/obd-live-bridge.test.ts` — untracked, still on disk. It is the
  §5.1 contract: 16 tests pinning the never-fabricate property (503 on
  unreachable bridge, error status, non-JSON body, missing `dtcs`, DTC with no
  code, missing `readAt`; `mock: true` reserved for the mock transport). It
  **passed 16/16 against the lost implementation** at 00:49. It is now the
  only surviving §5.1 artefact besides the committed design text.
- The §5.1 **design** is committed at HEAD (`MVP-16-OPEN-WORK.md` §5.1: the
  two bridge endpoints, the bearer auth, the request/response shapes, and the
  never-fabricate property).
- Consequence for the tree: **server `npm run typecheck` is red** (one error,
  the orphaned test's import) and will stay red until §5.1 is either
  re-implemented from the committed design + surviving test (recommended; the
  test then turns green again) or deliberately abandoned (delete the test).
  This red is honest and visible; MVP-01 leaves it in place rather than
  deleting another lane's artefact to fake a green.

### 4.4 What MVP-01 did about it

1. Pinned the two dangling stashes so garbage collection cannot destroy them:
   `refs/recovery/other-lane-work-in-flight-2026-10-24` → `71dacc57b`,
   `refs/recovery/wip-on-main-2026-10-24-2053` → `ff11ecceb` (a 20:53 WIP
   stash). No commit, no staging, no push.
2. Left every surviving in-flight file untouched, including the failing
   in-flight app test (it belongs to its lane).
3. Recorded everything here. The remaining recovery avenue for the 11 lost
   files is **OneDrive version history** (owner action, §7).

## 5. Carried-over work — the full inventory

### 5.1 At session start (00:37) — 24 modified + 2 untracked

Modified, and their disposition after the incident:

- Recoverable from the pinned stash `71dacc57b` (13): the MM-04/MM-13 list in §4.2.
- Lost, no git copy (11): the §5.1 list in §4.2.
- Untracked, still present (2): `server/tests/obd-live-bridge.test.ts`,
  `project/design-system/` (untouched; owner unknown — not examined, not
  deleted).

### 5.2 In flight right now (a second lane, writing during this session)

Untracked new work: `app/tests/mvp-scope-reconciliation.test.ts` (13 tests,
one currently red mid-flight — pins the module-only divergence of
`tools/docs/lib/model.mjs` against the scope ledger, GAP-009),
`project-control/mvp/MVP_JOURNEY_MANIFEST.{json,md}`,
`project-control/mvp/MVP_SCREEN_CLASSIFICATION.json`, `project-control/mvp/lib/`,
`project-control/mvp/scripts/build-journey-manifest.mjs`; plus modified
`tools/docs/lib/model.mjs`, `project-control/mvp/MVP_FREEZE.md`,
`project-control/mvp/scripts/build-capability-matrix.mjs`, the regenerated
`docs/**` and `project-control/*.json`. **None of it is MVP-01's; none of it
was touched.** Any commit made from this tree must be per-path and must not
sweep these up.

## 6. Known failures and unrunnable checks (current truth)

1. **Server DB suite: cannot run.** `localhost:55432` ECONNREFUSED; Docker
   Desktop will not start (`Error response from daemon: Docker Desktop is
   unable to start`); `:5432` is open but rejects the project credentials
   (per MVP-16-OPEN-WORK.md §3.3, re-confirmed unchanged). The global-setup
   refuses loudly (§3.1). Unblocks with: start the DB container, then
   `cd server && npm test`.
2. **Server typecheck: one error**, the orphaned §5.1 test (§4.3) — owner
   decision needed.
3. **App suite: one in-flight failure** in the concurrent lane's untracked
   test (§3.2) — that lane's own red while it rewrites the generator.
4. **`RELEASE_GATES.json` is stale**: generated 2026-10-13, all-PASS; the
   2026-10-24 review's DB-down assessment (RB-01/RB-02 undecided, RB-03/
   RB-10/RB-13 not decidable without the DB) is the honest current state for
   DB-dependent gates. Regenerate only when the DB is back (the generator
   needs real runs).
5. **RB-10 / BLK-003 (pre-existing, needs the repo owner)**: rotation of three
   chat-exposed GitHub PATs still unconfirmed.
6. **No vendor is connected** — ZATCA/Absher/Najm/Tawuniya/Mada/SADAD/Wialon
   etc. remain honestly `not_connected`; no credentials exist in the repo and
   none were invented.

## 7. External actions still needed (owner/operator)

1. Decide §5.1 disposition: re-implement the OBD live bridge from the committed
   design + the surviving 16-test file (recommended), or restore the exact
   lost files from OneDrive version history (the eleven §4.2 files were in
   OneDrive and its per-file history may hold them), or abandon (delete the
   test). Until then server typecheck stays red — deliberately.
2. Start the PostgreSQL container (Docker Desktop currently fails to start),
   then run `cd server && npm test` and regenerate the release gates.
3. Rotate the three exposed PATs (RB-10 / BLK-003).
4. Investigate the revert actor: two occurrences (2026-10-14 and 2026-10-25
   00:58 +03) of uncommitted work destroyed in this shared tree. Until the
   cause is known, lanes should stash or commit before leaving a tree idle,
   and only one lane should operate git on a shared tree at a time.
5. Orchestrator: decide whether to restore the 13 §4.2 files from the pinned
   stash `71dacc57b` or let their lane re-land them.

## 8. Rules for the next tasks (allocation and ownership)

**Migrations.** Tip is `0136`; **the next free number is 0137.** Schema tasks
must not embed a number from a prompt: at task start, read the tip yourself
(`server/drizzle/meta/_journal.json` last entry, and `ls server/drizzle |
sort | tail`), take the next free number, and if two schema tasks run in
parallel the **orchestrator allocates disjoint ranges** (single lane: 0137;
two lanes: 0137–0139 and 0140+, adjusted to what the journal actually shows
when they start). After writing a migration and its journal entry:
`cd server && npm run db:snapshot && npm run check-migrations` — both are
DB-free by design and `check-migrations` is currently green at 137 migrations.
Migration policy style: copy `0085`/`0086` (RLS + `withTenant()`), per
AGENTS.md.

**Shared files.** `packages/contract/src/index.ts` (and entity index files),
route registration, and the i18n catalogs are append-only: one curated entry
per task, no reformats, smallest possible edit. Generated files
(`app/src/data/generated/**`, `project-control/*.json`, `docs/MASTER_*`) are
written only by `npm run registry` from `app/` — never hand-edited.
`docs/gov-access/REGISTER.md` grows by one appended note per task; existing
rows are never rewritten. `MVP-16-OPEN-WORK.md` belongs to the MVP-16 lane.
The contract → server → screen sequence of AGENTS.md stands.

**Test servers** exist only inside test files; anything still needed against
a real authority goes into `docs/gov-access/<name>.md` as open questions.

## 9. Acceptance criteria — where each is met

- *Truth record naming SHA, environment, test mode, known failures, carried-over
  changes* — §2, §3, §5, §6.
- *Each schema task gets a current allocation and safe snapshot/check
  instructions; no guessed migration number embedded in future prompts* — §8
  (0137 next, but re-read the tip at task start; nothing here hard-codes a
  number into a future brief without that instruction).
- *Required commands execute real checks, or the authoritative instructions
  document an equivalent verified workflow; no no-op passing script* — §3
  (both snapshots, verbatim exits, mutation proof; the contract mismatch was
  verified already-fixed; server suite's refusal is itself a real check).

## 10. New gaps and next eligible task

**New gaps:** (a) §5.1 implementation lost, test orphaned, server typecheck
red pending owner decision; (b) second destructive revert of a shared tree;
(c) `RELEASE_GATES.json` staleness; (d) contract `src/rules/*` and entities
have no direct unit suite (optional follow-up, honestly unfaked); (e) two old
stashes remain in `git stash list` (2026-10-16, 2026-10-20 autostash) — not
examined, left for their owners.

**Next eligible task:** any non-schema task whose files are intact and which
does not depend on the eleven lost files or on the DB-backed server suite
(the app/contract lanes are verifiable today; `app npm run gates && npm run
typecheck && npm test` and `contract npm run typecheck && npm test` pass at
HEAD). Schema tasks may start at 0137 under §8. Tasks needing the server DB
suite are blocked until the container is up. Queue order alone is not
completion: check prerequisites against this file first.

## 11. Files changed by MVP-01

- `project-control/completion/evidence/MVP-01.md` (this file — new)
- `docs/gov-access/REGISTER.md` (one appended note)
- `.git/refs/recovery/{other-lane-work-in-flight-2026-10-24, wip-on-main-2026-10-24-2053}` (two refs pinning pre-existing dangling stash commits)

No product code, no contract entity, no migration, no dependency, no
BASELINE.json, no `.env*` value, no staging, no commit, no push. Temporary
artefacts (mutation file, two one-off vitest configs) were deleted in the
same command that created them.
