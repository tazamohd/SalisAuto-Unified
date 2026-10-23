# Backup and Restore

| Field | Value |
|-------|-------|
| Document ID | SA-ENG-BAK-001 |
| Type | Normative — entry point |
| Owner | 03 Integration & Release (facts) / 24 Documentation (structure) |
| Strategy source of truth | [`system/operations/backup-recovery.md`](system/operations/backup-recovery.md) |
| Schedule source of truth | [`system/business-continuity.md`](system/business-continuity.md) §4 |
| Generated | No |
| Last verified | 2026-09-05 against `7d83317a` |

Related: [Disaster Recovery](DISASTER_RECOVERY.md) · [Database](DATABASE.md) · [Operations](OPERATIONS.md)

> This is the entry point required by the release documentation set. The
> detailed strategy already lives in the two documents linked above and is not
> restated here. What this document adds: the system-specific facts a restore
> depends on, and the open items that currently block claiming backup
> readiness.

---

## 1. The rule that governs this document

**A backup is not verified until a restore succeeds.** A completed dump is
evidence that a file was written, not that the business can be recovered. No
release may claim backup readiness on the strength of backup logs alone.

---

## 2. What must be recoverable

| Tier | Data | Recovery source |
|------|------|-----------------|
| 1 | PostgreSQL — all tenants | Database backups |
| 2 | Audit log | Same backups; append-only, so forensically reliable |
| 3 | Application configuration and secrets | Deployment configuration — **not** in this repository |
| 4 | Frontend static assets | Git plus rebuild |

Secrets are tier 3 and are the one tier a database restore does not cover. A
restore into an environment with no `JWT_SECRET` will refuse to boot in
production, by design — see [Operations](OPERATIONS.md).

---

## 3. Restore facts specific to this system

These are the properties a restore procedure must respect:

1. **RLS is FORCE-d.** Even the table owner is subject to policy. A restore or
   repair session that has not set `app.org_id` and the other context settings
   sees nothing at all. That is failing closed, not a broken restore.
2. **The audit log refuses UPDATE and DELETE at statement level.** A restore
   that replays a dump inserts rows; any cleanup script that tries to update or
   delete audit rows will be refused. Do not "fix" this by dropping the
   triggers.
3. **Migrations are forward-only.** A restore of an older dump must be followed
   by `npm run db:migrate` to reach the running schema version. Restoring a
   newer dump into an older binary is not supported.
4. **Money is integer halalas.** A restore path that passes money through a
   float — a spreadsheet, a CSV round trip, a JSON export read by a
   float-defaulting parser — corrupts it silently.
5. **Idempotency keys are part of correctness.** Restoring to a point before an
   idempotency key was written allows a client replay to create a second
   business effect.
6. **ULIDs are generated outside the database.** There is no sequence to reset
   after a restore.

---

## 4. Verification drill

Recorded here as the required procedure. **No drill result is currently
recorded in this repository.**

1. Provision a clean database matching the production major version.
2. Restore the most recent full dump.
3. Apply WAL to the target point in time, where PITR is in use.
4. Run `npm run db:migrate` — expect no pending migrations.
5. Boot the API against the restored database; `GET /ready` must return
   `ready`.
6. Run `npm run rbac-lab` — tenant and branch isolation must hold on restored
   data, not only on seeded data.
7. Walk one full golden path end to end (workshop revenue cycle is the
   canonical choice) and confirm every state survives a reload.
8. Verify the audit log is intact and still refuses mutation.
9. Record the date, the operator, the dump identifier, the elapsed time and the
   outcome.

Step 9 is the deliverable. A drill with no recorded result did not happen.

---

## 5. Open items

| Item | Status |
|------|--------|
| Restore drill result | **Not recorded** — release blocker |
| Retention period | **Contradictory** — `business-continuity.md` §4.1 says 30 days for the daily full dump; `backup-recovery.md` §3.2 says 90 days for production. One of them is wrong and neither is authoritative until reconciled |
| Backup automation | Not present in this repository; assumed to be platform-side |
| Secret backup and recovery | Described in `backup-recovery.md` §6; no drill recorded |
| ZATCA 7-year archive | Described; integrity check not evidenced |

The retention contradiction is a documentation-consistency defect and is owned
by 24 Documentation to route, not to resolve — the correct figure is a business
decision.
