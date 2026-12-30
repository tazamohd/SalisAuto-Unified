# Database

| Field | Value |
|-------|-------|
| Document ID | SA-ENG-DB-001 |
| Type | Normative |
| Owner | 05 Backend & Data (facts) / 24 Documentation (structure) |
| Source of truth | `server/src/db/`, `server/drizzle/*.sql` |
| Generated | No |
| Last verified | 2026-09-05 against `7d83317a` |

Related: [Data Model](DATA_MODEL.md) · [RBAC Matrix](MASTER_RBAC_MATRIX.md) · [Backup and Restore](BACKUP_RESTORE.md) · [Operations](OPERATIONS.md)

---

## 1. Stack

| Concern | Choice |
|---------|--------|
| Engine | PostgreSQL |
| Driver | `postgres` (postgres.js) 4 or later. On 3.x, a connection lost inside a transaction could crash the process; `server/tests/db-connection-loss.test.ts` covers it |
| ORM / query builder | Drizzle ORM |
| Migration tool | `drizzle-kit` for generation, `scripts/migrate.ts` for application |
| Identifiers | ULID, not serial integers |
| Money | Integer **halalas**, never floating point |

ULIDs are sortable and generated outside the database, so an insert does not
need a round trip to learn its own id, and an id never leaks a row count the
way a serial does.

---

## 2. Commands

Run from `server/`:

```bash
npm run db:generate      # drizzle-kit generate - writes a new SQL migration
npm run db:migrate       # apply pending migrations
npm run db:seed          # seed reference and demo data
npm run db:reset         # migrate --reset then seed  (destructive)
npm run check-migrations # migration hygiene gate
npm run rbac-lab         # exercise RLS and scope policies against a live DB
```

`db:reset` drops data. It is a development command and must never be pointed
at an environment whose `DATABASE_URL` is not local — see
[Operations](OPERATIONS.md).

---

## 3. Tenant isolation

Isolation is enforced by PostgreSQL row-level security, not by `WHERE`
clauses. A `WHERE` clause is something a developer has to remember; a policy is
something the database applies whether they remembered or not.

### Request context

Every request runs inside a transaction that first sets four transaction-local
settings — `app.org_id`, `app.branch_id`, `app.user_id` and `app.scope` — via
`set_config(..., true)`. The `true` makes each setting transaction-local, so
context cannot leak between requests that share a pooled connection. Applied by
`withTenant()` in `server/src/db/tenant.ts`.

The policies read those settings through the `app_org()`, `app_branch()`,
`app_user()` and `app_scope()` SQL functions. Each returns `NULL` when unset,
and every policy compares against it — so **a connection with no context set
sees nothing at all**. Failing closed is the only safe default for an isolation
primitive.

### Policy combination

Multiple `PERMISSIVE` policies are OR-ed. A "branch scope" permissive policy
placed beside a "tenant scope" one would therefore *widen* access, not narrow
it. The narrowing policies in `0001_rls.sql` are consequently **RESTRICTIVE**,
which is AND-ed.

> The illustrative snippet in
> [`project/handoff/RBAC.md`](../project/handoff/RBAC.md) shows three permissive
> policies. Taken literally that would let a branch-scoped user read the whole
> organization. The migration is correct; the handoff snippet is illustrative
> only.

RLS is `FORCE`-d, so even the table owner is subject to it. Migration and seed
paths therefore run under a system principal rather than bypassing policy.

### Transaction boundary

Isolation and atomicity share one boundary. A mutation and the audit row that
records it either both land or neither does.

---

## 4. Invariants in the database

Business rules are enforced in the service layer *and* backstopped by
constraints, so a bug in a handler cannot corrupt stock or money.
`0013_money_and_quantity_invariants.sql` adds, among others:

| Constraint class | Examples |
|------------------|----------|
| Non-negative money | `unit_price_halalas >= 0`, `price_halalas >= 0`, `amount_halalas >= 0`, `cost_halalas IS NULL OR cost_halalas >= 0` |
| Positive money | `amount_halalas > 0` on payments |
| Quantity floors | `on_hand >= 0`, `reserved >= 0`, `reorder_level >= 0`, `received_qty >= 0` |
| Line quantities | `qty > 0` on estimate and invoice lines, `qty >= 1` on order and requisition lines |
| Ranges | `rating BETWEEN 1 AND 5` |

These are a backstop, not the rule. The rule lives in
`packages/contract/src/rules/` and produces a readable `rule_violated` (422);
a constraint violation produces a 500 and is a bug in the layer above.

---

## 5. Audit log

`audit_log` is append-only, enforced by **statement-level** triggers.

Row-level triggers were insufficient. Row visibility is decided by RLS before a
row trigger is consulted, so outside a tenant context an
`update audit_log set action = 'tampered'` matched no rows, raised nothing and
returned success. Nothing was tampered with — but the caller could not
distinguish a refusal from a no-op, and the guarantee read as conditional on
how much the caller could already see.

Statement-level triggers fire once per statement whether or not any row
matches, so the refusal no longer depends on RLS state, on grants, or on
whether the connected role owns the table. Nothing in the application updates
or deletes this table.

---

## 6. Optimistic concurrency

Rows carry a version. A client claims the version it read via the
`If-Match-Version` header; a mismatch is `version_conflict` (409) rather than a
last-writer-wins overwrite. See [Error Handling](ERROR_HANDLING.md).

---

## 7. Idempotency

`idempotency_keys` stores the key, the endpoint, a SHA-256 of the request body
and the original response, scoped by organization. Endpoints that move money or
stock require an `Idempotency-Key`:

- Same key, same body — the original response is replayed, no second effect.
- Same key, different body — `idempotency_conflict` (409).

---

## 8. Migrations

- Migrations are **forward-only** and numbered.
- Generate with `db:generate`; do not hand-edit an applied migration.
- `npm run check-migrations` is a CI gate.
- A migration that takes a lock on a large table is a deployment event, not a
  routine one — see [Deployment](DEPLOYMENT.md).

### Applied migrations

| File | Subject |
|------|---------|
| `0000_init.sql` | Initial schema |
| `0001_rls.sql` | RLS, optimistic concurrency, audit immutability |
| `0002_own_scope_tech.sql` | Technician "own" data scope |
| `0003_transfer_pair_branches.sql` | Inventory transfer branch pairing |
| `0004_crm_fleet_feedback.sql` | CRM, fleet, customer feedback |
| `0005_bank_statements_saved_reports.sql` | Bank statements, saved reports |
| `0006_obd_dtc_readings.sql` | OBD devices and DTC readings |
| `0007_insurance.sql` | Policies and claims |
| `0008_loans.sql` | Loan contracts and repayments |
| `0009_hr.sql` | Employees, payroll, timesheets, leave |
| `0010_procurement.sql` | Requisitions and purchase orders |
| `0011_audit_log_statement_immutability.sql` | Statement-level audit triggers |
| `0012_snapshot_realign.sql` | Snapshot realignment |
| `0013_money_and_quantity_invariants.sql` | CHECK constraints on money and quantities |

---

## 9. Connections

| Variable | Role |
|----------|------|
| `DATABASE_URL` | Application role. Subject to RLS |
| `DATABASE_ADMIN_URL` | Optional. Migration/DDL role |
| `DATABASE_POOL_MAX` | Pool ceiling, default 10 |

Values are never committed. Only key names appear in `server/.env.example`.

---

## 10. Known gaps

- No documented index strategy. Indexes exist in migrations but are not
  justified in one place, and the execution plan requires justified indexes.
- No published restore drill result. A backup is not verified until a restore
  succeeds — see [Backup and Restore](BACKUP_RESTORE.md).
- `rbac-lab` requires a live database and is not currently part of the static
  `gates` run.
