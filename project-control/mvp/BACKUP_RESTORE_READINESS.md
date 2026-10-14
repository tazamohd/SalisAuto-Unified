# Backup and restore readiness

Date: 2026-10-06

## Current evidence

`RB-12` currently PASSes from `project-control/BACKUP_RESTORE_DRILL.json`.

The release gate evidence says the drill ran against local Postgres on `localhost:55432/salis_auto`, with:

- row counts equal
- FORCE RLS checked on tenant tables
- application role isolation checked
- migration journal intact

## Caveat

This proves the procedure against the named local/seed database. It does not by itself prove production restorability, cloud backup retention, cross-region restore, or operator runbook execution under outage pressure.

## Remaining sprint work

- Run the drill against the staging database that matches the release candidate topology.
- Record backup source, target, timestamp, operator, role names, and redacted command lines.
- Add one restore drill with intentionally broken checks to prove failure detection still works.
- Keep `RB-12` PASS only when the evidence file names the database being certified.
