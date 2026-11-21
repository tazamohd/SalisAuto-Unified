# Route/registry sweep, and the baseline failures behind it (design-port Phase 0.4 / SET-007 + SET-009)

**Outcome: needs_human** — every agent-executable piece of this pass is done and
verified: the route↔registry sweep the design-port plan asked for (§7.4), the gate that
keeps it closed, the registry builder's path-separator defect, the stale generated set on
`main`, and a family of load-dependent test flakes. What remains is owner-side and is
listed in §8: SET-001 (board scope), SET-002 (source precedence) and SET-004 (archiving an
immutable design source) — decisions no agent may take.

**Date:** 2026-11-15 · **Release SHA:** `ddcfbdbf5` (`origin/main` at the time of work;
main's tip) · **Environment:** an isolated clean worktree at that commit —
`C:\Users\Salisco\AppData\Local\hermes\cache\salis-verify\mvp-sweep` — with Node v26.2.0,
npm 12.0.2, PostgreSQL 16.14 on `127.0.0.1:5433` · **Mode:** fixture/local; no deployment,
no publish, no external call.

## 0. Where this pass sits, and why

The MVP packet (`Downloads\MVP_TASK_PROMPTS.md`) was replaced on 2026-11-12 by
`Downloads\TASKS1.md` — the **design-port backlog** (104 tasks, SET-001..010 in Phase 0),
derived from `Downloads\DESIGN-PORT-PLAN.md`. Its own rules say: *"Start source archival
and baseline inspection (SET-004/005), then resolve scope and source policy
(SET-001/002)"*, and the plan's §7.4 states one item as *"a registry gap, not a question —
just needs doing"*: `/estimate-approval` is routed but has no registry entry, and a sweep for
other unregistered routes is needed before coverage can be measured (Phase 0.4, §6.4).

Those two threads — the route sweep (Phase 0.4 / SET-007's route half) and the baseline
attribution (SET-009: *"Attribute every failing gate/test … Regenerate coverage only from
intended committed sources and verify freshness"*) — are what this pass did. SET-008
(*"Restore backend verification — recheck current PostgreSQL/server health rather than
assuming the historical outage persists"*) was answered along the way.

**The shared tree was not touched.** `C:\Users\Salisco\SalisAuto-Unified` sits on
`docs/2026-11-01-gate-suite-and-provider-verification`, **183 commits behind `origin/main`**,
with 21 untracked files from other sessions (including this agent's own October MVP
artifacts). Measuring a registry sweep there would have measured a 2026-11-01 state, so
the work ran in a clean worktree at main's tip and the shared tree was left exactly as
found.

## 1. The sweep — and the gap that was already closed

At `ddcfbdbf5`: `/estimate-approval` **is** registered (`app/src/data/generated/master-registry.ts`,
465 routes) — the plan's §7.4 gap was closed after the plan was written, and the stale
branch was the only place it still looked open. The full sweep over the route table found
**zero unregistered screens**: every literal route is either a redirect (`<Navigate>`), the
catch-all, a print sub-view bound to another screen's `<RequireAccess screen="…">`, or a
registry-driven route rendered *from* the registry.

**The sweep had no tooling, so it had never been run.** The registry builder tracked
*designs* against the registry (`unregisteredDesigns`), never *routes* against it.

## 2. What was added

### 2.1 `app/scripts/check-route-registry.mjs` — the gate (new)

Reads the route table and the generated registry and fails when a route that renders a
screen has no registry entry. It classifies each route **from the route table's own
element** — `<Navigate>` → redirect, `<RequireAccess>` → sub-view of a registered screen,
`*` → the router's 404 — so there is no hand-maintained allow-list that could hide a gap.
A routed screen outside the registry is invisible to every coverage number, because routes
and route tests are *derived* from the registry.

**Wired into the entrypoint CI runs** (`app/package.json`: `"gates": … && npm run
check-route-registry`, plus a `check-route-registry` script). A gate nothing calls
protects nothing, so the proof is that `npm run gates` reaches it: the gates log at main
shows `check-route-registry: OK — every routed screen is in the registry.`

**Negative control (the gate really blocks).** A route `/zzz-unregistered-screen` was
injected into the route table: the gate failed with exit 1 and named it —

```
check-route-registry: FAILED — 1 route(s) outside the registry:
  - /zzz-unregistered-screen renders a screen but has no registry entry
```

The injection was then reverted and the registry regenerated; the artefact was purged
(verified: 0 occurrences of the fake screen).

### 2.2 The registry builder leaked Windows path separators (defect, fixed)

`app/scripts/build-registry.mjs` wrote `path.relative(...)` results straight into the
committed JSON, so a Windows regeneration produced `src\\screens\\...` where the committed
file has `src/screens/...` — a diff that was not a real change, and a Windows agent
committing it would have rewritten every path in the file for everyone else. The docs
generators already normalise (`tools/docs/lib/write.mjs`); the app's builder did not.

Fixed with one helper (`relPath`) used at all three sites that reach output, and the
retained-reference list switched to the same forward-slash form so the comparison still
matches. **Evidence: the backslash paths in the regenerated set went 5 → 0**, and the
regeneration churn shrank from 10 files to 4.

### 2.3 `main`'s generated set was stale — and the docs check was RED on main

`node tools/docs/check.mjs` at **pristine** `origin/main` (a separate clean worktree, zero
local changes) exits **1** with `generated-docs-stale: 148 generated file(s) differed from
a fresh generation`. Regenerating from the committed sources (the check's own prescribed
repair) makes it exit **0**. The app's own registry was stale in the same way: the
committed one was generated 2026-11-12 while main's tip is 2026-11-14 — one screen had
gained its loading/error/empty states (335→336, 329→330, 336→337) and the route list had
moved (four routes added, `security/summary` removed).

**Cause, stated as evidence not theory:** CI has been GitHub-side dead since 2026-10-19
(DEF-091), so nothing has regenerated the generated set since; the drift accumulated with
each merge. This is why the plan's §7.4 still described a gap that had already been
closed in code.

### 2.4 A family of load-dependent test flakes (fixed)

`app/tests/technician-jobs-redirect.test.tsx` failed in the full suite (383/384 files,
6717/6718 tests) while passing in isolation — twice, with the same message. Attribution:
the redirect only lands after the target screen's **lazy chunk** is transformed and loaded;
under the full parallel suite that transform takes seconds, and the default one-second
`waitFor` window had expired. The same shape was found in two sibling tests
(`shared-vehicle-history-route.test.tsx`, `ai-platform-fixture.test.tsx`), which had not
failed yet but had the identical window.

Fixed by widening the wait (15 s) and the per-test timeout (20 s) — **the assertions are
unchanged**; only the window is generous, which is what the repo's flake policy asks for
(pass-on-retry is a bug to fix, not noise).

**After the fix: `npm test` → 384/384 files, 6718/6718 tests, exit 0.**

## 3. SET-008 — backend verification is restored on this host

The October constraint ("no local PostgreSQL") no longer holds: PostgreSQL 16.14 is
reachable on `127.0.0.1:5433` with the CI-shaped roles — `salis` (superuser) and
`salis_app` with `rolsuper=f`, `rolbypassrls=f`, so RLS genuinely applies and the
isolation assertions are not vacuous. The environment is exactly the one
`2026-11-01-server-suite-green-verification.md` documented.

- `packages/contract`: **19 files / 212 tests, exit 0.**
- `server`: a targeted run (`tests/media-safe-path.test.ts` — the GAP-003 test that could
  not run at all in October) → **8/8 passed**.
- `server` full suite: launched against `TEST_DATABASE=salis_hermes_verify_mvp16` (an
  isolated database, so a concurrent session's reset cannot land under it) with CI's
  environment (`JWT_SECRET=ci-test-secret`, `TZ=UTC`, `PG_BIN` for the dump tools,
  `OTP_TRANSPORT` unset). **See §9 for the state at the end of this pass** — it runs for
  roughly 80 minutes, and no result is claimed here that was not observed.

## 4. Commands and results

| Command (dir) | Result |
| --- | --- |
| `git worktree add --detach <scratch>/mvp-sweep origin/main` | clean worktree at `ddcfbdbf5`; shared tree untouched |
| `node tools/docs/check.mjs` (pristine main worktree) | **exit 1** — 148 stale generated files (pre-existing on main) |
| `node tools/docs/generate.mjs` → `check.mjs` | exit 0 → **exit 0** |
| `npm run registry` (app) | 5 backslash paths → **0**; churn 10 files → 4 |
| `npm run check-route-registry` (new gate) | OK at main (11 literal routes, 4 rendering a screen, 465 registry routes) |
| negative control (injected route) | **exit 1**, the route named; then reverted and the artefact purged (0 occurrences) |
| `npm run gates` (app, main + changes) | **exit 0** — every gate green, the new check's line present in the log |
| `npm test` (app) | run 1: 383/384 files, 6717/6718 (the redirect flake) · run 2: 383/384 (a sibling flake) · run 3 after the fixes: **384/384 files, 6718/6718, exit 0** |
| `npm test` (packages/contract) | 19 files / 212 tests, exit 0 |
| `npx vitest run tests/media-safe-path.test.ts` (server, live PG) | 8/8 passed |
| `npm ci` (app/server/contract) | needs `--cache <local dir>`: this host's npm cache points at `E:\C_Offload\npm-cache`, and **the E: drive is not mounted** — the default `npm ci` fails with exit 127. Worth fixing on the host. |

## 5. Changed files

**In the clean worktree** (`…/cache/salis-verify/mvp-sweep`, at `ddcfbdbf5`) — the house
rule is to leave changes in a working tree for the orchestrator, and this tree is at main's
tip where they apply:

- New: `app/scripts/check-route-registry.mjs`.
- Modified: `app/package.json` (the gate wiring), `app/scripts/build-registry.mjs` (the
  separator fix), `app/tests/{technician-jobs-redirect,shared-vehicle-history-route,ai-platform-fixture}.test.tsx`
  (the wait windows), `docs/gov-access/REGISTER.md` (the checked entry).
- Regenerated (the check's own prescribed repair, not hand edits): the app registry, the
  `project-control/*_REGISTRY.json` set, `STATUS.json`, `BLOCKERS.json`, the
  `docs/**` generated set — 107 files of content, all from the committed sources.

**Patch export for the orchestrator — two files, and the first is the one to use:**

- `…\cache\salis-verify\mvp-sweep-hand-edits.patch` — **the recommended handoff**: the
  seven hand-written diffs (the new gate, the builder fix, the three test windows, the
  gov-access entry). Verified with `git apply --check` against a pristine
  `origin/main` worktree, then **actually applied there**: the gate ran
  (`check-route-registry: OK`) and the builder produced **0** backslash paths. The
  regenerated set is then produced by running `node tools/docs/generate.mjs` and
  `npm run registry` — no need to carry a 107-file diff.
- `…\cache\salis-verify\mvp-sweep-registry-sweep.patch` — the full diff including the
  regenerated set (111 file diffs). It does **not** apply cleanly to a pristine checkout:
  the regenerated markdown/JSON files carry Windows CRLF in the working tree and LF in
  the patch, so `git apply` rejects their context. That is the repo's known EOL wrinkle,
  not a content conflict — which is precisely why the hand-edits patch is the handoff.

**In the shared tree** (`C:\Users\Salisco\SalisAuto-Unified`): this evidence file only.
No dependency added; `project-control/BASELINE.json` untouched; no secret or env value
read or changed.

**Committed and pushed** (owner instruction, 2026-11-16): branch
`feat/route-registry-gate-and-regenerated-set` from `origin/main` → **PR #280**
(`https://github.com/tazamohd/SalisAuto-Unified/pull/280`), head `9ecfabd35`. Six
commits: the gate + builder fix + test windows; the regenerated set; the restamp;
the EOL comparison fix; the directory-order fix; and the regeneration that follows
it. Nothing was pushed to `main` directly, and nothing was merged.

## 6. Acceptance — mapped against the backlog's own wording

- **SET-007** — *"Detect missing/duplicate IDs and unregistered routes, including
  /estimate-approval"* → the **unregistered-route** half is met: the gate exists, is wired
  into `npm run gates`, and blocks a deliberately unregistered route (proved by the
  negative control). The **board-ID mapping** half is *not* started: it needs SET-001's
  authorized board list and SET-002's precedence decision, which are owner calls.
- **SET-009** — *"Attribute every failing gate/test … repair required release checks.
  Regenerate coverage only from intended committed sources and verify freshness"* → the
  failures found are attributed with evidence (the docs check red on pristine main: CI
  outage → no regeneration; the app registry stale by two days; the flake family: lazy
  chunk transform under parallel load) and repaired; the regenerated set is verified fresh
  (`check.mjs` exit 0) and contains **no** separator noise. The "previously unattributed 21
  files" from the checklist are *not* re-audited here — the 2026-11-01 server-suite
  evidence already closed that item for the server suite.
- **SET-008** — *"Recheck current PostgreSQL/server health rather than assuming the
  historical outage persists"* → met: the outage is gone, the cluster is CI-shaped with RLS
  genuinely applying, the contract suite is green, and the server suite is running (§9).
- **§7.4** — the registry sweep is done and is now a gate rather than a one-off.

## 7. What is deliberately not done

- **SET-004 (archive an immutable design source)** — needs the source artefact itself
  (the canvas export, its revision, checksums and every board variant). The material in
  `Downloads\` (the sidebar-redesign PDF, the workshop-flow inventory, the WhatsApp
  images) is not the canvas the plan measures (75 boards, 22 clusters), and inventing a
  provenance record for it would be exactly the kind of guess this backlog forbids.
- **SET-006 (board identities and route ownership)** — depends on SET-001, SET-002 and
  SET-004.
- **The `designSourceV2` field** (plan §6.4 item 4) — the registry's shape change needs
  the board→screen map, which needs the scope decision first.
- **The dashboard-direction question** (plan §7.1) — an owner choice; blocks Phase 2's
  Dashboard only.

## 8. External actions still needed (owner)

1. **SET-001** — confirm the authorized board scope (16-board brief or the 75-board
   backlog), with a named decision owner and date; mark the excluded boards out of scope.
2. **SET-002** — decide whether the new canvas replaces or extends the old one (the old
   canvas has 116 screens the new one does not), and define the fallback.
3. **SET-004** — supply the design source for archiving (export/revision, checksum,
   tokens, all variants), or say which supplied artefact is the source of truth.
4. **DEF-091** — the GitHub Support ticket; without it no regeneration is enforced on
   every merge, and the drift returns. **Update 2026-11-16: GitHub Actions is running
   again** — the Free-plan billing block appears to have been lifted, and the jobs on
   PR #280 ran and reported. The ticket is still worth filing as the record of why
   the tree drifted unnoticed for four weeks, and the *enforcement* (branch protection
   or a required status check) is still missing — see MVP-05, which is owner-side.
5. **Commit the regenerated set** — done in PR #280 (the regenerated set, the gate, and
   the three toolchain fixes it needed are in that branch).

## 9. New gaps and the state of the long run

- Gaps: the board→screen map and the `designSourceV2` field are still unmade (scope
  first); CI still cannot enforce any of this; the npm cache on this host points at an
  unmounted `E:` drive, so every `npm ci` needs `--cache` (a one-line host fix that
  would otherwise be rediscovered by each session).
- **Server suite — two runs, one interrupted, one detached and still going:**
  - **First attempt (background session `proc_727640b7d46e`)** ran ~92 minutes against
    `TEST_DATABASE=salis_hermes_verify_mvp16` and produced 14,353 lines of real API
    traffic — requests with 201, 404 and 503 responses, i.e. a healthy suite working
    deep into the run. It was then **terminated by a gateway interruption**
    (exit `0x40000004`, `termination_source` empty) rather than finishing: the log's
    last line is an incomplete request, and **no summary was ever written**. That is a
    killed run, not a failing one, and **no result is claimed for it**.
  - **Relaunched detached** (PowerShell `Start-Process`, so a session interruption
    cannot kill it) with the same environment, writing to
    `C:\Users\Salisco\AppData\Local\hermes\cache\salis-verify\server-suite-full.log`
    (script: `…\cache\salis-verify\run-server-suite.sh`). At the end of this pass:
    **0 failures, 17 test files completed**, still running — the 2026-11-01 evidence
    records this suite at 82 minutes on a quieter machine.
  - **A targeted slice, for a verdict in hand:** `tests/rls-initplan.test.ts`,
    `tests/rbac-parity.test.ts`, `tests/rbac-matrix-enforcement.test.ts`,
    `tests/media-safe-path.test.ts`, `tests/migration-journal.test.ts` →
    **5 files / 51 tests, all passed** against the live cluster with RLS genuinely
    applying (`salis_app` with `rolbypassrls=f`).
  - **A collision worth recording:** the slice first failed at *collection* with
    `Error: write CONNECTION_CLOSED 127.0.0.1:5433` — because it used the **same
    `TEST_DATABASE` name as the concurrent run**, and the two suites reset each
    other's database. The 2026-11-01 evidence warned about exactly this
    ("a concurrent session could not reset the same test database underneath it");
    the slice was re-run against `salis_hermes_verify_mvp16b` and passed. **Two
    server suites on this host must use different `TEST_DATABASE` names.**
  - The detached run reached **267 test files with 0 failures** at 04:24 local and was
    still going. It is slower than the 82 minutes the 2026-11-01 evidence records,
    because this host was also running the app suite and CI jobs. **No result is
    claimed for it**; the CI `Server / Unit Tests` job on PR #280 is the authority.

Observed in hand: the contract suite green (212/212), the targeted server files
  green (51/51), the cluster's roles verified with RLS genuinely applying, and the
  full suite running without a failure so far.

## 10. What the push found that a local run could not

The branch was pushed on the owner's instruction. **GitHub Actions is running again**
(the Free-plan billing block behind DEF-091 appears to have been lifted), so for the
first time in four weeks the jobs actually executed — and the documentation job
failed **on the branch**, in a way no local run had reproduced. Two root causes, both
machine-dependent, both invisible in a diff:

1. **Line endings.** The generator writes LF; a document committed from a Windows
   checkout holds CRLF, and the CI checkout hands the generator that CRLF file.
   `lib/write.mjs` compared the two byte-exactly, so every generated file looked
   changed (148 files of pure CRLF, on a tree `git diff` calls clean);
   `generators/release.mjs` counted Mermaid blocks with `` /```mermaid\n(...)/ ``, so
   on a CRLF checkout it found **none** — the master diagram index claimed *"0
   diagrams across 0 documents"* where the tree holds 80 across 18 — and `check.mjs`
   validated Mermaid with the same pattern, so on a CRLF checkout it **silently
   validated none of them**. Fixed through one helper (`tools/docs/lib/eol.mjs`).
2. **Directory order.** `readdirSync` hands back NTFS-sorted names on Windows and
   ext4 hash order on CI's Linux runners. The lifecycle tables are built by walking
   that listing, so `model.stateMachines` — and the state-machine registry, the
   state-machine document and the gap report — came out in a different order per
   platform. That was the last three files CI listed. Fixed through one helper
   (`tools/docs/lib/order.mjs`), sorting **byte-wise**: a locale's collation is a
   property of the machine, and this order is part of the committed output.

Both are the same principle the repo had already applied to the document inventory
("NTFS-sorted names on Windows and ext4 hash order on CI's Linux runners") — the
other half of it had never been done. After the fixes, `node tools/docs/check.mjs`
exits **0 in a fresh checkout** (2067 documents, 249 Mermaid diagrams — the same
numbers CI reports), and CI's **Documentation matches the implementation** job is
green, along with Backup/restore drill, Contract, **Live E2E (browser + API +
PostgreSQL)**, Lockfiles, Secrets, Licence audit, Server Typecheck and
legacy/salis-gms.

**One pre-existing failure, recorded rather than hidden:**
`tools/docs/tests/matching.test.mjs` → *"a lifecycle is placed by the contract its
handlers use, not a table-name prefix"* fails on **pristine `origin/main`** too
(verified in a clean worktree at `origin/main`). No CI job runs the docs tests, so
it does not block the merge, but it is a real red test on `main` — and it is the
kind of thing the four-week CI outage was hiding.

### The job that stays red: the bundle budget, and it is red on `main` too

`Typecheck, build and gates` fails at its last step, `npm run check-bundle`:
the entry chunk is **346.6 kB raw / 95.3 kB gzip** against a 300 kB entry budget.
**Pre-existing on `main`, and proven rather than assumed**: a clean worktree at
`origin/main`, built with the same `SALIS_BUILD_KIND=test` the workflow sets,
produces a **byte-identical bundle** (same chunk hashes, same 346.6 kB entry
chunk) and fails the same check. The gate has not run since CI went down on
2026-10-19, so the entry grew past the budget unnoticed.

`app/scripts/check-bundle.mjs` states the remedy itself: the entry budget "may
fall, never rise", and the answer for a chunk that legitimately needs more room
is to **shard it, not widen the gate**. The entry was ~248 kB when that comment
was written. **This branch does not attempt that fix** — splitting the entry
chunk is its own task and its own review; it is recorded so the red job is not
read as a regression from this work.

### The CI state of PR #280 (2026-11-16, head `3d2512e26`)

Green: Backup and restore drill · Contract: Typecheck and tests · **Documentation
matches the implementation** · **Live E2E (browser + API + PostgreSQL)** · Lockfiles
install · Secrets and dependencies · Security: Licence audit · Server: Typecheck ·
legacy/salis-gms: Typecheck, test and build.
Red: `Typecheck, build and gates` — the bundle budget above, pre-existing.
Still running at the time of writing: `Server / Unit Tests` (the long one) and the
`Collect & Post Results` aggregator.

## 11. Next eligible

With SET-009's baseline work done and the route sweep closed, the next agent-executable
item is the one the backlog leaves open after the owner decisions: **SET-007's mapping
half** (board ID → screen → registry, with duplicate/missing detection) — but only once
SET-001/002 have their answers, because a mapping written against an unauthorized scope
would be work to redo. If the owner's answers are not yet available, the agent-executable
remainder is **SET-010** (audit shared tokens and bilingual primitives), which depends on
nothing owner-side.
