# MVP-02 — Evidence: the three core journeys, frozen and prepared for approval

**Outcome: needs_human — the MVP-02 deliverables are complete and verified on the tree as it stood at 01:21; the task's own first clause ("obtain the owner's actual scope decision") cannot be done by an agent, and the final tree's app gate is red because another lane left an unfinished `ar-overrides` refactor in it (§6.1). The decision sheet is ready and PENDING (§8).**
**Release SHA: `30d0c16815fbb388503e770e191d52c9df6e89a6` (`main`; unchanged during this session).**
**Environment: Windows 10.0.26300, PowerShell 5.1, Node v24.20.0, npm 11.19.0, OneDrive-synced working tree shared with a concurrently-writing lane (MVP-01 records the same tree being reverted at 00:58 — §7). PostgreSQL 16 answers on `:5432` but rejects the project credentials, so the server suite refuses to run (§5).**
**Test mode: fixture/unit only. No provider, government or payment endpoint was called. No journey was run end to end, and this file claims none.**
**Recorded 2026-10-25 01:45 +0300; final command runs and the i18n lane's interference recorded at 09:15 +0300.**

---

## 1. What this file is

MVP-02 freezes the three core journeys and prepares the owner's scope decision.
It produces four things, each generated from a checked-in source and each
refusing to be written when a reference in it is false:

1. **A journey manifest** — `project-control/mvp/MVP_JOURNEY_MANIFEST.md` +
   `.json`, generated from `project-control/mvp/lib/journeys.mjs`. Thirty-three
   steps across GP-MVP-01/02/03, each naming its screens, the calls it cannot be
   completed without, its roles, tables, failure states, acceptance checks and
   provider boundary.
2. **A per-screen scope ledger** — `project-control/mvp/MVP_SCREEN_CLASSIFICATION.json`:
   all 441 screens with exactly one capability, one of MVP / FULL / REFERENCE,
   an accountable business domain and the owning agent, and the journey(s) the
   screen performs.
3. **A corrected capability attribution** — `tools/docs/lib/model.mjs` and
   `tools/docs/check.mjs`, plus the regenerated registries and documents. This is
   GAP-005 closed in the generator, not worked around in a downstream table.
4. **A reconciliation test** — `app/tests/mvp-scope-reconciliation.test.ts`,
   13 tests that fail when the ledger, the manifest and the registries disagree.

No product behaviour changed: no route, no schema, no migration, no dependency,
no secret. Every change is scope, documentation and verification.

## 2. What was already there, and what this task added

The 2026-10-23 freeze (`MVP_FREEZE.md`) had already split GAP-005/006/007 and
recorded the frozen capability set. Re-checking it first was the point: the
matrix it wrote was stale in two ways that only a re-run exposes.

- Its endpoint totals were 1226 while the registries in the tree held 1234
  (later 1278, after the concurrent lane regenerated). **Re-running
  `build-capability-matrix.mjs` now reproduces 1278/1278**; the reconciliation
  is computed, not copied.
- Its GAP-005 resolution said the registry "was not edited" and carried the
  correct attribution only in the matrix, so `CAPABILITY_REGISTRY.json` still
  published `CAP-CUSTOMERAPP 0 screens`. That is now fixed at the generator.

| Measure | 2026-10-23 freeze | This task (2026-10-25) |
|---|---:|---:|
| Screens | 441 | 441 |
| Endpoints in the matrix | 1226 | 1278 |
| CAP-CUSTOMERAPP (registry) | 0 screens / 0 endpoints | **11 / 16** |
| CAP-WEBSITE (registry) | 0 / 0 | **40 / 2** |
| CAP-IDENTITY (registry) | 0 / 24 | **30 / 23** |
| CAP-DESIGNSYSTEM (registry) | 0 / 0 | **28 / 0** |
| CAP-PLATFORM (registry) | 152 / 250 | **54 / 242** |
| Screens on a journey step | not recorded | **51** |
| Coarse classes | none | **277 MVP / 136 FULL / 28 REFERENCE** |

## 3. The attribution fix (GAP-005, now closed in the generator)

`tools/docs/lib/model.mjs` matched a screen to a capability by permission module
and fell back to domain only when the screen had **no** module. Three groups of
screens therefore landed in the wrong capability or in none:

- customer-app screens carry `portalcustomer` → CAP-PORTALS, so the customer app
  read 0;
- public-website and auth screens carry `ungated` → CAP-PLATFORM, so the website
  and identity read 0 and CAP-PLATFORM carried 98 screens it does not own;
- reference screens carry `ungated` too → CAP-PLATFORM.

The fix is a precedence rule, written down in the file:

> A screen is attributed by the most specific fact the registry holds about it —
> its surface, then its permission module, then its domain. `ungated` is not a
> specific module: it means the screen needs no permission grant. An endpoint is
> attributed to the capability that guards it, except where a surface owns the
> path namespace (`/api/v1/customer-app/*`, `/api/v1/public/garages`,
> `/api/v1/public/leads`), which is derived from the calls the public screens
> actually make (`app/src/screens/public/*.tsx`), not from resemblance.

Nothing is reassigned by resemblance: `CAP-PORTALS` keeps the portal-guarded
routes, `CAP-DESIGNSYSTEM` keeps no endpoint (reference screens read no
collection), and the two website endpoints are the ones `FindGarage`,
`RequestDemo`, `BookDemo` and `Contact` call. `docs/check.mjs` gained check 7b
because reachability is weaker than it reads: a screen claimed by two
capabilities passed the old check while the totals added up to more than the
registry holds.

## 4. Acceptance criteria — where each is met

| Criterion | Where | State |
|---|---|---|
| Owner records scope acceptance | `docs/08_PRODUCT/MVP_SCOPE_AND_ACCEPTANCE.md` §9, rows added for the manifest and the classification | **PENDING — needs the owner (§8)** |
| Included journeys map to screens, APIs and acceptance checks | `MVP_JOURNEY_MANIFEST.md`: 33 steps, 51 screens, 105 named calls, 100+ acceptance paths; every reference validated against the registries by the generator and re-checked by the test | met |
| Excluded capabilities stay visible in the full backlog | manifest `outOfScope`: 9 entries (CRM, AI, reporting, customer-app adjacent, payroll, HR admin, marketing pages, reference surfaces, native) covering 78 screens; each carries a disposition and a reason; nothing deleted from any registry | met |
| Every relevant screen has an unambiguous MVP/full/reference classification and an accountable domain | `MVP_SCREEN_CLASSIFICATION.json` + the second test in the suite: 441/441 screens, each with exactly one class, one domain, one owner | met |
| GAP-005 resolved; every current screen has intended attribution; generated capability/surface totals reconcile with tests | generator fix + regenerated registries + `app/tests/mvp-scope-reconciliation.test.ts` (capability-by-capability equality, surface reconciliation, partition, totals) | met |

The exclusions are worth stating plainly, because "in scope" is easy to
over-read: 277 MVP screens = **51 on a journey step** + **226 supporting screens
of frozen capabilities**. The supporting screens are listed by capability in
`MVP_JOURNEY_MANIFEST.md`; they are MVP because the freeze keeps a capability
whole, not because a step names them. 136 screens are FULL (POST_MVP,
NOT_FROZEN, FUTURE, EXTERNAL DEPENDENCY) and 28 are REFERENCE.

## 5. Commands run, with real output

| Package | Command | Result |
|---|---|---|
| repository | `node project-control/mvp/scripts/build-capability-matrix.mjs` | exit 0 — 441 screens, 1278 endpoints, 277 MVP / 136 FULL / 28 REFERENCE, 35 slices; it **fails closed** on an unattributed screen, an unreconciled surface or a capability that is neither journeyed, excluded nor reference-only |
| repository | `node project-control/mvp/scripts/build-journey-manifest.mjs` | exit 0 — 3 journeys, 33 steps, 51 journey screens, 226 supporting, 105 calls, 4 providers, 9 exclusions; it fails closed on any unknown screen, endpoint, permission module, table, test file or golden path |
| repository | `node tools/docs/generate.mjs` | **17 files changed** on the first pass after the fix; a second run reports **0 changed**, so generation is idempotent and `docs:check`'s staleness check is satisfied |
| repository | `node tools/docs/check.mjs` | **FAILED — 1332 problems**, none of them from this task: 1 legacy-doc/code-fence class inherited from `docs/_WRITING/**`, stale counts in old certification reports, and 6 tenant tables without RLS. The new checks (7b partition, capability coverage) report **no** failure. Recorded, not fixed — out of this task's scope |
| packages/contract | `npm run typecheck` | exit 0 |
| packages/contract | `npm test` | exit 0 — `test/envelope.test.ts`, **11/11 passed** |
| app | `npm run gates` | **exit 0** at 01:21 and **again at 09:20 on the final tree** — registry, expand-assertions, no-fake, tokens, ux-ratchet, i18n, a11y, headers, permissions, icons, native, store all OK |
| app | `npm run typecheck` | **exit 0** at 01:20, on the tree before the foreign shard split. **Red on the final tree** for another lane's file: `src/data/ar-overrides.ts(41,3): TS2322: Type 'Record<string, string> | null' is not assignable to type 'Record<string, string>'` (§6.1) |
| app | `npm test` | **First run 01:21: 299 files, 5923 passed + 1 expected fail (5924)**, no failures. **Final run 09:13: exit 1 — 297 files passed, 2 failed; 5921 passed + 1 expected fail + 2 failed.** Both failures are the i18n lane's: `tests/unit/i18n-coverage.test.ts` (checked-in coverage differs from the strings the other lane just changed) and `tests/component/Form.test.tsx > pins Latin runs` (§6.1). The new `tests/mvp-scope-reconciliation.test.ts` passed **13/13** in both runs and standalone at 01:15, 01:36 and 09:10 |
| server | `npm run typecheck` | **exit 2 — one error, not this task's**: `tests/obd-live-bridge.test.ts(17,10): TS2724: '"../src/integrations/obd"' has no exported member named 'liveObdBridge'`. That untracked test is the orphan of the OBD live-bridge lane MVP-01 records as lost; the implementation is not in the tree. HEAD's own sources typecheck clean |
| server | `npm test` | **refused, exit 1**: `The server suite needs PostgreSQL and could not reach it`. `:5432` answers but the project credentials are rejected; the global setup refuses rather than reporting skips as passes. **No server test result is claimed.** |
| server | `npm run check-migrations` | not re-run — this task writes no migration |

## 6. What is not verified by this task

### 6.1 The final tree's app gate is red for a reason outside this task

Another lane is rewriting the Arabic dictionary while this task finishes: it
replaced `app/src/data/ar-overrides.ts` with a lazy three-shard split
(`ar-overrides-1/2/3.ts`, untracked) to get under the bundle allowance, and is
still mid-refactor. The tree moved under this task three times:

- **01:25–01:31** — shard 3 carried one extra closing brace (line 3196,
  `TS1128`); vitest failed at transform before running any test.
- **01:36** — with that brace corrected **in a temporary copy, restored
  byte-for-byte afterwards**, the same refactor showed two more errors (two
  i18n tests still imported the removed `AR_OVERRIDES`, plus the null-assignment
  below).
- **09:13 (final)** — the shards and those two tests are fixed, and exactly one
  error remains, in the lane's own file: `ar-overrides.ts(41,3): TS2322: Type
  'Record<string, string> | null' is not assignable to type
  'Record<string, string>'`. The suite now runs and fails two tests in the same
  area: `i18n-coverage.test.ts` (the checked-in coverage table no longer matches
  the strings) and `Form.test.tsx > pins Latin runs`.

So the app gate is blocked by a **three-file, in-flight i18n refactor that
belongs to another lane**, not by this task. Nothing in it was edited or
deleted: the diagnostic copy lived only in ignored `.work/` and the file was
restored exactly (verified byte-identical). The green app run at 01:21 is real
and predates the refactor; the red run at 09:13 is equally real and is the final
tree's state. **This task claims no green app gate on the final tree.**

### 6.2 Not verified anywhere

1. **No journey was run end to end.** The manifest maps each step to the
   checked-in tests and golden-path specs that assert part of it; the 23/23
   golden-path record (`GOLDEN_PATHS.json`, 2026-10-07) predates this tree and
   was not re-run. Real-data and two-tenant runs remain Phase 4 work.
2. **No provider is exercised.** Unifonic, Moyasar, ZATCA and the deployment's
   OBD bridge appear only as code defaults (`MESSAGING_TRANSPORT=unconfigured`,
   `PAYMENT_GATEWAY=unconfigured`, `ZATCA_MODE=off`, `OBD_BRIDGE_URL` unset) and
   repository status `NOT_ASSESSED`. The test asserts every provider row still
   says `NOT_ASSESSED`, so a future lane cannot quietly upgrade one to "live".
3. **No server test passed**, because the database is unreachable with the
   project credentials (§5). The suite's refusal is the correct behaviour.
4. **The failure states are derived, not observed.** Each is the refusal the
   code or the state table declares (for example `repair -> delivery` is not in
   `JOB_STAGE_TRANSITIONS`; a second quote cannot be accepted on one request;
   the raiser cannot approve their own order). They are evidence-backed but no
   test run in this session exercised them on a live database.

## 7. Shared-tree conditions this task worked under

This worktree was written to by another lane throughout the session. Two
consequences, both recorded rather than papered over:

- At **00:58** MVP-01 observed **all 24 tracked modifications vanish** from the
  tree with no commit, stash or reflog entry. This task hit the same phenomenon
  at **00:53–01:07**: a first `node tools/docs/generate.mjs` run was reverted by
  restoring the previously dirty files, and the next generation pass (by the
  other lane) rewrote 147 documents against the then-current sources. The
  registries moved from 1234 to **1278 endpoints** between two of my own runs.
  Nothing here was lost: every number in this file is from the final runs, and
  the generators are idempotent (second pass: 0 changed).
- `app/tests/mvp-scope-reconciliation.test.ts` failed once inside MVP-01's app
  run. That failure was **this file mid-edit** (it still pinned the registry
  divergence that the generator fix then removed). It passes **13/13** in the
  final full suite (§5) and standalone.

- The `ar-overrides` shard refactor (§6.1) is the third form of the same
  problem: a lane writing a five-file refactor into a shared tree and stopping
  mid-way. The orchestrator should treat this tree as a shared resource: commit
  per path, never `git add -A`, and expect generated artefacts and in-flight
  refactors from other lanes in any diff.

## 8. External action still needed (owner / operator)

**The owner must record the scope decision. No agent may sign it.** The sheet is
`docs/08_PRODUCT/MVP_SCOPE_AND_ACCEPTANCE.md` §9; the two new rows are:

| Decision | Options | What the owner is accepting |
|---|---|---|
| Three-journey scope manifest | `ACCEPT_MANIFEST` / `REQUEST_CHANGES` | 3 journeys, 33 steps, 51 screens named by a step, 105 named calls, 226 supporting MVP screens, 9 exclusions |
| Screen scope classes | `ACCEPT_CLASSIFICATION` / `REQUEST_CHANGES` | 441 screens: 277 MVP, 136 FULL, 28 REFERENCE, each with an accountable domain and owner |

Two judgement calls inside the manifest deserve the owner's eye rather than a
default: **HR administration** (5 screens, 63 endpoints) is held out of the MVP
but not labelled post-MVP, and the **customer-app adjacent slice** (insurance,
loans, marketplace, wallet) is NOT_FROZEN — insurance is outside the approved
MVP per GAP-008, the other three are the owner's call.

Secondary actions: provider access (ZATCA, Moyasar, Unifonic) or an explicit
decision to certify without it; a staging environment with a reachable database
for the journey runs; and a decision on the orphaned OBD bridge test, which is
what keeps `server npm run typecheck` red today (MVP-01 §4.3, not this task).
**And the `ar-overrides` refactor (§6.1) must land before the app gate can be
green for anyone** — it is another lane's work, left untouched here.

## 9. New gaps and next eligible task

- **GAP-009 (CLOSED here)** — the registry attributed screens by module alone;
  fixed in `tools/docs/lib/model.mjs`, asserted capability by capability.
- **GAP-010 (CLOSED here)** — `docs:check` asserted reachability, not partition;
  check 7b added.
- **GAP-003 / GAP-004 remain marked OPEN** in `MVP_GAPS.json` even though
  commit `2c4cebaae` says both were fixed (media path containment, migration
  0120's `r_self` policy). This task did not re-verify them — the DB-backed RLS
  tests cannot run here — so it left their status alone rather than edit a claim
  it cannot test. Whoever next has a database should either close them with a
  run or correct the register.
- **New, unnumbered**: the golden-path record is 18 days old and predates two
  regenerations of the screen registry; re-running it on this tree is the next
  evidence-bearing action for GP-MVP-01/02.
- **New, unnumbered (external)**: the unfinished `ar-overrides` shard refactor
  (§6.1) keeps `app npm run typecheck` and `app npm test` red until its lane
  finishes it: one type error in `app/src/data/ar-overrides.ts`, plus two i18n
  tests that need the regenerated coverage table. None of them is this task's.

**Next eligible task:** anything that does not need the server database. The
next MVP task in the freeze's own order is the owner decision above; behind it,
the golden-path re-run (needs Playwright, not Postgres) and the review of the
FULL bucket (136 screens) to see which of them the owner wants pulled into the
MVP. Tasks needing `server npm test` stay blocked until Postgres accepts the
project credentials.

## 10. Files changed by MVP-02

**Authored / edited**

- `project-control/mvp/lib/journeys.mjs` (new) — the three journeys as data.
- `project-control/mvp/scripts/build-journey-manifest.mjs` (new) — validates every reference, writes the manifest.
- `project-control/mvp/scripts/build-capability-matrix.mjs` (rewritten) — attribution, coarse classes, journey tags, accountability, reconciliation, fail-closed.
- `app/tests/mvp-scope-reconciliation.test.ts` (new) — 13 reconciliation tests.
- `tools/docs/lib/model.mjs` — `capabilityOfScreen`, `capabilityOfEndpoint`, `surfaces` on the four surface capabilities.
- `tools/docs/check.mjs` — check 7b: a screen maps to exactly one capability.
- `project-control/mvp/MVP_FREEZE.md` — attribution numbers, manifest pointer, owner-pending wording.
- `project-control/mvp/MVP_GAPS.json` — GAP-005/006/007 resolutions refreshed; GAP-009 and GAP-010 added and closed.
- `docs/08_PRODUCT/MVP_SCOPE_AND_ACCEPTANCE.md` — §2.4 manifest, §2.5 classification, §8 criterion 7, §9 decision rows (all PENDING).
- `docs/gov-access/REGISTER.md` — the MVP-02 checked note; G-06's consumer list now names the manifest.

**Generated by the builders (committed as data, never hand-edited)**

- `project-control/mvp/MVP_JOURNEY_MANIFEST.md`, `MVP_JOURNEY_MANIFEST.json` (new).
- `project-control/mvp/MVP_SCREEN_CLASSIFICATION.json` (new).
- `project-control/mvp/MVP_CAPABILITY_MATRIX.csv`, `.md`, `MVP_CAPABILITY_MATRIX_COUNTS.json`, `MVP_CAPABILITY_SCOPE_SLICES.csv` (regenerated).

**Generated by `node tools/docs/generate.mjs` because of the attribution fix (17 files on the first pass)**

- `project-control/API_REGISTRY.json`, `CAPABILITY_REGISTRY.json`, `TEST_REGISTRY.json`.
- `docs/07_BUSINESS_ANALYSIS/BUSINESS_CAPABILITY_MAP.md`, `docs/20_UI_UX_EXPERIENCE/SCREEN_REGISTRY.md`, `docs/09_SYSTEM_ANALYSIS/REQUIREMENTS_CATALOG.md`, `docs/09_SYSTEM_ANALYSIS/REQUIREMENTS_TRACEABILITY_MATRIX.md`.
- the eight domain pages under `docs/21_DOMAIN_DOCUMENTATION/` (CRM, CUSTOMERAPP, DESIGNSYSTEM, DOMAIN_INDEX, IDENTITY, PLATFORM, PORTALS, WEBSITE).
- three documentation-control ledgers under `docs/00_DOCUMENT_CONTROL/`.

No route, schema, migration, dependency, `.env` value or `BASELINE.json` change.
No `git add`, `git commit`, `git push`, and no test or journey pass is claimed.
The `ar-overrides` shards and the two stale i18n tests are **not** in this list:
they belong to another lane and were left exactly as found.
