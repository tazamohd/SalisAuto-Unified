# SALIS MVP — Baseline Evidence

Every line here is a command actually run in this session against the working
tree described under *Baseline identity*, with its real output. Nothing is
carried over from a previous run, a checked-in report, or CI. Where a gate
could not be measured in this environment it says so and is not scored.

**Measured:** 2026-10-05, Windows 11 host, Node v26.2.0, npm 12.0.2,
PostgreSQL 16 in Docker (`salis-postgres`, localhost:5433).

---

## Baseline identity

| Fact | Value |
| --- | --- |
| HEAD | `accebabd987090caed5400a704a18554c7d31a36` |
| Branch | `feat/rbac-matrix` |
| HEAD subject | `feat(rbac): enforce the editable RBAC matrix through real authorization` |
| Working tree at session start | dirty — 185 modified, 1 deleted, 12 untracked |
| Tracked diff at session start | 113 files, +5740 / −5086 |

### Phase 0 step 1 ("fetch latest `main`") could not be performed

`git config --get-regexp '^remote\.'` returns nothing and exits 1: **this clone
has no remote configured.** `git fetch --all` therefore succeeds while doing
nothing. The `refs/remotes/origin/*` refs present in the repository are stale
local copies from a clone whose remote was later removed, so `origin/main`
(`d1eec11c3`) is evidence of what origin looked like at some past moment, not
of what it holds now.

Consequence: the baseline is the working tree as found, which is what the brief
also asks for ("from its exact current state"). It is **not** verified to be
current with `tazamohd/SalisAuto-Unified`. Recorded as `EXT-001`.

### `main` and `HEAD` have diverged

`git rev-list --left-right --count main...HEAD` → `2 144`. Local `main`
(`e5c51c118`) holds 2 commits HEAD does not; HEAD holds 144 commits `main` does
not. `git merge-base --is-ancestor accebabd9 main` fails — neither contains the
other. No integration was attempted. Recorded as `BLK-M02`.

---

## Gate results

### Typecheck — PASS (both packages)

```
app:    npm run typecheck   → tsc --noEmit, no diagnostics
server: npm run typecheck   → tsc --noEmit, no diagnostics
```

### App unit/component suite — PASS

```
app: npm test → Test Files 257 passed (257)
                Tests     5462 passed (5462)      duration 123.77s
```

### Server suite — 2923 / 2931 passing; 8 failures, all one environment cause

First run of this session, before any change:

```
Test Files  6 failed | 174 passed (180)
Tests      15 failed | 2915 passed (2930)
```

Final run of this session, after the fixes below:

```
Test Files  2 failed | 178 passed (180)
Tests       8 failed | 2923 passed (2931)      duration 1171.14s
```

All 8 remaining failures are in `tests/backup-restore-drill.test.ts` (7) and
`tests/deploy-migrate.test.ts` (1), and all 8 trace to one root cause:

```
Error: pg_dump: spawn pg_dump ENOENT
```

This host runs PostgreSQL inside Docker and has no PostgreSQL **client**
binaries on `PATH`. The drill is not at fault and is not Linux-only: it
resolves its binaries through `PG_BIN` and already handles the Windows `.exe`
name (`scripts/backup-restore-drill.ts:75-98`). CI has a dedicated `drill` job
that sets `PG_BIN=/usr/lib/postgresql/16/bin` and installs
`postgresql-client-16` when absent (`.github/workflows/ci.yml:800, 820`), so
these 8 tests are exercised there.

Classified `EXTERNAL_DEPENDENCY` (`EXT-002`) — a local toolchain gap, **not** a
product defect, and explicitly **not** scored as a pass.

### Migration integrity — PASS

```
server: npm run check-migrations
→ check-migrations OK — 84 migrations, journal and files in step,
  tip snapshot 0083_snapshot.json present, generate reports no schema changes
```

### Registry generator — PASS and idempotent

```
app: npm run registry
→ registry: 435 capabilities · 435 rendering · 0 placeholder · 0 mobile owed · 0 blockers
    crud measured: 224 read · 63 create · 63 update · 40 delete
    golden paths: 23 passing · 0 failing · 0 unwritten of 23
    13 unchanged
```

Re-running changed nothing (dirty-file count 198 before and after), so the
checked-in generated state **does** match source. The inconsistency the brief
anticipated — "later commits reported BLK-013 closed while STATUS/BLOCKERS
still carried older generated state" — is not present in this working tree:
`STATUS.json` and `BLOCKERS.json` are both stamped `2026-10-05` and
`BLOCKERS.json` reads `{"open": 0, "blockers": []}`.

Caveat on one number: `golden paths: 23 passing` is **generator bookkeeping,
not a measurement taken here.** See *Golden paths* below.

### App integrity / quality gates — PASS

| Gate | Result |
| --- | --- |
| `check-no-fake` | OK — 0 placeholder routes, 0 source markers |
| `check-tokens` | OK — 0 forbidden, 0 drift, 3 inline token literals |
| `check-i18n` | OK — 5311 of 5311 unique literals covered, 1036 text props, 0 problems |
| `check-a11y` | OK — total 0, baseline 0 |
| `check-ux` | OK (ratchet) |
| `check-headers` | OK — 8 headers, both deploy configs in sync |
| `check-icons` | OK — 3 manifest icons, sizes match, maskable present |
| `check-native` | OK — Android API 26+, iOS 15.0+, 10 plugin-backed claims, 4 gaps still uninstalled |
| `check-store` | **FAIL at session start → fixed → OK** (see `FIX-003`) |

### Golden paths — NOT MEASURABLE in this environment

```
app: npm run golden
→ golden-paths: the Playwright suite produced no report (exit signal null).
  Nothing was measured, so nothing is recorded.
```

Playwright browsers are installed (`chromium-1234` present under
`ms-playwright`), so this is a crash, not a missing dependency. A restored
session note, `docs/90_SESSION_CONCLUSIONS/2026-10-05-chromium-crash-pr75.md`,
records a SIGILL Chromium crash class in this repo's browser launching, states
the fix "was never validated by CI", and notes two sibling audit scripts still
bypass the hardened launcher.

The 23 golden paths are therefore **unverified in this session**. The brief's
Phase 4 (GP-MVP-01/02/03) cannot be certified until this runs. Recorded as
`BLK-M01` — the single largest obstacle to MVP certification, because every
end-to-end claim depends on it.

### Not yet run

`app build`, `smoke`, `e2e:live`, `audit-arabic`, `rbac-lab`,
`schema-parity`, `expand-assertions`, `check-bundle`, `check-sw`,
`lint:css`, `lint:a11y`. Unscored — absence of a result is not a pass.

---

## Defects found and fixed in this session

### FIX-001 — `r_external` missing on five RLS tables (security invariant)

`tests/portal-supplier.test.ts` ("the deny-by-default rule itself") requires
every RLS-enabled table to carry an `r_external` policy, with three named
plumbing exceptions. Migrations 0077–0081 each copied the 0037 policy set
(`p_tenant`, `r_branch`, `r_self`) — which predates the external/supplier scope
introduced by 0069/0073 — so five tables had none:

```
rbac_matrix (0077) · emerging_technologies (0078) · next_gen_technologies (0079)
quality_control (0080) · workflow_builder (0081)
```

Severity is *invariant drift*, not a live leak: RLS is enabled and FORCEd on
all five and `r_branch` already narrows `external` to a matching branch, which
a supplier principal does not carry. Left alone, a later policy change could
widen these tables to counterparties with nothing failing.

Fixed by **`server/drizzle/0083_external_deny_new_tables.sql`** (policy-only;
`schema.ts` untouched, `drizzle-kit generate` still reports no schema changes;
every statement guarded for re-run).

**A correction worth recording.** The first draft of 0083 gave all five the
flat `app_scope() <> 'external'` denial. That was wrong for `rbac_matrix`, and
it broke three previously passing tests. `loadPermsMatrix`
(`src/routes/rbac-matrix.ts:40`) selects the org's cells *through the
requesting principal's own RLS transaction* and falls back to static `PERMS`
when it reads no rows. Denying `external` there does not harden the matrix — it
blinds the loader to a supplier's own grants, so a cell an owner wrote to widen
the `supplier` role collapses to static `PERMS` and the request 403s.
`rbac-matrix-enforcement.test.ts:332` pins exactly that grant. `rbac_matrix`
now takes the shape 0069 gives `org_decisions`: readable by the scope it
governs, never writable by it. Verified both ways — the invariant holds and the
grant works.

Latent sibling, not changed: 0082 denies `self` on `rbac_matrix` for reads as
well as writes, on the argument that no customer role holds a matrix grant.
That is the argument just disproved for suppliers. If an org ever grants a
customer role through the matrix it will fail identically. Left as-is because
`customer-self-scope` pins the denial; flagged as `GAP-004`.

### FIX-002 — document upload failed closed on every non-POSIX host

`src/storage/documents.ts` `safePath` tested containment with a string prefix:

```js
if (resolved !== root && !resolved.startsWith(`${root}/`))
```

The hardcoded `/` is false for every key on Windows, where `resolve` returns
`C:\…\documents\<org>` — including the server's own freshly generated key. All
four Document Management tests failed, the first with
`400 Invalid storage key` before a byte reached disk. It failed *closed*, so
nothing escaped `root`; it made the feature unusable off Linux. Replaced with a
`relative`-based check that holds on either separator.

`src/storage/media.ts:164` carries the identical bug and an identical
fail-closed consequence. Not changed here: a dedicated branch
(`fix/media-windows-paths`) exists for it and no test currently exercises it on
this host. Flagged as `GAP-003`.

### FIX-003 — `check-store` gate failed only off Linux

`scripts/check-store-metadata.mjs` stripped a trailing newline with `/\n$/`,
leaving the `\r` of a CRLF checkout attached. The URL rule
`/^https:\/\/\S+$/` cannot match `\r`, so the gate reported all six App Store
URLs as "not an https URL" while the committed files were correct. Now
`/\r?\n$/`. Gate passes.

### FIX-004 — `writers-coverage` asserted more than the invariant it protects

The test required a `WRITERS` entry for every `writable` collection, which
`rbacMatrix` does not have. The failure mode it guards — the generic router
silently registering no write routes (F-039) — structurally cannot occur for a
`bespoke` collection: `registerCollectionRoutes` does `if (def.bespoke)
continue` (`src/routes/collections.ts:180`) before `WRITERS` is ever consulted.
`rbacMatrix` is served by `routes/rbac-matrix.ts` (registered at
`src/app.ts:854`, GET/POST/PATCH/DELETE/bulk, own contract schemas, `admin`
gate, audit, and `rbac-matrix-enforcement.test.ts` for cover).

The assertion now exempts `bespoke` collections — and, so the exemption cannot
become a way to silence the F-039 check, a **new** assertion requires every
`bespoke` writable collection to actually declare a route for its path. Exactly
one collection is in scope today (`grep -c 'bespoke: true'` → 1), so the new
assertion is not vacuous. 5 tests pass where 4 ran before.

---

## Evidence index

| Artifact | Location |
| --- | --- |
| Server suite, first run (15 failures) | scratchpad `server-suite-full.log` |
| Server suite, final run (8 failures) | scratchpad `server-suite-final.log` |
| Recovered copies of this session's changes | scratchpad `salis-recovery/` |

Scratchpad paths are session-scoped and will not outlive this session; the
changes themselves are in the working tree.
