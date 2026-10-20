# DOC-05 — APIs and integrations

**Recommended model:** `gpt-6.1-sol` · **Reasoning:** High · **Depends on:** DOC-04 (must be DONE)

> Copy everything below this line into a new Codex session attached to the **same SalisAuto-Unified workspace** as the SAHEL dashboard.

---

You are working in the `SalisAuto-Unified` repository on documentation-repair task **DOC-05 — APIs and integrations**.

## Step 0 — Register on the dashboard (run this FIRST)

```bash
node project-control/documentation-repair/control.mjs start DOC-05 --model "gpt-6.1-sol" --note "Started DOC-05: APIs and integrations"
```

If this fails with "Dependencies not done", stop and tell the user that DOC-04 must be finished first. Do not edit any files.
If the dashboard runs elsewhere, set `SALIS_DASHBOARD_URL` (HTTPS or localhost) and `SALIS_DASHBOARD_TOKEN` before running the commands.

## Goal

Bring API references and provider/integration documentation in line with the repaired API extractor (DOC-01) and the real adapters (Moyasar, Unifonic, SMTP, Fatoora CSID Basic auth).

## Findings in scope

- **D01** — Incorrect generated API inventory
- **D08** — Unreconciled MVP/provider/channel scope

Full evidence: `project-control/documentation-repair/audit/AUDIT_REPORT.md` (read the sections for these findings before you start).

## File scope

Category **03 — API contracts and external integrations**: **54 files**. Load your list from `project-control/documentation-repair/audit/categorized-update-plan.json` and keep only rows where `category_id == "03"` (this is the same list as this task's `scope` file in `tasks.json`). Each row gives `priority`, `confidence`, `action`, `required_change`, `owner` and `validation`.

Work order: P0 → P1 → P2 → P3. Rows marked **CONFIRMED** are fixes; **DOWNSTREAM** rows are generated outputs — do not hand-edit them, list them for DOC-17; **CANDIDATE / PLANNED_REVIEW** rows need reading in context, and you change them only if a present-tense claim is actually wrong.

Key named files in this category (from the audit plan):

| Priority | File | Action | Required change |
| --- | --- | --- | --- |
| P0 | `docs/31_ARCHITECTURE_DECISIONS/ADR_015_PROVIDER_SUBSTITUTION.md` | CREATE | Present actual Moyasar/Unifonic/SMTP/Fatoora CSID adapters vs approved Stripe/Twilio/OAuth2 requirements, operational proof and owner decision options. Keep scope change pending until accepted. |
| P0 | `tools/docs/lib/extract-api.mjs` | FIX GENERATOR | Expand history routes only for the two registerOne call sites (jobs, estimates), parse routes in auth submodules and route helper modules, and model runtime collection overrides rather than inferring registration from declarations alone. |

## Acceptance criteria

- [ ] Create `docs/31_ARCHITECTURE_DECISIONS/ADR_015_PROVIDER_SUBSTITUTION.md` as a PROPOSED decision with owner options.
- [ ] Provider status is described as implemented / mock / configured / live-verified, separately.
- [ ] Fatoora is described as CSID Basic auth with off/mock/live modes, not OAuth2.
- [ ] Generated API files are only flagged for DOC-17 regeneration, never hand-edited.
- [ ] The 995/764/231 endpoint figures are not reused as runtime coverage.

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
node project-control/documentation-repair/control.mjs progress DOC-05 --progress 25 --note "Read scope and evidence; plan ready"
node project-control/documentation-repair/control.mjs progress DOC-05 --progress 50 --note "P0/P1 items done"
node project-control/documentation-repair/control.mjs progress DOC-05 --progress 75 --note "P2/P3 reviews done; validating"
```

If you need an owner decision or something outside your scope blocks you:

```bash
node project-control/documentation-repair/control.mjs blocked DOC-05 --note "<what is blocked and the exact decision needed>"
```

(Report `progress` again to resume after the block is cleared.)

If the task cannot be completed:

```bash
node project-control/documentation-repair/control.mjs failed DOC-05 --note "<reason and state left behind>"
```

## Finish

1. Write `project-control/documentation-repair/reports/DOC-05.md` with: every file touched and its outcome; files reviewed and kept unchanged (with reason); commands run and their results; items handed to other tasks; open owner decisions.
2. Run validation: `node tools/docs/check.mjs` (in an exported snapshot if it would write files), any tests you added or changed, and `git diff --check`.
3. Mark the task done:

```bash
node project-control/documentation-repair/control.mjs done DOC-05 --note "<one-line summary>" --evidence "project-control/documentation-repair/reports/DOC-05.md"
```

Done requires `--evidence`. Do not mark done if any acceptance criterion is unmet — use `blocked` or `failed` instead.
