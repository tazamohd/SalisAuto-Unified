---
session: Restart after the stop, and the working method from here
session_id: local_045e521f-1daf-487f-af55-36364deea81e
date: 2026-12-07
project: SalisAuto-Unified
status: concluded
---

# Restart after the stop — Conclusion

## Where we were (before)

Between 2026-12-01 and 2026-12-04 the work stopped for reasons that had nothing
to do with the code. Three failures landed at once: the Claude subscription
payment went past due, GitHub Actions billing lapsed (`OA-10`), and the whole
development toolchain went missing from the machine — `git`, `node`, `npm`,
`docker` and `psql` all absent. The stop was total rather than partial because
the documented fallback for an Actions outage is a hand deploy that itself opens
with `git fetch` and `git archive … | ssh`, so with no git there was no route to
staging either.

The session-conclusion habit had also lapsed: `docs/90_SESSION_CONCLUSIONS/`
stopped dead at 2026-10-05 while roughly a hundred sessions ran on. The project
already had the right ledgers; only the habit of closing a session into them
stopped.

## What it achieved

- Reorganised the workspace: ten priority-ordered sidebar sections, all active
  sessions filed and renamed to say what each is about, two pinned, the
  verified-complete ones archived.
- Reconstructed the stopping point from `.git` internals while no git CLI existed,
  then confirmed it against the live repository once the toolchain returned.
- Cleared a false alarm. The root `package.json` is a five-line stub holding only
  `@coderabbitai/config`. It is not truncated: one commit has ever touched it
  (`cda9f4ece4`, 2026-10-23) and the tree is clean. There is no npm workspace here.
  Every script the gates depend on — `registry`, `gates`, `port-design`,
  `check-tokens`, `check-i18n`, `check-a11y`, `check-no-fake`, `lint:css`,
  `lint:a11y`, `test`, `build` — lives in `app/package.json` and runs from `app/`;
  server scripts live in `server/package.json` and run from `server/`.
  **Never run a gate command from the repository root.**
- Established that the stop is over, and found what actually blocks progress now.

## Where we are (after)

Verified in this repository on 2026-12-07:

- **The stop has ended.** The toolchain is back (git 2.56.1, Node 26.14.0,
  npm 11.21.3, gh 2.106.1), `node_modules` is present in `app/`, `server/` and
  `packages/contract/`, and **GitHub Actions is running** — CI finished a full run
  on PR #377 at 16:19 today. `OA-10` is effectively resolved and should be closed
  in `OWNER_ACTIONS.md`. Sessions have been working on 4, 5, 6 and 7 December.
- Branch `otpcode`, HEAD `89589226ba`. Open as **PR #377**
  ("chore: consolidate accumulated multi-session work from the otpcode checkout"),
  MERGEABLE, with most checks green and **four failing**:
  - **Route, behaviour and brand checks** — four routes still render English in
    Arabic mode: the invoice, quotation and job-order "standard terms" strings.
  - **Live API end-to-end** — the job-card stage journey expects an inspection
    checklist of 22 items and finds 21.
  - **Secrets and dependencies** — the gitleaks and dependency-advisory job,
    consistent with gate `RB-09` still failing.
  - **Collect & Post Results** — downstream of the three above.
- Release gates: **12 PASS, 2 FAIL** of fourteen.
  - `RB-09` fails on `app/react-router` (high, production — SSR denial of service
    via unbounded route-manifest path expansion) and `app/cross-spawn` (critical,
    dev-only — command injection on Windows). CI audits `app/` only, so the
    server's advisories are not gated there.
  - `RB-11` fails only on six pre-existing `ON DELETE CASCADE` foreign keys
    (migrations 0111 and 0114) against its zero-cascade rule. Its own suite reads
    5817/5818 passed with row-level security in force as `salis_app`.
    175 migrations, 465 foreign keys, zero destructive statements.
- MVP tally from the 2026-12-01 reconciliation: **PASS 100 · FAIL 0 · BLOCKED 5**
  of 105, verdict **NO-GO for pilot release** — held up by owner signature and
  staging tenancy rather than by code.
- **The real bottleneck is now a merge backlog, not broken code.** Fifteen pull
  requests are open, and several are fixes for the very checks still failing:
  #362 reads the inspection checklist count instead of re-typing 22 (the Live API
  failure above), #378 waits out the route-loader fallback in `gotoReady`, #379
  deletes eight empty files committed by accident, #380 regenerates restaled
  documents. Branches `fix/app-dependency-advisories` and
  `fix/npm-audit-advisories` exist for `RB-09`. Work is being written faster than
  it is being landed, so the same failures are re-diagnosed in session after
  session.
- The working tree is heavily littered: **753 untracked paths, 706 of them OneDrive
  conflict copies** carrying the `-6GB2H6I2D6TH0` device suffix, plus stray files
  from the inline-redirect bug (`app/,+`, `app/string`, `app/void`,
  `app/src/screens/portals/,`) and a dozen one-off `.mjs` probe scripts at the
  root. None of it is tracked, so no work is lost — but it hides real changes in
  `git status` and must be swept before any commit is trusted.

## Value to the project

The stop is explained and written down, so the next gap is diagnosed in minutes
rather than rediscovered. The false `package.json` alarm is closed with the rule
that replaces it. And the diagnosis has moved on: the obstacle is no longer a dead
toolchain but an unlanded queue of fixes.

## The working method from here

Four layers, each with one owner:

| Layer | File | Holds |
|---|---|---|
| Machine truth | `project-control/*.json` | Gates, tests, blockers — generated, never hand-edited |
| Session truth | `docs/90_SESSION_CONCLUSIONS/<date>-<slug>.md` | What one session changed and what it left |
| Owner truth | `docs/03_PRINCE2_GOVERNANCE/OWNER_ACTIONS.md` | Everything only the owner can do |
| Decision truth | `project-control/decisions/` | Rulings that must not be re-argued |

Six rules:

1. Run gate and registry commands from `app/` or `server/`, never from the root.
2. A claim without a cited command and its output is NOT VERIFIED, not PASS.
3. Do not invent credentials to make a gate pass.
4. When a track adds an owner action, it adds the row to `OWNER_ACTIONS.md` in the
   same change.
5. Every session ends with a conclusion file. The lapse from 2026-10-05 to
   2026-12-01 is what that rule exists to prevent.
6. **Land before opening.** Before starting new work, check the open pull requests
   for a fix that already exists. Fifteen open at once is how the same failure gets
   diagnosed four times.

The four-file restart ritual, in this order: this directory's newest conclusion,
then `project-control/RELEASE_GATES.json`, `project-control/BLOCKERS.json`, and
`OWNER_ACTIONS.md` — followed by `gh pr list --state open`.

## Recommended next steps

- `[P1]` Drain the pull-request queue, oldest-first, starting with the ones that
  fix PR #377's own failing checks: #362, #378, #379, #380. Each merge should
  remove a red check rather than add a branch.
- `[P1]` Close `OA-10` in `OWNER_ACTIONS.md`. Actions is running again; leaving it
  open makes every gate look undecidable when it no longer is.
- `[P1]` Sweep the 706 OneDrive conflict copies and the inline-redirect strays out
  of the tree, and add the `-6GB2H6I2D6TH0` suffix pattern to `.gitignore`, so
  `git status` tells the truth again.
- `[P1]` Fix the four Arabic-mode routes. The invoice, quotation and job-order
  "standard terms" strings are untranslated, and that is the whole of the
  "Route, behaviour and brand checks" failure.
- `[P1]` Seed a tenant on staging. The box answers `/ready` but
  `/api/v1/public/garages` returns `[]`, and the three staging journeys stand at
  0/33 because `STAGING_DEMO_PASSWORD` and `STAGING_UAT_PASSWORD` are unset.
  Runbook: `deploy/staging/SEEDING_RUNBOOK.md`.
- `[P1]` Owner signature: 25 lines of
  `project-control/decisions/OWNER_SIGNOFF_PACK.md` plus the requirements-baseline
  countersignature. With the staging journeys, this is the whole distance from
  NO-GO to GO, and none of it needs new code.
- `[P2]` Clear `RB-09` by landing the `react-router` upgrade in `app/`, and decide
  whether CI's security job should audit `server/` too.
- `[P2]` Rule on `RB-11`: either migrate the six cascade foreign keys to
  `ON DELETE RESTRICT` with soft-delete, or record a decision in
  `project-control/decisions/` that these six are accepted, so the gate stops
  failing on a known and intended shape.
- `[P3]` Local Docker and PostgreSQL. Not needed to deploy — the API runs in
  Docker on the Hostinger VPS — only to run the server suite locally. CI covers it.
- `[P3]` Reconfigure the `suggest-compact.js` hook so a missing interpreter
  degrades instead of blocking every tool call. During the outage that hook, which
  matches every tool, froze whole sessions.

## The disk: a real alarm, already resolved, and two wrong conclusions

A memory write failed outright with "No space left on device" — a zero-byte file
with its index line already appended. C: had 861 MB free. That failure was real.

**It has since resolved, and not by anything done in this session.** C: now reads
145.3 GB free, while M: fell from 181 GB free to 78.2 GB over the same hours.
About 103 GB moved from C: to M:, which is what the `M:\C_Offload\repos\` path
and the junctions described below are for. An offload ran. Nothing here needs to
free space.

Two conclusions drawn from that alarm were wrong, and are recorded so they are
not acted on later:

**The `.claude/worktrees` measurement is unproven.** A `du -sm` reported 40,982 MB
there, against `.git` 5,247 MB, `audits` 1,272 MB, `outputs` 802 MB,
`app/node_modules` 410 MB and `server/node_modules` 215 MB. But 7 of that
directory's 59 entries are junctions (`dir /AL` lists `agitated-sutherland-5a547b`,
`bold-nightingale-d4f4d9`, `gracious-bassi-432b90`, `partial-approvals`,
`v5-wave0`, `zen-cori-926d59` and a `.ccd-trash~` directory). `du` follows those,
so the figure counts storage that may not be on C: at all. Treat 40 GB as a number
that was never established.

**`clean_up_worktrees` would free nothing there.** The app's own storage
accounting reports *"0 worktrees the app made (0 B)"* across 113 sessions; its
whole footprint is 1.6 GB of conversation history plus caches. Those 59
directories were not created by the app, so its cleanup tool has no claim on them.
Earlier advice in this session to reach for it instead of `rm` was wrong on the
facts.

What does still stand from the episode: a full disk is a plausible common cause
for three symptoms that looked unrelated — the 706 OneDrive conflict copies, the
esbuild "Access is denied" temp-delete failures, and the toolchain appearing to
vanish, since a failing install looks exactly like missing software. If space runs
short again, measure with the app's storage report and `dir /AL` before believing
a `du` total, and note that some worktrees live on M: behind junctions.

## A false alarm worth recording: stale remote-tracking refs

A risk audit across all 130 worktrees reported that
`C:\Users\Salisco\salis-otp-signing-wt` held 34 commits — the whole customer
passkey/PIN and staff on-behalf signing feature — on no remote at all, and
`SALIS-a1-wt` one more. Both were false. The branches were already pushed;
`git branch -r --contains` returned nothing because those worktrees' own
remote-tracking refs had never been fetched. After `git fetch origin`, zero of the
35 commits ahead of `origin/main` are unprotected, and `git push` answered
"Everything up-to-date".

**Rule: `git fetch` before judging a worktree's unpushed work.** Without it,
`@{u}..HEAD` and `--contains` measure a stale local copy of the remote and invent
work at risk. Confirm a branch tip with `git ls-remote origin refs/heads/<branch>`
rather than a local ref. Uncommitted changes are the real risk in a worktree;
pushed commits are not.

The only genuinely unprotected work found anywhere was 144 uncommitted lines in
that same worktree, across the contract, server, app and both test suites. It was
a security fix, not litter: `POST /estimates/:id/passkey-sign/options` read the
version and total from the estimate row as it stood when the challenge was issued
rather than as the customer saw it, so an edit landing between their read and
their tap was signed unseen. The options body now carries `{ totalHalalas,
version }` from the customer's own read and a mismatch is a 409 before any
challenge exists — the check and the ordering `/sign-with-pin` already had. It is
committed as `96263638e5` on `feat/otp-passkey-pin-override` and pushed.

**Its tests have not been run.** Neither touched suite executes in that worktree:
`C:\Users\Salisco\salis-otp-signing-wt` is a junction to
`M:\C_Offload\repos\salis-otp-signing-wt`, and Vite answers
`Cannot find module '/@fs/M:/.../app/src/test-setup.ts'` for a file that is
present and tracked. Clearing the Vite cache does not help. CI is the first thing
to actually run them; to run them locally, work from a checkout on C:.
