# Release evidence packs

<!-- GENERATED FILE — DO NOT EDIT BY HAND.
     Generator: tools/docs/generators/governance.mjs
     Regenerate: node tools/docs/generate.mjs
     Derived from:
       - project-control/RELEASE_GATES.json
-->

A release evidence pack is the archived answer to one question: *when the
gates were read on the date this pack covers, what did each one actually rest
on?* A gate table in a chat, a dashboard, or a meeting is a claim; this
directory is where the claim's inputs live, frozen.

## Format

A pack is a directory under `project-control/audit/`:

```
project-control/audit/evidence-<YYYY-MM-DD>[-<slug>]/
  PACK.json                  — required. The manifest below.
  RELEASE_GATES.json         — required. Copy of project-control/RELEASE_GATES.json
                               exactly as the gate run produced it, before any
                               later regeneration touched it.
  gates-run.txt              — required. Verbatim stdout/stderr of
                               `node project-control/release-gates.mjs`.
  server-suite-vitest.json   — when the server suite ran. The vitest JSON
                               report the gate runner consumed.
  rls-role-probe.json        — when it ran. The before/after probe of the
                               application role (name, superuser?, BYPASSRLS?),
                               which is what makes an isolation green
                               non-vacuous.
  npm-audit-<workspace>.json — when audits ran. One per workspace audited.
  BACKUP_RESTORE_DRILL.json  — when a drill was performed. Schema in the
                               drill-record section of docs/30_RELEASE_CERTIFICATION/
                               KNOWN_LIMITATIONS.md; the file the RB-12 gate
                               looks for by name.
  ENVIRONMENT.md             — required. Human-written: which machine, which
                               database (never credentials — name the instance,
                               e.g. "docker postgres:16 on :55432"), git rev
                               (`git rev-parse HEAD`), date, and anything the
                               operator did by hand.
```

## PACK.json manifest

```json
{
  "packId": "evidence-2026-09-30",
  "createdAt": "2026-09-30T09:00:00.000Z",
  "createdBy": "name or role of the operator",
  "gitRev": "<full commit sha the pack was produced against>",
  "gateSummary": { "PASS": 0, "FAIL": 0, "UNCHECKABLE": 0 },
  "gates": [
    {
      "id": "RB-04",
      "status": "PASS | FAIL | UNCHECKABLE",
      "evidenceFile": "server-suite-vitest.json",
      "evidenceNote": "one line: which assertion in which suite file decided it"
    }
  ],
  "uncheckableActions": [
    {
      "id": "RB-12",
      "action": "who must do what for this to become decidable",
      "owner": "a person or team, not a role description"
    }
  ],
  "notes": "anything an auditor would otherwise have to ask about"
}
```

Rules:

1. **Frozen, not live.** A pack is written once and never edited. If the
   gates are re-run, that is a new pack. Corrections are a new pack with a
   note, not an edit.
2. **The manifest restates the summary.** `gateSummary` must equal the counts
   in the archived `RELEASE_GATES.json`; a mismatch invalidates the pack.
3. **Every UNCHECKABLE names an action.** Either in `uncheckableActions` with
   an owner, or the gate's own evidence text already names the human decision
   required — but a pack where an uncheckable gate names neither is
   incomplete and must not be archived.
4. **No secrets.** `ENVIRONMENT.md` names instances, never credentials. The
   pack is committed to the repository.
5. **Regeneration does not touch packs.** `tools/docs/generate.mjs` and
   `release-gates.mjs` write to `project-control/` roots only; this directory
   is append-only storage.

## Why a directory and not a single file

The gate runner consumes machine reports (vitest JSON, npm audit JSON, role
probes). Flattening them into one file destroys the thing that makes them
evidence — that they are the unedited outputs of the tools whose names they
carry. The manifest links; it does not absorb.
