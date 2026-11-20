# Branch protection for `main`

**Status:** NORMATIVE · **Owner:** Repository owner · **Scope:** the GitHub settings `main` must carry. The owner applies them; the repository cannot enforce them on itself.

Today the only signal that blocks a merge is the PR report (`Collect & Post Results` in `ci.yml`) going red, and nothing stops a direct push to `main`. `deploy-pages.yml` now waits for CI to pass, but Vercel still deploys every push to `main`. So an unprotected `main` means an unchecked production deploy.

**Blocked on the plan, not on this document (2026-10-25):** both branch protection and rulesets answer 403 on this repository — *"Upgrade to GitHub Pro or make this repository public to enable this feature."* Every setting below needs one of those two owner decisions first. DEF-091 (all workflows `startup_failure` since 2026-10-19) is a separate, GitHub-side failure — see `GITHUB_ACTIONS_OUTAGE_DEF-091.md` in this directory; the required checks below are worth nothing until that is fixed, because a check that cannot start cannot block anything.

## Required settings

Apply them as a **repository ruleset** (Settings → Rules → Rulesets → New branch ruleset), which supersedes classic branch protection:

| Setting | Value | Why |
|---|---|---|
| Target | Default branch (`main`) | |
| Enforcement | Active | |
| Bypass list | Repository admin, **pull requests only** | Lets the owner merge in an emergency, never push past checks |
| Restrict deletions | On | |
| Block force pushes | On, but switch it **off for the duration of** the history purge in `docs/19_SECURITY/INCIDENT_2026-09-25_PUBLIC_DB_DUMP.md` and back on afterwards | |
| Require a pull request before merging | On. 1 approval; dismiss stale approvals on new commits; require conversation resolution | |
| Require status checks to pass | On. Require branches to be up to date | |
| Require linear history | Off | Merge commits keep contributors' checkouts valid |

**Required status checks** — the job `name:` values in `.github/workflows/ci.yml`, spelled exactly:

- `Typecheck, build and gates`
- `Contract / Typecheck and tests` — the shared zod contract's own suite (query coercion, error-code ↔ HTTP-status drift guard); every other job only consumes it
- `Route, behaviour and brand checks`
- `Golden paths`
- `Accessibility (axe)`
- `Server / Typecheck`
- `Server / Unit Tests` — this job now also decides release gates RB-04 to RB-08, RB-11 and RB-14
- `Live API end-to-end` — the persistence lane: real browser, real API, real PostgreSQL; the only job that proves a write survives a reload
- `Secrets and dependencies` — gitleaks, `npm audit` and the tracked-tree database-dump guard
- `Documentation matches the implementation`

Every name must be a job that actually runs on `pull_request` events — a required check whose job is gated to `main`-only (the tablet sweep, the axe inventory, DAST) would hang every PR forever. The `legacy-*` and `apps-v2` jobs are deliberately **not** required: `docs/unification/ARCHITECTURE_DECISIONS.md` (ADR-002) retires them.

## Same ruleset from the command line

```bash
gh api -X POST repos/tazamohd/SalisAuto-Unified/rulesets --input - <<'JSON'
{
  "name": "main",
  "target": "branch",
  "enforcement": "active",
  "conditions": { "ref_name": { "include": ["~DEFAULT_BRANCH"], "exclude": [] } },
  "bypass_actors": [{ "actor_id": 5, "actor_type": "RepositoryRole", "bypass_mode": "pull_request" }],
  "rules": [
    { "type": "deletion" },
    { "type": "non_fast_forward" },
    { "type": "pull_request", "parameters": {
        "required_approving_review_count": 1,
        "dismiss_stale_reviews_on_push": true,
        "require_code_owner_review": false,
        "require_last_push_approval": false,
        "required_review_thread_resolution": true } },
    { "type": "required_status_checks", "parameters": {
        "strict_required_status_checks_policy": true,
        "required_status_checks": [
          { "context": "Typecheck, build and gates" },
          { "context": "Contract / Typecheck and tests" },
          { "context": "Route, behaviour and brand checks" },
          { "context": "Golden paths" },
          { "context": "Accessibility (axe)" },
          { "context": "Server / Typecheck" },
          { "context": "Server / Unit Tests" },
          { "context": "Live API end-to-end" },
          { "context": "Secrets and dependencies" },
          { "context": "Documentation matches the implementation" } ] } }
  ]
}
JSON
```

`actor_id: 5` is GitHub's built-in *Repository admin* role.

## Keep this in step

If a job in `ci.yml` is renamed, the ruleset keeps waiting for the old name and every PR blocks. Rename the check here and in the ruleset in the same change.
