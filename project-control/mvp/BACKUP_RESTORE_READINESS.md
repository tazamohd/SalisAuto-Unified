# Backup and restore readiness

Date: 2026-12-09 (Sprint 8)
**Last reviewed:** 2026-12-09

## Current evidence

`RB-12` reads `project-control/BACKUP_RESTORE_DRILL.json`. The drill was re-run in Sprint 8 with `cd server && npm run ops:restore-drill`:

| Field | Value |
|---|---|
| Ran at | 2026-12-09T14:27:36Z |
| Source | `salis@localhost:5432/salis_live_s7b` (the seeded database the Sprint 7 live journeys ran against; 1,939 rows, 38 MB) |
| Target | scratch database `salis_live_s7b_drill_20261209142738_953`, created and dropped by the drill |
| Tools | pg_dump / pg_restore 16.15, server 16 on both sides, custom format, consistent snapshot |
| Row counts | 327 tables, every count equal |
| FORCE RLS | 324 tenant tables forced, 0 not forced, 0 policy mismatches |
| Isolation probe | as `salis_app` (not superuser, no BYPASSRLS): 315 tables probed, 0 foreign rows and 0 synthetic rows visible |
| Migration journal | 180 entries in source, restore and repository |
| Result | PASSED in 5.7 s (dump 1.1 s, restore 2.7 s, verify 0.7 s) |

## Failure detection is tested

`server/tests/backup-restore-drill.test.ts` tampers with a restored copy and checks the drill notices. Each case below must fail the drill:

- a lost row fails `rowCountsMatch`;
- a table that lost FORCE RLS fails `rlsForced`;
- a leaking policy with an identical-looking catalog fails `rlsEnforced` (and only that);
- an extra policy fails `rlsForced`;
- a lost journal entry fails `journalIntact`;
- a dump role that cannot bypass RLS is refused before anything is created.

All of these passed in the Sprint 8 run of `npx vitest run security isolation backup rls tenant`: 18 files, 266 tests.

## Caveat, unchanged

This proves the procedure against a local seeded database on the same host. It does not prove:

- production restorability;
- cloud backup retention, off-host copies (`BACKUP_OFFHOST`, `BACKUP_S3_*`) or cross-region restore;
- that an operator can follow the runbook under outage pressure.

## Blocked on the owner

- **A staging or production database URL for the drill.** Set `DRILL_TARGET_ADMIN_URL` and `DRILL_WORK_DIR`; the names are now in `server/.env.example`.
- **A cloud bucket and an encryption key for off-host copies.** These are `BACKUP_S3_*` and `BACKUP_ENCRYPTION_KEY`; both names are in `.env.example`, with no values.
- **A named operator for a timed drill on the release-candidate topology.**

Keep `RB-12` PASS only while the evidence file names the database being certified.
