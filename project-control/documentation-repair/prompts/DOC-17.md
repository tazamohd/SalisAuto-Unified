# DOC-17 — Regeneration and final verification

**Recommended model:** `gpt-6.1-sol` · **Reasoning:** High · **Depends on:** DOC-16 (must be DONE)

> Copy everything below this line into a new Codex session attached to the **same SalisAuto-Unified workspace** as the SAHEL dashboard.

---

You are working in the `SalisAuto-Unified` repository on documentation-repair task **DOC-17 — Regeneration and final verification**.

## Step 0 — Register on the dashboard (run this FIRST)

```bash
node project-control/documentation-repair/control.mjs start DOC-17 --model "gpt-6.1-sol" --note "Started DOC-17: Regeneration and final verification"
```

If this fails with "Dependencies not done", stop and tell the user that DOC-16 must be finished first. Do not edit any files.
If the dashboard runs elsewhere, set `SALIS_DASHBOARD_URL` (HTTPS or localhost) and `SALIS_DASHBOARD_TOKEN` before running the commands.

## Goal

Regenerate every derived output from the repaired generators and reconciled sources, review the generated diff, and verify that the whole 704-file programme is complete.

## Findings in scope

- **D01** — Incorrect generated API inventory
- **D02** — Incorrect final-schema/security inventory
- **D04** — Conflicting or stale release evidence
- **D11** — Verification and coverage semantics
- **D12** — Duplicate authority or unclear document lifecycle

Full evidence: `project-control/documentation-repair/audit/AUDIT_REPORT.md` (read the sections for these findings before you start).

## File scope

All 704 files in `project-control/documentation-repair/audit/categorized-update-plan.json` (final cross-check), focusing on DOWNSTREAM rows.

## Acceptance criteria

- [ ] Run `node tools/docs/generate.mjs`, then `node tools/docs/check.mjs`; review every changed generated file (totals, links, CURRENT/TARGET labels).
- [ ] All rows with confidence DOWNSTREAM in `audit/categorized-update-plan.json` are regenerated and reviewed; `DOCUMENTATION_REGISTRY.json` is regenerated.
- [ ] All parity tests, extractor tests and `node --test project-control/documentation-repair/control.test.mjs` pass; `git diff --check` passes.
- [ ] The final report lists each of the 704 files with its outcome (changed / retained / moved / archived / still pending owner decision).
- [ ] The acceptance criteria in section 6 of `AUDIT_REPORT.md` are checked one by one, and each is marked met / not met / pending owner.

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
node project-control/documentation-repair/control.mjs progress DOC-17 --progress 25 --note "Read scope and evidence; plan ready"
node project-control/documentation-repair/control.mjs progress DOC-17 --progress 50 --note "P0/P1 items done"
node project-control/documentation-repair/control.mjs progress DOC-17 --progress 75 --note "P2/P3 reviews done; validating"
```

If you need an owner decision or something outside your scope blocks you:

```bash
node project-control/documentation-repair/control.mjs blocked DOC-17 --note "<what is blocked and the exact decision needed>"
```

(Report `progress` again to resume after the block is cleared.)

If the task cannot be completed:

```bash
node project-control/documentation-repair/control.mjs failed DOC-17 --note "<reason and state left behind>"
```

## Finish

1. Write `project-control/documentation-repair/reports/DOC-17.md` with: every file touched and its outcome; files reviewed and kept unchanged (with reason); commands run and their results; items handed to other tasks; open owner decisions.
2. Run validation: `node tools/docs/check.mjs` (in an exported snapshot if it would write files), any tests you added or changed, and `git diff --check`.
3. Mark the task done:

```bash
node project-control/documentation-repair/control.mjs done DOC-17 --note "<one-line summary>" --evidence "project-control/documentation-repair/reports/DOC-17.md"
```

Done requires `--evidence`. Do not mark done if any acceptance criterion is unmet — use `blocked` or `failed` instead.
