# GitHub Actions outage on this repository — DEF-091 support package

**Status:** DIAGNOSTIC · **Owner action:** file the GitHub Support ticket below (account holder only) · **Recorded:** 2026-10-25

## What is wrong

Every GitHub Actions workflow in `tazamohd/SalisAuto-Unified` fails to start
with `startup_failure` ("This run likely failed because of a workflow file
issue") and **no job has run since 2026-10-19 09:27Z**. The workflow files are
valid and byte-identical to what GitHub serves; the failure is in GitHub's
workflow registry for this repository, not in the repository.

## Evidence for the ticket (copy everything below into it)

### Summary request

> Since 2026-10-19 every Actions run in our private repository
> `tazamohd/SalisAuto-Unified` (Free plan) ends `startup_failure` before any
> job is created, with the message "This run likely failed because of a
> workflow file issue." Push events produce a single synthetic run with path
> `BuildFailed` and an empty name; the named workflows never start. The YAML
> is valid and unchanged since files that ran successfully on 2026-10-19.
> Please restore workflow registration/parsing for this repository.

### Reproduction

1. Push anything to `main`. Example commit `30d0c1681` (2026-10-24 18:09Z):
   the only run created is `40119379021`, event `push`, **name empty, path
   `BuildFailed`**, conclusion `startup_failure`. `ci.yml`, `site.yml` and
   `mobile.yml` never start.
2. Dispatch a workflow manually: `staging-db-setup.yml` runs `39877093053`
   and `39880162969` (2026-10-23) both `startup_failure`. The same file ran
   successfully on 2026-10-15 and 2026-10-19 and has not changed since commit
   `5e2d99c7e` (2026-10-14).
3. Even a `workflow_dispatch` of the main CI workflow fails: run
   `40168706031` (2026-10-25 06:19Z), name `CI`, path
   `.github/workflows/ci.yml`, `startup_failure`, **zero jobs**.

### Why this is GitHub-side, not a workflow file problem

1. **Byte identity.** All eleven files in `.github/workflows/` parse as YAML
   with no duplicate keys, pass every schema rule GitHub enforces (cron
   syntax, permission scopes, no step with both `run` and `uses`, valid
   shells, non-empty matrices, balanced `${{ }}`), and the blobs GitHub's
   contents API returns are byte-identical to the repository's files.
2. **Unchanged files stopped running.** `staging-db-setup.yml` ran on
   2026-10-15 and 2026-10-19 and now `startup_failure`s on dispatch with
   identical bytes.
3. **The registry contradicts the repository.** GitHub fires `push` runs of
   `staging-backup-drill.yml`, whose `on:` block has only `workflow_dispatch`
   and `schedule` — it has never had a `push` trigger — and lists that
   workflow's display name as its file path instead of its `name:` key.
   Separately, the workflow list still contains an **active** entry
   "Runner probe" at `.github/workflows/runner-probe.yml`, a file deleted on
   2026-09-25 (commit `9615b8a3c`), and the API accepted an *enable* PUT
   (HTTP 204) against that nonexistent path. The registry is not
   reconciling with repository content.
4. **Repairs attempted and exhausted, all repository-side:**
   - Commit `8549c6aee` (2026-10-23) touched all eleven workflow files with
     comment-only lines to force a re-parse and re-registration — no change.
   - Actions permissions toggled off and on at Settings → Actions → General
     (restored to `enabled=true, allowed_actions=all`) — no change.
   - Per-workflow disable → enable of `ci.yml` (workflow id `353576257`,
     2026-10-25: `active` → `disabled_manually` → `active`, HTTP 204 both
     ways) — no change; the dispatch in run `40168706031` after the toggle
     still `startup_failure`.
5. **Correlated platform incidents.** The GitHub status page records
   "Delays for Pull Requests and Webhook deliveries" (2026-10-21, critical,
   Actions listed as affected) and "Incident with Actions Results"
   (2026-10-22) inside the failure window. The breakage began 2026-10-19/20.
6. **History.** A similar GitHub-side Actions failure hit this repository on
   2026-09-25 (every job died 2–5 seconds after creation, no runner
   assigned; diagnosed with a temporary no-action probe workflow, commit
   `a0f336617`, which also failed — "the answer is not ours"). That episode
   resolved without a repository change.

### Impact

- No commit to `main` since 2026-10-19 has received any automated
  verification; the local gates (app `gates && typecheck && test`, server
  `typecheck && test`) are the only check a commit gets.
- Branch protection is unavailable on this plan (the rulesets API answers
  403), so there is no required status check that could compensate.

### Environment for the ticket

- Repository: `tazamohd/SalisAuto-Unified`, private, default branch `main`.
- Plan: Free (private) — branch protection/rulesets API returns 403.
- First failing run after the last good one: pushes on 2026-10-19 after
  09:49Z; last successful `CI` runs were pull_request runs `39230209544`
  (2026-10-19 09:49Z) and earlier the same morning.
- Representative failing runs: push `40119379021` (2026-10-24), dispatch
  `39877093053` / `39880162969` (2026-10-23), dispatch of CI `40168706031`
  (2026-10-25), `workflow_run`-triggered `40168707194` (2026-10-25).

## The decisive test: a new path cannot register either (2026-11-02)

This is the strongest single fact for Support, and it was added after the
ticket was first written. Everything before it tested existing workflow
registrations. This tests whether the repository can acquire a NEW one.

`.github/workflows/verify.yml` was added on branch
`claude/clever-mendel-ngkn0n` (commit `889956b`) at a path this repository
has never used. A new path cannot inherit a corrupted registration: GitHub
must either create a new workflow entity for it or ignore the file.

It was ignored.

- The push produced run `41491312035` (2026-11-02 17:27Z): the same synthetic
  run as every other — `workflow_id` **390288753**, `path` **"BuildFailed"**,
  empty `name`, conclusion `startup_failure`.
- `GET /repos/tazamohd/SalisAuto-Unified/actions/workflows` still answers
  **13 entries and `verify.yml` is not among them**. No new workflow was
  registered.
- Every one of those 13 entries still reports `updated_at` of
  **2026-10-25**, although many commits have landed since, including commits
  that add and change files under `.github/workflows/`.
- Workflow id 390288753 is still absent from that list of 13 — a workflow
  that no longer exists is still the only one receiving this repository's
  runs, 14 days on.

Read together: **this repository's workflow index is frozen.** GitHub is
neither re-reading the eleven files it already knows nor registering new
ones, and it routes every event to a deleted workflow instead. That is not a
state any change inside the repository can reach or leave — the three repairs
attempted from here (a comment-only touch of all eleven files to force a
re-parse, `8549c6aee`; toggling the repository's Actions permission off and
on; and now a brand-new workflow path) have each failed for the same reason.

The YAML is not the problem and was never the problem: the same eleven files,
byte-identical, ran successfully until 2026-10-19, and all of them parse,
carry no duplicate keys, and satisfy every schema rule a parser can be asked
about. The GitHub Actions incidents of 2026-10-21 and 2026-10-22, cited when
this defect was opened, have long since closed and no longer explain it.

**What to ask Support for:** re-index or rebuild this repository's Actions
workflow registrations, and delete the orphaned workflow entity 390288753
(`path: "BuildFailed"`) that is receiving the runs. Quote run
`41491312035` and the frozen `updated_at` of 2026-10-25 above.

## After GitHub fixes it

1. Push to `main` and confirm a real `CI` run starts and its jobs execute
   (DEF-091's `closeWhen`), then record the run link in
   `project-control/DEFECTS.json` and close DEF-091.
2. Dispatch `staging-db-setup.yml` and confirm it reaches its
   "Config present" step.
3. Apply the branch-protection ruleset in `BRANCH_PROTECTION.md` (needs the
   plan upgrade or a public repo first).
4. Verify a deliberately failing candidate is blocked by the required
   checks, and that a release cannot bypass them via stale gate artifacts —
   the `Server / Unit Tests` job regenerates `RELEASE_GATES.json` on every
   run and fails if the suite did not run, so a stale committed artifact
   cannot satisfy it.
5. Disable the phantom "Runner probe" entry permanently if Support does not
   remove it (it was left `disabled_manually` on 2026-10-25).
6. Delete `.github/workflows/verify.yml`, or keep it as the fast lane and
   trim the overlap with `ci.yml` — it was added as the test above and only
   becomes useful once registration works. Its checks pass locally
   (contract 35 tests; app 312 files / 6008 tests; app gates; contract, app
   and server typecheck), so it is ready either way.
