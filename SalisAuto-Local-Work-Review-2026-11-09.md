# SalisAuto — review of the local-only work (2026-11-09)

> **Update 2026-11-10:** every finding below has been addressed on branch `fix/local-integration` (merged onto `main`, left uncommitted). See **SalisAuto-Integration-Report-2026-11-10.md** for what was done and the verification output.

**Scope.** The two review patches produced on 2026-11-09 (`SalisAuto-UI-review-20261109-162753.patch`, `SalisAuto-backend-review-20261109-162753.patch`) and the commits behind them.

**Method.** The patches are two-dot diffs (`main` vs local HEAD), so they mix the local work with main-side work the local branch lacks. Every finding below was re-derived from a three-dot diff (`merge-base → local HEAD`) in the audit clone `C:\Users\Salisco\SalisAuto-Audit-20261109-153639`, then verified by running the project's own gates in a clean checkout of the reviewed commit (`C:\Users\Salisco\SalisAuto-Verify-36ae25d`).

**Refs.**

| Ref | SHA | Note |
|---|---|---|
| Local HEAD (`feature/port-16-boards`) | `36ae25d8069e2a0afb51ae56181166ff52c6a4e6` | 18 commits ahead of the fork point |
| Fork point (merge-base) | `6bc9b601ded951e609e62ba8aff4f144e753be7e` | cached "main" from the earlier audit |
| GitHub `main` | `1480111a8b1ea0aff9a265edad15cd9f01a85bbc` | 149 commits ahead of the fork point |

Divergence: the local branch changed **498 files (+194,522/−35,848)**; main changed **1,418 files** since the same fork point; **335 files changed on both sides** — including every screen this patch set touches.

---

## 1. Verdict

The local work is **well-engineered and worth preserving**, but it **cannot be merged as-is**. Three things block a clean landing:

1. **Migration numbering collides with main.** Local `0137`/`0138` are byte-identical duplicates of main's `0141`/`0142`; local `0139` sits on a number main already used for a different migration.
2. **Generated artifacts at HEAD are stale** — the committed registry and i18n-coverage files were produced from a tree that contained uncommitted test/screen files, so they overstate coverage.
3. **Main independently rewrote all four workshop screens** the local commits edited; a textual merge will conflict in 335 files, and the four new **screen** tests will not pass against main's screens until they are re-pointed.

None of these is a defect in the code itself: typecheck, gates, unit tests, migration consistency and the snapshot check all pass at the reviewed commit (evidence in §6).

---

## 2. What the 18 commits actually contain

- **UI (in the review patch):** `BiLabel.tsx` (new, 132 lines), Technician column in `JobCards`, five-level fuel capture + last-odometer hint + board-style policy notice in `WorkshopCheckIn`, recommended-line marks + parts/labour subtotals + reference/status header in `WorkshopEstimate`, three-way result tally (OK / Monitor / Needs repair) + per-system outcome chips in `WorkshopInspection`, and 5 new test files (16 tests: `BiLabel` 6, check-in 4, estimate header 3, inspection 2, job cards 1). Net for the reviewed set: **10 files, +770/−28**.
- **UI (outside the patch but part of the same work):** `PreferencesProvider` grew `ar()` and now preloads the Arabic dictionary for every session (**+53/−28**); `ar-overrides.ts` was split into three lazy shards (**+9,642/−9,582** across 4 files).
- **Backend (in the review patch):** opening-balances contract + route + migration; base-chart provisioning (`chart.ts`); the backup subsystem (6 modules: archive, crypto, off-host, policy, run, status); the monitoring subsystem (4 modules: catalogue, on-call roster, paging, posture); the observability route; two operator scripts (`backup-scheduled.ts`, `alert-drill.ts`); contract entities for observability and opening balances. **18 files, +4,000 lines, 0 deletions — all new files.**
- **Ops wiring:** `server/package.json` gained `ops:backup`, `ops:alert-drill`, `ops:deploy-rehearsal`, `check:mvp-coverage`.

**Correction to the patch reading.** `AccountFormModal.tsx` was **not** touched by any local commit. Its whole diff in the UI patch is the reverse of main's newer work (Odoo-derived account types, contract-driven validation, localized refusals, groups/currency/reconcile/archive). The merge must take main's side there.

---

## 3. UI review

**Quality: high.** All four board ports are additive, small and consistent with the surrounding code. Specifically:

- **`BiLabel`** — dual AR/EN labels. The sub-label is `aria-hidden` with its own `lang`, so a screen reader voices each label once and pronounces the other language correctly when selected. The English source is a `label` prop (not children) specifically so `check-i18n` keeps scanning every dual label as a dictionary key — verified: the i18n gate passes and reports every literal key and text prop covered. `biLabelBoth()` exists for loops (rules-of-hooks), `useBiLabel().both` for everything else.
- **`JobCards`** — Technician column on desktop and mobile, `Unassigned` rendered rather than a blank cell, technician names resolved through `rowId()` (so both `_id` and `id` shapes work). One commit, +31/−1.
- **`WorkshopCheckIn`** — adds `Empty` to the fuel ladder (the screen previously could not record a dry tank), shows the vehicle's last odometer reading under the field with `aria-describedby`, replaces the bare orange text with a filled `chip-orange` notice that carries its own ink in both themes, and closes the stage with an action bar. Refusals still come from the server through `StageNotice`; nothing is validated twice.
- **`WorkshopEstimate`** — marks lines that came from an inspection finding (a real `estimateLineId` join, not a fixture), prints parts/labour subtotals as display-only sums while subtotal/VAT/total remain the server's numbers (§5b respected), and titles the screen with the estimate's own `id` + `StatusBadge` only when an estimate exists.
- **`WorkshopInspection`** — a three-way tally (`ok` / `monitor` / `repair`) computed from the findings, and a per-system chip reporting the worst outcome, absent until there is something to report. The `monitor` vs `repair` distinction is the one the estimate needs and the verdict buttons cannot express.
- **Tests** — 16 tests across 5 files (`BiLabel` 6, check-in 4, estimate header 3, inspection 2, job cards 1). They are honest: the estimate-header test asserts the *negative* (no invented `EST-…` reference, no status chip, no subtotal row when no lines exist); the check-in test asserts the real seeded Camry reading (42,180 km); the inspection test seeds findings through the repository and asserts the counts and the worst-first chip; the `BiLabel` tests cover the `aria-hidden` sub-label, its `lang`, the inline form and the `both` string.

**Rules compliance (verified by the gates, not by eye):** no hex literals, logical CSS only, blue/orange tokens only. Every class the new code uses resolves to a token (`chip-orange`, `chip-orange-ink`, `tint-blue`, `salis-blue`, `tint-neutral`, `font-action`) with light and dark values.

**Verdict on the UI:** land it — on top of main's screens, not by merging text.

---

## 4. Backend review

**Quality: high; security handling is careful.** Nothing here calls a government, payment or third-party endpoint.

- **Opening balances** (`packages/contract/.../opening-balance.ts`, `server/src/routes/opening-balances.ts`, `server/src/accounting/chart.ts`, `server/drizzle/0139_...sql`).
  - Contract: integer halalas, one side per line, at least two lines, one line per account, must balance through the same `checkJournalBalanced` the ledger uses, non-zero total, strict objects, real calendar dates.
  - Route: `GET` gated on `accounting:v`; `POST` on **`accounting:c` + `admin:c`** (double gate — a bookkeeping create grant is not enough to open an organization's books). Posts through the same `postJournalEntry` every invoice uses, inside `withTenant`, with audit rows for the entry and for a freshly provisioned chart.
  - "One opening entry per tenant, ever" is enforced twice: a check in the transaction and a partial unique index (`journal_entries_opening_balance_uniq … WHERE source = 'opening_balance' AND deleted_at IS NULL`). The migration adds **no table**, so no new RLS policy is required — `journal_entries` already carries its tenant policies.
  - No invented values: an account the operator did not state stays zero; the route refuses rather than balancing to a guessed equity figure.
- **Backup subsystem** (`server/src/ops/backup/*`, `server/scripts/backup-scheduled.ts`).
  - AES-256-GCM envelope with the JSON header authenticated as AAD, tag at the end (truncation detected), key **fingerprint** (never the key) recorded, decryption to a `.partial` file that is deleted on authentication failure — no plaintext left behind.
  - Off-host is mandatory and has no default: unconfigured `BACKUP_OFFHOST` refuses with the variable names. Directory and S3 drivers; object keys are path-traversal-checked; uploads are verified by a fresh listing, the manifest is written **last**, retention never prunes the newest dump and never touches objects it did not write.
  - A `pg_dump` that cannot be listed is not a backup; encryption is proven by decrypting and comparing the plaintext hash before upload; media failure does not discard the database backup; a database failure aborts before upload.
  - Requires a `BYPASSRLS` role for the dump and refuses by name if the role cannot bypass — correct under FORCE RLS, and honest about why.
  - Status is a **file**, not a table, so the alert works while the database is broken; the Prometheus textfile carries six series and an honest `rpo_seconds` (a daily dump does not meet the one-hour RPO, and the record says so).
- **Monitoring subsystem** (`server/src/ops/monitoring/*`, `server/scripts/alert-drill.ts`).
  - 21-entry alert catalogue over the seven required surfaces, each with bilingual summaries, the ON_CALL alert ids it implements, and the responder **role** (never a name).
  - Entries that no metric can express are marked `host` / `cron` / `sql-check` / `file-check` with the reason, instead of being silently absent.
  - The roster is the operator's file; the loader refuses placeholders (example.com domains, "set-by-operator" names) and refuses a class without both a primary and a secondary. Paging reuses the transactional SMTP sender and its per-recipient budget.
  - The drill distinguishes `refused` (no transport) from `failed` (transport refused), exits non-zero when a page did not happen, and marks every record and message as a drill.
  - The script guards `import.meta` entry-point detection so importing it in a test does not `process.exit`.
- **Observability route** (`GET /diagnostics/observability`): `settings:v`, reads process state only, no `withTenant` — justified in the file: it must answer while the tenant database is degraded. `codePresent` vs `enabled` is the honest distinction the earlier audit asked for.
- **`.env.example`:** only variable **names** were added (`BACKUP_*`, monitoring keys). Compliant.

**Gov-access.** The reviewed work adds **no new government or regulated-authority dependency and no adapter**; it only *names* existing surfaces in alert text. `docs/gov-access/REGISTER.md` already carries G-06 (ZATCA) and G-16 (Moyasar) with the exact stop files and "no live access" status, and a note about the backup lane's PDPL-adjacent dumps. No register edit was made because this review changes no code.

---

## 5. Findings

### F-01 — Migration numbering collides with main (blocker)

| Local file | Main file with the same number | Reality |
|---|---|---|
| `0137_money_stock_reference_integrity.sql` | `0137_part_branch_stock.sql` | local 0137 is **byte-identical** to main's **0141** |
| `0138_ownership_reference_integrity.sql` | `0138_vehicle_history_shares.sql` | local 0138 is **byte-identical** to main's **0142** |
| `0139_opening_balance_single_entry.sql` | `0139_service_reminders.sql` | unique local work on a taken number |

`git diff` between local 0137 and main 0141, and between local 0138 and main 0142, is empty. Main occupies 0137–0148. A straight merge would leave two different files per number and a journal whose `idx` 137–139 maps to two tags at once; `check-migrations` would fail and a real database would have applied a different `0137` than the file now named that.

**Fix:** drop local `0137`/`0138` (main's 0141/0142 are the same SQL), renumber `opening_balance_single_entry` to **`0149`**, append journal `idx: 149`, run `npm run db:snapshot`, then `npm run check-migrations`.

### F-02 — Generated registry and coverage at HEAD are stale (high)

Verified in the clean checkout: `npm run gates` (which runs `npm run registry`) **modifies two committed files**.

- `master-registry.ts`: `REGISTRY_GENERATED_AT` 2026-10-27 → 2026-11-09, and **seven entries downgrade** from `PRODUCTION_READY`/`TESTED` to `DATA_BACKED` (Admin audit log, Customer app home, Admin Profile, Admin Settings, AI Workflow Builder, two feature-map screens). Their `e2eContent`/component-test evidence is **not in the commit**.
- `i18n-coverage.ts`: literal keys 6,681 → 6,562, covered 6,620 → 6,562, dynamic sites 1,884 → 1,726.

Cause: the generated files were produced in a working tree that contained **26 untracked test/e2e files** (`app/e2e/rtl.spec.ts`, `states.spec.ts`, `visual.spec.ts`, `app/tests/component/customer-app-home.test.tsx`, `admin-settings.test.tsx`, `workflow-builder-wiring.test.tsx`, …). The commit counts that evidence; a fresh checkout does not have it.

**Fix:** regenerate and commit the generated files with the merged tree, and decide which of the 26 test files are ready to commit (they are currently the only holders of that evidence).

### F-03 — The Observability screen is not in the inventory (medium)

`app/src/screens/admin/Observability.tsx` exists, is imported in `screens/domains/admin.ts`, and is routed in `routes/index.tsx`; `app/src/screens/admin/api.ts` calls `diagnostics/observability`. But `master-registry.ts` and `project-control/MASTER_REGISTRY.json` contain **zero** occurrences of it — the registry is built from the inventory (`screens.ts` / `MASTER_REGISTRY.json`), not from screen files, so the screen remains one of the 56 recorded orphans and is invisible to coverage and status reporting.

**Fix:** add the entry beside its neighbours and rerun `npm run registry`.

### F-04 — Opening balances is a backend-only slice (medium)

Contract ✅, route ✅, migration ✅ ... and then nothing: **no server test** mentions `openingBalance`, and **no screen** calls `/accounting/opening-balances`. The repo rule is contract → route → screen; the route's RBAC, the duplicate refusal, the chart provisioning and the posting path are therefore unexercised outside the contract's own 11 unit tests.

**Fix:** a route test (fresh tenant → chart provisioned, entry posted, trial balance zero, second attempt 409, non-owner 403) and either the screen or an explicit decision to defer it.

### F-05 — `BACKUP_SCHEDULE.md` is cited but does not exist (medium)

`docs/29_OPERATIONS_DEVOPS/BACKUP_SCHEDULE.md` is referenced by `backup-scheduled.ts` (§3), `crypto.ts` (§4) and `policy.ts` (§7) — and by `REGISTER.md`, which already notes that it "does not exist". `MVP-21.md` records it as gap G2 and `MVP-30.md` repeats it. The evidence files are now **stale in the pessimistic direction**: they say "no npm script, no tests", but at HEAD `ops:backup` exists and five backup/alert test files exist.

**Fix:** write the runbook (schedule, BYPASSRLS role, key custody, retention, the 7-year ZATCA archive question, restore) or point the three citations at `BACKUP_RESTORE_DRILL.md`; then update MVP-21/MVP-30.

### F-06 — Merge strategy for the four screens (high)

| File | Local | Main since fork |
|---|---|---|
| `JobCards.tsx` | 1 commit, +31/−1 | 5 commits, +375/−192 |
| `WorkshopCheckIn.tsx` | 1 commit, +71/−16 | 2 commits, +145/−115 |
| `WorkshopEstimate.tsx` | 1 commit, +113/−6 | 3 commits, +504/−212 |
| `WorkshopInspection.tsx` | 1 commit, +94/−5 | 1 commit, +401/−332 |
| `PreferencesProvider.tsx` | 2 commits, +53/−28 | 3 commits, +57/−23 |

Main rewrote all four screens and evolved the same provider. The local additions are small and mostly additive, so the cheapest correct path is **take main's file, then re-apply the local feature by hand** (technician column; Empty fuel level + last reading + notice; recommended marks + subtotals + header; tally + system chips; dual labels). `BiLabel` and its six tests are new files and merge cleanly — but the four **screen** test files assert local-only behaviour and will fail against main's screens until re-pointed.

### F-07 — Working-tree hazards (high, operational)

The reviewed commit is clean, but the checkout it lives in is not: **5,355 untracked, 686 deleted, 70 modified** entries, including `server/drizzle/meta/_journal.json` modified and five `meta/*_snapshot.json` deleted, plus a parallel untracked WIP line (`app/src/data/http/**`, `app/src/screens/inventory/**`, `server/src/auth/**`, `server/src/db/seed.ts`, `server/src/routes/diagnostics.ts`, two untracked server tests). None of that is in any commit. Committing the tree as-is would publish a journal that disagrees with both the local migrations and main's.

**Fix:** stash/branch the WIP, restore the journal and snapshots to HEAD, and keep the reviewed commit as the merge source.

### F-08 — Not a finding (recorded to close it)

The `token=[redacted] ? page.NextContinuationToken : undefined` text visible in the attached patch is **display filtering**; the committed line is `token = page?.IsTruncated ? page.NextContinuationToken : undefined`. No defect.

---

## 6. Verification evidence

Run against a clean detached checkout of `36ae25d80` (`git worktree add --detach`) with `npm ci` in each package. Postgres 16 was reachable on `127.0.0.1:5432`; the server suite used its own `salis_auto_test` database and the local `.env` values, injected into the process without printing them.

| Area | Command | Result |
|---|---|---|
| Contract | `npm run typecheck` | **PASS** (exit 0) |
| Contract | `npm test` | **PASS** — 2 files, **22/22 tests** (incl. 11 opening-balance tests) in 0.5 s |
| App | `npm run gates` (12 gates: registry, assertions, no-fake, tokens, UX, i18n, a11y, headers, permissions, icons, native, store) | **PASS** — i18n "every literal t() key and text prop has an Arabic translation"; a11y 0 issues; tokens/headers/permissions/icons/native/store OK |
| App | `npm run typecheck` | **PASS** (exit 0) |
| App | `npm test` | **PASS** — **307 files, 5,973 tests passed** + 1 expected fail; 177 s. New tests confirmed: `workshop-inspection-result` (2), `BiLabel` (6), `workshop-check-in-capture` (4), `workshop-estimate-header` (3), `workshop-job-cards-technician` (1) |
| App | `npm run registry` side effect | **DIRTY** — see F-02 (two committed generated files change) |
| Server | `npm run typecheck` | **PASS** (exit 0) |
| Server | `npm run check-migrations` | **PASS** — "140 migrations, journal and files in step, tip snapshot 0139_snapshot.json present, generate reports no schema changes" |
| Server | `npm run db:snapshot` | **PASS / idempotent** — rewrote `0139_snapshot.json` with an identical blob (`5bf41f4f…`), CRLF-only difference |
| Server | `npm test` (full suite) | **Started, not completed** — single-file config (`fileParallelism: false`, shared DB). **21 of 298 files finished with 0 failures** before it was stopped; projected ~2 h. **Not claimed as passed.** |
| Server | targeted reviewed-area suite (`vitest run` on the 8 files below) | **PASS** — 8 files, **89/89 tests** in 29 s: `backup-crypto-archive` 13, `backup-offhost` 13, `backup-policy` 14, `backup-scheduled` 9, `alert-drill-paths` 5, `monitoring-alerting` 20, `observability-route` 5, `schema-compat` 10 |

**Server suite (`npm test`, 298 test files, DB-backed):** the full run was started against the clean commit and stopped after 21 files (0 failures) because the suite is deliberately single-file — every file drops, recreates and seeds `salis_auto_test` — and projected to roughly two hours. The reviewed backend code is covered instead by the targeted 89-test run above, which passes. The remaining ~277 files were not run.

**Not run / not verified:** Playwright/E2E suites; the three Vercel deployments; any real database's applied migration state beyond the test harness; main's own suites at `1480111a`. The parallel untracked WIP in the working tree was **not** reviewed.

---

## 7. Landing plan (recommended order)

1. **Preserve and clean.** Branch/stash the working-tree WIP; restore `server/drizzle/meta/_journal.json` and the five deleted snapshots to HEAD. Do not commit the tree as-is (F-07).
2. **Rebase the 18 commits onto main**, resolving the four screens by *taking main's file and re-applying the local feature* (F-06). Keep `BiLabel.tsx` as-is.
3. **Renumber the migration**: drop local 0137/0138, move opening balances to `0149`, journal `idx: 149`, `npm run db:snapshot`, `npm run check-migrations` (F-01).
4. **Re-point the four test files** at the merged screens; keep their assertions (they encode real requirements: empty fuel level, last reading, recommended marks, three-way tally, technician column).
5. **Regenerate the registry and coverage** and commit them with the tree; add the Observability entry to the inventory (F-02, F-03).
6. **Close the opening-balance slice**: route test, then the screen or a recorded deferral (F-04).
7. **Write `BACKUP_SCHEDULE.md`** or repoint the citations, and refresh MVP-21/MVP-30 evidence (F-05).
8. **Re-run** from `app/`: `npm run gates && npm run typecheck && npm test`; from `server/` and `packages/contract/`: `npm run typecheck && npm test`.

---

*Report generated 2026-11-09; verification runs completed 2026-11-10. No repository file was modified by this review; the only writes were the clean verification worktree under `%USERPROFILE%\SalisAuto-Verify-36ae25d` and this report.*
