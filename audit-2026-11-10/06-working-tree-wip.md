# Lane 6 — The uncommitted working tree (what is half-built)

**Tree B (read-only):** `C:\Users\Salisco\OneDrive\Desktop\SalisAuto-Unified`
**Branch:** `feature/port-16-boards` at `36ae25d80` ("docs: Phase 2 progress — 4 of 12 screens, plus two corrections", 2026-11-09 09:49 +0300), ahead 5 of `origin/feature/port-16-boards`.
**Tree A (comparison):** `C:\Users\Salisco\SalisAuto-Fix-Integration` — linked worktree of `SalisAuto-Audit-20261109-153639`, branch `fix/local-integration`, `MERGE_HEAD` present, 1,373 uncommitted entries (797 M / 538 A / 35 D / 3 R).
**Date of audit:** 2026-11-10. **Nothing in either tree was modified.**

---

## 0. Headline

The working tree is **not a half-finished feature branch**. It is a **snapshot of an older working state copied on top of a newer commit**, and the copy is incompatible with the code it landed on:

- `npm run typecheck` in `app/` fails with **197 errors, 197 of them in untracked files, 0 in tracked files** (§3.1).
- `npm run typecheck` in `server/` fails with **12 errors, all in 4 untracked files** (§3.2).
- `npm run check-migrations` fails with **12 problems**: 11 orphan migrations + 1 forked snapshot chain (§3.3).
- 5,035 of the 5,357 untracked files share the mtime **2026-10-08**, four weeks before the HEAD commit that is supposed to contain the work (§2).
- 68 of the 70 "modified" files are **byte-identical to HEAD** (same blob hash, zero diff) — stat noise, not edits (§2.1).

Net effect: **nothing in the untracked set can be committed as-is**, and **nothing in it is load-bearing for the committed app** (no tracked file imports any untracked module — verified by scan, §4.1). The single item with real value is the inventory UI cluster, and it needs a port, not a commit.

---

## 1. Inventory table

Measured with `git status --porcelain=v1 -uall`. The brief said 5,355 / 686 / 70 / 6,111; I measure **5,357 / 686 / 70 / 6,113**. The 2-file delta is not material (untracked set drifts as audits run); every number below is from my own run.

### 1.1 Totals

| Status | Entries | What it actually is |
|---|---|---|
| `??` untracked | **5,357** | 132 app, 37 server, **5,188 non-product** (design bundles, archive sites, tooling, audits) |
| ` D` deleted | **686** | 681 non-product files in 8 archive trees + **5 drizzle snapshots** in `server/drizzle/meta` |
| ` M` modified | **70** | **2 real** (`_journal.json`, `server/package-lock.json`) + **68 phantom** (identical blob, stat-only) |
| **Total** | **6,113** | |

### 1.2 Untracked by top-level path

| Path | Files | Category |
|---|---|---|
| `project/` | 4,438 | design bundle: `visuals/` 3,543 (screenshots), `handoff/` 319, `app pages/` 306, `screens/` 210 |
| `apps-v2/` | 400 | a second app skeleton (`apps-v2/apps` 378) — not part of this product |
| `app/` | 132 | **product WIP** — see 1.3 |
| `legacy/` | 132 | `gms-design-system` 86, `erp-scaffold` 45 |
| `audits/` | 81 | `video-series` 78 |
| `server/` | 37 | **product WIP** — see 1.4 |
| `project-control/` | 21 | `delivery-control-center` 19 (static dashboard) |
| `sites/` | 19 | `salisco` 18 |
| `docs/` | 17 | strategy/API docs incl. `17_API_INTEGRATION/SALIS_EXTERNAL_API_CATALOGUE.md` |
| `obsidian-starter-kit/` | 16 | unrelated template |
| `motaz/` | 11 | agent dashboard HTML |
| `chats/` | 8 | transcripts |
| `site/` | 6 | marketing pages |
| `platform/` | 2 | leftover of a deleted tree |
| `Claude outputs/` | 2 | agent output |
| root singles | 32 | 27 shell-fragment artifacts, `netlify.toml`, `build/`, `SAIP`, 2 real reports |

### 1.3 `app/` (132 untracked)

| Sub-path | Files | Notes |
|---|---|---|
| `app/src/` | 82 | 81 modules + `data/auth.test.ts` |
| `app/tests/` | 18 | 5 auth, 3 portal/inventory integration, 7 `component/`, 3 `unit/` |
| `app/e2e/` | 8 | `axe`, `data-table`, `keyboard`, `nav-journey`, `redirects`, `rtl`, `states`, `visual` |
| `app/public/` | 9 | 7 logo SVGs/PNGs + 2 web fonts |
| `app/scripts/` | 1 | `check-registry-ratchet.mjs` |
| `app/` root | 14 | `postcss.config.js`, `route-redirects.json`, `test-barrel.mjs` + **11 junk dirs** (`app/{`, `app/(e.name+'`, …) |

### 1.4 `server/` (37 untracked)

| Sub-path | Files | Notes |
|---|---|---|
| `server/drizzle/` orphan SQL | 11 | 680 lines, numbers that collide with tracked ones — §3.3 |
| `server/drizzle/meta/` snapshots | 16 | **399,047 lines** of resurrected JSON (`0001`…`0087`) |
| `server/src/auth/` | 3 | `jwt.ts` 38, `rbac.ts` 58, `rbac-data.ts` 798 |
| `server/src/db/` | 3 | `seed.ts` 67, `seed-data.ts` 1,588, `migrate.ts` 18 |
| `server/src/routes/` | 1 | `diagnostics.ts` 46 |
| `server/tests/` | 2 | `rbac-matrix.test.ts` 308, `workflow-definitions.test.ts` 183 |
| `server/package-lock.json` | 1 | 458 deletions, 0 insertions |

### 1.5 The 686 deletions

No `app/` or `server/` source is deleted. The only product-tree deletions are 5 drizzle snapshots.

| Tree | Files | Tree | Files |
|---|---|---|---|
| `docs/brand-kit` | 129 | `project/a` | 40 |
| `project/b` | 91 | `marketing/store` | 36 |
| `sites/salisco-next` | 69 | `docs/_WRITING` | 32 |
| `tools/brand-identity` | 67 | `tools/agent-company-map` | 17 |
| `tools/opencode` | 59 | `project/c` | 15 |
| `platform/super-app` | 58 | `tools/docs` | 14 |
| `site/ar` | 14 | `sites/salisauto` | 10 |
| `server/drizzle/meta` | **5** | rest | ~30 |

By extension: 223 `.md`, 162 `.svg`, 59 `.png`, 43 `.ts`, 38 `.tsx` (all inside `sites/salisco-next`, `tools/`, `platform/super-app` — a Next.js site and an agent-tooling tree, not SalisAuto), 30 `.html`, 22 `.mjs`, 21 `.py`, 18 `.json`, 11 `.pdf`, 9 `.docx`, 7 `.sql`, 6 `.rar`, 2 `.zip`.

**Why they look deleted:** the directories still exist but hold only fragments — `docs/brand-kit` keeps 2 files of 131, `project/a` 1 file, `sites/salisco-next` 9 of 78. HEAD's blobs are real full files (`docs/brand-kit/logo-original/logo_en_full-colour.svg` = 59,527 bytes, verified with `git cat-file -s`), so this is **not** the LFS-pointer failure that `.gitattributes:1-12` documents. It is an unfinished removal of the non-product trees from the working copy. *Inference*, not proven: the same copy that brought the 2026-10-08 snapshot did not bring these files back.

---

## 2. Dating: this is a restored snapshot, not fresh work

| Evidence | Value |
|---|---|
| Untracked files with mtime **2026-10-08** | 5,035 of 5,357 |
| mtime 2026-10-09 / 2026-09-05 / 2026-10-14 | 133 / 86 / 11 |
| mtime 2026-11-08 – 2026-11-10 | 27, and **all are junk, audits or docs** — none is app/server source |
| HEAD commits | 2026-11-09 09:36 – 09:49 |

Every untracked app/server source file is **at least four weeks older than the commit it would sit on top of**. `git log --all -- app/src/data/http` returns **0 commits**: no ref in this repository ever tracked that directory (the repo does emit sporadic `mmap failed: Invalid argument` on some `git log` calls, so I treat "never tracked" as strong evidence, not proof).

### 2.1 The 70 "modified" files

`git diff --numstat` reports exactly **2** modified files. The other 68 are `project/Stages/**` markdown that `git status` marks ` M` but which are identical to HEAD:

```
$ git hash-object -- project/Stages/README.md
6f12a1213878cb472b752d212c8a5e364f878896
$ git ls-tree HEAD -- project/Stages/README.md
… 6f12a1213878cb472b752d212c8a5e364f878896
$ git diff -- project/Stages/README.md | Measure-Object -Character
0
```

The two real changes:

- `server/drizzle/meta/_journal.json` — **only the `when` timestamps of entries 137–139 changed** (`_journal.json:965,972,979`: `1792912752665 → 1795615400000`, etc.). No entry added, none removed, no tag changed. Entry count 140 = 140 at HEAD.
- `server/package-lock.json` — 458 deletions, 0 insertions, removing the 24 `node_modules/vitest/node_modules/@esbuild/*` platform entries (`server/package-lock.json` first removed entry: `node_modules/vitest/node_modules/@esbuild/aix-ppc64`). Classic lockfile churn from an npm version difference, not a dependency decision.

---

## 3. Cluster verdicts

Verdict vocabulary: **(a)** complete and coherent, **(b)** half-migrated, **(c)** abandoned / superseded.
Disposition: commit as-is / finish then commit / port / discard.

| # | Cluster | Files | Lines | Representative file:line | Verdict | Disposition |
|---|---|---|---|---|---|---|
| 1 | `app/src/data/http/**` + `data/auth.ts` | 8 | 944 | `app/src/data/http/endpoints.ts:14` | (c) | discard |
| 2 | `app/src/screens/inventory/**` | 16 | 3,153 | `app/src/screens/inventory/InventoryScreen.tsx:50` | (b) | **port** |
| 3 | `app/src/components/shell/**` (new shell) | 5 | 412 | `app/src/components/shell/ScreenFrame.tsx:5` | (b) | discard |
| 4 | `app/src/screens/feature/**` | 2 | 953 | `app/src/screens/feature/layouts.ts` (48 errors) | (c) | discard |
| 5 | `app/src/screens/registry/{Customers,Vehicles,registryShared}` | 3 | 708 | `app/src/screens/registry/Registries.tsx:60` | (c) | discard |
| 6 | `app/src/screens/workshop/**` (untracked) | 11 | 1,628 | `app/src/screens/workshop/useStageDraft.ts:22` | (c) | discard |
| 7 | `app/src/screens/ai/**` (untracked) | 5 | 472 | `app/src/screens/ai/Recommenders.tsx:156` | (c) | discard |
| 8 | `app/src/screens/public/{sections/*,Marketplace}` | 10 | 935 | `app/src/screens/public/Landing.tsx:6` | (c) | discard |
| 9 | `app/src/screens/auth/{AuthFormField,OneTimeCodeInput,firstRun}` | 3 | 274 | `app/src/screens/auth/AuthFormField.tsx:52` | (c) | discard |
| 10 | `app/src/lib/**` + `components/ui/{Breadcrumbs,PasswordInput,PipelineStrip}` | 8 | 628 | `app/src/lib/useBreadcrumbs.ts:2` | (b) | discard |
| 11 | `app/src/screens/parts/PartsNetwork*` | 3 | 434 | `PartsNetworkDashboardSpec.tsx:1` | (c) | discard |
| 12 | `app/src/routes/SpecScreenResolver.tsx`, `screens/admin/{SettingsShell,useSystemIntegrations}`, `screens/hr/StaffGap.tsx` | 4 | 257 | `app/src/routes/SpecScreenResolver.tsx:30` | (c) | discard (keep `useSystemIntegrations` idea) |
| 13 | `app/tests/**` | 18 | 1,917 | `app/tests/unit/nav-contract.test.ts:15` | mixed (b) | discard 7 / triage 11 |
| 14 | `app/e2e/**` | 8 | 450 | `app/e2e/axe.spec.ts` | (b) duplicate coverage | discard |
| 15 | `app/` config + assets | 5 + 9 | — | `app/postcss.config.js:1` | (c) wrong for Tailwind 4 | discard |
| 16 | `server/src/auth/{jwt,rbac,rbac-data}.ts` | 3 | 894 | `server/src/auth/jwt.ts:4` | (c) | discard |
| 17 | `server/src/db/{seed,seed-data,migrate}.ts` | 3 | 1,673 | `server/src/db/migrate.ts:3` | (c) | discard |
| 18 | `server/src/routes/diagnostics.ts` | 1 | 46 | `server/src/routes/diagnostics.ts:19` | (b) | discard / rewrite |
| 19 | `server/tests/{rbac-matrix,workflow-definitions}` | 2 | 491 | `server/tests/rbac-matrix.test.ts:11` | (c) | discard |
| 20 | `server/drizzle/*.sql` orphans | 11 | 680 | `server/drizzle/0013_money_and_quantity_invariants.sql:1` | (c) | discard |
| 21 | `server/drizzle/meta/0001…0087_snapshot.json` | 16 | 399,047 | `server/drizzle/meta/0001_snapshot.json:1` | (c) | discard |
| 22 | 5 deleted snapshots | 5 | — | `server/drizzle/meta/0090_snapshot.json` | damage | restore |
| 23 | `server/package-lock.json` | 1 | −458 | — | churn | revert |
| 24 | Shell-fragment artifacts | 39 | 1,141 B total | file named `'` | junk | delete |
| 25 | Non-product mass (`project/`, `apps-v2/`, `legacy/`, `audits/`, …) | 5,188 | — | `project/visuals/` | archive | move out of repo |
| 26 | 681 non-product deletions | 681 | — | `docs/brand-kit/**` | damage | restore |

### 3.1 Cluster 1 — the http layer is a resurrected duplicate of the live seam

`app/src/data/http/{client,endpoints,repository,auth}.ts` is a complete, well-documented HTTP client — and the committed code already says it was deleted:

> `app/tests/unit/http-repository.test.ts:8-11` — "These assertions used to live beside a second, unused client under `src/data/http/` — the same behaviour, tested against code no screen ran. **That directory is gone**…"

The live seam is `app/src/data/repository.ts` → `app/src/data/repository/http.ts` (+ 30 `apis-*.ts` slices), and `repository/active.ts:3` chooses it. The untracked copy declares its own `ENDPOINTS: Record<CollectionKey, string | null>` (`endpoints.ts:14`) against a `CollectionKey` union that has since changed — `endpoints.ts:49` fails typecheck: `'workflowDefinitions' does not exist in type Record<keyof Repository, string | null>`. `data/auth.ts` imports it (`auth.ts:16`, dynamic import at `:54`) and **has zero importers anywhere**.

Verdict **(c) abandoned / superseded**. Disposition: **discard**.

### 3.2 Cluster 2 — inventory screens: complete, coherent, and wired to nothing

16 untracked files, 3,153 lines. `InventoryScreen.tsx` is a real six-tab screen (`:26` `TABS` = overview / alerts / reorder / transfers / pricing / audit; `:50` `export function Inventory({ api }: { api?: MovementApi | null } = {})`), reads `useCollection('parts')`, gates on `useSession().can`, and injects its transport for tests (`movementApi.ts` exposes `httpMovementApi` + `movementUnavailableReason`). It is the most substantive thing in the tree.

But:

- It is **not registered**. `app/src/screens/domains/parts.ts:33` maps `'Inventory-Management'` to the tracked 135-line `InventoryManagement.tsx`. Nothing imports `InventoryScreen`.
- It depends on the untracked shell: `InventoryScreen.tsx:3-4` import `@/components/shell/ScreenFrame` and `commands`, and on `./partFields`, `./PartsTable`, `./PricingTab`, all untracked.
- It carries **49 of the 197** app typecheck errors on its own files: `PartsTable.tsx` (24), `InventoryReportTable.tsx` (12), `PricingTab.tsx` (8), `InventoryScreen.tsx` (4), `MovementHistory.tsx` (1).

Verdict **(b) half-migrated**: complete UI logic, retired plumbing. Disposition: **port** — take the tab structure, the movement/ledger contract and the injected-API pattern into `InventoryManagement.tsx` on the integration branch; do not commit the files.

### 3.3 Clusters 16–19 — the server prototype is incompatible at the import level

`npm run typecheck` in `server/` — **real output, exit 2, 12 errors, all in untracked files**:

```
src/auth/jwt.ts(4,17): error TS2307: Cannot find module 'jsonwebtoken' or its corresponding type declarations.
src/auth/jwt.ts(5,20): error TS2307: Cannot find module 'bcryptjs' or its corresponding type declarations.
src/auth/jwt.ts(17,31): error TS2339: Property 'JWT_SECRET' does not exist on type '() => Env'.
src/auth/jwt.ts(17,60): error TS2339: Property 'ACCESS_TOKEN_TTL' does not exist on type '() => Env'.
src/auth/jwt.ts(28,42): error TS2339: Property 'REFRESH_TOKEN_TTL' does not exist on type '() => Env'.
src/db/migrate.ts(3,26): error TS2307: Cannot find module './index.js'…
src/db/seed.ts(6,25): error TS2307: Cannot find module './index.js'…
src/db/seed.ts(32,43): error TS2339: Property 'DEMO_PASSWORD' does not exist on type '() => Env'.
src/db/seed.ts(46,30): error TS2339: Property 'jobs' does not exist on type 'typeof schema'.
src/routes/diagnostics.ts(15,33): error TS2305: Module '"../integrations/config"' has no exported member 'buildAdapterRegistry'.
src/routes/diagnostics.ts(27,35): error TS7006: Parameter 'a' implicitly has an 'any' type.
```

Corroborating filesystem facts: `server/node_modules/jsonwebtoken` and `bcryptjs` **do not exist**; `server/package.json` lists neither (the shipped auth uses `jose` + `@node-rs/argon2`); `env.ts` exports `env` as a **function** and has no `ACCESS_TOKEN_TTL` / `REFRESH_TOKEN_TTL` keys at all.

Each piece is also redundant:

- `auth/rbac.ts:37` (`can`) + 798-line `rbac-data.ts` re-implement the permission matrix that the server already enforces through `server/src/security/permissions.ts` (`requirePermission`, used at `routes/diagnostics.ts:21`).
- `db/seed.ts:8-9` imports both prototype files; `db/migrate.ts:1-3` is an 18-line runner whose header claims "Applies the Drizzle migrations and seeds" but whose body only calls `seed()` — the real pipeline is `scripts/migrate.ts` (163 lines) and `scripts/seed.ts` (2,454 lines), which is what `package.json` `db:migrate` / `db:seed` actually point at.
- `routes/diagnostics.ts:19` `registerDiagnosticsRoutes` has **no caller** (grep over `server/src` + `server/tests` returns only its definition). The registered route is `diagnostics-hub.ts`.

Verdict **(c) abandoned prototype**. Disposition: **discard all 7 server files**. `diagnostics.ts` is worth a rewrite against `integrations/config.ts`'s current exports if the integrations screen needs it (`app/src/screens/admin/useSystemIntegrations.ts` is its intended consumer, also untracked and unimported).

### 3.4 Cluster 13 — the tests are half island, half orphaned coverage

18 untracked test files. Import scan (`@/` specifiers, resolved and checked against the index):

| Depends only on tracked modules (11) | Depends on untracked modules (7) |
|---|---|
| `auth-chain`, `auth-login`, `auth-onboarding`, `auth-verification`, `inventory-search`, `portal-kiosk`, `portal-surfaces`, `component/{admin-settings,customer-app-home,testids,workflow-builder-wiring,workshop-vehicle-picker}` | `auth-status` → `@/lib/useReducedMotion`; `component/PasswordInput.test` → `@/components/ui/PasswordInput`; `component/workshop-stage-frame.test` → `useStageDraft`; `unit/feature-definitions` → `screens/feature/layouts`; `unit/nav-contract` → `data/nav-journey`; `unit/workshop-vehicle-catalog` → `screens/workshop/vehicle-catalog` |

The 7 die with their subjects. The 11 are the only place in either tree that exercises those flows — tree A has **none** of these file names (checked `app/tests/` and `app/tests/unit/`) — but they were written against the same October snapshot and were not run here (no DB/jsdom run was attempted under this lane's read-only rule; see §7). Verdict **(b)**. Disposition: **discard the 7, triage the 11** — run each against current `main` before deciding; anything green is worth keeping, anything red is a 2026-10 test of a 2026-10 UI.

### 3.5 Clusters 3–12, 14–15 — the app island

- **Shell (3):** `components/shell/ScreenFrame.tsx` imports `PageHeaderProps` (`:5`), `DashboardSkeleton` (`:8`), `DetailSkeleton` (`:9`) — none of which the current `ui/PageHeader` / `ui/States` export. `commands.ts:2` imports `react-router-dom`, a package the app replaced with `react-router` (all tracked files import `react-router`). Five files, 13 errors, zero tracked importers. Verdict (b) → discard.
- **Feature layouts (4):** `layouts.ts` alone produces 48 errors; `FeatureLayouts.tsx:25-34` imports `FeatureBoard`, `FeatureCalendar`, `FeatureField`, … from `./types`, none of which exist. Verdict (c) → discard.
- **Registry trio (5):** `Registries.tsx` already exports `Customers` at `:60` and `Vehicles` at `:314`; the untracked `Customers.tsx` (14 errors) / `Vehicles.tsx` (19 errors) are second implementations of the same two screens, and `registryShared.tsx` is a camelCase twin of the tracked `registry-shared.tsx` that tree A also has. Verdict (c) → discard.
- **Workshop (6):** `useStageDraft.ts:22` keeps a half-typed form in `localStorage`; tree A's `useJobStage.ts:1-18` replaces that idea with server-persisted transitions (`transitionJob`) and its docstring names component-state progress as the bug. `StageFrame.tsx` (7 errors) is superseded by tree A's `workshop/StageFrame.tsx` + `stage-chrome.tsx`. `vehicle-catalog/*` (6 files) parallels the tracked `app/src/data/vehicle-catalog.ts` and its `unit/vehicle-catalog.test.ts` in tree A. Verdict (c) → discard.
- **AI (7):** `SmartPartsRecommendations` already exists at `app/src/screens/ai/Recommenders.tsx:156`, registered via `domains/ai.ts:47`; `AIAutomation` is registered as `AutomationRules` (`domains/ai.ts:20` import, `:43` map entry). The other three (`AIChatbot`, `AIChatbotAssistant`, `AIServiceAdvisor`) have zero importers. Verdict (c) → discard.
- **Public (8):** the tracked `Landing.tsx:6-9` already composes `./landing/homepage/{Hero,ProofBand,ProductMockups,ReleaseTimeline}`; the untracked `public/sections/*` (Hero, Testimonials, TrustBand, …) and `Marketplace.tsx` are an earlier iteration with zero importers. Tree A has 47 `screens/public/*.tsx` of its own. Verdict (c) → discard.
- **Auth helpers (9):** `AuthFormField.tsx:52` and `OneTimeCodeInput.tsx:15` are exported components with no importer; tree A's `screens/auth/*` does not contain them at all and its `Login.tsx`/`Onboarding.tsx` are *larger* than B's (16,088 vs 16,048; 13,430 vs 10,807) — tree A is ahead. Verdict (c) → discard.
- **lib + ui (10):** `lib/useBreadcrumbs.ts:2`, `components/ui/Breadcrumbs.tsx:2`, `PipelineStrip.tsx:2`, `useReducedMotion` consumers all import `react-router-dom`. `lib/useDebounce.ts` is a second debounce next to the tracked `lib/useDebouncedValue.ts` (which `data/useServerSearch.ts:13` and `FindGarage.tsx:12` actually use). Verdict (b) → discard.
- **Config (15):** `app/postcss.config.js` configures `tailwindcss` + `autoprefixer` as PostCSS plugins, but the app is **Tailwind 4 through `@tailwindcss/vite`** (`vite.config.ts:3`); committing it is a build-break candidate. `route-redirects.json` and `test-barrel.mjs` are referenced by nothing (`rg` over `app/src`, `app/scripts`, `app/config`). Verdict (c) → discard.

### 3.6 Clusters 20–21 — migrations: 11 orphans and a forked chain

`npm run check-migrations` — **real output, exit 1**, 12 problems:

```
- drizzle/0013_money_and_quantity_invariants.sql has no journal entry — it will never be applied.
- drizzle/0014_emerging_nextgen_workflow.sql has no journal entry — it will never be applied.
- drizzle/0014_emerging_tech.sql has no journal entry — it will never be applied.
- drizzle/0077_rbac_matrix.sql … 0078_emerging_technologies … 0079_next_gen_technologies …
  0080_quality_control … 0081_workflow_builder … 0082_rbac_matrix_self_deny …
  0083_external_deny_new_tables … 0084_push_user_fk_restrict … (all: will never be applied)
- meta/0103_snapshot.json and meta/0001_snapshot.json both descend from 759d5b9d-… — two migrations collided in a merge
```

The orphan SQLs are **renumbered leftovers of already-committed migrations**, not new work:

| Untracked file | Equivalent tracked file | Relationship |
|---|---|---|
| `0077_rbac_matrix.sql` (1,621 B) | `0079_rbac_matrix.sql` | **text-identical** (verified: CRLF-normalised compare) |
| `0078_emerging_technologies.sql` | `0080_emerging_technologies.sql` | same body, old numbering |
| `0079_next_gen_technologies.sql` | `0081_next_gen_technologies.sql` | same body, old numbering |
| `0080_quality_control.sql` | `0082_quality_control.sql` | same body, old numbering |
| `0081_workflow_builder.sql` | `0083_workflow_builder.sql` | same body, old numbering |
| `0082_rbac_matrix_self_deny.sql` | `0084_rbac_matrix_self_deny.sql` | same body, old numbering |
| `0083_external_deny_new_tables.sql` (4,751 B) | `0085_external_deny_new_tables.sql` (4,751 B) | differs only in comments naming old numbers ("Deny the `external` scope on the five tables **0077–0081**" vs **0079–0083**) |
| `0084_push_user_fk_restrict.sql` (914 B) | `0077_push_user_fk_restrict.sql` (1,156 B) | shortened variant of the older comment block |
| `0013_money_and_quantity_invariants.sql` | — (HEAD has `0013_users_acting_role.sql`, 57 B) | **new content, never journalled** |
| `0014_emerging_tech.sql`, `0014_emerging_nextgen_workflow.sql` | — (HEAD has `0014_customer_id_link.sql`) | **two files sharing number 0014, never journalled** |

So eight files are stale duplicates from the renumbering that produced today's 0077–0085 range; three are real SQL that was never given a journal slot. None of the eleven is in `_journal.json` (140 entries, unchanged from HEAD), so `db:migrate` will skip every one of them — `scripts/check-migrations.mjs:87` says so in its own words.

The 16 resurrected snapshots are worse than useless: they are 399,047 lines of regenerated JSON for indices that HEAD deliberately left sparse (HEAD holds 31 snapshots for 140 entries; the tip 0139 is present). Reintroducing `0001_snapshot.json` gives the chain a second child of the same parent — exactly the merge-collision the gate detects at `check-migrations.mjs:119`.

---

## 4. Risks

### 4.1 If this tree were committed as-is

1. **Both typecheck gates go red.** `app`: 197 errors, all in the new files (`screens/feature/layouts.ts` 48, `FeatureLayouts.tsx` 40, `inventory/PartsTable.tsx` 24, `registry/Vehicles.tsx` 19, `registry/Customers.tsx` 14, `inventory/InventoryReportTable.tsx` 12, …). `server`: 12 errors. That alone breaks the house rule "Before finishing … `npm run typecheck`" for every subsequent agent.
2. **`check-migrations` goes red with 12 problems** (11 orphans + 1 forked chain). Note rule 5 — the real *drift* check — is skipped whenever any earlier rule fires, so the tree would also lose its only cheap proof that `schema.ts` matches the recorded tip.
3. **A migration run itself would not change.** Drizzle's migrator reads the journal, not the directory: 140 entries, 140 files present, so `db:migrate` applies exactly what HEAD applies. The damage is to the *gate and the next `generate`*, not to this run. (`db:snapshot` would still work — `scripts/snapshot-tip.ts:41` picks the newest snapshot below the tip, which is 0138 — but it would leave the fork in place.)
4. **681 tracked files disappear** from the product repo: the brand kit, the marketing site, the Next.js site, the agent tooling, the `platform/super-app` wallet/identity code, and ~500 markdown docs. They remain in history, but the tip stops containing them — and nothing in this lane's brief asks for that deletion.
5. **39 shell-fragment files enter the repo**: `void`, `typeof`, `bare`, `idx`, `on_hand`, `console.log('FAIL`, `app/expect(screen.getByText('1Needs`, and a 1,141-byte file literally named `'`. They are the debris of mis-quoted commands (this audit reproduced the mechanism twice, §7), and several are illegal-ish path shapes on other platforms.
6. **A lockfile rewrite** removes the 24 vendored `@esbuild/*` platform packages from `server/package-lock.json`, which can make `npm ci` behave differently on non-Windows CI.
7. **`app/postcss.config.js`** would be picked up by Vite and would try to run Tailwind 4 through a PostCSS plugin pipeline it no longer uses.

### 4.2 If the tree were discarded (`git clean -fdx` + `git checkout .`)

**Lost permanently** (untracked, never in any ref):

- 3,153 lines of inventory UI logic, including the movement/ledger contract and the six-tab information architecture — the only implementation of that depth in either tree (tree A has 3 inventory files).
- 1,628 lines of workshop/picker/catalog code and 953 lines of feature layouts.
- 11 tests that exercise *shipped* screens.
- `project/visuals/` (3,543 files of design evidence) and 4,438 files of `project/` bundle material — tree A does **not** have `project/visuals` at all, so this copies nowhere else on this machine.
- `apps-v2/` (400), `legacy/` (132), `audits/video-series` (81).

**Restored, not lost** — discarding also *fixes* the deletions: `git checkout -- .` brings back the 686 files and the 5 snapshots, and reverting the two real modifications clears `check-migrations` down to nothing (the orphan SQLs and the 16 snapshots are what create all 12 problems).

**Not at risk:** the committed app. No tracked file imports any untracked module — I built the set of 75 untracked module basenames that do not exist as tracked files, grepped every `@/` and relative import in `app/src` + `app/tests`, and got 22 hits, **all of whose importers are themselves untracked** (§3.4 table is the same scan restricted to tests). Discarding the island cannot break the committed build.

---

## 5. Relation to the integration branch

Tree A is a linked worktree whose HEAD **is** `36ae25d80` — the same commit as tree B (`git cat-file -t 36ae25d80` → `commit`; `git merge-base --is-ancestor 36ae25d80 HEAD` → exit 0). So **everything committed in B is already contained in A**; the only thing B can contribute is its untracked work. A's worktree additionally carries the mid-merge of GitHub `main` `1480111a` (1,373 entries, `MERGE_HEAD` present).

| Cluster | Does A already have an equivalent? | Verdict |
|---|---|---|
| `app/src/data/http/**` + `data/auth.ts` | **Yes — and better.** A (like B's HEAD) has `data/repository.ts` + `repository/http.ts` + 30 `apis-*.ts`; A also carries `apis-inbox`, `apis-zatca`, `apis-daily-close` that B lacks. The untracked dir does not exist in A and never existed in this repo. | Redundant |
| `server/src/auth/{jwt,rbac,rbac-data}` | **Yes.** A has the same 19 `server/src/auth/*` files as B's HEAD (`service.ts` 3,264 lines, `tokens.ts` on `jose`, `security/permissions.ts` for RBAC). The trio is absent from A. | Redundant + broken |
| `server/src/db/{seed,migrate}` | **Yes.** A has `scripts/seed.ts` (2,454) + `scripts/migrate.ts` (163) wired into `package.json`; A's `src/db/` has no `seed.ts`/`migrate.ts`. | Redundant |
| `screens/registry/{Customers,Vehicles}` | **Yes.** A: `registry/Registries.tsx` + `registry-shared.tsx` (hyphenated, matching B's tracked file). B's untracked trio is camelCase and older. | Redundant |
| `screens/workshop/useStageDraft`, `StageFrame`, `vehicle-catalog` | **Yes.** A: `useJobStage.ts` (server-persisted transitions), `StageFrame.tsx` + `stage-chrome.tsx`, plus `unit/vehicle-catalog.test.ts` over `data/vehicle-catalog.ts`. | Superseded |
| `screens/ai/*` (5 files) | **Yes.** A: `Recommenders.tsx`, `AutomationRules` (admin), `AIAssistant.tsx` — same registration map as B's `domains/ai.ts`. | Redundant |
| `screens/public/sections/*` | **Yes.** A has 47 `screens/public/*.tsx`; B's tracked `Landing.tsx` already uses `landing/homepage/*`. | Superseded |
| `screens/inventory/**` (16) | **No.** A has 3 inventory files (the same 3 B tracks). Nowhere else has the six-tab screen, `movementApi`, `ledger`, `partFields`. | **Unique — port** |
| `components/shell/{ScreenFrame,commands,…}` | **No.** Neither A nor B has these five files; both have `FeatureScreen.tsx`, `DetailPage.tsx`, `ListPage.tsx`. | Unique but broken → discard |
| `server/routes/diagnostics.ts` | **No** (A has only `diagnostics-hub.ts`). | Unique but broken → rewrite if needed |
| `app/tests/auth-*`, `portal-*`, `inventory-search` | **No.** A has none of these names. | Unique → triage |
| 11 orphan migrations + 16 snapshots | **No** — and A's `check-migrations` passes at tip 0149 with no orphans (verified in the batch context). | Redundant, harmful |

**Summary of the relationship:** B is a *stale sibling* of A, not a branch ahead of it. Five of the six clusters the brief calls "the biggest" are already solved in A — differently and more completely — and the one that is not (inventory) is the one worth porting.

---

## 6. Disposition plan

Ordered; each step is independent.

1. **Discard the app island** — `app/src/data/http/`, `app/src/data/auth.ts`, `app/src/data/auth.test.ts`, `screens/{inventory,feature,ai}/`, `screens/registry/{Customers,Vehicles,registryShared}.tsx`, `screens/workshop/{StageFrame,useStageDraft,ScheduleTimeline,VehiclePicker,vehicle-catalog}`, `screens/public/sections/`, `screens/public/Marketplace.tsx`, `screens/auth/{AuthFormField,OneTimeCodeInput,firstRun}`, `components/shell/{ScreenFrame,commands,CommandPalette,ShellContext,featureScreen.types}`, `components/ui/{Breadcrumbs,PasswordInput,PipelineStrip}`, `lib/{focusTrap,formatDate,useBreadcrumbs,useDebounce,useReducedMotion}`, `routes/SpecScreenResolver.tsx`, `screens/admin/{SettingsShell,useSystemIntegrations}`, `screens/hr/StaffGap.tsx`, `screens/parts/PartsNetwork*`, `data/{feature-rows,nav-journey,notifications-seed,useNotifications}.ts`, `postcss.config.js`, `route-redirects.json`, `test-barrel.mjs`, `scripts/check-registry-ratchet.mjs`.
   *Reason:* 197/197 of the app typecheck errors live here, and no tracked file imports any of it.
2. **Port, don't commit, the inventory work.** On the integration branch, read `InventoryScreen.tsx:26-50` and `movementApi.ts` and fold the six-tab structure + movement contract into the registered `InventoryManagement.tsx`. *Reason:* it is the only unique, substantive work in the tree; it cannot be committed as written.
3. **Discard the 7 server files** (`src/auth/{jwt,rbac,rbac-data}.ts`, `src/db/{seed,seed-data,migrate}.ts`, `src/routes/diagnostics.ts`) and the 2 server tests. *Reason:* 12/12 server typecheck errors, a duplicate RBAC engine, a duplicate seeding pipeline, an unregistered route, and a test of a route (`/workflow-definitions`) that no registry entry defines (the real one is `workflow-builder`, `registry.ts:3396`).
4. **Delete the 11 orphan SQL files and the 16 resurrected snapshots.** *Reason:* 8 are text-identical renumberings of committed migrations, 3 were never journalled; together they make `check-migrations` fail and fork the snapshot chain.
5. **Restore the 5 deleted snapshots** (`0090`, `0119`–`0122`) and **revert** `_journal.json` (timestamp-only churn) and `server/package-lock.json` (458 lines of `@esbuild/*` platform pruning). *Reason:* nothing in a feature branch needs to change them; reverting restores the gate to green.
6. **Restore the 681 non-product deletions** or, if the intent really is to prune them, do it as its own reviewed commit with the orchestrator's sign-off — not as a side effect. *Reason:* they are tracked content unrelated to `port-16-boards`; the working copy currently holds fragments (2 of 131 files in `docs/brand-kit`).
7. **Delete the 39 shell-fragment artifacts** (`void`, `typeof`, `'`, `app/expect(…)`, `server/4)return`, …). *Reason:* debris from mis-quoted commands; they pollute `git status` and the repo root.
8. **Move the 5,188-file non-product mass out of the repo** (`project/`, `apps-v2/`, `legacy/`, `audits/`, `obsidian-starter-kit/`, `motaz/`, `chats/`) to an archive directory, keeping `project/visuals/` somewhere durable. *Reason:* it is design evidence and agent tooling, not product; it swamps `git status` (4,438 of 5,357 entries) and one bulk copy already leaked into the tree.
9. **Triage the 11 tracked-target tests** by running them against current `main`. *Reason:* they are the only coverage of those flows, but they were written against the October snapshot; keep only what is green.

After steps 1–7 the tree should return to: `npm run typecheck` green in both packages, `check-migrations` green, and `git status` showing product work only.

---

## 7. What I did not verify / caveats

- **No test suite was run in tree B.** `app` gates were deliberately not run: `npm run gates` starts with `npm run registry`, which **rewrites** `app/src/data/generated/*` — forbidden by this lane's read-only rule. `server npm test` needs Postgres (single-file DB config, ~2 h projection). The 11 "tracked-target" tests are therefore unrun, not "failing" or "passing".
- **`git log` reliability.** The repo emits sporadic `fatal: mmap failed: Invalid argument` on some history queries (pack/OneDrive interaction). Path-limited logs returned cleanly, but "never tracked" conclusions are strong evidence rather than proof.
- **Why the 68 phantom files and the 686 deletions exist** is inference (OneDrive mtime churn + an unfinished removal of non-product trees). The *fact* that they are content-identical/deleted is verified by blob hashes.
- **`db:migrate` behaviour is reasoned from the code**, not executed: `server/scripts/migrate.ts` + Drizzle's journal-driven migrator, 140 entries / 140 files. No database was touched.
- The brief's counts (5,355/686/70/6,111) differ from mine (5,357/686/70/6,113) by two untracked files; I report my own measurements throughout. The live count moved to **5,361** during this session because sibling audit lanes wrote their deliverables (`02-database.md`, `04-testing-ci.md`, `07-docs-evidence.md`) into the same `audit-2026-11-10/` folder — those are not part of the WIP being audited. This lane created exactly one file.
- Two commands in this session failed on PowerShell quoting and, in doing so, reproduced the exact mechanism that produced the junk files; no files were written by those failures (they errored before invocation), and the deliverable you are reading is the only file this lane created.
