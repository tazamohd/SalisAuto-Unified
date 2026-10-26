# MVP-09 — Evidence: money, stock, relationship, audit and approval-independence verification

**Outcome: done (work item 1 and work item 2 both executed against a real PostgreSQL) — with two prerequisites recorded as NOT met and one acceptance clause only partly satisfiable on this tree (§2, §7).** Thirty composite, tenant-scoped foreign keys now stand behind every money, stock and ownership reference ADR-009 named; orphan and cross-tenant writes are refused by the database, proven adversarially; the dump/restore cycle over the migrated schema passes. Nothing here claims an owner decision, a production deployment, or a government/payment call.

**Release SHA: `211a37cfea2e99df2ae6a17c6b76c044d44e8aa4` on `main` at the final runs.** The session began at `6bc9b601ded951e609e62ba8aff4f144e753be7e`; another lane moved `main` underneath this work mid-session (§8). **No commit was made by this task** — every change is left in the working tree for the orchestrator.

**Environment:** Windows 11 (win32 10.0.26300), Git Bash, Node v26.2.0. **PostgreSQL 16.14** — the repository's configured `localhost:55432` is dead and the machine's own service on 5432 rejects the configured credentials, so a throwaway portable cluster was initialised on `127.0.0.1:55499` with CI's two-role arrangement (`salis` owner, `salis_app` created by `migrate.ts`). It is scratch infrastructure outside the repository; no `.env` file, secret or committed config was changed (§3).

**Mode: fixture only.** No government, payment or other external endpoint was contacted. The database is a local throwaway seeded by `scripts/seed.ts`.

**Recorded 2026-10-25 15:55 +0300.**

---

## 1. What this task was asked to do, and what it did

| Work item | Done |
|---|---|
| **1 — Review the convention-only relationships; enforce tenant-consistent constraints on the financial/stock/ownership-critical ones; document the intentional non-FK relations** | `server/drizzle/0137_money_stock_reference_integrity.sql` (Tier 1: money & stock, 21 foreign keys incl. two conversions) and `server/drizzle/0138_ownership_reference_integrity.sql` (Tier 2: ownership & scope, 10 foreign keys), mirrored in `server/src/db/schema.ts`. The deliberate non-FK set is asserted as absent by test, not merely prosed (§4.3). |
| **2 — Exercise totals, rounding, issue locks, duplicate/replayed payments, concurrent balances, stock, immutable audit, independent approvals/QC** | Run against the migrated schema: the money, ledger, stock, idempotency, audit and SOD/QC suites (§5.2), plus a new adversarial suite for the constraint surface itself (§5.1). |

The brief's instruction to **re-check before changing** was followed and mattered: ADR-009's three follow-ups were all still open on this tree (§2.2).

## 2. Re-check before changing anything

### 2.1 Prerequisites — checked against the tree, not the queue order

| Prerequisite | What the tree actually holds | Conclusion |
|---|---|---|
| **MVP-07** | `project-control/completion/evidence/MVP-07.md` **does not exist**, and no file in `project-control/` or `docs/` describes an MVP-07 scope. | **No evidence.** Recorded, not assumed away. |
| **MVP-08** | `MVP-08.md` **does not exist**. Its adversarial isolation suite `server/tests/loop-tables-isolation.test.ts` is **untracked and does not typecheck** (`Env` is not exported from `src/db/client`; `org` missing from the scope map), so it reports skips rather than passes. `MVP-10.md` §5.2 and its blocker table already record exactly this. | **No runnable RLS evidence.** |

**Why this task proceeded anyway, and why that is defensible.** MVP-09 is about *referential* integrity — whether a row may name a row that is not there, or is another tenant's. That is enforced by foreign keys evaluated by the database, and a foreign key is **independent of row-level security**: FK checks run as the table owner and ignore RLS entirely (ADR-009 §Context). So this work neither depends on MVP-08's RLS claims nor substitutes for them. **It does not close MVP-08**, and the RLS half of the isolation story remains without evidence on this tree.

### 2.2 The historical findings were still open

ADR-009 (NORMATIVE, ACCEPTED, 2026-09-25) had three follow-ups. All three were verified open before anything was written:

- Queried the committed migrations for every non-scope foreign key: the only ones that existed were the five ADR-009 itself lists plus a handful added later (0042, 0044, 0051, 0068–0071, 0088–0100, 0109–0136). **Not one Tier 1 or Tier 2 reference had a key.**
- `RELATIONSHIP_REGISTRY.json` confirmed it: every one of the 28 Tier 1/Tier 2 references resolvable in the registry read `enforcement: INFERRED`.
- The 0024 single-column keys were still single-column.

So the work was needed. Nothing was rebuilt that already existed: the `(org_id, id)` unique targets that 0026/0039/0040/0046/0070 already created were reused rather than duplicated, and the three composite keys 0051 had already written for debit notes were left exactly as they were.

## 3. The database this was proven on

The brief requires real execution, and AGENTS.md requires saying so plainly when a database is not reachable. Three candidates were tried before one worked:

| Candidate | Result |
|---|---|
| `server/.env`'s configured host (port 55432) | **Nothing listening.** This is the same unreachable database `MVP-06.md` records. |
| The machine's own PostgreSQL 16 service (port 5432) | Listening, but `scram-sha-256` rejects the configured credentials. No credential was guessed, reconstructed or reset. |
| Docker Desktop | **Will not start:** its WSL data disk is configured at `D:\C_Offload\Docker-wsl\disk\docker_data.vhdx` and there is no `D:` drive on this machine. |

So a **throwaway PostgreSQL 16.14 cluster** was initialised from the official binaries into `%TEMP%\pg16-portable` and started on `127.0.0.1:55499`, loopback only, mirroring CI's `postgres:16` two-role arrangement (`DATABASE_ADMIN_URL` as the owner `salis`; `DATABASE_URL` as `salis_app`, which `scripts/migrate.ts` creates and which RLS applies to). The harness drops and rebuilds `salis_auto_test` from the committed migrations on every run, so **every result below is evidence that the migrations themselves work**, not merely that a schema file parses.

This cluster is outside the repository and is not a deliverable. **No `.env` file, secret, or committed configuration was touched**; the connection strings were passed as process environment for the duration of each run, which `src/env.ts` honours over the file by design.

## 4. What was built

### 4.1 `0137_money_stock_reference_integrity.sql` — Tier 1 (money and stock)

Fifteen `UNIQUE (org_id, id)` targets, then composite keys on: `invoice_lines.invoice_id`, `payments.invoice_id`, `invoices.estimate_id`, `estimate_lines.estimate_id`, `declined_jobs.estimate_id`, `journal_lines.journal_entry_id`, `journal_lines.account_id`, `payroll_lines.payroll_run_id`, `payroll_lines.employee_id`, `purchase_order_lines.purchase_order_id`, `requisition_lines.requisition_id`, `loan_repayments.loan_contract_id`, `insurance_claims.policy_id`, `inventory_movements.part_id`, `canned_job_lines.canned_job_id`, `bank_statements.matched_receipt_id`, `parts_network_orders.quotation_id`, `parts_network_orders.request_id` — plus the two **0024 conversions** (`parts_network_quotations.request_id`, `parts_network_members.supplier_id`), whose single-column keys are dropped first.

### 4.2 `0138_ownership_reference_integrity.sql` — Tier 2 (ownership and scope)

Three new `UNIQUE (org_id, id)` targets (`customers`, `vehicles`, `fleets`; `users`/`employees`/`technicians` already had one), then: `users.customer_id`, `user_sessions.user_id`, `technicians.user_id`, `vehicles.customer_id`, `customers.fleet_id`, `job_cards.customer_id`, `job_cards.vehicle_id`, `timesheets.employee_id`, `leave_requests.employee_id`, `leave_requests.approver_id`.

**Every key is `(org_id, <ref>) → <target> (org_id, id) ON DELETE RESTRICT`, added `NOT VALID`.** Composite because a single-column key accepts a foreign tenant's id and turns a violation into an existence oracle across the tenant boundary. `RESTRICT` because nothing is hard-deleted here — the key is about refusing a *write*, and only fires on a purge. `NOT VALID` because a production database predates the keys: new writes are bound immediately, while the existing-row walk is the operator's, after an orphan report comes back clean. A fresh database (harness, CI) applies them before any data exists, so nothing is ever invalid there.

One deliberate behaviour change is recorded in 0137's header: 0024's member→supplier key was `ON DELETE SET NULL`, which **cannot survive** the conversion (a composite SET NULL would null `org_id` too), so it is `RESTRICT` like everything else.

### 4.3 The deliberate non-FK set, as an assertion

ADR-009's "convention-only, deliberately" list is now enforced in the opposite direction — `fk-tenant-references.test.ts` asserts that `journal_entries.source_id`, `audit_log.entity_id`, `job_cards.appointment_id`, `leads.converted_opportunity_id` and `invoices.branch_id` carry **no** foreign key. A key on any of them would be wrong, not missing: they are polymorphic, or scope attributes already held by a restrictive policy, or navigational links that must outlive what they name. The decision is now a test, not only prose.

### 4.4 The registry told a lie, and now does not

The relationship extractor read only column-level `.references()`, so a composite `foreignKey({...})` — the exact shape ADR-009 mandates — was invisible to it, and real constraints were reported as `INFERRED`. That is ADR-009 follow-up 3, and the registry would have under-reported this very work. `tools/docs/lib/extract-entities.mjs` now parses composite declarations and `extract-relationships.mjs` honours them, recording the shape in `onDelete`.

| `RELATIONSHIP_REGISTRY.json` | Before | After |
|---|---|---|
| FK-backed (`DECLARED`) | 279 | **311** |
| Convention-only (`INFERRED`) | 443 | **416** |
| Orphan reference columns | 112 | **107** |

Keys that live *only* in hand-written SQL (0025, 0026) are still under-reported; that remainder is recorded in the ADR as still open rather than claimed done.

## 5. Tests and results

### 5.1 The new adversarial suite — `server/tests/fk-tenant-references.test.ts`, 15/15 passed

| What it proves | Result |
|---|---|
| Every one of the 30 Tier 1/Tier 2 references exists **with the exact composite, tenant-scoped shape** (read from `pg_get_constraintdef`), so a regression to a single-column key is a diff | pass |
| 0024's two single-column keys are **gone** | pass |
| The deliberate non-FK set carries no key (§4.3) | pass |
| **Orphan writes refused** — invoice line for no invoice, payment against no invoice, movement for no part, journal line outside any entry and against no account, session for no user (23503, named constraint each time) | pass |
| **Cross-tenant writes refused** — a vehicle owned by the *neighbour tenant's real customer*, a payment against the neighbour's real invoice, a movement for the neighbour's real part, timesheets for the neighbour's employee, a bank line matched to the neighbour's receipt. The id exists; it is just not this tenant's | pass |
| **No partial write** — a transaction writing a valid receipt, a valid customer, then one refused job card leaves **neither** valid row behind | pass |
| The ordinary case still writes | pass |
| **The operator's migration path**: every constraint `VALIDATE`s over seeded data, and none remains unvalidated afterwards | pass |

That last one is the acceptance clause about the orphan report: the report is empty over seed data and the validation completes, so the procedure 0137's header documents is proven to run rather than merely described. (It runs on the admin connection — `VALIDATE CONSTRAINT` needs the table owner, and `salis_app` deliberately is not it.)

### 5.2 Work item 2 — the money, stock, audit and approval suites, against the migrated schema

Run together, **175 passed / 1 skipped at first pass with 19 failures**, all 19 traced to test *fixtures* that wrote orphan references (§6), none to product behaviour. After the fixture repairs:

| Suite | Result |
|---|---|
| `money-transitions` (36), `invoice-payment-flow` (13), `estimate-money` (5), `golden-path-1-money` (2) | pass — server-calculated totals, rounding, issue locks |
| `payment-idempotency` (9) | pass — duplicate/replayed payments |
| `ledger-immutability` (23) | pass — posted entries frozen; append-only enforced |
| `inventory-stock-writes` (19), `inventory-enforcement` (21) | pass — reservations, receipts, stock |
| `audit-log-read` (19) | pass — immutable audit |
| `authz-sod` (7), `workshop-qc` (7), `approvals-queue` (13) | pass — independent approvals and QC |
| `business-rules-section-12`, `credit-notes`, `bank-match-receipt-regression` | pass |

### 5.2b The whole server suite — 283 of 285 files pass; the 2 failures are other lanes'

`vitest` dies silently on long runs on this machine (§9.5), so the suite was driven by a bisecting runner that splits a crashed list and retries until **every file reports a verdict**. Final state of all 285 files:

| | Count |
|---|---|
| Files passed | **283** |
| Files failed | **2 — both other lanes', neither touching a foreign key** |

The two failures, each checked rather than waved away:

- **`tests/migrate-guard.test.ts`** — expects `runMigrations({reset:true})` to refuse with *"refuses to run with NODE_ENV=production"*, but gets *"APPROVAL_LINK_URL_BASE points at localhost"*. Another lane has `server/src/env.ts` modified (it is `M` in `git status`) and added that production check, which now fires first. **This test never opens a database connection** — its own name is "refuses before connecting" — so a database constraint cannot be the cause.
- **`tests/obd-live-bridge.test.ts`** — **untracked** (`??`), another lane's in-progress file, one of the three that already fail `tsc`. It dies on `Invalid integration environment: OBD_TRANSPORT ... received 'live'` before reaching any table.

Every failure the new constraints *did* cause was a fixture, every one was repaired, and each repaired file was re-run green (§6).

### 5.2c Final confirmation, after another lane appended migration 0139

Late in the session another lane added `0139_opening_balance_single_entry.sql`. `check-migrations` then reported **"OK — 140 migrations, journal and files in step, tip snapshot 0139_snapshot.json present, generate reports no schema changes"**: 0137 and 0138 are intact, correctly sequenced, and 0139 applied cleanly on top of them. A final run of the nine core suites against that newest schema — the adversarial constraint suite plus money, ledger, idempotency, stock, audit, SOD, QC and approvals — returned **9 files / 127 tests, all passed**.

Server `npm run typecheck` at the end reports **one** error, in `tests/obd-live-bridge.test.ts` — the other lane's untracked file (the three others listed in §5.4 were fixed by their own lanes during the session). **Zero in any file this task touched.**

### 5.3 Migration and restore compatibility — `backup-restore-drill` + `backup-drills`, 21/21 passed

A **real `pg_dump` → `pg_restore` cycle** over the full 139-migration schema including 0137 and 0138 (portable binaries via `PG_BIN`), asserting row counts match, `FORCE ROW LEVEL SECURITY` survives, policy counts match, the migration journal is intact, and each negative case fails **only** its own check. This is the acceptance clause "migration/restore compatibility is tested", executed rather than asserted.

### 5.4 Static gates

| Where | Command | Result |
|---|---|---|
| server | `npm run db:snapshot` | wrote `meta/0138_snapshot.json`, chained to `0136_snapshot.json` |
| server | `npm run check-migrations` | **OK — 139 migrations, journal and files in step, tip snapshot present, `generate` reports no schema changes** |
| server | `npm run typecheck` | 4 errors, **all pre-existing and all in other lanes' files** — `scripts/check-rls-coverage.ts` (modified by the RLS-coverage lane), `tests/loop-tables-isolation.test.ts` and `tests/obd-live-bridge.test.ts` (both untracked, not mine). `MVP-10.md` records the same four. **Zero errors in any file this task touched.** |
| packages/contract | `npm run typecheck` && `npm test` | **exit 0 — 1 file, 11/11 passed** |
| app | `npm run gates` | **exit 0** — registry, no-fake, tokens, i18n, a11y, headers, permissions, icons, native, store |
| app | `npm run typecheck` | Transiently red then clean: a first run reported 3 errors in `app/src/screens/accounting/ContractManagement.tsx` (a file another lane is editing in this shared tree — `filtered` undefined mid-edit); an immediate re-run reported **0**. Not this task's file and not this task's change. |

## 6. The nineteen failures, and why they were fixtures rather than regressions

Every failure the new constraints caused was a **test fixture writing a reference to a row that does not exist** — precisely the defect the constraints exist to catch. None was product code, and the distinction was checked rather than assumed: `grep` over `server/src/` found **no production path that hard-deletes** `users`, `customers`, `vehicles`, `parts`, `invoices` or `employees` (business data is soft-deleted, as ADR-009 says), so `ON DELETE RESTRICT` changes no shipping behaviour.

| File | What it wrote | Repair |
|---|---|---|
| `ledger-immutability.test.ts` (18 failures) | `journal_lines.account_id = id()` — a random ULID naming no account, in three fixtures | Insert a real `chart_of_accounts` row; added an `insertAccount()` helper |
| `workshop-qc.test.ts` (1) | A `technicians.user_id` pointing at a user id with no `users` row | Give Mallory the `users` row the test's own narrative says she has (she is "a manager who is also a technician") |
| `delivery-signoff.test.ts` | Same shape | Insert the technician's login before the technician row |
| `inspection-findings.test.ts`, `inspection-finding-review.test.ts` | Same shape (27 failures between them) | Same repair |
| `storage-s3.test.ts`, `technician-profile.test.ts` | Same shape — `technician-profile`'s helper is literally called `linkedTech`, and the link had nothing on the other end | Same repair |
| `db-invariants.test.ts` | `inventory_movements.part_id` and `purchase_order_lines.purchase_order_id` as random ULIDs, in two CHECK tests | Insert a real part / purchase order; the CHECK under test is unchanged |
| `customer-registration.test.ts` | `beforeEach` hard-deletes a `users` row that has sessions | Delete the sessions first — a purge now unwinds in referential order, which is the point of the key |
| `push-notifications.test.ts` | A portal `users.customer_id` naming a `customers` row that was never created | Create the customer the login *is* |

Each repair keeps the test testing what it was written to test. **No assertion was weakened and no test was disabled.** Every repaired file was re-run and passes (§5.2, §5.2b).

That several fixtures had been quietly writing references to rows that do not exist — a technician linked to no user, a ledger line against no account, a portal login that *is* no customer — is itself part of what this task found. The constraints did not break those tests; they revealed that the fixtures had never been coherent.

## 7. Acceptance criteria, honestly

| Clause | Status |
|---|---|
| Critical MVP references reject orphan links | **Met** — §5.1, per-reference, with the named constraint in each failure |
| …and cross-tenant links | **Met** — §5.1, against the neighbour tenant's *real* rows, which is the case a single-column key would have accepted |
| Migration/restore compatibility is tested | **Met** — §5.3, a real dump/restore cycle, 21/21 |
| Adversarial/concurrent cases preserve balances and stock exactly | **Partly met.** The adversarial half is met (§5.1) and the existing concurrency tests pass against the migrated schema (§5.2). This task added **no new concurrency test**: the suites already cover the races this repository has been bitten by (`payment-idempotency`, `document-numbering`, `invoice-summary-rollup`, `job-timer`), and a constraint is not the mechanism that protects a balance under concurrency — `SELECT … FOR UPDATE` and the unique indexes are. |
| Forbidden operations fail without partial writes | **Met** — §5.1 |
| Results reconcile to journals and audit records | **Met for the ledger and the audit log** via §5.2 (`ledger-immutability` 23/23, `audit-log-read` 19/19) — these are the existing suites, run against the migrated schema, not new reconciliation work |
| **All retained relationships receive a reviewed decision for full completion** | **NOT fully met — the honest answer.** 30 references got an enforced decision; the deliberate non-FK set got an asserted one. **416 relationships remain `INFERRED`**, and this task reviewed them only to the extent of confirming none is in ADR-009's money/stock/ownership tiers. A per-reference reviewed decision for all 416 is a larger piece of work than this task, and claiming it would be false. §9 records it as the next gap. |

## 8. The tree moved underneath this work

`main` advanced from `6bc9b601d` to `211a37cfe` mid-session, and other lanes were editing shared files throughout — `app/src/screens/accounting/ContractManagement.tsx` was mid-edit when app typecheck ran (§5.4), and the four pre-existing server typecheck errors belong to two other lanes. The ~340 modified files in `git status` at the end are overwhelmingly other lanes' work plus generated registry artifacts; this task's own changes are the 15 files in §10.

## 9. New gaps, and what is left

1. **416 relationships still have no per-reference reviewed decision** (§7). The tiers that carry money, stock and ownership are now closed; the remainder is unreviewed.
2. **The relationship extractor still under-reports SQL-only keys** — `parts (org_id, zone_code)` and both `training_enrolments` keys live only in 0025/0026 and are still reported `INFERRED`. Recorded in ADR-009 follow-up 3 as partly done. The durable fix is to read `pg_constraint` or the migration SQL.
3. **The constraints are `NOT VALID` on any database that predates them.** On a fresh database they are validated on creation; on staging or production the operator must run the orphan report and then `VALIDATE CONSTRAINT` (procedure in 0137's header, proven in §5.1). **Until that is done, pre-existing orphan rows survive** — new writes are refused, old rows are not repaired.
4. **MVP-07 and MVP-08 remain without evidence** (§2.1). MVP-08's untracked isolation suite still does not typecheck.
5. **`vitest` crashes silently on long runs on this machine** (exit 127 or 1, mid-file, no summary, non-deterministic). Several attempts at a single full-suite run died this way. The results in §5.2b were obtained by a bisecting runner that splits a crashed list and retries until every file reports a verdict, so coverage is complete (283 + 2 = 285) — but **no single green "full suite" line exists from this machine**, and the evidence is the per-chunk ledger instead. This is a local tooling limitation, not a product defect; CI runs the suite in one pass on Linux.
6. **Two suites are red for other lanes' reasons** (§5.2b): `migrate-guard` because another lane's `env.ts` added an `APPROVAL_LINK_URL_BASE` production check that pre-empts the guard under test, and `obd-live-bridge` because it is an untracked work-in-progress that does not compile. Both belong to the lanes that own them; neither is a foreign-key matter.

## 10. Files changed

**New:**
- `server/drizzle/0137_money_stock_reference_integrity.sql`
- `server/drizzle/0138_ownership_reference_integrity.sql`
- `server/drizzle/meta/0138_snapshot.json`
- `server/tests/fk-tenant-references.test.ts`
- `project-control/completion/evidence/MVP-09.md` (this file)

**Modified:**
- `server/src/db/schema.ts` — 33 composite FK declarations and 15 `(org_id, id)` unique targets mirroring 0137/0138
- `server/drizzle/meta/_journal.json` — entries 137 and 138
- `tools/docs/lib/extract-entities.mjs`, `tools/docs/lib/extract-relationships.mjs` — composite-FK parsing (ADR-009 follow-up 3)
- `docs/31_ARCHITECTURE_DECISIONS/ADR_009_FOREIGN_KEY_POSITION.md` — follow-ups 1 and 2 marked done, 3 partly done
- `docs/gov-access/REGISTER.md` — the MVP-09 check note (§11)
- `server/tests/ledger-immutability.test.ts`, `workshop-qc.test.ts`, `delivery-signoff.test.ts`, `db-invariants.test.ts`, `customer-registration.test.ts`, `inspection-findings.test.ts`, `inspection-finding-review.test.ts`, `storage-s3.test.ts`, `technician-profile.test.ts`, `push-notifications.test.ts` — fixture repairs (§6)
- Generated registry artifacts under `project-control/` and `docs/` from `node tools/docs/generate.mjs`

**Not touched:** `project-control/BASELINE.json`, any `.env*`, any secret, any route, any screen. No `git add`, `commit` or `push`.

## 11. Government access

**Checked; none found or touched.** The work is database-only and calls nothing external. The nearest registered row is **G-06 (ZATCA)**, because the constrained tables include the e-invoicing documents: the keys govern how rows *reference each other* and change nothing an invoice *says* — no XML, hash chain, QR, tax code or document-level field is affected, and no invoice was issued or submitted. **G-01** and **G-03** were checked as neighbours and not touched. No port, adapter, credential or `gov_integrations` row was added. `docs/gov-access/REGISTER.md` carries the full note, including that MVP-10's reference to an "untracked 0138 FK" was this work in progress — now journaled, snapshotted and gated by `check-migrations`.

## 12. External action still needed

1. **An authorized operator runs the orphan report and `VALIDATE CONSTRAINT`** on any database that predates these migrations (staging, and production when it exists). The procedure is in 0137's header; §5.1 proves it runs clean on a seeded database. Until then the constraints bind new writes only.
2. **The owner/integrator decides** whether the 416 remaining `INFERRED` relationships warrant a per-reference review pass (§9.1) — this task deliberately did not assume that scope.
3. **Nothing here is authorization** for publication, deployment, external messaging or a secret change. No owner signature is claimed or implied.

## 13. Next eligible task

**MVP-08** — its RLS isolation evidence is the missing half of the tenant-isolation story this task only covers referentially (§2.1). Its suite `server/tests/loop-tables-isolation.test.ts` is untracked and does not typecheck; making it compile and run is a small, well-defined piece of work with a clear acceptance test, and it is the prerequisite that MVP-09 could not supply for itself.
