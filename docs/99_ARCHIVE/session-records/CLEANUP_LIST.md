# CLEANUP_LIST.md — Phase 6 clean-up

Written **before** anything was deleted, as the brief requires. Nothing in this list was
deleted in this phase: the records it names do not exist in the database this phase could reach.
§2 says exactly what was checked and how.

---

## 1. The records the brief asks to remove

Verbatim from the brief, with the rule that applies to each:

| # | Record | Rule |
|---|---|---|
| 1 | 2 customers named `AUDIT-TEST` | delete |
| 2 | 2 vehicles named `AUDIT-TEST` (one is `AUD 2002`) | delete |
| 3 | job cards `96F0CCAF` and `45E402CA` | delete |
| 4 | estimates `EST-0001`, `EST-0002` | delete |
| 5 | invoice `INV-2026-0001` | **issued tax invoices are reversed with a credit note, never hard-deleted** |
| 6 | appointments | delete |
| 7 | parts `AUDIT-BP-01` / `audit-bp-01` | delete |
| 8 | supplier | delete |
| 9 | purchase orders `PO-0001`, `PO-0002` | delete |
| 10 | employee `EMP-0001` | delete |
| 11 | leads | delete |
| 12 | call `CALL-2026-0001` | delete |
| 13 | job card `JPR-8ESAQT` | delete |
| 14 | journal `MISC/2026/00001` | **posted journals are reversed with a reversing entry, never hard-deleted** |
| 15 | payroll runs `2026-11` and `2026-13` | delete if unposted; **reverse if posted** |
| 16 | the 9 test users | delete |
| 17 | customer "AUDIT-TEST Journey Customer" | delete |
| 18 | vehicle `AUD 2002` | delete |
| 19 | every `RETEST-` record created by this phase | delete |

## 2. What was checked, and what was found

**Checked:** the PostgreSQL 16 database behind this checkout — the one `server/.env` points at
(`DATABASE_URL`, never printed). It is reachable and holds **325 tables** in `public`.

**Method:** every table and every text/varchar/char/json/jsonb column was scanned for each of
the 19 patterns above (case-insensitive substring), with the `postgres-js` client the server
already uses. The script reads `.env` without printing a value.

**Result: no matches.** No `AUDIT-TEST`, `AUD 2002`, `96F0CCAF`, `45E402CA`, `EST-0001`,
`EST-0002`, `INV-2026-0001`, `AUDIT-BP-01`, `audit-bp-01`, `PO-0001`, `PO-0002`, `EMP-0001`,
`CALL-2026-0001`, `JPR-8ESAQT`, `MISC/2026/00001` or `RETEST-` row exists in this database.

**Also created by this phase: none.** The Phase 6 re-test ran against the fixture build (no
API), not against a writable database, so this phase wrote no `RETEST-` records of its own.
The tenant-isolation and role-journey tests that need a writable database are listed as
blocked in `RETEST_REPORT.md` §4.

## 3. Not reached

The records in §1 exist, or existed, on the **staging** environment (the audit of 2026-11-18
ran against a staging database at `localhost:55432/salis_auto`; this checkout's `server/.env`
points at a different, local database). No staging credentials are present in this checkout and
none were requested. The staging copy of those records is therefore **not verified and not
deleted**, and it must be cleaned by whoever holds the staging credentials:

- delete rows whose name or code matches §1, and
- reverse the posted journal `MISC/2026/00001`, the issued tax invoice `INV-2026-0001` and any
  posted payroll run with a credit note / reversing entry — never a hard delete, because the
  hash chain and the tax ledger must stay continuous.

## 4. Summary

| | Count |
|---|---|
| deleted | 0 |
| reversed | 0 |
| left in place (not reachable) | 18 named groups + every `RETEST-` record |
| created by this phase | 0 |

