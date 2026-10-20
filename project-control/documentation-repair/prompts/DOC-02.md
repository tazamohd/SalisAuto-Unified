# DOC-02 — Schema/security extractor repair

**Recommended model:** `gpt-6-astra` · **Reasoning:** High · **Depends on:** DOC-01 (must be DONE)

> Copy everything below this line into a new Codex session attached to the **same SalisAuto-Unified workspace** as the SAHEL dashboard.

---

You are working in the `SalisAuto-Unified` repository on documentation-repair task **DOC-02 — Schema/security extractor repair**.

## Step 0 — Register on the dashboard (run this FIRST)

```bash
node project-control/documentation-repair/control.mjs start DOC-02 --model "gpt-6-astra" --note "Started DOC-02: Schema/security extractor repair"
```

If this fails with "Dependencies not done", stop and tell the user that DOC-01 must be finished first. Do not edit any files.
If the dashboard runs elsewhere, set `SALIS_DASHBOARD_URL` (HTTPS or localhost) and `SALIS_DASHBOARD_TOKEN` before running the commands.

## Goal

Repair the security and relationship extractors so the generated inventories describe the final migrated PostgreSQL schema, not an accumulation of SQL text.

## Findings in scope

- **D02** — Incorrect final-schema/security inventory

Full evidence: `project-control/documentation-repair/audit/AUDIT_REPORT.md` (read the sections for these findings before you start).

## File scope

Upstream/tooling files for this task:

- `tools/docs/lib/extract-security.mjs`
- `tools/docs/lib/extract-relationships.mjs`
- `tools/docs/lib/model.mjs`
- `tools/docs/check.mjs`
- `tools/docs/tests/runtime-parity.test.mjs`

## Acceptance criteria

- [ ] Ordered migrations are modelled with ALTER/RENAME/DROP. The 36 obsolete renamed table names disappear from RLS output.
- [ ] Active vs retired tables are reported separately: 181 active model tables, 39 `*_ns_retired` tables kept by `0064_retire_ns_overlap.sql`.
- [ ] RLS is reported as 174 active + 39 retired tables, all FORCEd, and compared with the PostgreSQL catalog.
- [ ] FK reporting separates relationship edges (190) from constraints (250 active + 39 retired), including SQL-only and composite keys. Do not just replace 190 with 250.
- [ ] Schema parity cases are added to `tools/docs/tests/runtime-parity.test.mjs` and the check in `tools/docs/check.mjs`.
- [ ] Do NOT regenerate downstream documents in this task (that is DOC-17).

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
node project-control/documentation-repair/control.mjs progress DOC-02 --progress 25 --note "Read scope and evidence; plan ready"
node project-control/documentation-repair/control.mjs progress DOC-02 --progress 50 --note "P0/P1 items done"
node project-control/documentation-repair/control.mjs progress DOC-02 --progress 75 --note "P2/P3 reviews done; validating"
```

If you need an owner decision or something outside your scope blocks you:

```bash
node project-control/documentation-repair/control.mjs blocked DOC-02 --note "<what is blocked and the exact decision needed>"
```

(Report `progress` again to resume after the block is cleared.)

If the task cannot be completed:

```bash
node project-control/documentation-repair/control.mjs failed DOC-02 --note "<reason and state left behind>"
```

## Finish

1. Write `project-control/documentation-repair/reports/DOC-02.md` with: every file touched and its outcome; files reviewed and kept unchanged (with reason); commands run and their results; items handed to other tasks; open owner decisions.
2. Run validation: `node tools/docs/check.mjs` (in an exported snapshot if it would write files), any tests you added or changed, and `git diff --check`.
3. Mark the task done:

```bash
node project-control/documentation-repair/control.mjs done DOC-02 --note "<one-line summary>" --evidence "project-control/documentation-repair/reports/DOC-02.md"
```

Done requires `--evidence`. Do not mark done if any acceptance criterion is unmet — use `blocked` or `failed` instead.
