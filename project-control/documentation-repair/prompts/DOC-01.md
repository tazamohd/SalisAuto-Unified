# DOC-01 — API extractor repair

**Recommended model:** `gpt-6-astra` · **Reasoning:** High · **Depends on:** nothing — first task

> Copy everything below this line into a new Codex session attached to the **same SalisAuto-Unified workspace** as the SAHEL dashboard.

---

You are working in the `SalisAuto-Unified` repository on documentation-repair task **DOC-01 — API extractor repair**.

## Step 0 — Register on the dashboard (run this FIRST)

```bash
node project-control/documentation-repair/control.mjs start DOC-01 --model "gpt-6-astra" --note "Started DOC-01: API extractor repair"
```

If this fails with "Dependencies not done", stop and tell the user that a prerequisite must be finished first. Do not edit any files.
If the dashboard runs elsewhere, set `SALIS_DASHBOARD_URL` (HTTPS or localhost) and `SALIS_DASHBOARD_TOKEN` before running the commands.

## Goal

Repair the documentation generator so the API registry matches the routes Fastify really registers. This must happen before any API document is refreshed, otherwise regeneration reproduces the errors.

## Findings in scope

- **D01** — Incorrect generated API inventory

Full evidence: `project-control/documentation-repair/audit/AUDIT_REPORT.md` (read the sections for these findings before you start).

## File scope

Upstream/tooling files for this task:

- `tools/docs/lib/extract-api.mjs`
- `tools/docs/lib/model.mjs`
- `tools/docs/check.mjs`
- `tools/docs/tests/matching.test.mjs`
- `tools/docs/tests/runtime-parity.test.mjs`

## Acceptance criteria

- [ ] History routes are generated only for the `registerOne` call sites in `server/src/routes/history.ts` (jobs, estimates). The 97 phantom history endpoints (e.g. `/api/v1/customers/:id/history`) are gone.
- [ ] Routes in auth submodules and route helper modules are extracted (e.g. `/api/v1/auth/2fa`, biometric credentials). The 109 omitted method/path pairs are represented or explicitly excluded with a reason.
- [ ] `tools/docs/tests/runtime-parity.test.mjs` exists and builds the app (`buildApp` + `app.hasRoute`) to compare documented vs registered routes, excluding HEAD/OPTIONS and feature-flagged metrics explicitly.
- [ ] `tools/docs/tests/matching.test.mjs` has regression cases for `registerOne` and auth routes outside `auth/routes.ts`.
- [ ] `tools/docs/check.mjs` gains a route-parity check that reports results without silently mutating the checkout.
- [ ] Do NOT regenerate or hand-edit downstream Markdown in this task (that is DOC-17).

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
node project-control/documentation-repair/control.mjs progress DOC-01 --progress 25 --note "Read scope and evidence; plan ready"
node project-control/documentation-repair/control.mjs progress DOC-01 --progress 50 --note "P0/P1 items done"
node project-control/documentation-repair/control.mjs progress DOC-01 --progress 75 --note "P2/P3 reviews done; validating"
```

If you need an owner decision or something outside your scope blocks you:

```bash
node project-control/documentation-repair/control.mjs blocked DOC-01 --note "<what is blocked and the exact decision needed>"
```

(Report `progress` again to resume after the block is cleared.)

If the task cannot be completed:

```bash
node project-control/documentation-repair/control.mjs failed DOC-01 --note "<reason and state left behind>"
```

## Finish

1. Write `project-control/documentation-repair/reports/DOC-01.md` with: every file touched and its outcome; files reviewed and kept unchanged (with reason); commands run and their results; items handed to other tasks; open owner decisions.
2. Run validation: `node tools/docs/check.mjs` (in an exported snapshot if it would write files), any tests you added or changed, and `git diff --check`.
3. Mark the task done:

```bash
node project-control/documentation-repair/control.mjs done DOC-01 --note "<one-line summary>" --evidence "project-control/documentation-repair/reports/DOC-01.md"
```

Done requires `--evidence`. Do not mark done if any acceptance criterion is unmet — use `blocked` or `failed` instead.
