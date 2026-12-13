# PR landing queue — 104 open PRs, 218 branches (2026-12-13)

**Workspace:** `C:/Users/Salisco/salis-merge` (fresh clone, single 799 MiB pack, all 488 PR head refs fetched, deps installed in app/server/contract). The shared OneDrive checkout is never used for PR work — its object store fails worktree add and fetch (`mmap failed`, verified 4×).

**Merge route (pending):** gh auth was the approved route but `gh auth login` has not been run yet — until it is, this campaign can rebase, fix and verify every PR (pushing fixed branches updates the PRs), but merges wait for either gh auth or the owner's merge clicks.

**Verification limits (honest):** no Postgres/Docker on this machine → `server/ npm test` cannot run locally; server PRs get typecheck + merge-simulation evidence only. App gates, typecheck, app tests, contract tests and docs checks run in the clone.

## Strategy

1. **Fast lane (19 non-restructure PRs):** clean ones first (rebase-free), then the 3 small-conflicted, then the 5 large-conflicted (need real rebase work).
2. **The restructure chain (85 PRs, the bulk):** verified stacked — each PR contains all earlier ones; **zero redundant PRs** (all 84 increments positive, no duplicates to close). Land `#412` first (phase-1, the chain base, merged main into itself, **conflict-free**); that unstacks the chain, shrinking every later PR to its own module. Then land in PR-number order (#385 → #488+), resolving shared regenerated files (`TEST_STATUS.json`, docs) by regeneration, never by hand.
3. The every-2h cleanup task clears each merged head automatically.

## Fast lane — non-restructure PRs (19)

| PR | branch | conf | files | state | action |
|---|---|---|---|---|---|
| #356 | docs/mvp-plan-reconciliation-2026-12-04 | 0 | 1 | clean | verify + merge |
| #378 | fix/golden-e2e-route-loader-wait | 0 | 3 | clean | verify + merge |
| #379 | chore/remove-app-junk-files | 0 | 8 | clean | verify + merge |
| #352 | chore/orca-worktree-and-gatekeeper-bot | 0 | 5 | clean | verify + merge |
| #415 | claude/salis-auto-mvp-design-ahzzag | 0 | 3 | clean | verify + merge |
| #362 | fix/live-e2e-inspection-count | 7 | 3 | small-conflict | rebase, verify, merge |
| #359 | chore/gates-rerun-2026-12-04 | 6 | 2 | small-conflict | rebase, verify, merge |
| #397 | fix/arabic-audit-four-routes | 12 | 5 | small-conflict | rebase, verify, merge |
| #342 | feat/import-staff-services | 0 | 15 | clean | verify + merge |
| #367 | fix/claims-register-39-modules | 0 | 26 | clean | verify + merge |
| #402 | tazamohd-patch-1 | 0 | 97 | clean | verify + merge (owner's upload PR — larger diff, check content) |
| #409 | feat/2030-site-refresh | 0 | 103 | clean | verify + merge |
| #383 | feat/otp-passkey-pin-override | 0 | 137 | clean | verify + merge |
| #234 | claude/relaxed-galileo-a8amn5 | 43 | 34 | conflicted | rebase + verify |
| #388 | feat/product-area-completion | 93 | 62 | conflicted | rebase + verify |
| #406 | claude/stoic-fermat-lxb52n | 110 | 50 | conflicted | rebase + verify |
| #325 | claude/admiring-hopper-p3dgyu | 305 | 384 | conflicted | rebase + verify (big) |
| #316 | claude/affectionate-clarke-2xajhj | 311 | 527 | conflicted | rebase + verify (big) |
| #384 | (branch recreated — head not on any branch) | 929 | 11234 | restructure-family | handle with the chain |

## Restructure chain (85 PRs, land in this order)

`#412` (phase-1 base, **clean now**) → `#385` phase-3 → `#386` 4 payments → `#390` 4b invoices → `#394` 4c repair cases → `#399` 4d bank → `#400` 4e procurement gaps → `#401` 4f portal → `#410` 4g procurement reports → `#411` 4h debit notes → `#413` 4i payables → `#414` 4j PDPL → `#417`–`#488+` (4k … 4a-series: insurance, registration, finance statements, BI reports, vehicle costs, time clock, inventory, promotions, registry regenerations, then the "Layers baseline" series converting one route file per PR: 115 → … decrementing).

Chain facts verified: 81/84 consecutive pairs are strict ancestors (broken links only at the #412 side-merge and one internal rebase); all 84 increments positive; 82 heads contained in later PRs (expected for a stack); zero zero-increment duplicates to close.

## Status log

- 2026-12-13: workspace built; 104 PRs triaged; queue written; app gates + typecheck baseline running on clean main in the clone; gh auth still pending (owner action).
