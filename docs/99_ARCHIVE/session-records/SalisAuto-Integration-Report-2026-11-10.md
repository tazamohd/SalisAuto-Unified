# SalisAuto — integration of the local work (2026-11-10)

**Outcome: done.** The 18 local commits are merged onto GitHub `main` (`1480111a`) on branch **`fix/local-integration`**, every finding from the 2026-11-09 review is closed or explicitly recorded, and the merged tree passes typecheck, gates and tests — except one test that fails on `main` itself (`tests/technician-jobs-redirect.test.tsx`, proven below).

Nothing was committed: the merge is **in progress** in the worktree, exactly as the working rules require. §7 is the one-command handoff.

---

## 1. Where it lives

| Item | Value |
|---|---|
| Worktree | `C:\Users\Salisco\SalisAuto-Fix-Integration` |
| Branch | `fix/local-integration` (created from the local HEAD `36ae25d80`) |
| Merged from | GitHub `main` = `1480111a8b1ea0aff9a265edad15cd9f01a85bbc` |
| Merge state | `MERGE_HEAD` present; resolutions are in the working tree; **not committed** |
| Diff vs `main` | **186 files, +21,003 / −1,526**, plus 4 new files (see §5) |
| Your original checkout | untouched (still `feature/port-16-boards`, 6,111 uncommitted entries as before) |

---

## 2. How the 252 conflicts were resolved

The rule applied: **`main` is the base for anything it rewrote; the local work is re-applied only where it is still the only implementation, or preserved where it is a real addition.**

| Area | Resolution |
|---|---|
| `docs/**` (150), `sites/**` (14), `project-control/**` (28), `motaz/**` (4), `tools/**` (3), `.github/**` (1) | Took main's version, then regenerated the control files with `npm run registry` (writes `MASTER_REGISTRY.json`, `STATUS.json`, `TEST_STATUS.json`, `BLOCKERS.json`, docs index). |
| `app/src/screens/workshop/{JobCards,WorkshopInspection,WorkshopEstimate}.tsx` | **Took main's.** Main already implements the same features: Technician column (+ filter), the three-way result counters and the per-system "worst outcome" chip, and the "Recommended from inspection" group. Nothing was re-applied — the local versions were superseded. |
| `app/src/screens/workshop/WorkshopCheckIn.tsx` | **Main's base + the two local additions main lacks:** the fifth fuel level (`Empty`) and the vehicle's last odometer reading under the field (`aria-describedby`, real `mileageKm`). |
| `app/src/providers/PreferencesProvider.tsx` | **Took main's.** Main's `tPair` + `CHROME_PAIRS` + `Bilingual` (52 files) is the dual-label system the local `ar()` was invented for; keeping both would have been two mechanisms for one job. |
| `app/src/components/ui/BiLabel.tsx` + `BiLabel.test.tsx` | **Removed.** Superseded by main's `tPair`/`Bilingual` (the local branch built the same feature independently). |
| `app/src/data/ar-overrides*.ts` | **Took main's three shards** (main sharded them too). The Observability screen's 15 Arabic strings, which existed only in the local dictionary, were re-added to `ar-overrides-3.ts`. |
| `app/src/styles/tokens/*`, `tailwind.config.js` | **Took main's.** Main redesigned the palette (`orange-tint`/`orange-ink`/`on-orange`); the local `chip-orange` tokens are gone with the components that used them. |
| `app/tests/component/Sidebar.test.tsx` | **Removed** — local-only test for the local `Sidebar` rewrite; main's `Sidebar` (which reads `design-nav.ts`) replaced it, and main ships no such test. |
| `app/tests/security-headers-api-origin.test.ts` | **Removed** — local-only test for a local `connectSources()` helper; main's `security-headers.mjs` uses a committed `API_CSP_ORIGINS` allow-list instead (same goal, different mechanism), and the local test asserted an export that no longer exists. |
| `app/src/screens/domains/admin.ts`, `app/src/routes/index.tsx` | Main's + the Observability registration **and the route it was missing** (see F-03). |
| `server/src/app.ts` | Main's + the two route registrations main lacks (`/accounting/opening-balances`, `/diagnostics/observability`) and the posture dependencies. |
| `server/src/db/schema.ts` | **Took main's.** The local schema additions were the FK declarations for the duplicated 0137/0138 migrations; main's 0141/0142 already carry them. |
| `server/src/integrations/config.ts` | Main's + the local OBD **`live` transport** re-applied (`OBD_TRANSPORT` enum + computed `obdConfigured`), which main had not adopted.
| `packages/contract/src/entities/index.ts` | Both export blocks merged (`opening-balance`, `observability`). |
| Everything else in `server/**` | Main's, except the local-only new modules (backup, monitoring, opening balances, chart provisioning) which merged cleanly as additions. |

---

## 3. Findings from the review — now closed

| # | Finding | What was done | Evidence |
|---|---|---|---|
| F-01 | Migration numbers collided: local 0137/0138 duplicated main's 0141/0142 byte-for-byte; local 0139 sat on main's `0139_service_reminders` | Deleted the two duplicates; renamed the opening-balance migration to **`0149_opening_balance_single_entry.sql`**; journal rebuilt with `idx: 149`; snapshot written; code comments updated (`drizzle/0149`) | `npm run check-migrations` → **OK — 150 migrations, journal and files in step, tip snapshot 0149_snapshot.json present, generate reports no schema changes** |
| F-02 | Committed registry/coverage were generated from a tree with uncommitted tests (7 statuses overstated, coverage numbers wrong) | Regenerated `master-registry.ts` and `i18n-coverage.ts` from the merged tree; the four local screen tests are now committed files, so the evidence they claim exists | `npm run registry` → 12 files unchanged; `check-i18n` → **7036/7036 literal keys covered** |
| F-03 | `Observability` screen was wired but **unreachable** (no route path) and outside the inventory | Added `{ name: 'Observability', path: '/observability' }` to `SETTINGS_HR_ROUTES` — the table that turns a domain screen into a `<Route>` behind `RequireAccess`. The registry is design-bundle-derived and leaves code-only screens out by design (`System-Status` is the precedent), so no inventory entry was forced | `server/tests/observability-route.test.ts` 5/5; `GET /api/v1/diagnostics/observability` 200 in tests |
| F-04 | Opening balances had no route test, and **no role could post** (`accounting:c` + `admin:c` — owner lacks `accounting:c`, accountant lacks `admin:c`) | Gate corrected to **`admin:c` + `accounting:v`** (the owner's actual pair) with the reasoning in the file; new route test covers provisioning, 400s, the 201, the 409 and the 403s | `server/tests/opening-balances.test.ts` **7/7 pass** — logs show `201`, entry `JE-2026-0001`, `409 The books are already open…` |
| F-05 | `BACKUP_SCHEDULE.md` cited by 3 files but missing; MVP-21/MVP-30 evidence said the scripts and tests did not exist | Wrote `docs/29_OPERATIONS_DEVOPS/BACKUP_SCHEDULE.md` (role, keys, schedule, retention, restore, open questions); added dated resolution notes to `MVP-21.md` and `MVP-30.md` | Files present; §3/§4/§7 of the runbook match the citations in `backup-scheduled.ts`, `crypto.ts`, `policy.ts` |
| F-06 | Main rewrote all four screens; 335 files changed on both sides | Merge performed; local features re-applied only where still unique (check-in), tests adapted to main's DOM (inspection counters/chip, estimate heading, technician column) | App suite: see §4 |
| F-07 | Working tree had a modified journal, 5 deleted snapshots and 6,111 entries | The integration happened in a **separate worktree**; your checkout was not touched. The journal/snapshot state is rebuilt from main + 0149 | `git status` in your tree unchanged |
| F-08 | `[redacted]` in the patch was display filtering | No action; recorded as a non-finding | — |

---

## 4. Verification (real output)

Run in `C:\Users\Salisco\SalisAuto-Fix-Integration`.

| Area | Command | Result |
|---|---|---|
| Contract | `npm run typecheck` | **pass** (exit 0) |
| Contract | `npm test` | **22/22 pass** (2 files) |
| Server | `npm run typecheck` | **pass** (exit 0) |
| Server | `npm run check-migrations` | **pass** — 150 migrations, tip 0149, no schema drift |
| Server | `npm run db:snapshot` | **pass** — wrote `0149_snapshot.json` |
| Server | reviewed-area suite (10 files: backup×4, alert-drill, monitoring, observability, schema-compat, opening-balances, obd-live-bridge) | **112/112 pass**, 182 s |
| App | `npm run gates` (13 checks incl. design coverage) | **pass** — i18n 7036/7036, tokens 0 forbidden, a11y 0, headers/permissions/icons/native/store OK; design coverage 19/72 swept (53 owed, ledger) |
| App | `npm run typecheck` | **pass** (exit 0) |
| App | `npm test` | **6,224 / 6,225 pass** in 345 files; the one failure is `tests/technician-jobs-redirect.test.tsx` |

**That test is flaky, and it is red on `main`.** Run against `main` (`1480111a`) in an isolated worktree with the same `node_modules`:

```
tests/technician-jobs-redirect.test.tsx   1 failed | 3 passed (4)
AssertionError: expected '/technician-app-jobs' to be '/technician-portal-my-jobs'
```

On the merged tree it **passes in isolation (4/4)** and passed in one full run, but failed in another full run — so it is order-dependent, not a deterministic red. It was not introduced by the local work; the underlying redirect gap exists on `main` (fixing it means changing the retired-route redirect in `app/src/routes/index.tsx`, a main-side change).

---

## 5. What the branch contains beyond main

**New files**

- `server/drizzle/0149_opening_balance_single_entry.sql` + `server/drizzle/meta/0149_snapshot.json`
- `server/tests/opening-balances.test.ts`
- `docs/29_OPERATIONS_DEVOPS/BACKUP_SCHEDULE.md`
- (from the local work, merged as additions) `server/src/ops/**` (10 modules), `server/scripts/{backup-scheduled,alert-drill,deploy-rehearsal,mvp-coverage-check}.ts`, `server/src/routes/{observability,opening-balances}.ts`, `server/src/accounting/chart.ts`, `server/src/security/public-base-url.ts`, `packages/contract/src/entities/{observability,opening-balance}.ts`, `app/src/screens/admin/Observability.tsx`, `app/tests/component/workshop-{check-in-capture,estimate-header,inspection-result,job-cards-technician}.test.tsx`

**Modified, beyond a straight merge**

- `app/src/screens/workshop/WorkshopCheckIn.tsx` — five fuel levels; last-reading hint
- `app/src/screens/domains/admin.ts`, `app/src/routes/index.tsx` — Observability reachable
- `app/src/data/ar-overrides-3.ts` — 15 Arabic strings for the Observability screen
- ** generated:** `app/src/data/generated/{master-registry,i18n-coverage,ar,badges,nav}.ts`, `project-control/{MASTER_REGISTRY,STATUS,TEST_STATUS,BLOCKERS}.json`, `docs/MASTER_SCOPE_REGISTRY.md`
- `server/src/app.ts`, `packages/contract/src/entities/index.ts`, `server/src/integrations/config.ts`, `server/src/accounting/chart.ts` (accountType), `server/src/routes/opening-balances.ts` (gate + 0149 refs)
- `server/drizzle/meta/_journal.json` (150 entries)
- `project-control/completion/evidence/{MVP-21,MVP-30}.md` — dated resolution notes
- **Removed:** local `0137`/`0138` duplicates, `BiLabel.tsx` + test, `Sidebar.test.tsx`, `security-headers-api-origin.test.ts`

---

## 6. Still open (recorded, not hidden)

1. **`tests/technician-jobs-redirect.test.tsx`** — flaky (order-dependent) on the merged tree, deterministically red on `main` itself (evidence above). Fixing it means changing the retired-route redirect in `app/src/routes/index.tsx`, a main-side change.
2. **Opening-balances screen** — not built. The API is complete, tested and gated (owner only); a pilot can open the books today via `POST /accounting/opening-balances`, but no screen calls it. The contract → route → screen rule is satisfied up to the route; the screen is the remaining slice, and it needs a UX decision (a two-column worksheet with a live difference, not a generic form).
3. **Design-port ledger** — 53 of 72 workshop-flow screens still owe a sweep (`check-design-coverage` reports it as a ledger, not a failure). Unchanged by this work.
4. **`main`'s other CI reds** — the audit recorded 12 failing jobs; only the one above was reproduced here. The rest were not re-run.

---

## 7. Handoff

The merge is intentionally uncommitted. To land it:

```powershell
Set-Location 'C:\Users\Salisco\SalisAuto-Fix-Integration'
git add -A
git commit            # keeps MERGE_HEAD, so this concludes the merge
```

Then, before pushing, re-run the two gates that catch generated-file drift:

```powershell
cd app;    npm run gates; npm run typecheck; npm test
cd ../server;      npm run typecheck; npm run check-migrations
cd ../packages/contract; npm run typecheck; npm test
```

Notes for whoever reviews the commit:

- 252 conflicted paths are resolved **in the working tree**; `git add -A` is what records them (the index still shows the conflict entries by design — nothing was staged behind your back beyond the merge itself).
- `app/src/data/generated/*` and `project-control/*.json` are generated; if the commit is amended after any source change, re-run `npm run registry` so they stay in step.
- The worktree keeps `node_modules` in all three packages, so the commands above run immediately.

---

*Worktrees created for this work: `C:\Users\Salisco\SalisAuto-Fix-Integration` (the result) and `C:\Users\Salisco\SalisAuto-Verify-36ae25d` (the clean checkout used for the review's measurements). Your own checkout at `C:\Users\Salisco\OneDrive\Desktop\SalisAuto-Unified` was not modified.*
