# MVP-05 — Evidence: restore CI and enforce required branch checks

**Outcome: needs_human.** Every repository-level deliverable is prepared and
verified locally; restoring the pipeline itself requires the owner to file the
GitHub Support ticket prepared in this task, because DEF-091 was re-confirmed
live on 2026-10-25 with fresh evidence and every repository-side repair is now
exhausted. Applying branch protection additionally needs a plan decision
(GitHub Pro or a public repository).
**Release SHA: `30d0c16815fbb388503e770e191d52c9df6e89a6`** (this worktree's
HEAD, unchanged during the session). Remote `main` advanced during the session
to `2a318a448e`, then `6bc9b601de` (2026-10-25 06:19Z); workflow files are
byte-identical across `30d0c1681`, `2a318a448e` and this tree (`git diff
--stat HEAD origin/main -- .github/workflows/` is empty).
**Environment: Windows 10.0.26300, Git Bash, Node v26.2.0, npm 12.0.2, `gh`
CLI authenticated as `tazamohd` (repo admin, `workflow` scope), OneDrive-synced
working tree shared with concurrent lanes.**
**Mode: fixture/unit only. No live vendor or government endpoint was called;
the only external service touched is GitHub itself (read-only run evidence,
reversible workflow-state writes, one workflow dispatch — all recorded in §3).**
**Recorded 2026-10-25, +03:00.**

---

## 1. What this task delivered

1. **DEF-091 rechecked with current run evidence (§2)** — still live, with two
   new findings that strengthen the GitHub-side case: the per-workflow
   disable/enable repair (new, previously untried) also fails, and the
   workflow registry holds a phantom entry for a file deleted on 2026-09-25
   that still accepts enable writes.
2. **`.github/workflows/ci.yml`: the missing `contract` job** — the one
   workspace AGENTS.md names with its own typecheck-and-test requirement had no
   CI job at all: server-typecheck and server-test install it and then judge
   the server; the lockfiles job proves it installs; the security job audits
   it. The envelope suite (query coercion/refusal caps, the error-code ↔
   HTTP-status drift guard) ran nowhere. The new job `Contract / Typecheck and
   tests` runs `npm ci`, `npm run typecheck`, `npm test` in
   `packages/contract`, on every push/PR/dispatch event (no `if:` gate).
3. **`docs/29_OPERATIONS_DEVOPS/BRANCH_PROTECTION.md` updated** — the
   normative owner-applied ruleset now adds `Contract / Typecheck and tests`
   and `Live API end-to-end` to the required checks (the live-API persistence
   lane: real browser, real API, real PostgreSQL, the only job that proves a
   write survives a reload), both in the list and in the copy-pasteable
   `gh api` ruleset JSON; records the plan blocker (403 on branch protection
   and rulesets) and cross-references the support package.
4. **`docs/29_OPERATIONS_DEVOPS/GITHUB_ACTIONS_OUTAGE_DEF-091.md` (new)** —
   the owner-ready GitHub Support ticket: reproduction, all five repository
   repairs tried, registry-vs-repository contradictions, correlated status-page
   incidents, the 2026-09-25 precedent, impact, and the post-fix checklist.
5. **`docs/gov-access/REGISTER.md`** — one appended MVP-05 note: no government
   or regulated-authority dependency found or touched.

Master refs C017/C022: not found anywhere in-repo (searched
`project-control/**`), consistent with MVP-01 §2's finding that they are
orchestrator-external. There is no GitHub issue for DEF-091 — this repository
tracks defects in `project-control/DEFECTS.json`, whose `closeWhen` requires
"a push to main produces a ci.yml run that starts its jobs"; when that
happens, the closure evidence is the first successful run URL, not this task.

## 2. DEF-091 recheck (2026-10-25) — still failing, repairs exhausted

The defect's four original evidence points were re-confirmed and extended.
Every run below was fetched live from the GitHub API during this session.

| Time (UTC) | Run | Event | Head | Result |
|---|---|---|---|---|
| 10-24 18:09 | 40119379021 | push | `30d0c1681` (release SHA) | `startup_failure`, path `BuildFailed`, name empty, zero jobs |
| 10-24 18:45 | 40122179341 | push | `4c1c8d8175` | same synthetic `BuildFailed` |
| 10-25 06:19 | 40168669345 | push | `6bc9b601de` | same |
| 10-25 06:19 | **40168706031** | **workflow_dispatch of `ci.yml`** | `6bc9b601de` | `startup_failure`, name `CI`, correct path `.github/workflows/ci.yml`, **zero jobs** |
| 10-25 06:19 | 40168707194 | `workflow_run`-triggered | `6bc9b601de` | `startup_failure` |

New findings beyond the defect's original record:

1. **The last untried repository-side repair fails too.** Per-workflow
   disable → enable of `ci.yml` (workflow id 353576257; API returned 204 both
   ways; state `active` → `disabled_manually` → `active`) — the dispatch in
   run 40168706031 immediately afterwards still `startup_failure`s. Combined
   with the defect's two prior repairs (comment-only re-registration commit
   `8549c6aee`, repo-wide Actions permission toggle), **every repository-level
   remedy is now exhausted.**
2. **The registry does not reconcile with repository content.** GitHub still
   lists workflow 366849650 "Runner probe" at
   `.github/workflows/runner-probe.yml` — a file added and deleted on
   2026-09-25 (`a0f336617`, `9615b8a3c`) — as `active`, and the API accepted
   an *enable* PUT (HTTP 204) against the nonexistent path. This phantom was
   left `disabled_manually` (reversible; §3).
3. **History now shows this is the second GitHub-side Actions failure for this
   repository.** The 2026-09-25 episode (jobs died 2–5 s after creation, no
   runner; the temporary no-action probe also failed — "the answer is not
   ours") resolved without a repository change.

Conclusion unchanged from the defect, now stronger: this needs a GitHub
Support ticket. The ticket text is complete in
`docs/29_OPERATIONS_DEVOPS/GITHUB_ACTIONS_OUTAGE_DEF-091.md`; only the account
holder can file it.

## 3. GitHub-side state changes made by this task (all reversible, recorded)

| Action | Target | Result |
|---|---|---|
| Disable → enable workflow | `ci.yml` (id 353576257) | repair attempt, no effect, left `active` |
| Disable workflow | phantom `runner-probe.yml` (id 366849650) | left `disabled_manually` (its truthful state: no such file); re-enable with `PUT /actions/workflows/366849650/enable` if ever needed |
| Dispatch workflow | `ci.yml` on `main` | run 40168706031 — `startup_failure` (itself evidence) |

No secret, no env value, no billing or plan setting was touched. Actions
permissions read as baseline and unchanged: `enabled=true, allowed_actions=all,
sha_pinning_required=false`.

## 4. Branch-protection and CI requirement set (deliverable 2)

The smallest set that covers app, server, contract, bundle, docs, security and
the live browser lane — spelled exactly in `BRANCH_PROTECTION.md` (list + ruleset
JSON):

`Typecheck, build and gates` (app typecheck, build, bundle budgets, all 16
static gates) · `Contract / Typecheck and tests` (new) ·
`Route, behaviour and brand checks` · `Golden paths` · `Accessibility (axe)` ·
`Server / Typecheck` (+ migration/snapshot check) · `Server / Unit Tests`
(+ release gates RB-04..08, RB-11, RB-14) · `Live API end-to-end` (new; the
persistence lane) · `Secrets and dependencies` ·
`Documentation matches the implementation`.

Deliberately excluded: the main-only/dispatch-only jobs (tablet sweep, axe
inventory, RTL layout, DAST) — a required check whose job does not run on
`pull_request` would hang every PR forever; and the legacy `legacy-*`/
`apps-v2` jobs (ADR-002 retires them). `Live E2E (browser + API +
PostgreSQL)` (`e2e-live` job, the broader `e2e-live/` sweep) also runs on
every event but is not required — one live lane in the required set is the
smallest honest coverage of the write-persistence invariant.

**Stale-artifact bypass:** the `Server / Unit Tests` job runs
`project-control/release-gates.mjs` fresh on every run and its following step
fails the job when the suite did not run (the honest-UNCHCKABLE rule), so a
stale committed `RELEASE_GATES.json` — the 2026-10-13 artifact MVP-01 flagged —
cannot satisfy the required check (the job reports the honest UNCHECKABLE
instead of a vacuous pass). The release path (`GO_LIVE_RUNBOOK` E-04)
also re-runs gates at the go-live commit.

## 5. Commands run and results (verbatim exits)

| Command | Exit | Notes |
|---|---|---|
| `packages/contract: npm run typecheck` | 0 | |
| `packages/contract: npm test` | 0 | 11/11 passed |
| mutation proof: break `pageSize` refusal assertion → `npm test` | **1** | 1 failed of 11 — the new job's command fails on a deliberately broken candidate and would block the required check |
| restore file (byte-identical, `git diff` empty) → `npm test` | 0 | 11/11 again |
| `node tools/ci/check-app-gates-wired.mjs` | 0 | all 16 gates still wired, parses the edited ci.yml |
| `node tools/ci/check-package-scripts.mjs` | 0 | |
| PyYAML parse of edited `.github/workflows/ci.yml` | 0 | 20 jobs, `contract` job present and correct |
| `node tools/docs/check.mjs` | 1 | **1332 findings, all pre-existing** in `docs/_WRITING/**` (a legacy archive another lane owns) plus known stale counts and the 6-tenant-table RLS finding; **zero findings reference any file this task touched** (grep over the full output) |
| `app: npm run typecheck` | 0 | |
| `app: npm run gates` | **1** | i18n gate: three untranslated strings in `src/screens/crm/campaigns.tsx` ("accepted by the provider", "refused", an SMS template text) — that screen and `src/data/ar-overrides.ts` (9582-line strip, three new untracked `ar-overrides-*.ts` files) are the CRM/i18n lane's in-flight work, present in the tree before this session; not touched by or attributable to MVP-05 |
| `app: npm test` | **1** | 299 files: 5923 passed + 1 expected fail + **1 failed** — `tests/unit/i18n-coverage.test.ts` "expected 6547 to be 6550", the same three CRM strings as the gates failure; same other-lane cause |
| `server: npm run typecheck` | **2** | one error: `tests/obd-live-bridge.test.ts` imports `liveObdBridge` from the never-reimplemented OBD bridge — MVP-01 §4.3's orphaned test, owner decision pending; unchanged by this task |
| `server: npm run check-migrations` | 0 | 137 migrations, journal/files in step, tip `0136_snapshot.json` |
| `server: npm test` | **1** | refused by global-setup: "needs PostgreSQL and could not reach it" — the local DB outage recorded in MVP-01 §6 persists; the refusal is the check working, not a skipped pass |

No schema change was made, so no migration number was consumed and no
`db:snapshot` was owed. No dependency added, `BASELINE.json` untouched,
`.env*` untouched, nothing staged/committed/pushed. Unrelated lanes' dirty
files (CRM campaigns, ar-overrides split, docs regeneration, mvp-scope
artefacts) were left exactly as found.

## 6. Acceptance criteria — where each stands

1. *"A workflow starts and executes jobs on the target release SHA; issue
   closure links successful runs."* **Not met — blocked GitHub-side.** Push,
   dispatch and `workflow_run` events at `30d0c1681`, `2a318a448e` and
   `6bc9b601de` all end `startup_failure` with zero jobs (§2). No issue
   exists to close; per DEF-091's `closeWhen`, closure will cite the first
   `ci.yml` run that starts its jobs. Repository-side work for this criterion
   is complete and reviewable; what remains is the owner's Support ticket.
2. *"Required checks actually execute and block a deliberately failing
   candidate; release cannot bypass them through stale gate artifacts."*
   **Prepared and locally proven; platform demonstration pending criterion 1.**
   The requirement set now covers contract and the live persistence lane
   (§4); the mutation proof shows the contract job's command exits 1 on a
   broken candidate and 0 restored (§5); the release-gates job regenerates
   `RELEASE_GATES.json` per run and fails when the suite did not run, so a
   stale committed artifact cannot satisfy it. The end-to-end demonstration
   (a failing PR actually blocked by the ruleset) requires branch protection
   to exist (plan decision) and Actions to start (DEF-091).

## 7. External actions still needed (owner/operator)

1. **File the GitHub Support ticket** — the full text is ready in
   `docs/29_OPERATIONS_DEVOPS/GITHUB_ACTIONS_OUTAGE_DEF-091.md`; only the
   account holder can submit it.
2. **Decide the plan question**: upgrade to GitHub Pro or make the repository
   public — without one of these, the ruleset in `BRANCH_PROTECTION.md`
   cannot be applied (API answers 403), confirmed again this session.
3. After GitHub fixes workflow registration: push to `main`, confirm a real
   `CI` run starts and executes jobs, record the run URL in
   `project-control/DEFECTS.json`, and close DEF-091; dispatch
   `staging-db-setup.yml` and confirm it reaches "Config present"; then apply
   the ruleset and verify a deliberately failing PR is blocked.
4. The MVP-01 owner items stand unchanged: OBD §5.1 disposition (server
   typecheck red), DB container (server suite refused), PAT rotation (RB-10).

## 8. New gaps and next eligible task

**New gaps:** (a) the required-checks set is not yet enforced anywhere —
GitHub-side plan + DEF-091; (b) the phantom "Runner probe" registry entry
persists (disabled, pending Support removal); (c) CI has no way to prove the
ruleset JSON in `BRANCH_PROTECTION.md` stays in step with job names (the doc's
"keep this in step" rule is manual); (d) the contract job's cache path
joins the other jobs' npm-cache contention (cosmetic, no correctness risk).
**Carried, unchanged:** CRM/i18n lane's three untranslated strings keep the
app i18n gate and one test red in-flight; server typecheck red on the orphaned
OBD test; local DB down.

**Next eligible task:** MVP-06 (staging configuration repair for DEF-092) per
the register's own evidence note, or any non-schema task whose files are
intact — the app/contract lanes verify locally as in MVP-01 §10. Nothing in
this task blocks them.

## 9. Files changed by MVP-05

- `.github/workflows/ci.yml` — added the `contract` job (one insertion, no
  existing step modified)
- `docs/29_OPERATIONS_DEVOPS/BRANCH_PROTECTION.md` — plan-blocker note, two
  added required checks (list + ruleset JSON), cross-reference to the support
  package
- `docs/29_OPERATIONS_DEVOPS/GITHUB_ACTIONS_OUTAGE_DEF-091.md` — new, the
  owner-ready Support package
- `docs/gov-access/REGISTER.md` — one appended MVP-05 note
- `project-control/completion/evidence/MVP-05.md` — this file

No product code, no contract entity, no migration, no dependency, no
BASELINE.json edit, no `.env*` change, no commit, no push. GitHub-side state
writes (§3) are settings, not repository files, and are reversible.
