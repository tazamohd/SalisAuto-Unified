# SALIS AUTO — Master Execution Roadmap

Established 2026-12-05 on branch `otpcode` at `6c5e47deb4`.
Lead: the main Claude Code session (Fable 5.2). Team: `.claude/agents/mvp-*.md`.

This file is the plan. It is not a status register. Status lives where it
already lives — `RELEASE_GATES.json`, `STATUS.json`, `BLOCKERS.json`,
`DEFECTS.json` — and is regenerated from source, never typed by hand.

---

## 1. Where the project actually stands

The plan this roadmap replaces (a ChatGPT draft built on the 23 November audit)
assumed a project at 35% readiness with unreviewed finance PRs and failing
backup drills. The ledger says otherwise.

| Fact | Observed on 2026-12-05 | Source |
|---|---|---|
| Release gates | 12 pass, 1 fail (**RB-11**), 1 uncheckable (**RB-03**) on `main` `1ef0d3efb6` — see 5.2 | local run 2026-12-05, not committed |
| Open blockers | 0 | `BLOCKERS.json` |
| Capabilities | 471 total; 321 production-ready, 3 tested, 50 data-backed, 36 implemented, 33 blocked on external dependencies, 28 reference-only | `STATUS.json` (2026-11-30) |
| Golden paths | 23 of 23 passing | `STATUS.json` |
| Server suite | 5817 of 5818 passed, RLS in force as `salis_app` | RB-11 evidence |
| Backup restore | Drill passed (RB-12) | `BACKUP_RESTORE_DRILL.json` |
| Finance PRs | #276 and #277 merged 2026-11-14; #254 closed unmerged | GitHub |
| Open pull requests | 21 (7 draft) | GitHub |
| Worktrees / branches | 86 worktrees, about 446 branches | `git worktree list`, `git branch -a` |
| Working tree | about 635 modified files, uncommitted, on `otpcode` | `git status` |

Three things follow.

1. **The remaining work is narrow, not broad.** Two gates, 89 capabilities
   below the top rung, 21 pull requests, and the things no gate measures yet
   (pilot acceptance, mobile store readiness, external integrations, sign-offs).
2. **The largest risk is not missing code. It is unintegrated code** — 635
   uncommitted files, 21 open pull requests and 86 worktrees are all work that
   exists and is not on `main`.
3. **The gate snapshot is four days old** and predates the current branch.
   Nothing below is trusted until Phase 0 re-runs it.

---

## 2. Operating model

### 2.1 Who does what

The lead holds the plan, the ledger and the merge button. Everyone else holds
one lane.

| Agent | Model | Lane | May delegate to |
|---|---|---|---|
| **Lead** (main session) | Fable 5.2 | Plan, assign, integrate, decide. Sole editor of `project-control/`, lockfiles, shared manifests. | everyone |
| `mvp-architect` | Opus 5.5 (`opus`) | Design decisions, migration design, cross-module contracts, anything irreversible | `mvp-scout`, `salis-db-guard` |
| `mvp-finance` | Opus 5.5 (`opus`) | Accounting integrity, posting, VAT, ZATCA invoice content | `mvp-scout`, `mvp-runner`, `salis-db-guard` |
| `mvp-security` | Opus 4.8 | RB-09, tenant isolation, authz, secrets — read and report, then fix on assignment | `mvp-scout`, `mvp-runner` |
| `mvp-data-safety` | Opus 4.7 | RB-11, cascades, migrations, backup and restore | `mvp-scout`, `mvp-runner`, `salis-db-guard` |
| `mvp-reviewer` | Opus 4.6 | Independent review of every diff before merge. Read-only. | `mvp-scout` |
| `mvp-backend` | Sonnet 5.5 (`sonnet`) | Fastify routes, Drizzle queries, services, server tests | `mvp-scout`, `mvp-runner`, `salis-db-guard` |
| `mvp-frontend` | Sonnet 5.5 (`sonnet`) | Screens, API wiring, states, bilingual copy | `mvp-scout`, `mvp-runner`, `salis-gate-keeper` |
| `mvp-mobile` | Sonnet 5.5 (`sonnet`) | Capacitor/Android build, mobile journeys, store preparation | `mvp-scout`, `mvp-runner` |
| `mvp-integrations` | Sonnet 5.5 (`sonnet`) | ZATCA transport, payments, SMS/OTP, email, push, storage | `mvp-scout`, `mvp-runner` |
| `mvp-pr-steward` | Sonnet 5.5 (`sonnet`) | Pull-request, branch and worktree consolidation | `mvp-scout`, `mvp-runner` |
| `mvp-scout` | Haiku 5.5 (`haiku`) | Find, count, list. Read-only. Answers in under 200 words. | nobody |
| `mvp-runner` | Haiku 5.5 (`haiku`) | Run a suite, report what it printed. Fixes nothing. | nobody |

The existing specialists stay as they are and are used as before:
`salis-db-guard`, `salis-gate-keeper`, `salis-design-review`, `salis-sweeps`,
`salis-acceptance`, `salis-sprint-runner`, `salis-marketing`.

**Why the older Opus models hold the review lanes.** A reviewer on the same
model as the author tends to agree with the author. Putting security, data
safety and code review on different models from the Sonnet and Opus 5.5 lanes
that write the code buys a second opinion that is not anchored on the first.

**Not verified:** the pinned IDs `claude-opus-4-8`, `claude-opus-4-7` and
`claude-opus-4-6` could not be probed from this machine (no `claude` binary on
the shell path). If a spawn fails on one, change that agent's `model:` line to
`opus` and carry on. "Opus 5" has no separate ID known to this session; the
`opus` alias resolves to Opus 5.5.

### 2.2 Token rules

Spend follows the model table: the cheapest model that can do the job does it.

1. **Search on Haiku, write on Sonnet, decide on Opus, lead on Fable.** No
   Opus or Fable turn is spent on grep, file listing or a test run.
2. **A brief is at most 300 words** and names files, the acceptance criterion
   and what is already ruled out. It points at ledger files; it does not paste
   them.
3. **A report is at most 250 words** plus file references. Suite output is
   summarised as counts and the first failing assertion, never pasted whole.
4. **Nothing is read twice.** A scout's finding is passed forward in the next
   brief; the next agent does not re-derive it.
5. **One verification per change.** `mvp-runner` runs the focused suite for the
   files touched. The full server suite (about 37 minutes) runs once per phase,
   in the background, not once per task.
6. **Delegation depth is two.** Lead → lane agent → scout or runner. Scouts and
   runners do not spawn.
7. **At most four writers at once**, each in its own worktree, each with a file
   scope that overlaps no other. A fifth waits.
8. **Review is sized to risk.** `mvp-reviewer` sees every diff. Security, data
   and finance reviewers see only diffs in their own territory.

### 2.3 Standing rules

- One writer per worktree. This repository has already lost uncommitted
  migrations to a second writer (`mvp/CURRENT_STATE.md`, BLK-M03).
- Ratchets and baselines are never moved to make a failure pass.
- Non-MVP work stays on `phase-2/base` in its own worktree.
- `DATABASE_URL` connects as `salis_app` for every server run, or the RLS
  tests fail for the wrong reason.
- Developed on Windows, gated on Linux: a change is not verified until CI on
  Linux is green.
- Nothing merges to `main`, and nothing is deleted, without the owner's word.
- A capability is done when the generated ledger says so, not when an agent
  says so.

---

## 3. The roadmap

Seven phases. Phases 2, 3 and 4 run in parallel once Phase 1 has put the work
on `main`.

### Phase 0 — Re-establish the truth (lead; half a day)

| # | Task | Agent | Done when |
|---|---|---|---|
| 0.1 | Classify the 635 uncommitted files on `otpcode` into coherent change sets | `mvp-scout` ×3 by directory, then lead | A list of change sets, each with a purpose and file count |
| 0.2 | Re-run `release-gates.mjs` on current `main` | `mvp-runner` | Fresh `RELEASE_GATES.json`, stamped today |
| 0.3 | Regenerate `STATUS.json` and the registries from source | `mvp-runner` | Regeneration changes nothing, or the diff is explained |
| 0.4 | Compare `main`, the deployed staging commit and `otpcode` | `mvp-scout` | `BASELINE.json` names all three commits |
| 0.5 | Decide the fate of draft PRs #356 and #359, which already attempt 0.2 and this reconciliation | lead | Each is adopted, superseded or closed, with a line in `DECISIONS.md` |

Exit: a dated baseline every later phase is measured against.

### Phase 1 — Land what already exists (`mvp-pr-steward`; 3–4 days)

Unmerged work is the largest risk, so it goes first.

| # | Task | Agent | Done when |
|---|---|---|---|
| 1.1 | Split the `otpcode` change sets from 0.1 into reviewable pull requests | `mvp-pr-steward` | Working tree clean; every change is in a PR or deliberately discarded with the owner's approval |
| 1.2 | Triage the 21 open PRs into merge now / rebase and fix / supersede / close | `mvp-pr-steward`, with `mvp-scout` | A table in `SESSION_CONSOLIDATION_PLAN.md` with one verdict per PR |
| 1.3 | Land the red-on-main fixes first: #361, #363, #310 (three overlap — pick one) and #312 (Android gradlew) | `mvp-pr-steward` → `mvp-reviewer` | `main` CI green on app, server and Android |
| 1.4 | Land the small verified fixes: #368, #367, #375 (supersedes #374) | same | Merged |
| 1.5 | Decide the large feature PRs: #325 (Fleet, Insurance, Spare Parts), #316 (audit sprints 1–4), #262 (partner portals), #342, #239, #238, #234 | `mvp-architect` recommends, owner decides | Each has a verdict; MVP-scope ones are rebased and queued for review |
| 1.6 | Prune merged worktrees and branches against `BRANCH_DELETE_ALLOWLIST` | `mvp-pr-steward` | Worktree count under 15; list of deletions approved before any deletion |

Exit: green `main`, clean working tree, fewer than five open PRs, each with an owner.

### Phase 2 — Close the two failing gates (parallel; 2–3 days)

| # | Task | Agent | Done when |
|---|---|---|---|
| 2.1 | **RB-09:** upgrade `react-router` past the SSR route-manifest advisory (high, production) | `mvp-frontend` | `npm audit` shows no high in a production chain; routing tests green |
| 2.2 | **RB-09:** clear `cross-spawn` (critical, dev-only) by upgrade or override | `mvp-frontend` | No critical advisory in `app/` |
| 2.3 | **RB-09:** clear the one high advisory in `server/` | `mvp-backend` | No high in a production chain in `server/` |
| 2.4 | **RB-11:** rule on each of the six `ON DELETE CASCADE` foreign keys — safe as designed, or converted to restrict plus soft delete | `mvp-data-safety`, design by `mvp-architect` where a migration is needed | Each cascade has a written verdict; unsafe ones have a migration and a test |
| 2.5 | Review 2.1–2.4 | `mvp-security` (2.1–2.3), `salis-db-guard` (2.4) | No critical or high finding |
| 2.6 | Re-run the gates | `mvp-runner` | 14 of 14 pass |

Exit: all 14 release gates pass on `main`.

### Phase 3 — Raise the 89 capabilities below the top rung (parallel; 2 weeks)

| # | Task | Agent | Done when |
|---|---|---|---|
| 3.1 | List the 36 IMPLEMENTED, 50 DATA_BACKED and 3 TESTED capabilities by module, with what each is waiting on | `mvp-scout` | A work list grouped by module and missing rung |
| 3.2 | Mark each as MVP or post-MVP against `mvp/MVP_FREEZE.md` | `mvp-architect` | Post-MVP ones are reclassified, not built |
| 3.3 | Back the IMPLEMENTED capabilities with real endpoints and data | `mvp-backend` and `mvp-frontend`, one module per pair | Registry moves each to DATA_BACKED |
| 3.4 | Add the missing assertions, states and sweeps to reach the top rung | `mvp-frontend`, then `salis-sweeps` and `salis-acceptance` | Registry moves each to PRODUCTION_READY |
| 3.5 | Close the state gaps: about 120 screens lack a loading, error or empty state | `mvp-frontend` | Counts in `STATUS.json` match the data-backed total, or exemptions are recorded |

Module order follows revenue: garage, spare parts, network, finance, onboarding,
then fleet-basic, insurance-basic, technicians, shared modules.

Exit: every MVP-scope capability is PRODUCTION_READY or carries a recorded reason.

### Phase 4 — What no gate measures yet (parallel; 2–3 weeks)

| # | Task | Agent | Done when |
|---|---|---|---|
| 4.1 | Finance acceptance: balanced posting, duplicate prevention, settlement, VAT invoice and credit note, statements, period close — on real records | `mvp-finance` | Evidence in `finance/PROGRESS.md`; an accountant's sign-off is requested |
| 4.2 | The five cross-module chains end to end on staging: booking to delivery; purchase order to stock receipt; RFQ to supplier fulfilment; return and financial reversal; onboarding to first invoice | `mvp-backend` and `mvp-frontend`, run by `mvp-runner` | Each chain passes against the live staging API with database evidence |
| 4.3 | P0 integrations: ZATCA, payment gateway, SMS/OTP, email, push, file storage — each live, or on a named and approved fallback | `mvp-integrations` | `mvp/INTEGRATION_READINESS.json` has no P0 entry in an unknown state |
| 4.4 | The 33 externally blocked capabilities: confirm owner, access request and fallback for each | lead with owner | `mvp/EXTERNAL_DEPENDENCIES.json` has an owner and a date on every row |
| 4.5 | Mobile: signed Android build, push, secure token storage, crash reporting, store listing assets | `mvp-mobile` | An installable signed build and a store-readiness checklist |
| 4.6 | Staging secrets and configuration gaps | `mvp-integrations`, reviewed by `mvp-security` | No stale or missing staging secret |
| 4.7 | Observability and rollback: error tracking on app and server, a rehearsed rollback | `mvp-backend` | `mvp/OBSERVABILITY_GAP.md` closed; rollback rehearsed once on staging |
| 4.8 | A Windows CI job, or the dev loop moved into the container | `mvp-backend` | The Windows-only defect class is caught before merge |

Exit: the product works end to end on staging with real integrations or approved fallbacks.

### Phase 5 — Independent verification (1 week)

| # | Task | Agent | Done when |
|---|---|---|---|
| 5.1 | Full security pass: authz matrix, tenant isolation, rate limits, file access, dependency scan, PDPL items | `mvp-security` | No critical or high finding open |
| 5.2 | Data pass: migrations replayed on a staging copy, restore drill repeated | `mvp-data-safety` | Fresh `BACKUP_RESTORE_DRILL.json` |
| 5.3 | Load test against `PILOT_SLO_BUDGETS.json` | `mvp-runner`, read by `mvp-architect` | `LOAD_TEST.json` within budget |
| 5.4 | Full sweeps and golden paths on the release candidate | `salis-sweeps`, `mvp-runner` | 23 of 23, four quadrants, axe, tablet |
| 5.5 | Release gates on the candidate commit | `mvp-runner` | 14 of 14, evidence filed under `docs/30_RELEASE_CERTIFICATION/evidence/` |

Exit: a release candidate with dated evidence for every gate.

### Phase 6 — Pilot and release decision (2 weeks; owner-led)

| # | Task | Owner | Done when |
|---|---|---|---|
| 6.1 | Onboard two or three pilot garages and one parts supplier on production | owner, sales | Real tenants, real records |
| 6.2 | Triage pilot defects daily; fix P0 and P1 | lead → lane agents | No P0 or P1 open |
| 6.3 | Collect the sign-offs: technical, accounting, security, product | owner | Recorded in `DECISIONS.md` |
| 6.4 | Go or no-go | owner | No-go while any gate fails or any sign-off is missing |

---

## 4. Schedule

| Week of | Work |
|---|---|
| 7 Dec | Phase 0, Phase 1 |
| 14 Dec | Phase 1 finishes; Phase 2; Phase 3 starts |
| 21 Dec – 4 Jan | Phase 3 and Phase 4 in parallel |
| 11 Jan | Phase 4 finishes |
| 18 Jan | Phase 5 |
| 25 Jan – 8 Feb | Phase 6 |

This is a target, not a commitment. It assumes the Phase 0 re-run confirms the
1 December gate results, and that the external access requests in 4.3 and 4.4
do not stall. Those requests are the items most likely to move the date, and
they are outside any agent's control.

---

## 5. Phase 0 findings (2026-12-05)

Phase 0 ran except for the gate re-run (0.2, 0.3), which is blocked — see F2.

**F1 — CI has not run since 20 November.** Every job on every branch ends in
one second with "recent account payments have failed or your spending limit
needs to be increased". The last green CI on `main` is `5cdb8d9b9`
(2026-11-20); `origin/main` is now `1ef0d3efb6`, about 500 commits of history
later, none of it verified by CI. Staging deploys are skipped for the same
reason; the last deploy through Actions was `9405adb9de` on 2026-11-20, and the
commit staging runs today is not known. **Only the owner can fix this
(GitHub → Billing & plans). Phase 1 cannot merge anything safely until it is.**

**F2 — No gate result exists for current `main`.** Three results exist and
none is for `1ef0d3efb6`: committed on `main`, 11 pass / 3 fail (21 Nov); an
uncommitted local run on `otpcode`, 12 / 2 (1 Dec); draft PR #359, 12 pass /
1 fail / 1 uncheckable at `b9fa5fb5` (4 Dec). A fresh run needs a PostgreSQL:
docker is not installed here, port 55432 from `server/.env` is closed, and the
one running instance (port 55441) belongs to another session's job.

**F3 — `otpcode` has no commits of its own.** It sits 26 commits behind
`origin/main`, zero ahead, with no upstream. All of its work is uncommitted.

**F4 — The 652 uncommitted entries are mostly noise.** About 460 modified
files differ only in line endings (index LF, working copy CRLF), chiefly
`project/app pages` (305). Real edits are 69 files, +2,671 / −744.

**F5 — The real work is seven complete change sets:**

| # | Change set | Spans | Note |
|---|---|---|---|
| 1 | Check-in intake (migration 0173) | server, app, contract | |
| 2 | Diagnostic report linked to job card (migration 0174) | server, app, contract | |
| 3 | Invite membership and `/auth/me` organisation | server, app, contract | Auth: invite preview now discloses org name and role to a token holder — `mvp-security` reviews |
| 4 | SMSGate transport for OTP and messaging | server, docs | OTP: `mvp-security` reviews |
| 5 | Customer approval and signature, send-link card | app | |
| 6 | Customer vehicle label and i18n | app | |
| 7 | Supplier portal e2e, docs and ledger refresh | app, docs, project-control | Ledger JSON to be regenerated on `main`, not committed from here |

Migrations 0173 and 0174 must be renumbered if `main` has taken those numbers
in the 26 commits since.

**F6 — Untracked bulk that should be ignored, not committed:** `outputs/`
(3,881 files), `audits/video-series/renders` (about 330), and about 50
zero-byte files with code-fragment names at the root, in `app/` and in
`deploy/staging/` — left behind when an inline shell command containing `>`
was run. Three of the root ones (`[x.id`, `x.status!`,
`f.startsWith('mvp-'))){const`) were created by this session; the
destructive-command hook refused their removal.

**F7 — Draft PRs.** #356's findings are confirmed by F1 and F2; adopt it.
#359 conflicts with `main` and is superseded by the run F2 calls for.

**Decisions needed from the owner before Phase 1:** restore Actions billing;
approve discarding the line-ending-only changes; approve deleting the
zero-byte stray files; say whether to stand up a private PostgreSQL here for
the gate run.

### 5.1 Phase 1 status (2026-12-05)

Nothing below has been pushed, merged, closed or deleted. Reviews were code
reads; no branch has been tested yet.

**Uncommitted `otpcode` work, split into four branches on `origin/main`
(`1ef0d3efb6`), each one commit, in worktrees under `M:/salis-gates/split/`:**

| Branch | Commit | Files | Review | Open item |
|---|---|---|---|---|
| `feat/workshop-checkin-intake-diagnostics` | `69cf82ce31` | 38 | code clean; migrations 0173/0174 safe for staging | add CHECKs on `diag_parts` / `diag_labour` money and quantity columns in 0174; fix its stale comment; unique index on `job_cards` is non-concurrent — schedule for production |
| `feat/invite-membership-auth-me-org` | `fe4b65de3e` | 17 | security: safe to push | none (pre-existing: recovery token logged in URL path, `server/src/auth/routes.ts:259`) |
| `feat/smsgate-transport` | `d1f1c322b8` | 13 | security: safe to push | optional: require HTTPS on `SMSGATE_API_BASE` |
| `feat/customer-approval-and-vehicle-label` | `182bad571a` | 11 | no defects | none |

**Tested 2026-12-05/06** (typecheck plus the test files each branch changed,
server against a private PostgreSQL as `salis_app`; not the full suite): all
four typecheck clean. Invite 13 server / 47 app passed; SMSGate 52 server
passed; check-in 187 server passed and its app file 23 passed; customer
approval 29 app passed. Getting there needed three corrections, uncommitted in
the worktrees: 0174 gained CHECKs (`diag_parts` qty > 0 and price ≥ 0,
`diag_labour` hours ≥ 0 and rate ≥ 0 — hours may be zero because the column
defaults to 0) and a corrected comment; three customer-approval tests in
`workshop-live-wiring.test.tsx` moved from the check-in branch to the
customer-approval branch; one demo-build assertion on the customer-approval
branch now expects the disabled "Send approval link" button `main` renders.

`i18n-coverage.ts` was regenerated separately on three of the four and will
conflict; regenerate it once after the last merge. The Book-a-Demo live spec
(`app/e2e/live/book-demo.spec.ts`, `public-lead-row.mjs`) is on no branch and
needs a decision. Ledger files, docs wording, `AGENTS.md`, `.gitignore` and
`.claude/` remain only in the `otpcode` checkout.

**Open pull requests — recommendation, no action taken:**

| Action | Pull requests |
|---|---|
| Merge now | #356, #362, #375; #368 after a data review; #342 after data and finance review |
| Rebase, in this order | #363 → #367 → #238 |
| Close as superseded | #374 (by #375); #361 and #310 (by #363 — #310's RLS and bay-probe migrations are already on `main` as 0172 and 0171) |
| Close | #359, #312 |
| Hold for an MVP ruling | #325, #316, #262, #239, #234, #376, #358, #352 |

#316 (migrations 0173–0177) and #325 (0171–0178) collide with each other and
with the new 0173/0174; whichever lands second must renumber.

### 5.2 Gate run on current `main` (2026-12-05)

Run on a clean worktree of `origin/main` `1ef0d3efb6` against a private
PostgreSQL 16, server connecting as `salis_app` (not superuser, no
BYPASSRLS). Result file is in the worktree `M:/salis-gates/wt`, not committed.
This closes F2.

**12 PASS · 1 FAIL · 1 UNCHECKABLE.** Server suite: 373 files, 5,776 of 5,778
passed, 1 failed, 1 skipped, 1,354 s. Restore drill passed (327 tables, 324
with forced RLS, 0 cross-tenant rows visible to the app role).

| Gate | Result | What it needs |
|---|---|---|
| RB-11 No major data loss path | FAIL | Six `ON DELETE CASCADE` declarations, five still in effect: `user_login_devices.user_id` (0111) and four `organization_*` → application keys (0114). Phase 2, `mvp-data-safety`. |
| RB-03 No critical golden-path failure | UNCHECKABLE | `GOLDEN_PATHS.json` was recorded at `e79419ce`, not this commit. Run `npm run golden -- --ratchet` in `app/` from current `main`. |
| RB-09 No critical security vulnerability | PASS, **incomplete** | `app` and `packages/contract` audited clean of high/critical (2 moderate in `app`). The `server` audit did not run: the npm advisory endpoint reset the connection, three times. The runner still printed PASS; treat RB-09 as undecided for `server` until that audit runs. |

The one failed test, `server/tests/job-lease.test.ts` ("gives the same job to
one holder at a time"), passed three times out of three when run alone. It
relies on a 30 ms head start, so it is timing-sensitive under a loaded suite
rather than a lease defect; the test should be made deterministic.

---

## 6. How a task moves

1. The lead writes a brief: files, acceptance criterion, what is ruled out.
2. The lane agent works in its own worktree and may send a scout to find
   things or a runner to run things.
3. The lane agent reports: what changed, the focused test result, what it did
   not verify.
4. `mvp-reviewer` reads the diff. A territory reviewer reads it too if it
   touches security, data or money.
5. The lead opens the pull request, waits for Linux CI and merges on the
   owner's standing or explicit approval.
6. The ledger is regenerated. If the registry does not move, the task is not done.
