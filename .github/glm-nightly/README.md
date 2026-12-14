# Nightly GLM task

`.github/workflows/glm-nightly.yml` lets GLM (through your GLM Coding Plan)
work on one GitHub issue a night and open a **draft** pull request with the
result. It never merges, never pushes to `main` and never edits workflows.

## Turn it on

1. Add the repository secret **`GLM_API_KEY`** (Settings → Secrets and
   variables → Actions → New repository secret) with your key from the Z.ai
   Open Platform.
2. Optional repository variables (same page, Variables tab):
   - **`GLM_MODEL`**: the model to use. Default `glm-5.3`.
   - **`GLM_FAST_MODEL`**: the small model for quick sub-steps. Default
     `glm-5.3-flash`.
3. Try it once: Actions → **Nightly GLM task** → Run workflow, with an issue
   number.
4. When you're happy, add the repository variable **`GLM_NIGHTLY_ENABLED`** =
   `true`. Until then the schedule does nothing.

## Queue work

Open an issue that describes one well-scoped change, and add the label
**`glm-nightly`**. Each night at 01:23 Riyadh time the job takes the oldest
such issue. Only issues opened by someone with write access are picked up.

Afterwards the label changes so the issue isn't retried every night:

- **`glm-in-review`**: a draft PR is open and linked on the issue.
- **`glm-needs-human`**: GLM made no change, the run failed, or it touched a
  path the job may not publish. The issue comment says which.

## Review

The draft PR's description is GLM's own summary. CI is started on the branch
automatically. Mark the PR ready for review to start the Codex review; merging
stays with you.

## Cost and limits

- It uses your GLM Coding Plan quota, not pay-per-use billing. When the 5-hour
  or weekly quota runs out the run waits or fails; it is not charged extra.
- 01:23 Riyadh is outside the plan's peak hours (Monday to Friday, 14:00 to
  18:00 Singapore time), where usage counts at half rate.
- GitHub Actions minutes: one run of up to an hour a night, plus one CI run per
  PR.
- Z.ai's usage policy says the plan may be used only in officially supported
  tools. Claude Code is on that list; the policy doesn't say whether running it
  from CI is fine.

## What the agent can and can't do

- It edits files and runs `npm`, `npx`, `node` and read-only `git` commands.
- It runs inside a Docker container that sees only a copy of the code and the
  issue text. It has no GitHub token, no web tools, and no access to the
  runner, its Actions files or later steps.
- Only a patch and its summary leave that container. A separate job applies
  the patch to a fresh checkout, checks it, and commits and pushes with Git
  hooks off, so nothing the agent wrote outside the patch ever runs with the
  push token.
- Changes under `.github/`, `.claude/`, `deploy/` or to `.env` files are
  refused, and so are symlinks and submodules. Nothing is pushed then.
- The GLM key is in the agent's environment, because Claude Code needs it.
  GitHub hides secrets in logs, but logs on this public repository are public,
  so queue only issues you wrote.
