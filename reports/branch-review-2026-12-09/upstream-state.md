# Upstream / GitHub-side state of branches

Read-only audit. Repo: `C:\Users\Salisco\OneDrive\Desktop\SalisAuto-Unified`
Remote: `origin` → https://github.com/tazamohd/SalisAuto-Unified.git
Target: `origin/main` = `fa6c2a3b144e932743d1a2de89ff6b5a5ed275f2` (per shared brief: tip 2026-12-08)
Run date: 2026-12-09. No network calls made; nothing fetched, pushed or modified.

## 1. gh availability and authentication — VERIFIED

| Check | Result |
|---|---|
| `gh --version` | `gh version 2.106.1 (2026-12-04)` — installed and on PATH |
| `gh auth status` | **Not authenticated**, exit code 1: *"You are not logged into any GitHub hosts. To log in, run: gh auth login"* |
| `gh pr list --state merged ...` | exit code 4, refused: *"To get started with GitHub CLI, please run: gh auth login"* / *"Alternatively, populate the GH_TOKEN environment variable…"* |

No token was read, printed or tested. `GH_TOKEN` is evidently unset or rejected, since gh ran
in the unauthenticated branch of its own logic.

**Consequence:** PR state (merged / open / closed-unmerged) was **not obtained**. Per the task
rules, PR numbers are not guessed and no PR was created, closed, commented on or edited.

## 2. PR counts — NOT OBTAINED

- Merged PRs: **not obtained** (gh unauthenticated)
- Open PRs: **not obtained**
- Closed-unmerged PRs: **not obtained**
- Branches mapping to merged PRs by `headRefName`: **not obtainable** without PR data
- Local `refs/pull/*` refs (could have hinted at PR history without auth): **0 present** —
  `git for-each-ref --format='%(refname)' refs/pull | Measure-Object -Line` → 0
- Raw JSON files requested under `_review-scratch/branch-review/`: **not written**, because no
  `gh pr list` command could produce JSON. Nothing was fabricated to fill them.

## 3. Local git evidence — VERIFIED

Local branch inventory: `git for-each-ref --format='%(refname:short)' refs/heads` → **176 branches**.
Local `HEAD` at audit time: `otpcode`. Registered worktrees: **90**.

### Ancestor count (the task's fallback command)

```powershell
$target = git rev-parse origin/main
$anc = 0; $names = @()
foreach ($r in (git for-each-ref --format='%(refname:short)' refs/heads)) {
  git merge-base --is-ancestor $r $target 2>$null
  if ($LASTEXITCODE -eq 0) { $anc++; $names += $r }
}
```

Result: **86 of 176** branch tips are ancestors of `origin/main` (`fa6c2a3b`). A branch tip that
is an ancestor of `origin/main` has all of its commits already on the target, i.e. its work is
merged or otherwise contained upstream — this is *content* evidence, not PR evidence: it neither
proves a PR existed nor that a PR was the route by which the commits landed.

### Classification of the 90 non-ancestors

| Class | Count | Meaning |
|---|---|---|
| Ahead-only (`origin/main` is ancestor of branch) | 5 | Unmerged commits on top of current `origin/main` |
| Diverged (neither is ancestor of the other) | 85 | Based on an older `main`; typical of the stale-base / worktree branches |
| Tip exactly equal to `origin/main` | 0 | — |
| **Total non-ancestors** | **90** | `176 − 86 = 90` |

## 4. Branches with an open PR — NOT OBTAINABLE

Zero names can be reported: open-PR membership lives only in the GitHub API, which is
unreachable unauthenticated, and there are no local `refs/pull` refs to approximate it.
Reporting any name here would be a guess. (Task cap was 10 names; the honest count is 0 known.)

## 5. Branches that are ancestors of origin/main (86)

```
backup/app-lane-pre-merge
chore/conductor-state-2026-11-30
chore/repo-cleanup-2026-11-20
claude/brave-engelbart-c892c0
claude/determined-pascal-dacbe8
claude/fix-unmasked-ci-fd8614
claude/mobile-accounting-83b787
claude/mobile-accounting-8a796b
claude/mobile-core-admin-d0b2c9
claude/mobile-customer-portal-6bccda
claude/mobile-public-site-293c9e
claude/mobile-purchasing-26c2dc
claude/mobile-purchasing-29efcf
claude/mobile-technician-022d7b
claude/mobile-technician-r2-857b77
claude/pensive-planck-nidjga
claude/registry-content-only-057d44
claude/registry-rebuild-main
claude/salis-auto-mvp-design-ahzzag
claude/upbeat-colden-d5faca
claude/zen-ptolemy-0igpzm
docs/launch-evidence-recon-20261120
docs/message-deliveries-rls-notes
docs/refresh-2026-11-30
feat/eight-lane-verification-2026-11-16
feat/f-120-payments-contract
feat/home-to-2030
feat/otp-delivery-channels
feat/s1-customer-portal-mobile
feat/starter-document-templates
feat/v5-wave0-green
feat/vin-live-decoder
feature/port-16-boards
fix/app-tests-283-admin
fix/app-tests-283-portal
fix/app-tests-283-workshop
fix/app-tests-on-283
fix/main-ci-failures
fix/main-green-2026-11-20
fix/phase-5-6-polish-retest
fix/pr-report-after-ci
fix/reconcile-main-0155
fix/restore-287-removed-tests
fix/seed-branch-pins
fix/staging-db-host-name
fix/unmasked-ci-on-287
main-6GB2H6I2D6TH0
main-post
mm11/integrate
mvp-mobile-base
perf/server-test-template-db
phase-2/base
r280
r285
task/accounting-billing-mvp
task/compose-validation
task/fleet-pricing-tiers
task/mm02-expiry
task/testid-audit
task/ts-fixes
task/vitest-fixes
test/component-test-queue
worktree-agent-a030a693cd33648b5
worktree-agent-a0d6e5ddd7be365a2
worktree-agent-a197d943234fa091a
worktree-agent-a1d241853c3ad5ba3
worktree-agent-a227b3edc0b9097fc
worktree-agent-a272bcfe109d8648b
worktree-agent-a27c38bec79e2b2c1
worktree-agent-a3416275de143ebc0
worktree-agent-a34418d3ae50e1ef3
worktree-agent-a468c6c75cce0bebc
worktree-agent-a4b8afef4bf9e9779
worktree-agent-a56027bf32e7898c4
worktree-agent-a698d1e910d767528
worktree-agent-a82d947eb4677584a
worktree-agent-a8610556263b36f7b
worktree-agent-a98396d44b2255a3a
worktree-agent-a99d8b3a97e9e6efc
worktree-agent-aa34075f170512f36
worktree-agent-aba94bfe974fa0289
worktree-agent-ad02827234a555801
worktree-agent-ad5a40d09d9f9efc9
worktree-agent-ad6367ec04e71f3f3
worktree-agent-addf292ffc43fec3e
worktree-agent-afad9f1e40519d816
```

(86 lines; 23 of them are `worktree-agent-*` branches created by the 90 registered worktrees.)

## 6. Evidence tiers

- **Verified:** gh version; gh unauthenticated (exit 1) and `gh pr list` refused (exit 4);
  `origin/main` SHA; 176 local branches; 90 worktrees; 0 `refs/pull` refs; 86 ancestor tips;
  the 86-name list; 5 ahead-only and 85 diverged among the 90 non-ancestors.
- **Inferred (flagged, not presented as fact):** that ancestor-of-`origin/main` branches are
  "merged" in the review sense — the commits are contained upstream, but the PR route is unknown.
- **Unknown:** every GitHub-side fact — merged/open/closed PR counts, head branch names of PRs,
  which branches correspond to which PR numbers, PR merge commits, reviewers, and PR timestamps.

## 7. To close the gap

One of: `gh auth login`, or export a `GH_TOKEN` with `repo` read scope, then re-run
`gh pr list --state merged|open|closed --limit 200|100 --json number,title,headRefName,mergedAt,mergeCommit`
and save the JSON beside this file. Nothing in this audit was written outside
`_review-scratch/branch-review/`, and no repository state was changed.
