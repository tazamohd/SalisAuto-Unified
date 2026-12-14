# SalisAuto — one-day blitz plan (2026-11-10)

**Target:** complete S0 + S1 + S2 of the sprint plan and start S3, using every agent lane in parallel, in **one working day**.
**Method:** one shared worktree, **disjoint file ownership** per agent, coordinator-owned gates. No merges, no commits.

---

## 0. What "all today" honestly means

| Can finish today | Cannot finish today — and why |
|---|---|
| S0 artefacts: server suite run, restore drill, gates re-run, coverage decision, stale-tree discard | **CI green on a pushed branch** — the standing rules forbid `git add/commit/push`; CI needs a commit. One command from you (or an explicit lift of the rule). |
| S1 in full: backend truth, UI truth, security, docs | **The 3 staging journeys** — no staging environment exists on this machine; needs data + a deployed API. |
| S2 in full: opening-balances screen, 4+22 endpoint tests, 30 success states, inventory port | **Mobile builds** — no Android SDK, no Xcode on Windows; iOS cannot be built here at all. |
| S3: 6–8 proof batches (≈150 screens get component tests + rungs) | **219 screens of browser proof** — no Playwright browsers cached (installable, but a 219-screen sweep is multi-day), and the rung "TESTED" only needs the component test + content assertion, which *is* achievable. |
| | **Owner sign-off, provider credentials, retention decision** — yours, not engineering. |

So the day's real target is: **a verified, honest, commit-ready tree** with S0 evidence (except the push), S1 and S2 closed, and most of S3's proof written. That is the maximum that is not fiction.

---

## 1. Tools actually available (audited, not assumed)

| Tool | State | Use in the blitz |
|---|---|---|
| Saved agents (8) | ✅ researcher, analyst, planner, executor, reviewer, doc-writer, data-viz, taza | The roster in §3 |
| Temporary children | ✅ unbounded per batch | S3 proof batches |
| `exec` (PowerShell) | ✅ | tests, typecheck, rg, git read-only |
| Browser pane | ⚠️ no Playwright browsers cached; `@playwright/test` package present | Optional: `npx playwright install chromium` (~2 min) for smoke checks |
| **DeepSeek harness** | ✅ **this session runs on it** — host process "DeepSeek Harness", default agent model `deepseek-flash`; optional `minimax` / `opencode-go` providers are configured host-side via `MINIMAX_API_KEY` / `OPENCODE_GO_API_KEY` (not visible to the shell here) | No install, no pull: every agent lane already runs on it |
| Android / iOS toolchain | ❌ absent | S6, not today |

### 2. About the DeepSeek harness

This session **is** the DeepSeek harness (`dsh`): the host runs "DeepSeek Harness" processes and routes the default agent to `deepseek-flash`. There is nothing to install and no model to pull — the eight saved agents and every temporary child already execute on it.

Two optional extras, if you want more model diversity:

1. **`minimax` or `opencode-go` providers** — already declared in the profile, enabled by setting `MINIMAX_API_KEY` / `OPENCODE_GO_API_KEY`. Useful for a second-opinion review lane; not needed for throughput.
2. **Claude / OpenCode CLIs** (`claude`, `opencode` are on PATH) — narrow, well-specified patches through `exec` if a lane needs a different model family.

**Recommendation:** run the blitz natively on `deepseek-flash`; add a MiniMax review lane only if you want a cross-model check on the security diff.

---

## 3. The orchestration model (this is what makes it safe)

The hard constraint: **agents must not collide on files, and nothing may be merged** (no commits). So:

1. **One worktree** — `C:\Users\Salisco\SalisAuto-Fix-Integration` (the integration branch). Every agent works there.
2. **Disjoint file ownership** — §6. An agent may read anything, but may **edit only its own paths**. If it needs a change elsewhere, it writes a one-line note to its report instead of editing.
3. **Coordinator owns the shared surfaces** — generated registries, `package.json`, lockfiles, `app.ts`, `tailwind.config.js` are edited by **me only**, at wave boundaries.
4. **Agents run targeted checks only** (`npx vitest run <their files>`, `tsc --noEmit` on the package). I run the full gates at each boundary; transient type errors from another lane's half-written file are expected and are not a reason to "fix" someone else's code.
5. **No git writes at all** — no add, commit, push, stash, checkout of tracked files. The tree stays dirty by design; you get one commit-ready state at the end.

---

## 4. Roster and assignments

| Agent | ID | Lane | Work packages (sprint IDs) | Reads first |
|---|---|---|---|---|
| 执行者 (executor) | `7914429d-3415-4b64-baff-c129bd36e0ae` | **B — backend** | S1-B1 … S1-B6 | `skill://backend-patterns` |
| taza (coding) | `efbbbf9f-f91b-4ba4-93a5-7fc850d76484` | **C — frontend** | S1-C1 … S1-C8, S2-01…04 | `skill://salis-frontend` |
| 研究员 (researcher) | `279f59e6-7dd6-4a3d-a207-b1cf7420ea84` | **D — database** | S1-B7, S1-B8, S1-B9 (+ EXPLAIN) | `skill://postgres-patterns` |
| 审阅者 (reviewer) | `6223e2d2-689e-4e6b-bbe0-cbffe20f6487` | **E — security/gov** | S1-E1 … S1-E6, gov docs | `skill://security-review` |
| 文档撰写师 (doc writer) | `5d36bde9-7b9f-4138-be2d-3bbd552c76c6` | **G — docs** | S1-G1 … S1-G4 | `skill://docs-guard` |
| 规划师 (planner) | `ff41f4ef-1dd1-476b-afe5-af291128077f` | **P — decomposition** | 219 screens → per-screen proof tasks | — |
| 分析师 (analyst) | `7839b69e-f59d-4f58-b92a-3eafd9d74b6c` | **V — verification map** | the 16 unregistered screens; endpoint coverage list; gate evidence | — |
| 数据可视化师 (data-viz) | `90a9688f-8202-4655-944c-ee530eb183b2` | **R — reporting** | progress board + final report figures | — |
| Temporary children ×6 | spawn at wave 3 | **F — proof batches** | S3-A … S3-H split six ways | `skill://react-testing` |
| **Coordinator (me)** | — | **A — release + gates** | S0 runs, registry, full gates, final report | — |

---

## 5. The day, as four waves

### Wave 0 — freeze and baseline (30 min)

| # | Action | Owner |
|---|---|---|
| 0.1 | Snapshot `git status`, the 1,373 entries, the current ladder, and the last gate file into `audit-2026-11-10/baseline/` | Me |
| 0.2 | Start the **full server suite** in the background (≈82 min) with the env injected from your `.env` | Me |
| 0.3 | Publish the file-ownership map to every agent in its brief | Me |
| 0.4 | Agents read their domain skill and their target files (no edits yet) | All |

### Wave 1 — S1 "make it honest" (2–3 h, six lanes in parallel)

| Lane | Agent | Work |
|---|---|---|
| B | Executor | `/organization` gate, dead `publicPrincipal`, unify `requireStaff`, `/feature-flags` gate, opening-balance 409, AI money sum |
| C | taza | ControlTracker (2 tasks), 16-screen registration, type scale, nav focus/scroll/title, keyboard annotation, `rgba()` tokens, CheckIn frame |
| D | Researcher | `EXPLAIN ANALYZE` on `p_tenant`, index-presence check, 0149 index declaration |
| E | Reviewer | Token redaction, rate-limit keying, PDPL classes, fail-closed grants, three gov docs |
| G | Doc writer | Five false "does not exist" statements, design-port decision, Dockerfile claim, retention reconciliation |
| P/V | Planner + Analyst | 219 → per-screen proof list; 16-screen and endpoint-coverage maps (no code) |

### Wave 2 — S2 "close the slices" (2–3 h, four lanes)

| Lane | Agent | Work |
|---|---|---|
| C | taza | Opening-balances screen: scaffold → read view → line editor → POST handling (S2-01…04) |
| B | Executor | 4 security endpoints + 11 endpoint tests (S2-07/08) |
| C | taza (second pass) | 30 success states on the highest-traffic screens (S2-10) |
| E | Reviewer | Review wave-1 diffs lane by lane; write a review file per lane |
| D | Researcher | Verify the 0149 parity check actually fails when the index is removed |

### Wave 3 — S3 proof (2–4 h, six children in parallel)

Six temporary children, each owning a disjoint set of **new** test files
`app/tests/component/<screen>.proof.test.tsx` plus the rung evidence:

| Child | Batch | Screens |
|---|---|---:|
| P1 | Workshop | 23 |
| P2 | Accounting | 29 |
| P3 | Platform | 29 |
| P4 | CRM + Reporting | 34 |
| P5 | Portals | 22 |
| P6 | HR + Governance + AI + Inventory + Procurement + Billing + Customers + Vehicles + CustomerApp + Website + Identity | 82 |

*(The sixth child takes the remainder because those screens are smaller and share patterns; if it lags, wave 4 continues it tomorrow.)*

### Wave 4 — close the day (1–2 h, coordinator only)

| # | Action |
|---|---|
| 4.1 | Regenerate `npm run registry` once, from the final tree |
| 4.2 | `npm run typecheck` in app, server, contract — fix only integration breakage |
| 4.3 | `npm run gates` (13 checks) |
| 4.4 | App suite + contract suite + reviewed-area server suite |
| 4.5 | Collect the server-suite result from wave 0; record it |
| 4.6 | Restore drill if the database is reachable (else record why not) |
| 4.7 | Write `SalisAuto-Blitz-Report-2026-11-10.md` with real numbers |

---

## 6. File ownership matrix (the anti-collision contract)

| Path | Owner | Others |
|---|---|---|
| `server/src/routes/{organization,feature-flags,opening-balances,crm-loyalty-common}.ts`, `server/src/db/tenant.ts`, `server/src/ai/tools.ts` | B | read only |
| `server/src/routes/*` others, `server/src/app.ts`, `server/src/logger.ts`, `server/src/security/*` | E | read only |
| `server/src/db/schema.ts`, `server/scripts/check-schema-compat.*` | D | read only |
| `server/tests/opening-balances.test.ts`, `server/tests/*{organization,feature-flags,staff}*` | B | read only |
| `app/src/screens/workshop/{ControlTracker,InspectionEvidence}.tsx`, `app/src/components/shell/AppShell.tsx`, `app/src/screens/auth/*.tsx` | C | read only |
| `app/src/routes/index.tsx`, `app/src/data/generated/screens.ts`, `app/tailwind.config.js` | C | **coordinator regenerates after C** |
| `app/src/screens/accounting/OpeningBalances*` (new) | C | — |
| `packages/contract/src/entities/retention.ts` | E | read only |
| `docs/gov-access/**` | E | read only |
| `docs/**` (other), `project-control/completion/evidence/**`, `DESIGN-PORT-PLAN.md` | G | read only |
| `app/tests/component/*.proof.test.tsx` (new files only) | F children (disjoint names) | — |
| `app/tests/component/*` existing files | C | read only |
| `app/src/data/generated/*`, `project-control/*.json`, `docs/MASTER_SCOPE_REGISTRY.md` | **Coordinator only** | nobody |

**Rule:** an agent that believes it must edit a file it does not own writes `NEEDS: <path> — <reason>` in its report. The coordinator applies it in wave 4.

---

## 7. Work packages, written as briefs

### B — Executor (backend)
1. **S1-B1** `GET /organization` — either delete the route (no caller) or gate it `admin:v`; update `server/tests` if one exists.
2. **S1-B2** delete `publicPrincipal` in `db/tenant.ts:138`; move its comment to `approval-link-service.ts:387` and correct the false sentence.
3. **S1-B3** one shared `requireStaff` (`self || external`); replace the four copies.
4. **S1-B4** `GET /feature-flags` → `dashboard:v` (or a documented exemption like `security.ts:40`).
5. **S1-B5** catch `journal_entries_opening_balance_uniq` 23505 in the route and rethrow the explanatory conflict.
6. **S1-B6** `ai/tools.ts:219` → `computeInvoiceTotals(...).subtotalHalalas`.
7. **S2-07/08** four security endpoints + 11 tests (new files named `server/tests/<feature>.test.ts` — check no name exists first).
**Done when:** `npm run typecheck` clean in `server/`, and every new/changed test file passes individually.

### C — taza (frontend)
1. **S1-C1/C2** ControlTracker: delete `BAY_DATA`/`APPROVAL_QUEUE`, bind to `useCollection`, remove `+1`, honest empty state.
2. **S1-C3** register the 16 routed screens (hand-added `screens.ts` block + route alias map); do **not** run `npm run registry`.
3. **S1-C4** tailwind `fontSize` additions for `label`/`copy`/`title-xl`.
4. **S1-C5** one navigation effect in `AppShell`: scroll 0, `document.title`, `h1.focus()`.
5. **S1-C6** InspectionEvidence keyboard annotation.
6. **S1-C7** `rgba()` → tokens in the four auth screens.
7. **S1-C8** CheckIn loading/error keep the frame.
8. **S2-01…04** opening-balances screen (route/domain/i18n → read view → line editor → POST + 409 + success).
**Done when:** `npx vitest run` on its own test files is green and `tsc --noEmit` in `app/` reports no error in its files.

### D — Researcher (database)
1. **S1-B7** `EXPLAIN (ANALYZE, BUFFERS)` on a tenant table under an `all`-scope principal; report whether `p_tenant` uses the `(org_id, …)` index. If yes, stop; if no, prepare the two-policy split script (do not apply without the coordinator).
2. **S1-B8** add an index-presence check to `schema-parity` (or `check-schema-compat`): removing `journal_entries_opening_balance_uniq` from SQL must fail the check.
3. **S1-B9** declare the 0149 partial index in `schema.ts` if drizzle models it; otherwise write the exception into the migration and the parity check.
**Done when:** the parity check fails on a deliberately removed index and passes on the real tree.

### E — Reviewer (security + gov)
1. **S1-E1** redact token-shaped path segments in the request log (find the logger's `url` field).
2. **S1-E2** rate limiter key: principal when authenticated, IP otherwise.
3. **S1-E3** PDPL classes: driver licence/iqama, inspection photos, signatures, uploads (contract + any eraser wiring).
4. **S1-E4** per-user grant lookup fails closed.
5. **S1-E5** write `zatca-discount-treatment.md`, `labour-systems.md` (PLANNED is fine if it says so), `docs/gov-access/README.md`; fix any register row that cites a missing file.
6. **Wave 2:** review each wave-1 lane's diff; one review file per lane under `audit-2026-11-10/reviews/`.
**Done when:** a token-shaped URL logs as `***`; two users behind one IP have separate buckets; the register has no dead link.

### G — Doc writer (docs)
1. **S1-G1** five false "does not exist" statements (MVP-07/08/09, MVP-21, MVP-17/18) — verify each against the tree and correct.
2. **S1-G2** record in `DESIGN-PORT-PLAN.md` that main's #247 supersedes `BiLabel` and the three ported boards.
3. **S1-G3** fix the "no Dockerfile/compose" claim.
4. **S1-G4** reconcile retention 30 vs 90 days in one place and link the other.
**Done when:** every corrected claim cites the file it verified against.

### P — Planner (decomposition)
Turn the 219 DATA_BACKED screens into `audit-2026-11-10/proof-plan.json`: one object per screen with `{screen, route, capability, owner, testFile, states, arRtl}` — the exact input the six proof children consume.
**Done when:** the file has 219 entries and each names a unique `testFile`.

### V — Analyst (verification map)
1. The definitive list of the 16 unregistered screens (route, component, domain map entry) → `audit-2026-11-10/unregistered.json`.
2. The endpoint coverage list: the 26 untested bespoke endpoints with the test that should cover each.
3. Re-read `RELEASE_GATES.json` and list, per gate, the exact command that would decide it.
**Done when:** the two JSON files exist and the gate list names a command per gate.

### R — Data-viz (reporting)
Build `audit-2026-11-10/progress.md`: the ladder before/after, the task burn-down, the gate table, and one chart-ready CSV per metric. No product code.
**Done when:** the board regenerates from `STATUS.json` + the day's task list.

### F — Proof children ×6 (wave 3)
Each child: for every screen in its batch, create `app/tests/component/<screen>.proof.test.tsx` that renders the screen with providers, asserts one real piece of content, and covers the loading/empty/error branch where it exists. No edits to existing tests, no registry runs.
**Done when:** its own files pass with `npx vitest run <files>`, and it reports `done/total` per screen.

---

## 8. Quality gates at every boundary (coordinator)

| Boundary | Check | Fail action |
|---|---|---|
| After wave 1 | `tsc --noEmit` in app/server/contract; targeted vitest per lane | Reassign the failing task to its owner, not to another lane |
| After wave 2 | Same + `npm run gates` | Stop new work; fix red before wave 3 |
| After wave 3 | `npm run registry`, then full gates + app suite | Registry must be regenerated only after all screen/test edits |
| End | Full app suite, contract suite, server subset, server-suite result, drill | Report real numbers, including what failed |

---

## 9. Risks and stop rules

| Risk | Mitigation |
|---|---|
| Two agents touch one file | Ownership matrix; §6 `NEEDS:` protocol |
| Transient type errors from another lane | Targeted checks only; coordinator runs the package-wide check |
| Server suite (82 min) and app suite (3 min) collide on CPU | Server suite in background from wave 0; app suite at wave 4 |
| A child "fixes" unrelated code | Brief says: report, don't fix |
| Local model (if pulled) produces low-quality patches | Review lane only; never authoring |
| The day overruns | Wave 3 is the only elastic part; wave 4 always runs so the tree ends green |

---

## 10. Decisions I need from you (only these)

1. **CI today?** The rules forbid me to commit/push. Either you run `git add -A && git commit && git push` in the integration worktree when I hand it over, or you lift the rule for this task.
2. **Extra model lane?** DeepSeek is the host — nothing to install. If you want a cross-model reviewer, set `MINIMAX_API_KEY` or `OPENCODE_GO_API_KEY` and I add one review lane; otherwise all lanes stay on `deepseek-flash`.
3. **Playwright browsers?** `npx playwright install chromium` (~2 min) unlocks real browser smoke checks in wave 4. Recommended.
4. **Retention 30 vs 90 days** — one number, so the docs stop contradicting each other.

Everything else in this plan proceeds without you.
