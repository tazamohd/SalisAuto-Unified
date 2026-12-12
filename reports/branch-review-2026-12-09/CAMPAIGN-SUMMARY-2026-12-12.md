# Branch cleanup campaign — closing summary

**Period:** 2026-12-09 → 2026-12-12 · **Charter:** A006 `agency-git-workflow-master` · **Owner-authorized throughout; every deletion recorded and reversible.**

## End state

| | Start (2026-12-09) | End (2026-12-12) |
|---|---|---|
| Remote branches | 352 | **67** |
| Local branches | 180 | 132 (kept deliberately as recovery copies) |
| Merged-into-main heads | 99 | 0 |
| Duplicate-tip groups | 10+ | 0 |

Net: **285 fewer remote branches; 290 refs deleted in total** (the difference is ~5 lanes born during the campaign). Every one of the 290 is in the [deletion record](<deleted-branches-2026-12-09.txt>) with its full SHA; restore any with `git push origin <sha>:refs/heads/<name>`. The commits also remain in this machine's object store.

## Tranches executed (each owner-approved, each verified before deletion)

| Date | Tranche | Count | Rule |
|---|---|---|---|
| 12-09 | Merged remote heads | 98 | tip fully contained in `origin/main` (merge-base --is-ancestor) |
| 12-09 | Local merged mirrors | 48 | same rule, `git branch -d`; 38 worktree-locked ones kept |
| 12-10 | Duplicate-tip remote refs | 13 | identical tip verified live; kept twin preserves the commits |
| 12-10 | Dormant auto-named/snapshot lanes | 127 | tip < 2026-11-15; `claude/*`, `worktree-*`, `archive|backup|session|import|sprint|rescue|recovery|plan` |
| 12-10 | Newly merged heads (incl. `otpcode`) | 4 | merged rule re-applied after PRs #396–#408 |
| 12-12 | Dormant human-named lanes | 48 | tip < 2026-11-15, unmerged, human-assigned names |

## Standing automation (live)

Task `Salis branch cleanup — merged + duplicate tips (every 2h)` runs every two hours in its own conversation: fetch --prune → delete merged heads → delete duplicate tips (keeping the informative name) → append every SHA to the record → commit the record to `audit/branch-review-2026-12-09` via plumbing (never touching any working tree). It deletes nothing unmerged-with-unique-tip, nothing local, no worktree, no stash, and skips rather than stacks if a run overlaps.

## The 67 that remain (all recent-tipped, unmerged, unique)

12 `restructure/phase-1…4g` (the live restructuring chain) · ~23 `fix/*` rebase backlog · ~9 `feat/*` active lanes · ~10 active `claude/*` agent lanes · ~12 `chore|docs|perf|ci|codex|phase-2` · `main` · the audit branch · 3 misc. This is the evidence-based floor: nothing left is junk.

## Recommended next steps (owner decisions)

1. **Merge the backlog** — the only lever that reduces the 67. PRs drain their heads automatically afterward (the 2-hourly task clears them within two hours).
2. **Enable GitHub "Automatically delete head branches"** — Settings → General → Pull Requests. Merged heads stop lingering; until then the scheduled task is the compensating control.
3. **One-time local hygiene** (owner-run, not done here): `git gc` for the 832 MiB of stray temp packs; remove the dead `docs-project-import` worktree registration; retire stale worktrees (38 still hold branches already merged into main).
4. **`gh auth login`** — makes PR state visible and lets future runs reconcile deletions against real PRs instead of ancestor-evidence.
5. When the `restructure/phase-*` chain lands, decide its merge order **before** merging anything else from the backlog — it conflicts with nearly every lane (per the 2026-12-09 inventory simulation).

## Verification status

Verified by command output in this run: all counts above (`git ls-remote --heads origin`), merged/duplicate checks (`git merge-base --is-ancestor` per tip), record integrity, and audit-branch tip (`51b0f2f3`). Not verified / not done: no PR-level reconciliation (gh unauthenticated), no gates or test suites run (no branch code was modified by this campaign), and the repo's `tools/docs/check.mjs` remains broken by pre-existing uncommitted WIP in the shared checkout (`tools/docs/lib/model.mjs` imports `extractRouteInventory`, which does not exist there) — unrelated to this campaign.
