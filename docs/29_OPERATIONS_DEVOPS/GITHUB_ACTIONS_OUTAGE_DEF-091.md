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

## Recheck 2026-10-27 (PRIORITY-01, commit 3bb443530)

The outage is still current, and the new evidence narrows the diagnosis further:
GitHub's workflow registry is serving **stale definitions and deleted records**,
not merely failing to parse.

1. **The phantom run source is a deleted synthetic workflow.** The anonymous
   `BuildFailed` runs have a concrete registry record:
   [`GET /actions/workflows/390288753`](https://api.github.com/repos/tazamohd/SalisAuto-Unified/actions/workflows/390288753)
   returns `{"id": 390288753, "name": "", "path": "BuildFailed", "state": "deleted",
   "created_at": "2026-10-20T08:05:22Z"}`. A workflow in state `deleted` — created
   by GitHub itself on 2026-10-20, the first day of the outage — is still the
   attributed path of every push/PR `startup_failure` run, e.g. run
   `40417638156` (2026-10-26 23:08:20Z, push of `3bb443530`). No repository file
   named `BuildFailed` has ever existed.
2. **GitHub fires triggers the checked-in file does not have.** The same push
   produced run `40417636470`, `event: push`, `head_branch: mvp-06/staging-config`,
   attributed to the real CI workflow (id `353576257`) — but `ci.yml`'s `on.push`
   has been `branches: [main]` since the 2026-10-05 cost guard (comment in the
   file, commit `2a318a448` era). A push to a feature branch must not create a
   CI push run at all. GitHub behaved as if it still holds the pre-2026-10-05
   definition, whose `push` trigger was `'**'`. Together with the
   `staging-backup-drill.yml` phantom push runs in the 2026-10-25 record, this
   is the registry serving stale workflow definitions.
3. **The run registered under the real workflow still starts zero jobs.** Run
   `40417636470` shows `conclusion: failure`, `run_attempt: 1`, **0 jobs** via
   `GET /actions/runs/40417636470/jobs`, and its `name` field is the file path
   `.github/workflows/ci.yml` rather than the workflow's `name:` key `CI` —
   the same display-name corruption recorded for `staging-backup-drill.yml`
   on 2026-10-25.
4. **Registry state today** (`GET /actions/workflows`): 12 entries, 11 `active`,
   `Runner probe` now `disabled_manually` (it was `active` on 2026-10-25 against
   a file deleted 2026-09-25), plus `dynamic/copilot-swe-agent/copilot`. The
   deleted `BuildFailed` entry does not appear in the list at all — only direct
   lookup by id finds it.

Updated ask for the Support ticket: add to the reproduction the two API calls in
(1) and (3) — a `deleted` synthetic workflow receiving runs, and a run with
`run_attempt: 1`, zero jobs and a path-as-name on a trigger the file does not
declare. The wording "please restore workflow registration/parsing" stands;
the registry is not reconciling with repository content.

## Recurrence from 2026-11-21 (recorded 2026-11-25)

The October outage ended by itself: jobs ran again from 2026-11-07 21:20Z
with no repository change. It came back two weeks later in the same form.

1. **Timeline.** The last run that created any job was Mobile `44787486792`
   (2026-11-20 17:52Z). From then on runs carry zero jobs; from
   2026-11-21 23:41Z every push produces only the synthetic `BuildFailed`
   run (e.g. `44963042138`, `44963041395`, `44963042687`), and the run
   attributed to CI at the same moment, `44963041885`, has zero jobs and
   the file path as its name — the same corruption recorded on 2026-10-27.
   Dispatches fail the same way: Deploy API to staging VPS `44973802923`
   (2026-11-22 01:57Z) and Mobile `45038722286` / `45038901945` /
   `45039083652` (2026-11-22).
2. **Runner type is irrelevant.** A new workflow whose only jobs target a
   self-hosted runner (`.github/workflows/self-hosted-probe.yml`, branch
   `ci/self-hosted-runner`) failed identically on its first push, run
   `45555193869` (2026-11-25 05:40Z): `BuildFailed`, a check suite with zero
   check runs and no annotations, and the workflow never appeared in the
   registry. The failure happens before GitHub reads the workflow or selects
   a runner, so exhausted hosted minutes alone cannot explain it — those do
   not stop self-hosted jobs.
3. **A billing fix did not clear it.** The account holder corrected a
   billing issue on 2026-11-25. Seven probe pushes over the next 20 minutes
   all failed identically: `45557434340` (06:00Z), `45557569576`,
   `45557973043`, `45558398556`, `45558834548`, `45559262856`,
   `45559693683` (06:19Z).

Add these to the Support ticket: the recurrence dates, the self-hosted probe
run, and the post-billing-fix runs.
