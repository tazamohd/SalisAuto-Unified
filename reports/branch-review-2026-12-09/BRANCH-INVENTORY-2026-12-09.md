# SALIS AUTO — branch inventory and review handoff

**Date:** 2026-12-09 · **Charter:** A006 `agency-git-workflow-master` (goal cascade) · **Mode:** read-only audit; no reset, clean, delete, rebase, or deploy was performed.

**Committed:** on branch `audit/branch-review-2026-12-09` at the owner's request. The audit snapshot was taken against `origin/main`@`fa6c2a3b` (2026-12-08, PR #380); `origin/main` has since advanced past PR #395 (`2cb202a884`, 2026-12-09), so the counts below describe that earlier base.

**Outcome: done** (inventory and triage complete; the merge/push decisions below are for the owner — nothing here is claimed merge-safe without further evidence).

---

## 1. Repository state on arrival

| Fact | Evidence |
|---|---|
| Current branch | `otpcode` (primary checkout, `git branch --show-current`) |
| Working tree | **2,107 uncommitted entries** in the primary checkout — left untouched |
| Stashes | 6 (see §6) — left untouched |
| Remotes | `origin` → `github.com/tazamohd/SalisAuto-Unified` only |
| Registered worktrees | **90** (1 primary, 49 inside the repo, 41 outside, incl. `M:`-drive) |
| Local `main` | **Stale and forked**: tip 2026-09-09, 851 ahead / 2,696 behind `origin/main` |
| `origin/main` | `fa6c2a3b` (2026-12-08, merge of PR #380) — **the real target** |
| No git LFS | `.gitattributes` documents the deliberate removal; `git lfs ls-files` empty |
| No interrupted op | no `index.lock`, `MERGE_HEAD`, `rebase-*`, `CHERRY_PICK_HEAD`, `BISECT_LOG` |
| Object store | 62 packs, 2.75 GiB packed, **832 MiB stray temp packs/objects** (`tmp_pack_*`, `.tmp-*-pack-*.pack` without idx, `tmp_obj_*`) — left alone; a future `git gc` (owner decision) would reclaim |

Branch counts (union of local + remote refs, `origin/HEAD` excluded):

- **344 remote** branch refs, **176 local** branches, **365 unique names** (the task brief said 340/334 — the real numbers are these).
- 155 names exist both locally and remotely; **36 of those have local ≠ remote tip**; 21 are local-only (never pushed); 189 are remote-only.

All divergence, merge and conflict numbers below are computed against **`origin/main`**, not the stale local `main`.

## 2. Inventory method

- `git for-each-ref` over `refs/heads` + `refs/remotes/origin` (name, tip, date, author, subject, ahead/behind).
- `git merge-base`, `git rev-list --count`, `git diff-tree -r --numstat` per branch (diff-tree is the only affordable diff form on this 2.75 GiB object store; a single `git diff --numstat` takes ~71 s here).
- `git merge-tree --write-tree --name-only origin/main <tip>` per branch → simulated conflict file lists.
- Static regex pre-check of added lines in app/server/contract paths (heuristic only — **not** the repo's `check-tokens.mjs` gates; see §8 limits).
- Committed alongside this report (same directory): per-branch table [branch-table.md](<branch-table.md>), duplicate tips [duplicate-tips.md](<duplicate-tips.md>), worktree census [worktrees.json](<worktrees.json>), compact analysis [analysis.json](<analysis.json>), static pre-scan [static.json](<static.json>), upstream state [upstream-state.md](<upstream-state.md>), and the scanner scripts (scan.mjs et al.). The raw 380 MB inventory.json is regenerable via ode scan.mjs <repo> <outdir> 6 origin/main and is deliberately not committed.

## 3. Grouped inventory (365 branches)

| Family | Count | Nature |
|---|---|---|
| `claude/*` auto-named | 140 | Agent-generated lanes; ~20 carry real work (e.g. `claude/finance-f1-04-impl`), the rest are stale snapshots or duplicates |
| `fix/*` | 54 | Real defect lanes; the freshest cohort (Dec 2026) is mostly remote-only small fixes |
| `feat|feature/*` | 33 | Feature lanes incl. the 6-branch `cap-*` family and the 4 `salis-gates` split lanes |
| other (root names) | 47 | `otpcode`, `main-post`, `r280`, `mm11/*`, `import/salis-gms/*`, `restructure/*`, `rescue/*`, `sprint/*`, `plan/*`, `mvp-06/*`, `MotazMohd/*`, `worktree-<uuid>*` … |
| `worktree-agent-*` | 25 | Auto-named by `.claude/worktrees` agents; 23 sit at one identical tip `4b442607` and are ancestors of `origin/main` |
| `task/*` | 14 | Bounded tasks (Oct–Nov) |
| `chore/*` | 12 | Maintenance lanes |
| `docs/*` | 10 | Evidence/recon lanes |
| `archive/*`, `backup/*`, `session/*`, `main-like`, `r/mm`, `codex/*`, `phase-2/*`, `ci/*`, `test/*`, `mvp/*`, `otp` | 4–5 each | Snapshots and session close-outs |

Purpose clusters across all names: OTP/auth, finance & accounting, mobile, workshop ops, customers & vehicles, CI/tests, docs/evidence, repo maintenance, port/mission-control. Full per-branch purpose tags are in the table.

## 4. Flags

**Merged into `origin/main` — 93 branches** (tip is an ancestor; ahead = 0). 85 exist locally too, 7 remote-only, 1 local-only (`main-6GB2H6I2D6TH0`). These are the deletion/archive candidates — **owner decision only**; PR-route unknown because `gh` is unauthenticated (`upstream-state.md` §1).

**Duplicate tips — 23 groups** (`duplicate-tips.md`). Largest: `4b442607` × 23 (the `worktree-agent-*` cohort), `5facb92d` × 6, `1426f021` × 5, `86f254c7` × 4. Notable pairs: `feat/cap-designsystem` = `feat/cap-website` (identical commit `fb7a790d`); `backup/hp-local-2026-10-09` = two `worktree-<uuid>-*` integration branches.

**Conflicts with `origin/main` — 201 branches** (simulated `merge-tree`). Almost all old lanes; the Sept–Oct snapshot lanes carry 3,500–5,200 conflicting files each. Only 9 unmerged branches are based on current `origin/main` with zero conflicts.

**Stale lanes — 40 unmerged branches** whose merge-base is >90 days old, tips 2026-09/10, 5,000–20,000 files ahead (the `import/salis-gms/*`, `backup/*`, `rescue/*`, `sprint/*`, `claude/ci-green-*`, `recovery/*`, `plan/*`, `docs/final-verification-origin`, `main-local-backup` cohort). Their static-scan hits (hex colours, `numeric(,2)`, physical CSS, TODO markers in `ListPage.tsx`, `CustomerAppShell.tsx` etc.) describe **September code**, not current code — do not merge these to fix anything; they need an archive/supersede decision.

**Unclear purpose — concentrated in auto-named branches**: 140 `claude/<adjective-name>` + 25 `worktree-agent-*` carry no semantic name; their subjects must be read commit-by-commit. The human-named branches all have readable subjects (list in the analysis data).

**Local ≠ remote tip — 36 branches**: local commits never pushed (risk of silent loss if a local checkout is cleaned) or the remote lane moved on. The extreme cases are 6 local-only Sept–Oct lanes with 1,400–1,700 unpushed commits (`claude/ci-green-docs-e2e`, `claude/bold-nightingale-d4f4d9`, `claude/nervous-bhabha-d77cd7`, `claude/fix-arabic-audit-crash`, …).

**Repo-meta hazards**: the `.git` object store carries 832 MiB of garbage from interrupted pack writes; 1 locked worktree whose path no longer exists (`.claude/worktrees/docs-project-import`); the primary checkout holds 2,107 uncommitted entries on `otpcode`; `M:/C_Offload/claude-merge-wt/wt238` holds 7,734 uncommitted entries on a detached HEAD.

## 5. Branches that need work, and why

Ranked by consequence. **None of these was modified by this audit.**

1. **Local `main` itself.** 851 commits ahead of a 3-month-old base, 2,696 behind `origin/main`. Every local merge/rebase decision computed against it is wrong. Needs an owner decision (re-point local `main` at `origin/main` — a history operation, deliberately not done here).
2. **The `otpcode` lane + `feat/cap-*` family (7 branches, the live work).** The primary checkout sits on `otpcode` (13 ahead / 2 behind, 754 files) with 2,107 uncommitted entries, and the six `cap-*` branches are re-slices of the same lane by area (CAP-WEBSITE, CAP-IDENTITY, CAP-DESIGNSYSTEM…): all local-only, Dec 8–9, 700–754 files each, 95 %+ shared content (`cap-designsystem-area5` contains all 700 of `cap-procurement`'s files). `cap-designsystem` and `cap-website` are the *same commit*. Needs: commit the dirty state or park it (stash/worktree — owner call), pick one branch per area, drop the literal duplicate, and push the lane for backup. The 21-file conflict list of `cap-procurement`/`otpcode` vs `origin/main` is almost certainly regenerated-docs noise, but that must be verified by the gates, not assumed.
3. **`restructure/phase-1` → `phase-4c` (5 branches, remote).** A live tree-reduction and route/service/repository split: 11,207–11,316 files each, sequential phases, all behind 2; phases 2–4c each simulate 21 conflicts with `origin/main`. This lane will conflict with *everything* merged after it; it needs a merge-order decision before any other branch lands.
4. **The four `M:/salis-gates/split` lanes** — `feat/workshop-checkin-intake-diagnostics` (38 files), `feat/invite-membership-auth-me-org` (17), `feat/smsgate-transport` (13), `feat/customer-approval-and-vehicle-label` (11). Clean subjects, clean static scan, ahead 1 / behind 2, zero simulated conflicts. These are the closest-to-merge work: rebase onto `origin/main` and run the gates.
5. **OTP cohort** — `fix/otp-signing-review` (local, ahead 21, 21 conflicts) and `feat/otp-passkey-pin-override` (ahead 36, 21 conflicts), plus `feat/otp-delivery-channels` (merged). Same area, three lanes, overlapping `server/src` — needs one owner-chosen lane.
6. **`docs/launch-evidence-recon-20261209`** (local-only, ahead 13 / behind 2) — latest of three recon lanes (20261118, 20261120, 20261209); the older two should be superseded by it.
7. **Small remote fix backlog (≈30 branches)** — `fix/transfer-ledger-order`, `fix/smoke-stale-expectations`, `fix/live-e2e-inspection-count`, `fix/golden-paths-stale-assertions`, `perf/bundle-budget`, `fix/server-lockfile*`, `chore/stale-generated-docs`, … all 12–14 behind `origin/main`, mostly 1–3 files. Individually cheap; collectively a rebase queue.
8. **Duplicate-topic pairs** (the A006 "merge archaeology"): `claude/job-card-create-invoice` vs `fix/job-card-create-invoice`; `claude/inspection-checklist-21` vs `fix/inspection-checklist-count` vs `fix/live-e2e-inspection-count`; `claude/sweet-faraday-xqk8dz` vs `claude/zealous-einstein-83ln9l` vs `fix/transfer-ledger-order`; `fix/server-lockfile` vs `fix/server-lockfile-cross-platform-entries`. Same change, different names — pick one, archive the rest.
9. **`MotazMohd/fix-roles-permissions-scroll-focus`** — a contributor branch on origin (1 file, a11y fix, behind 6). Small, worth an early PR.

## 6. Worktrees and stashes (context, unchanged)

- 90 worktrees; **51 dirty**; biggest: primary checkout (2,107), `M:/C_Offload/claude-merge-wt/wt238` (7,734, detached), `agent-a27c38bec79e2b2c1` (195).
- 20 detached-HEAD worktrees; 31 share a tip with another worktree; 0 on the same branch; 1 locked+missing path; 0 prunable.
- 42 worktree branches do not exist on origin (all local-only lanes from §5).
- Stashes: `stash@{0}` on `feat/cap-procurement` (generated-docs restore WIP), `stash@{1..3}` on `docs/message-deliveries-rls-notes` (103-file WIP among them), `stash@{4..5}` on `feature/port-16-boards` (conductor-state drift + 4 server deletions pending REM-T03 classification). All preserved.

## 7. Recommended next steps (owner decisions; none performed)

1. Re-point or re-create local `main` from `origin/main` before any further local merging.
2. Land the CAP/`otpcode` lane: resolve the 2,107 dirty entries (commit or park), choose one `cap-*` branch per area, delete `feat/cap-website` (duplicate of `feat/cap-designsystem`), push the lane.
3. Decide the `restructure/phase-*` merge order and land it before the small-fix queue, or explicitly park it.
4. Rebase the four `salis-gates` split lanes and the OTP lane onto `origin/main`; run `npm run gates && npm run typecheck && npm test` in `app/`, `server/`, `packages/contract/` per repo rules (server tests need PostgreSQL).
5. Queue the ≈30 small remote fixes for rebase; collapse the duplicate-topic pairs.
6. After `gh auth login`, reconcile the 93 merged branches against real PRs (`gh pr list --state merged`) and archive/delete what is confirmed merged — the branch-protection doc (`docs/29_OPERATIONS_DEVOPS/BRANCH_PROTECTION.md`) notes protection itself is blocked on a GitHub Pro/public decision.
7. Schedule `git gc` for the 832 MiB of stray pack garbage, and remove the dead `docs-project-import` worktree registration (`git worktree remove --force` or prune) — both owner-run.
8. Authenticate `gh` and register the Ruflo MCP tools (currently not present in this runtime) if the orchestrator wants PR-state and memory tooling in later runs.

## 8. Checks performed, and limits

**Commands and results:** all census commands above (exit 0 unless noted); `node tools/docs/check.mjs` → **fails, pre-existing**: `tools/docs/lib/model.mjs` (uncommitted concurrent WIP) imports `extractRouteInventory` from `./extract-api.mjs`, a name that module does not export — this is the shared checkout's state, not this audit's doing; `node tools/docs/generate.mjs` was deliberately **not** run (it rewrites generated files and the checkout holds 2,107 uncommitted entries of concurrent work). `gh` CLI installed but **unauthenticated** → no PR data. Server/app gates, typecheck and tests were **not run**: this audit changed no branch code, and running them against a 2,107-entry dirty checkout would measure someone else's WIP, not any branch.

**Limits of this evidence:** "merged" = tip is an ancestor of `origin/main` (content evidence, not PR evidence); "conflicts" = `git merge-tree` simulation (a real merge can resolve differently); static-scan hits are regex heuristics with confirmed false positives (e.g. `aria-label` lines that do call `t()`, and an `XXX` phone-placeholder matched as a marker), so they are triage hints, never verdicts; per AGENTS.md, gate verdicts belong to `salis-gate-keeper` / `salis-db-guard` / `salis-sweeps` / `salis-acceptance`, which were not invoked (Ruflo tools absent; subagent delegation was refused by the model service mid-run).

**Files changed by this audit:** `.salis/goals.json` (A006 `todo` → `active`, per cascade rule 2; it stays `active` because nothing is merged yet) and new files under `_review-scratch/branch-review/` (`inventory.mjs`, `scan.mjs`, `static.mjs`, `analyze.mjs`, `mktable.mjs`, `worktrees.mjs`, their outputs, and `upstream-state.md` from the one completed child agent; `analyze.ps1` is an unused partial script left by a child agent that died mid-task). No branch, stash, worktree, remote or tracked file was otherwise touched during the audit itself. The audit outputs were subsequently committed to eports/branch-review-2026-12-09/ on branch udit/branch-review-2026-12-09 and pushed, at the owner’s explicit request — the shared otpcode checkout, its 2,107 uncommitted entries, all 90 worktrees and all 6 stashes were left untouched.
