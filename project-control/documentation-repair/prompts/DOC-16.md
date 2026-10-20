# DOC-16 — Testing and release evidence

**Recommended model:** `gpt-6-astra` · **Reasoning:** High · **Depends on:** DOC-15 (must be DONE)

> Copy everything below this line into a new Codex session attached to the **same SalisAuto-Unified workspace** as the SAHEL dashboard.

---

You are working in the `SalisAuto-Unified` repository on documentation-repair task **DOC-16 — Testing and release evidence**.

## Step 0 — Register on the dashboard (run this FIRST)

```bash
node project-control/documentation-repair/control.mjs start DOC-16 --model "gpt-6-astra" --note "Started DOC-16: Testing and release evidence"
```

If this fails with "Dependencies not done", stop and tell the user that DOC-15 must be finished first. Do not edit any files.
If the dashboard runs elsewhere, set `SALIS_DASHBOARD_URL` (HTTPS or localhost) and `SALIS_DASHBOARD_TOKEN` before running the commands.

## Goal

Fix release-readiness logic and evidence semantics, refresh current registers by their owning tools, and publish a commit-scoped validation summary.

## Findings in scope

- **D01** — Incorrect generated API inventory
- **D02** — Incorrect final-schema/security inventory
- **D03** — Incomplete requirements/acceptance evidence
- **D04** — Conflicting or stale release evidence
- **D11** — Verification and coverage semantics

Full evidence: `project-control/documentation-repair/audit/AUDIT_REPORT.md` (read the sections for these findings before you start).

## File scope

Category **06 — Testing, release readiness and evidence**: **24 files**. Load your list from `project-control/documentation-repair/audit/categorized-update-plan.json` and keep only rows where `category_id == "06"` (this is the same list as this task's `scope` file in `tasks.json`). Each row gives `priority`, `confidence`, `action`, `required_change`, `owner` and `validation`.

Work order: P0 → P1 → P2 → P3. Rows marked **CONFIRMED** are fixes; **DOWNSTREAM** rows are generated outputs — do not hand-edit them, list them for DOC-17; **CANDIDATE / PLANNED_REVIEW** rows need reading in context, and you change them only if a present-tense claim is actually wrong.

Key named files in this category (from the audit plan):

| Priority | File | Action | Required change |
| --- | --- | --- | --- |
| P0 | `project-control/RELEASE_GATES.json` | REPLACE CURRENT EVIDENCE BY OWNER RUN | Rerun its owning tool with recorded commit, configuration and test results; reconcile quoted zero blockers with BLOCKERS.open=1. Current record is 7 PASS / 0 FAIL / 7 UNCHECKABLE, not the older 14/0/0. Do not edit PASS values manually. |
| P0 | `tools/docs/generators/release.mjs` | FIX READINESS DECISIONS | Validate baseline source files, actual referenced test files and requirement IDs, not only non-empty arrays. Separate trace existence, test run validity, owner acceptance and production readiness. Derive financial/stock lifecycle scope explicitly for PR-14 and remove misleading large-share wording for four unwired product screens. |
| P0 | `tools/docs/tests/matching.test.mjs` | EXTEND EXISTING TESTS | Add regression cases showing history generation respects registerOne calls and auth routes outside auth/routes.ts are represented. |
| P0 | `tools/docs/tests/runtime-parity.test.mjs` | CREATE | Add representative registration/schema parity checks with explicit exclusions for HEAD/OPTIONS, metrics feature flags and retired physical tables; catch the 97 phantom history paths and omitted route families. |
| P1 | `.github/workflows/ci.yml` | PLAN CHECK INTEGRATION | Wire runtime/document parity and baseline-reference validation into appropriate current CI jobs after adding tests. Preserve existing required checks and real database/RLS validation. |
| P1 | `docs/30_RELEASE_CERTIFICATION/CURRENT_VALIDATION_SUMMARY.md` | CREATE | Publish fresh commit-scoped, configuration-scoped results, explicitly partial suites and unrun live/mobile/production checks, linked to preserved historical evidence. Never overwrite dated certification reports to look current. |
| P1 | `project-control/FINDINGS.json` | RECONCILE REGISTER | Review 2026-09-22 register against current defects, BLK-013 and generator findings. Retain resolved history; date actual review rather than merely bumping timestamps. |
| P1 | `project-control/GOLDEN_PATHS.json` | REFRESH DATED EVIDENCE | Retain prior result as history; rerun required mock/live projects and store commit, run ID, config, executed counts and skips. Its 2026-09-26 pass is not verification of current HEAD. |
| P1 | `project-control/TEST_STATUS.json` | REBUILD VIA OWNER TOOL | Reconcile suite presence with actual source imports and preserve distinction between per-screen parsed coverage, parameterized executed cases and dated pass results. |

## Acceptance criteria

- [ ] `tools/docs/generators/release.mjs` validates referenced files and requirement IDs, and separates trace existence, test-run validity, owner acceptance and production readiness.
- [ ] `RELEASE_GATES.json`, `TEST_STATUS.json`, `GOLDEN_PATHS.json` and `FINDINGS.json` are refreshed by their tools with commit/run/config provenance; PASS values are never edited by hand.
- [ ] Create `docs/30_RELEASE_CERTIFICATION/CURRENT_VALIDATION_SUMMARY.md` listing executed/failed/skipped/unrun counts. Dated certification reports are preserved.
- [ ] Parity checks are wired into `.github/workflows/ci.yml` without removing existing required checks.

## Rules (apply to every task)

- Change only files in your scope. If a needed change is outside it, note it in your report for the owning task.
- Never hand-edit generated files (marked `GENERATED FILE — DO NOT EDIT BY HAND` or produced by `tools/docs/`). Fix the source/generator instead.
- Preserve dated historical evidence and Approved/ACCEPTED records; add superseding or status sections instead of rewriting history.
- Never fabricate an owner decision, countersignature, legal approval or test result. Pending stays **PENDING**.
- Every new factual statement must cite code, a manifest, a migration or a dated test run (commit + command).
- Do not delete or move files on duplicate hash alone; moves keep a redirect and update inbound links.

## Dashboard reporting

Report at each milestone (progress must increase, 0–99):

```bash
node project-control/documentation-repair/control.mjs progress DOC-16 --progress 25 --note "Read scope and evidence; plan ready"
node project-control/documentation-repair/control.mjs progress DOC-16 --progress 50 --note "P0/P1 items done"
node project-control/documentation-repair/control.mjs progress DOC-16 --progress 75 --note "P2/P3 reviews done; validating"
```

If you need an owner decision or something outside your scope blocks you:

```bash
node project-control/documentation-repair/control.mjs blocked DOC-16 --note "<what is blocked and the exact decision needed>"
```

(Report `progress` again to resume after the block is cleared.)

If the task cannot be completed:

```bash
node project-control/documentation-repair/control.mjs failed DOC-16 --note "<reason and state left behind>"
```

## Finish

1. Write `project-control/documentation-repair/reports/DOC-16.md` with: every file touched and its outcome; files reviewed and kept unchanged (with reason); commands run and their results; items handed to other tasks; open owner decisions.
2. Run validation: `node tools/docs/check.mjs` (in an exported snapshot if it would write files), any tests you added or changed, and `git diff --check`.
3. Mark the task done:

```bash
node project-control/documentation-repair/control.mjs done DOC-16 --note "<one-line summary>" --evidence "project-control/documentation-repair/reports/DOC-16.md"
```

Done requires `--evidence`. Do not mark done if any acceptance criterion is unmet — use `blocked` or `failed` instead.
