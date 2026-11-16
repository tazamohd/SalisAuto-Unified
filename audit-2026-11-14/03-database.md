# SALIS AUTO — Lane 03: Database review, 2026-11-14

**Snapshot reviewed.** The lane started on `feature/port-16-boards` @ `1f32e00705`; during the review another session committed, and `git rev-parse HEAD` is now `805b98d38459cf546873ada65c0cbc16a81849b5`, with `git status --short | wc -l` = 55. `git diff --stat 1f32e00705 HEAD -- server/drizzle server/src/db server/scripts server/src/query.ts` shows one file in this lane changed by that commit (`server/scripts/revoke-demo-passwords.ts`, +117, previously untracked). The migrations, journal, snapshots and `schema.ts` are identical at both commits. Still uncommitted in this lane: `server/drizzle/drafts/` (untracked) and `server/src/routes/system-status.ts` (modified).

**Method.** Static only. No database was contacted, no migration, seed, reset or test suite was run. All counts come from scripts in `audit-2026-11-14/_work/lane03/`:

| Script | What it does | Output |
|---|---|---|
| `build-model.mjs` | Replays all 156 `.sql` files in journal order (comment-stripped, statement-split, DO-loops expanded, 0014/0069 blanket policies and 0064 renames simulated, 0078/0086/0107 InitPlan rewrites applied) | `sql-model.json`, `unhandled.txt` (0 lines) |
| `dump-schema.mts` | Serialises `server/src/db/schema.ts` with `drizzle-kit/api` `generateDrizzleJson`, exactly as `db:snapshot` does, into the scratch directory | `schema-current.json` |
| `q2-drift.cjs` | Migrations versus Drizzle model | `drift.txt` |
| `q3-rls.cjs` | RLS table by table | `rls-by-table.tsv`, `rls-summary.txt` |
| `q4-types.cjs` | Type rules, FKs, indexes, triggers | `types-summary.txt`, `id-columns-without-fk.txt` |
| `q5-chain.cjs`, `q6-when.cjs` | Journal, files, snapshot chain, `when` ordering | `chain.txt` |
| `q7-finance.cjs`, `q8-phase6.cjs`, `q1-meta.cjs` | Finance tables, sprint index candidates, loops and grants | `finance-tables.txt` |

Parser validation: across the 277 tables both sides declare, the replayed SQL and the Drizzle model agree on **every one of 5,088 shared columns** for type, nullability and default presence (0 differences), and on every shared-name index shape (0 differences). That agreement is what the SQL-derived numbers below rest on. They remain a static derivation: the real `pg_class` / `pg_policy` / `pg_constraint` state is NOT VERIFIED.

---

## 1. Verdict

The schema design is sound and unusually disciplined: every table with an `org_id` has RLS enabled and forced with an org-keyed policy, all 143 `*_halalas` columns are `bigint`, all but two timestamps are `timestamptz`, and the ledger has real database-level guarantees (deferred balance trigger, posted-entry immutability, single opening balance, one posting per source document).

The migration chain, however, is not deployable as it stands. Two gates are broken on this branch. First, `npm run check-migrations` fails: the tip `0155` has no snapshot, and `schema.ts` no longer matches the newest one. Second, and more serious, the journal's `when` values run backwards: on any database already at `0137` or later, drizzle's `migrate()` would silently skip all of `0138`–`0155`, which is the reference-integrity work and the whole accounting build. The defect record (DEF-094) says this was fixed; on this branch it is worse than when it was filed.

Beyond that: the three open hardening items (30 unvalidated foreign keys, explicit tenant predicates, justified indexes) are still open; seven tables sit outside RLS with only a draft to close three of them; the restore drill and the RLS runtime record both predate half the migrations; and the model and the SQL have drifted on 56 indexes and 86 foreign keys that no gate compares.

Nothing found suggests wrong money or a cross-tenant read in the schema as written. The risk is in deploying it and in proof that is out of date.

---

## 2. Scoreboard

All "SQL" figures are the replay of 156 migrations (`node audit-2026-11-14/_work/lane03/build-model.mjs`); "live" excludes the 39 `*_ns_retired` tables.

| Measure | Value | Source |
|---|---|---|
| Migration `.sql` files / journal entries | 156 / 156, idx 0–155 contiguous, no gaps, no duplicate numbers or tags, no orphans either way | `q5-chain.cjs` |
| Snapshots | 46; tip `0155_snapshot.json` **missing**; 110 migrations have none (1–89, 91–102, 116–117, 131–135, 141, 155) | `q5-chain.cjs` |
| `npm run check-migrations` | **FAILED, exit 1** (output in §4.1) | `_work/lane03/check-migrations.out` |
| Journal entries whose `when` is not above every earlier entry | **23** (0021, 0090–0092, 0096, 0138–0155) | `q6-when.cjs` |
| Tables created by the migrations | 316 (316 `CREATE TABLE` statements; 39 renamed to `*_ns_retired` by 0064) | `build-model.mjs` |
| Tables in the Drizzle model | 277 = the 277 live SQL tables, no table on one side only | `q2-drift.cjs` |
| Tenant tables (`org_id` column, plus `organizations`) | 306 all / 267 live | `q3-rls.cjs` |
| Columns | 5,757 all / 5,090 live (Drizzle 5,088; the two extra are generated columns) | `q4-types.cjs` |
| Indexes | 586 all / 543 live; 203 unique, 142 partial, 7 with INCLUDE, all btree | `q4-types.cjs` |
| `CREATE INDEX` statements using `CONCURRENTLY` | 0 of 587 | `build-model.mjs` |
| Foreign keys | 523 all / 484 live (263 to `organizations`, 220 tenant→tenant: 108 composite, 112 single-column) | `q4-types.cjs` |
| ON DELETE on live FKs | restrict 474, cascade 6, set null 3, no action 1 | `q4-types.cjs` |
| CHECK constraints | 641 all / 608 live; 1 EXCLUDE (`staff_schedules_no_overlap`) | `q4-types.cjs` |
| UNIQUE constraints / primary keys | 29 / 315 (`invoice_summary_rollup` has no primary key) | `q4-types.cjs` |
| `NOT VALID` constraints / `VALIDATE CONSTRAINT` statements | 33 (30 FKs in 0141/0142, 3 CHECKs in 0096) / **0** | `q4-types.cjs` |
| Triggers | 371 all / 332 live (237 `bump_version`) | `q4-types.cjs` |
| Functions | 58 (8 SECURITY DEFINER, all with `search_path` set) | `q4-types.cjs` |
| Enums (`CREATE TYPE`) | 0 — enumerations are `varchar` + CHECK | `build-model.mjs` |
| Policies | 1,263 all / 1,107 live (316 permissive, 947 restrictive) | `q3-rls.cjs` |
| RLS enabled / forced | 309 / 309 of 316; enabled-not-forced: none | `q3-rls.cjs` |
| Tables with no RLS | 7 | `q3-rls.cjs` |
| `DROP TABLE` / `DROP COLUMN` / `DISABLE RLS` / `NO FORCE` | 0 / 0 / 0 / 0 (27 `DROP CONSTRAINT`, 44 `DROP POLICY`, 1 `DROP INDEX`) | `q1-meta.cjs` |
| `*_halalas` columns that are not `bigint` | 0 of 143 | `q4-types.cjs` |
| Timestamps without time zone | 2 of 1,015 (both generated, documented) | `q4-types.cjs` |
| Restore drill record | 2026-10-05, 79 migrations, 221 tables | `project-control/BACKUP_RESTORE_DRILL.json` |
| RLS runtime record | 2026-10-25, 286 tenant tables | `docs/salis/RLS_COVERAGE.json` |

---

## 3. What is done and working

All items VERIFIED statically unless marked.

**Tenancy at the database level**
- Every table with an `org_id` column (305) and `organizations` has `ENABLE` and `FORCE ROW LEVEL SECURITY`; none is enabled without force; none has zero policies (`rls-summary.txt`). Full table in `_work/lane03/rls-by-table.tsv`.
- Every tenant table except one has a permissive policy keyed on `app_org()`. The exception, `impersonation_sessions`, is platform-and-subject-only by design (`server/drizzle/0112_impersonation_and_account_expiry.sql`; waived with reasons in `server/scripts/check-rls-coverage.ts:120-128`).
- Policy shapes: 248 tables carry `p_tenant, r_branch, r_self, r_external`; 26 add `r_own`; the remaining 35 carry named variants (listed in `rls-summary.txt`). Only `audit_log`, `idempotency_keys` and `organizations` lack `r_self`/`r_external`, which is the documented plumbing exemption (`0014_customer_id_link.sql:129`, `0069_portal_scopes.sql:311`).
- The only permissive policies without tenant context are `p_read … USING (true)` on `saas_plans` and `registration_form_definitions`, both global reference tables with a platform-only write policy.
- Context functions fail closed: `app_org()` etc. return NULL when unset (`0001_rls.sql:19-33`). `withTenant` sets five transaction-local settings (`server/src/db/tenant.ts:90-99`); the API refuses to boot as superuser or BYPASSRLS (`server/src/db/client.ts:38-51`).
- `withAuthPlane` appears only under `server/src/auth/` (51 call sites in six files); the one mention in `routes/public-approval.ts:89` is a comment explaining why it is not used there. The five places that open a raw `db.transaction` outside `withTenant` (`routes/public-waiting-room.ts:143`, `public-vehicle-history.ts:75`, `public-approval.ts:152`, `integrations/messaging.ts:208`, `routes/payments.ts:787,802`) apply a tenant context inside the transaction or write only the non-RLS webhook tables; `health.ts:17` and `system-status.ts:41` run `select 1`.
- InitPlan form: three rewrite passes (0078: 836 policies, 0086: 20, 0107: 10) leave zero bare calls to the five functions the test covers.

**Types**
- Money: 143 `*_halalas` columns, all `bigint`. No `numeric`, `real` or `money` type on any money column. The 20 nullable ones are optional amounts (for example `parts.cost_halalas`, documented in `.claude/agents/salis-db-guard.md`).
- Quantities that multiply money are `numeric(12,3)` (`estimate_lines.qty`, `invoice_lines.qty`, `canned_job_lines.qty`, credit/debit/repair-case lines), per `0030`.
- Timestamps: 1,013 of 1,015 are `timestamptz`. The two exceptions are `staff_schedules.starts_at/ends_at`, stored generated columns that exist only to feed the `tsrange` exclusion constraint (`0040_staff_scheduling_reviews.sql:124-125,149`; acknowledged in `server/tests/schema-parity.test.ts:111-114`). Deliberate.
- All 270 `id` columns are `varchar(26)`; four composite-key tables and three twin/rollup tables have no `id` by design.
- No destructive DDL anywhere in the chain (no `DROP TABLE`, `DROP COLUMN`, `DISABLE ROW LEVEL SECURITY`).

**Ledger and finance — guaranteed by the database itself**
- Balanced entries: `journal_lines_balanced`, a `CONSTRAINT TRIGGER … DEFERRABLE INITIALLY DEFERRED` summing live lines per entry under a function-level `SET app.scope = 'platform'` so a branch-scoped writer cannot balance against a partial view (`0031_ledger_invariants.sql:131-184`).
- Immutability: posted `journal_entries` refuse UPDATE and DELETE; `journal_lines` of a posted entry refuse INSERT, UPDATE and DELETE; both tables refuse TRUNCATE (`0106_ledger_immutability.sql:124,127,190,193,196,220,223`).
- One posting per source document: `journal_entries_source_uniq (org_id, source, source_id) WHERE source IS NOT NULL AND deleted_at IS NULL` (`0048_journal_source_unique.sql:57`).
- One opening balance per tenant: `journal_entries_opening_balance_uniq (org_id) WHERE source = 'opening_balance' AND deleted_at IS NULL` (`0155_opening_balance_single_entry.sql:30`), now also declared in the model (`server/src/db/schema.ts:3177-3179`).
- Same-tenant references: every FK added by 0149–0154 is a composite `(org_id, x) → parent(org_id, id)` with `ON DELETE RESTRICT` (for example `account_payments_*_fk`, `0153_payments_and_matching.sql:221-241`; 25 role FKs on `company_accounting_settings`, `0149:207-221`).
- Sequences only move forward: `journal_sequences_monotonic` (`0149:314`), `document_sequences_monotonic` plus no-delete/no-truncate (`0029:136-154`).
- Payments: `account_payments.amount_halalas > 0`, state/type CHECKs (`0153:191-203`); `journal_line_partial_reconciles` amount > 0 and distinct lines (`0153:299-303`); `payments.amount_halalas > 0` (`0027:12`).
- Odoo ids: `odoo_external_ids` has two partial unique indexes (one xml id per org and model; one id per record) and CHECKs tying model to table (`0154_odoo_external_ids.sql`).
- Daily close: one per branch and day, and variance must equal counted minus expected (`0148_daily_closes.sql:22,61`).
- Append-only tables by trigger: `audit_log`, AI logs, loyalty, chat, marketing consent, retention erasures, ZATCA chained documents, fleet contract versions, tool checkouts, branded documents (15 + 12 + 6 + 6 … triggers, see `types-summary.txt`).

**Grants** (`server/scripts/migrate.ts:66-152`): the app role gets no BYPASSRLS; UPDATE/DELETE revoked on eight append-only tables; `otp_challenges` narrowed to column-level `UPDATE (attempts, verified_at)`, DELETE revoked; `invoice_summary_rollup` and `part_branch_stock` are SELECT-only.

---

## 4. What is incomplete, missing or unproven

### 4.1 Migration chain

`npm run check-migrations` in `server/` — real output:

```
check-migrations FAILED
  - the newest migration is 0155_opening_balance_single_entry but meta/0155_snapshot.json does not exist, so the next `generate` would diff against a stale state. Run `npm run db:snapshot`.
EXIT 1
```

The script stops at that check, so its fifth check (`drizzle-kit generate` is a no-op) never ran. I compared instead: the serialisation of `schema.ts` differs from `0154_snapshot.json` in exactly one object, the index `journal_entries_opening_balance_uniq` on `journal_entries` (`chain.txt`). `generate` would therefore emit a `CREATE UNIQUE INDEX` that `0155` already creates. This gate is a CI step (`.github/workflows/ci.yml:781`).

Journal `when` ordering: `drizzle-orm` 0.45.2 applies a migration only if its `when` exceeds the newest `created_at` already recorded (`server/node_modules/drizzle-orm/pg-core/dialect.js:57-62`). The highest `when` in the journal belongs to `0137_part_branch_stock` (2026-11-25T14:03:13Z). Every entry from `0138` to `0155` is dated 2026-10-24 … 2026-10-30. Simulated (`q6-when.cjs`):

```
database at tip 0136: 19 pending, 1 would run, 18 skipped
database at tip 0137: 18 pending, 0 would run, 18 skipped
database at tip 0149:  6 pending, 0 would run,  6 skipped
database at tip 0154:  1 pending, 0 would run,  1 skipped
```

A freshly built database is unaffected (everything is applied in journal order). `npm run db:migrate` reports success after skipping; `db:migrate:deploy` would fail at its post-migration verification (`server/scripts/deploy-migrate.ts:216-246`), which is the only backstop. 78 of 156 `when` values are hand-written round numbers; 61 entries (0077–0137) are dated after today, 2026-11-14.

Snapshot chain: `0090_snapshot.json` names a `prevId` (`8d8ab01e-…`) that no snapshot has, and nothing descends from it; the real chain is `0000 → 0103 → … → 0154`. `check-migrations` does not test for this.

### 4.2 The draft `server/drizzle/drafts/0156_rls_gap_tables.sql` (untracked)

- State: not in the journal, in a subdirectory, so neither `migrate()` nor `check-migrations` sees it.
- Applies RLS + FORCE to `plans`, `supplier_applications`, `system_health` with platform-only write, deny-by-default `r_self`, InitPlan form, plus `REVOKE INSERT, UPDATE, DELETE … FROM salis_app`.
- Leaves `otp_challenges`, `auth_challenges`, `webhook_events`, `message_deliveries` commented out pending a path-by-path check.
- Its own header lists what is not yet done: the InitPlan form is unchecked against `tests/rls-initplan.test.ts`; the REVOKEs must be mirrored in `scripts/migrate.ts` or the blanket grant re-adds them on the next deploy (they are not there today).
- Gaps I see: no `r_external` policy on the three tables, although every other RLS table outside the plumbing set has one; the role name `salis_app` is hard-coded while `migrate.ts` derives it from `DATABASE_URL`; `supplier_applications` and `system_health` would have no policy keyed on org, which is fine for `check-rls-coverage` only because they have no `org_id`.
- The uncommitted change to `server/src/routes/system-status.ts` already assumes the draft's policy (non-platform principals no longer read `system_health`). That change is safe without the draft; the draft is not safe without that change.

### 4.3 RLS — tables outside it

| Table | Created | In ADR-010 | Readers/writers in `server/src` | Assessment |
|---|---|---|---|---|
| `otp_challenges` | `0000_init.sql:691` | yes | `auth/otp.ts` | Deliberate; column-level grants |
| `supplier_applications` | `0000_init.sql:844` | yes | none | Deliberate; draft 0156 would close it |
| `system_health` | `0000_init.sql:878` | yes | `routes/system-status.ts` | Deliberate; draft 0156 would close it |
| `plans` | `0098_plan_catalogue.sql:29` | **no** | `billing/plans.ts`, `registration/service.ts` and others | Global price list (comment at `0098:25-27`); draft would close it |
| `webhook_events` | `0065_integrations_h5.sql:145` | **no** | `routes/payments.ts`, `routes/messaging.ts`, `gov/identity-callbacks.ts` | Undocumented |
| `message_deliveries` | `0065_integrations_h5.sql:156` | **no** | `integrations/messaging.ts`, `routes/messaging.ts` | Undocumented; holds recipient hashes and campaign ids with full CRUD for the app role |
| `auth_challenges` | `0065_integrations_h5.sql:176` | **no** | `auth/sso.ts`, `auth/webauthn.ts` | Undocumented; live authentication material with full CRUD for the app role (no narrowing like OTP's) |

`docs/31_ARCHITECTURE_DECISIONS/ADR_010_PLATFORM_TABLES_OUTSIDE_TENANT_RLS.md:9` says four tables; it still names `garage_applications`, which gained RLS in `0114_business_registration.sql`.

`npm run audit:rls-coverage` was not run: it needs a migrated database (`check-rls-coverage.ts:237-243`) and none is reachable. Coverage above is derived statically. The last runtime record is 2026-10-25 with 286 tenant tables; the chain now builds 306.

Other RLS observations: ten tables have a `branch_id` column and no `r_branch` policy (`audit_log`, `branches`, `device_tokens`, `discount_codes`, `discount_code_redemptions`, `impersonation_sessions`, `notification_preferences`, `org_decisions`, `part_branch_stock`, `user_login_devices`). Each reads as an org-level or user-level table; I did not find a written reason for `discount_codes`, `discount_code_redemptions` and `part_branch_stock` (INFERRED deliberate, NOT VERIFIED). `org_id` is nullable on `audit_log` (platform rows, indexed by `audit_platform_ts_idx … WHERE org_id IS NULL`, `0036:69`) and `garage_applications` (pre-tenant, `0114:116`); both deliberate.

### 4.4 Type and integrity rules

- **Float quantities.** `approval_lines.qty`, `diag_parts.qty`, `diag_labour.hours` are `double precision` (`0000_init.sql:46,268,252`); `0030` converted only the estimate/invoice/canned-job lines. If diagnosis parts and labour feed estimate lines, a binary float sits upstream of money (INFERRED; I did not trace the conversion). The other five float columns are telemetry and ratings.
- **Columns with no FK at all** (468 of 687 `*_id` columns; 256 are `branch_id`: of 259 live tables with that column only `org_settings`, `franchise_units` and `part_branch_stock` reference `branches`). On the document spine, neither the SQL nor the model declares a reference for: `estimates.customer_id / vehicle_id / job_card_id`, `invoices.customer_id / vehicle_id / job_card_id`, `appointments.customer_id / vehicle_id / technician_id`, `job_cards.assigned_tech_id / appointment_id`, `purchase_orders.supplier_id / requisition_id`, `credit_notes.customer_id`, `debit_notes.customer_id`, `employees.department_id`, `users.supplier_id`, `invoice_lines.canned_job_id`. `job_cards` and `vehicles` did get theirs in 0142. Full list: `_work/lane03/id-columns-without-fk.txt`. `source_id`, `subject_id`, `salis_id` are documented polymorphic references.
- **Single-column tenant→tenant FKs:** 112 on 73 tables (list in `types-summary.txt`). They let a row point at another tenant's parent. Money-bearing: `commission_lines` (5, `0095_commissions.sql:153-173`), `credit_notes.invoice_id`, `debit_notes.invoice_id`, `credit_note_lines`, `supplier_bills` (`0032`, `0038`, `0049`), `loyalty_entries` (`0044:133-139`). Twelve migrations after 0141/0142 still add them (0143: 2).
- **Unvalidated constraints:** 30 `NOT VALID` FKs (0141: 20, 0142: 10) and 3 `NOT VALID` CHECKs (`0096_fuel_logs.sql:76,81,87`); no migration validates any. They bind new writes only.
- **FKs with no covering index:** 90 of 221 non-`org_id` FK column sets (list in `types-summary.txt`), including `job_cards(org_id, customer_id)`, `job_cards(org_id, vehicle_id)`, `vehicles(org_id, customer_id)`, `payroll_lines(org_id, employee_id)` and all 25 role FKs on the single-row `company_accounting_settings` (harmless there).
- **ON DELETE that removes rows:** six CASCADEs — four registration child tables → `garage_applications` (`0114:270,315,379,499`), `user_login_devices → users` (`0111:81`), `invoice_summary_rollup → organizations` (`0129:102`). Soft delete is the norm, so these fire only on a hard delete; the registration ones would erase licences and representatives with an application. Three SET NULLs (`employees.user_id`, two on `reorder_rules`) lose only a link.
- **Uniqueness:** 50 code-like columns are in no unique index (list in `types-summary.txt`). Most are legitimately non-unique (phones, references). Worth a decision: `organizations.slug`, `dtc_codes.code`, `kb_procedures.code`, `obd_devices.code`, and `odoo_external_id` on `account_journals`, `account_taxes`, `payment_method_lines`, `account_payments` (the mapping table in 0154 covers only four other models). `journal_org_code_idx (org_id, code)` is unique without a `deleted_at` filter (`0000_init.sql:1251`).
- **Optimistic concurrency:** 22 tables have a `version` column and no `bump_version` trigger. Some are append-only by trigger. The ones that are updated and authorisation-related: `rbac_matrix`, `org_access_policy`, `user_access_grants`, `admin_ip_allowlist`; also `tenant_feature_flags`, `appointment_series`, `zatca_egs_units`.
- **Nullable where a value is expected:** `journal_entries.state` (CHECK allows NULL, `0150:82`), `chart_of_accounts.currency`, `approval_lines.kind`, `crm_tasks.type`, `diag_copies.state`.

### 4.5 Ledger — left to application code

- `journal_lines` has **no CHECK** that `debit_halalas` and `credit_halalas` are non-negative or that only one side is set (no hit for any such constraint in `server/drizzle/*.sql`). A negative pair balances. `postJournalEntry` validates through `checkJournalBalanced` (`server/src/accounting/posting.ts:149-151`); the database does not.
- `journal_entries.debit_halalas / credit_halalas` header totals are not tied to the lines (stated at `0031:128-130`).
- Draft entries are fully mutable and deletable; immutability starts at `status = 'posted'`.
- `account_payments (org_id, source, source_id)` is a plain index (`0153:219`), so "one payment per counter row" is convention. Single-writer and idempotency for payments rest on `idempotency_keys` and the route.
- `journal_line_partial_reconciles`: nothing stops the partials on a line from exceeding the line's amount, nothing ties both lines to the same account or to reconcilable accounts, and rows are updatable and deletable.
- `journal_entry_payment_state` and `journal_line_reconcile_state` are mutable twins by design (`0150`); residuals are whatever the code last wrote.
- `payments`, `receipts`, `credit_note_refunds`, `supplier_bill_payments` are ordinary mutable rows; `receipts.amount_halalas >= 0` admits zero.
- `daily_closes`: no trigger locks a closed day, and nothing stops a payment being recorded into a closed business date.
- `company_accounting_settings.fiscal_lock_date` exists (`0149:190`); no trigger enforces it.
- Stock: `part_branch_stock` is written only through SECURITY DEFINER functions (`0137`), but `inventory_movements` has no trigger, so "on hand equals the sum of movements" is an application invariant.

### 4.6 Model ↔ migration drift

The 2026-11-10 finding (opening-balance index absent from the model) is fixed in `schema.ts`. Current drift (`drift.txt`):

- **In the model, not in any migration:** index `insurance_claims_incident_idx (org_id, incident_id)` (`server/src/db/schema.ts:3652`; 0 hits in `server/drizzle/*.sql`, yet present in `0154_snapshot.json`, so `generate` never notices); FK `journal_lines.org_id → organizations` (from the `tenant` mixin, `schema.ts:93-96`; `0015_journal_lines.sql:20-37` declares none — the only tenant table without it).
- **Named differently:** `plans_code_key` in SQL (`0098:37`) versus `plans_code_unique` in the model.
- **In the migrations, not in the model:** 56 indexes, of which 20 are unique business rules — `invoices_estimate_once_idx`, `job_cards_appointment_once_idx`, `job_cards_live_bay_idx`, `org_settings_single_default_idx`, `org_settings_branch_override_idx`, `supplier_bills_org_supplier_bill_number_idx`, `tyres_set_position_idx`, three `stored_items_*_once/one_per_slot`, `loaner_agreements_one_out_idx`, two `loyalty_entries_*`, `referral_codes_org_customer_idx`, two `referrals_*`, `appointment_reminders_org_slot_idx`, `tenant_feature_flags_org_key_unique`, `garage_applications_org_key`, `workshop_tool_requests_pending_idx`, `workflow_builder_active_subject_idx`, `workflow_runs_live_subject_idx`; plus all seven 0078 list indexes and 19 `*_live_idx`. Also 86 foreign keys, 6 UNIQUE constraints, all 608 CHECKs, every policy and trigger (the model declares none; `isRLSEnabled` is false on all 277 tables).
- Why no gate sees it: `check-migrations` compares `schema.ts` with a snapshot made from `schema.ts`; `tests/schema-parity.test.ts:70-117` compares tables and columns only. A database built from the model (`drizzle-kit push`) would lack every item above.

### 4.7 Performance

- Sprint Phase 6 candidates (`q8-phase6.cjs`): of 15 columns, only `invoices.customer_id` (`invoices_customer_idx`, `0130:30`) and `audit_log.entity_id` (inside `audit_entity_idx`) are index keys. No key index on `user_sessions.family_id` (used at `server/src/auth/sessions.ts:161`), `vehicles.customer_id` (`routes/fleets.ts:492`), `job_cards.customer_id` / `vehicle_id` (`routes/customer-work.ts:104`, `routes/fleets.ts:508`), `estimates.job_card_id` (5 call sites) / `customer_id` / `vehicle_id`, `invoices.job_card_id` (5 call sites) / `vehicle_id`, `appointments.*`, `audit_log.actor_id` (`routes/payables.ts:262`).
- Twenty tenant tables, 19 of them from `0000`, have no index led by `org_id` (`services`, `crm_tasks`, `opportunities`, `support_tickets`, `campaigns`, the five `diag_*`, …).
- Generic lists: `listRows` pages with `LIMIT` and counts under a 5,000-row ceiling (`server/src/query.ts:81,168,178`); seven partial list indexes back the default sort for the busiest tables (`0078:75-93`). Other collections sort without a matching index.
- Nine indexes are a strict prefix of another on the same table (list in `types-summary.txt`), for example `user_login_devices_user_idx ⊆ user_login_devices_user_fingerprint_idx`; `customers_org_idx` / `customers_live_idx` and the parts pair overlap closely.
- Six restrictive policies call `app_supplier()` or `app_device_token()` bare, per row: `r_external` on `suppliers`, `purchase_orders`, `parts_network_members` (`0069:329`), three policies on `device_tokens` (`0071:113,122,157`). The rewrite passes and `tests/rls-initplan.test.ts:28` cover only `org|branch|user|scope|customer`.
- All 587 index statements are plain `CREATE INDEX` inside drizzle's single migration transaction; acknowledged for pre-production at `0078:36-37`.

### 4.8 Seed, backfill and operational scripts (37 files under `server/scripts`)

Classification from reading headers and grepping for guards; individual script bodies beyond `migrate.ts`, `check-migrations.mjs`, `check-rls-coverage.ts`, `snapshot-tip.ts` and parts of `deploy-migrate.ts` were not read line by line (INFERRED where noted).

| Script | Effect | Production safety |
|---|---|---|
| `migrate.ts --reset` (`db:reset`) | Drops `public` and `drizzle` schemas | Refuses when `NODE_ENV=production` (`migrate.ts:35-37`); nothing checks the host, so a production URL with another `NODE_ENV` is unprotected |
| `migrate.ts` (`db:migrate`) | Applies migrations, re-grants | Silent skip under the `when` defect (§4.1) |
| `deploy-migrate.ts` | Lock, backup, migrate, verify | Refuses same-role admin/app; verification catches a skip |
| `seed.ts` (2,510 lines) | Demo tenant data | Production refusal at `seed.ts:2463-2477` |
| `set-demo-passwords.ts`, `revoke-demo-passwords.ts` | Write password hashes | Both mention production guards; the revoke script has a dry-run mode (INFERRED from grep) |
| `uat-tenant.ts`, `scale-drill-dataset.ts`, `deploy-rehearsal.ts`, `load-test.ts` | Create tenants / bulk data | Production checks present (grep) |
| `backfill-finance-setup.ts` | Inserts missing chart, journals, settings for every live org | Insert-only and idempotent by its header; **no production guard and no dry run** — intended for production, but one-way |
| `encrypt-backfill.ts`, `reencrypt-fields.ts` | Rewrite encrypted columns | Dry-run flags present; `reencrypt-fields.ts` has no environment guard (INFERRED) |
| `expiry-sweep.ts`, `zatca-drain.ts`, `backup-scheduled.ts` | Operational jobs | Meant for production |
| `rbac-lab.ts`, `e2e-live-server.ts`, `zatca-mock.ts` | Boot ephemeral Postgres / mocks | Not for production |
| `src/db/seed.ts`, `src/db/migrate.ts` | Import `./index.js` (`seed.ts:6`, `migrate.ts:3`), a module that does not exist in `src/db/`; `migrate.ts:7` calls `createDb()` with no URL | Appear to be dead legacy files (INFERRED; not executed). `seed-demo-users.ts` and `seed-data.ts` not read |

Backup/restore drill record `project-control/BACKUP_RESTORE_DRILL.json`: ran 2026-10-05T14:25:47Z (40 days ago; file last committed 2026-10-13), passed, 221 tables, 213 forced, journal `sourceEntries 79 / repoEntries 79`. The chain is now 156 migrations and 316 tables: **77 migrations and 95 tables behind**, and it predates every finance table from 0147 on, the immutability triggers of 0106 and the composite FKs of 0141/0142.

---

## 5. Defects and risks

| ID | Sev | Finding | Evidence | Tag | Suggested fix |
|---|---|---|---|---|---|
| DB-01 | HIGH | Journal `when` values are non-monotonic for 23 entries; an incremental `migrate()` on a database at 0137 or later silently skips 0138–0155 (reference integrity and the whole accounting build) and reports success | `server/drizzle/meta/_journal.json` (0137 `when` 1795615393142 vs 0138 1792845860435 … 0155 1793373700000); `server/node_modules/drizzle-orm/pg-core/dialect.js:62`; `q6-when.cjs` | VERIFIED (static; no database to reproduce on) | Raise 0138–0155 above 0137 in order; add a monotonicity check to `check-migrations.mjs` with the four historical pairs allow-listed |
| DB-02 | HIGH | `check-migrations` fails: no `0155_snapshot.json`; `schema.ts` differs from the newest snapshot by `journal_entries_opening_balance_uniq`, so the next `generate` would emit an index that 0155 already creates | Output in §4.1; `chain.txt` | VERIFIED | `npm run db:snapshot`, commit the snapshot, re-run the gate |
| DB-03 | MEDIUM | Four tables outside RLS are in no decision record; `auth_challenges` and `message_deliveries` hold credentials-adjacent and recipient data with unrestricted CRUD for the app role | `0065_integrations_h5.sql:145,156,176`; `0098:29`; ADR-010 line 9; `migrate.ts:68-70` | VERIFIED | Finish and journal draft 0156 (add `r_external`, mirror REVOKEs in `migrate.ts`); decide group B; update ADR-010 |
| DB-04 | MEDIUM | 30 FKs and 3 CHECKs are `NOT VALID` and never validated: existing rows are unchecked | `0141`, `0142`, `0096:76-87`; 0 `VALIDATE CONSTRAINT` statements | VERIFIED | Orphan report, then `VALIDATE CONSTRAINT` in a migration |
| DB-05 | MEDIUM | 112 single-column tenant→tenant FKs, including money tables, allow a cross-tenant parent and act as an existence oracle | `types-summary.txt`; `0095:153-173`, `0032:78,132,162`, `0049:24,94,119`, `0038:58,132` | VERIFIED | Convert the money-bearing ones in the 0141 pattern; record the rest as soft links |
| DB-06 | MEDIUM | Core document references have no FK in SQL or model (`estimates`/`invoices`/`appointments` → customer, vehicle, job card; `purchase_orders.supplier_id`; credit/debit note customer) | `id-columns-without-fk.txt`; `drift.txt` shows the model declares none either | VERIFIED | Composite `NOT VALID` FKs plus validation |
| DB-07 | MEDIUM | Model/SQL drift that no gate compares: 56 indexes (20 unique rules), 86 FKs, 6 UNIQUEs only in SQL; one index and one FK only in the model; one constraint named differently | §4.6; `schema.ts:3652`; `0015_journal_lines.sql:20-37`; `schema-parity.test.ts:70-117` | VERIFIED | Add the missing migration objects; declare the unique indexes in `schema.ts`; extend the parity test to indexes and FKs |
| DB-08 | MEDIUM | Ledger lines have no sign or one-sided CHECK; payment source uniqueness, reconcile bounds, closed-day and fiscal-lock rules are application-only | §4.5 | VERIFIED | `CHECK (debit_halalas >= 0 AND credit_halalas >= 0 AND NOT (debit_halalas > 0 AND credit_halalas > 0))` after a data report; partial unique index on `account_payments` source; lock trigger for closed days |
| DB-09 | MEDIUM | Restore drill is 77 migrations behind the tip; RLS runtime record is 20 tenant tables behind | `BACKUP_RESTORE_DRILL.json` (`repoEntries: 79`); `docs/salis/RLS_COVERAGE.json` (`at` 2026-10-25, 286 tables) | VERIFIED | Re-run both against tip after DB-01/02 |
| DB-10 | MEDIUM | Hot-path columns without a key index; 90 FK column sets uncovered | §4.7; `q8-phase6.cjs` | VERIFIED (existence); planner effect NOT VERIFIED (no `EXPLAIN`) | Phase 6 of the sprint, one justified index at a time |
| DB-11 | LOW | Shared read helpers add no explicit `org_id` predicate (sprint Phase 5) | `server/src/query.ts:83-92,259-272` (no `orgId` anywhere in the file) | VERIFIED | Phase 5, conditional on non-platform scope |
| DB-12 | LOW | 22 tables with `version` and no bump trigger, four of them authorisation tables | `types-summary.txt` | VERIFIED | Add triggers or document |
| DB-13 | LOW | `app_supplier()` / `app_device_token()` evaluated per row in six policies; the InitPlan test cannot see them | `0069:329`, `0071:113,122,157`; `tests/rls-initplan.test.ts:28` | VERIFIED | Wrap; widen the test's pattern to `app_\w+` |
| DB-14 | LOW | Float quantity columns upstream of estimates | `0000_init.sql:46,252,268` | INFERRED (flow not traced) | Convert as 0030 did |
| DB-15 | LOW | Six `ON DELETE CASCADE` FKs, four of them on registration evidence | `0114:270,315,379,499`; `0111:81`; `0129:102` | VERIFIED | Confirm intended; RESTRICT for registration children |
| DB-16 | LOW | `0090_snapshot.json` has an unresolvable `prevId`; the gate does not check resolution | `chain.txt` | VERIFIED | Delete or re-parent; add the check |
| DB-17 | LOW | `db:reset` guard keys on `NODE_ENV` only; `backfill-finance-setup.ts` has no dry run | `migrate.ts:36-38`; grep in §4.8 | VERIFIED / INFERRED | Refuse non-local hosts; add `--dry-run` |
| DB-18 | LOW | Nine redundant prefix indexes; no `CONCURRENTLY` anywhere | `types-summary.txt` | VERIFIED | Drop duplicates; write the large-table index procedure |
| DB-19 | LOW | Zero-byte files with names such as `e.table`, `!a.observed).length`, `{const` keep appearing in the repository root and `server/` while agents run (dozens today; timestamps match tool calls). They look like shell redirections of `=> …` fragments, probably from a hook that passes tool text through a shell | `ls -la` of the repo root, 2026-11-14 06:30–06:42 | VERIFIED that they appear; cause INFERRED | Find the hook; delete the files (I did not touch them) |

---

## 6. Record versus code

| Record | Says | Code says |
|---|---|---|
| `project-control/DEFECTS.json` DEF-094 | "Fixed in-tree 2026-10-27 … four committed historical pairs remain" | 23 entries are out of order; 0138–0155 all sit below 0137 (§4.1) |
| Same, "impact" | Migrations "authored before 2026-11-25" are skipped | Correct, and that is every migration since 0137 |
| `audit-2026-11-10/02-database.md` | 150 migrations, tip `0149_opening_balance_single_entry`, 295 tables | That was a different tree; here the same migration is `0155`, the chain is 156, tables 316 |
| Same, R1 | Opening-balance index missing from `schema.ts` | Present at `schema.ts:3177`; the tip snapshot is now the missing piece |
| Same, §1.5 | 23 candidate unique indexes not in the model | 20 confirmed unique (plus 36 non-unique); `drivers_org_licence_idx` was dropped by `0113:84`, `reorder_rules_org_part_idx` and `shipments_org_code_idx` now live only on retired tables |
| Same, §3.1 | 116 non-composite tenant FKs, 34 `NOT VALID` | 112 on live tables; 33 `NOT VALID` (30 FKs + 3 CHECKs) |
| Same, §3.5 | 25 tables with `version` and no bump trigger | 22 by my replay; the three 0114 organisation tables on the earlier list do get a trigger from the loop at `0114:433-466` |
| `docs/18_DATABASE/DATABASE_DESIGN.md:13` | "277 tables, 5088 columns, 155 migrations" | 277 and 5,088 match the model; migrations are 156 |
| Same, lines 179–182 | `p_tenant`, `r_branch` and FORCE on "302 tables", `r_own` on 35 | `p_tenant` 301 (262 live), `r_branch` 288 (249 live), `r_own` 29, forced 309 (270 live) |
| `docs/DATABASE.md` | 14 migrations listed; "generate with `db:generate`; do not hand-edit" | 156; migrations are hand-written by rule (`AGENTS.md`) |
| `docs/DATA_MODEL.md` | 68 tables, `schema.ts` 1,443 lines, "Quantity: Integer" | 277 tables, 9,421 lines, line quantities are `numeric(12,3)` |
| `.claude/agents/salis-db-guard.md` | 68 tables, 14 migrations, money invariants in `0013` | Same staleness; the invariants file is `0027_money_and_quantity_invariants.sql` |
| `.claude/agents/salis-sprint-runner.md` | Phases 1, 2, 4 committed as `38a98a2`, `7ae4c16` on `db/yellow-findings-hardening` | Both commits exist as objects but are not ancestors of `HEAD`, and no branch of that name is listed; equivalent content is present under other numbers (`0027`, `check-migrations.mjs`) |
| ADR-010 | Four tables outside RLS, including `garage_applications` | Seven, not including `garage_applications` |
| `project-control/ENTITY_REGISTRY.json` (2026-11-12) | 277 entities | Matches |
| Briefing §2 | "156 files, tip 0155" | Matches |

---

## 7. Previously listed open items

| Item | Status | Evidence |
|---|---|---|
| **A3** — re-run the restore drill at the migration tip and record it | **Open, further behind.** Record still 2026-10-05 at 79 migrations; tip is 156 | `project-control/BACKUP_RESTORE_DRILL.json` |
| **B6** — declare the opening-balance partial index in the model, or add an index check | **Half closed.** Index declared (`schema.ts:3177-3179`). No index check was added, the tip snapshot was not regenerated, and the gate is now red for that reason | §4.1, §4.6 |
| Audit R2 (unvalidated constraints) | Open | DB-04 |
| Audit R3 (no CONCURRENTLY) | Open | DB-18 |
| Audit R4 (ADR-010 stale, 4 undocumented tables) | Open; a draft exists, uncommitted | §4.2 |
| Audit R5 (non-composite FKs) | Open; none converted since | DB-05 |
| Audit R6 (version without trigger) | Open | DB-12 |
| Audit R9 (gate blind spots) | Open | DB-07, DB-16 |
| Sprint Phase 3 — OTP least privilege | **Done.** `REVOKE UPDATE, DELETE` then `GRANT UPDATE (attempts, verified_at)` with the lifecycle reasoning; `tests/otp-privileges.test.ts` exists | `server/scripts/migrate.ts:83-114`. Test not run (NOT VERIFIED passing) |
| Sprint Phase 5 — explicit tenant predicates | **Open.** `listRows` and `findOne` take no principal and add no `org_id` condition | `server/src/query.ts:83-92,259-272` |
| Sprint Phase 6 — justified indexes | **Mostly open.** 2 of 15 candidates indexed; the seven 0078 list indexes address list paging, a different need | `q8-phase6.cjs` |

---

## 8. What remains (ordered)

1. **Fix the journal order** (DB-01) and add the monotonicity gate. S. Blocks any deploy to an existing database.
2. **Record the 0155 snapshot** and get `check-migrations` green (DB-02). S. Blocks CI.
3. **Re-run the restore drill and `audit:rls-coverage` at tip** on a real database (DB-09). S–M. Blocks RB-12 and any claim about the finance tables.
4. **Finish draft 0156**: `r_external`, `migrate.ts` REVOKEs, journal entry, snapshot; decide the four auth/webhook tables; update ADR-010 (DB-03). M.
5. **Validate the 33 `NOT VALID` constraints** after an orphan report (DB-04). M, needs production-shaped data.
6. **Close model/SQL drift and extend the parity test to indexes and FKs** (DB-07). M.
7. **Ledger backstops**: line sign CHECK, payment source uniqueness, closed-day lock (DB-08). M.
8. **Document-spine FKs and composite conversion for money tables** (DB-05, DB-06). L.
9. **Sprint Phase 5, then Phase 6** with `EXPLAIN` evidence (DB-10, DB-11). L; Phase 5 touches every list route.
10. **Small items**: bump triggers on the four authorisation tables, wrap `app_supplier()`/`app_device_token()`, drop prefix indexes, dangling snapshot, script guards (DB-12 to DB-18). S each.
11. **Regenerate or retire the stale documents** (`docs/DATABASE.md`, `docs/DATA_MODEL.md`, db-guard and sprint-runner headers, DEF-094 text). S.

---

## 9. Coverage statement

**Examined**
- All 156 migration files, mechanically (every statement classified; `unhandled.txt` is empty). Read by eye in full or large part: `0001`, `0155`, `0154`, and sections of `0014`, `0015`, `0025`, `0031`, `0040`, `0046`, `0064`, `0069`, `0078`, `0086`, `0098`, `0106`, `0107`, `0114`, `0127`, `0128`, `0149`, `0153`. The other files were parsed, not read.
- `meta/_journal.json` and the id/prevId and table count of all 46 snapshots; full content comparison of `0154_snapshot.json` against the current model.
- `server/src/db/schema.ts` through its drizzle-kit serialisation (277 tables), plus spot reads; `tenant.ts`, `client.ts`, `migrate.ts` in `src/db`.
- `server/scripts`: `migrate.ts`, `check-migrations.mjs`, `check-rls-coverage.ts`, `snapshot-tip.ts` in full; `deploy-migrate.ts:190-272`; headers and grep for the rest.
- `server/src/query.ts` (structure), call sites of raw `db.*` and `withAuthPlane` across `server/src`.
- `npm run check-migrations` (run, failed, output recorded).
- Documents: briefing, `salis-db-guard.md`, `salis-sprint-runner.md`, `AGENTS.md`, `docs/DATABASE.md`, `docs/DATA_MODEL.md`, both section READMEs, `audit-2026-11-10/02-database.md`, DEF-094, ADR-010 (first lines), `BACKUP_RESTORE_DRILL.json`, `RLS_COVERAGE.json` header.

**Not examined, and why**
- Any live database: none reachable, and connecting was out of bounds. Catalog state, actual grants, data orphans, query plans and the effect of the `when` defect on a real database are NOT VERIFIED.
- `npm run audit:rls-coverage`, `rbac-lab`, `schema-parity`, `fk-tenant-references`, `rls-initplan`, `ledger-*`, `otp-privileges` tests: need PostgreSQL; test execution belongs to other lanes.
- `drizzle-kit generate` itself: the gate stopped before it; replaced by a JSON comparison.
- Function bodies other than `journal_entry_balanced` and `journal_entry_is_immutable` (56 of 58 not read), so trigger logic for stock, ZATCA, sequences, partner sync and the invoice rollup is taken from names and comments.
- Whether each of 1,263 policy predicates is semantically right for its table: checked structurally (kind, command, org key, tenant context, InitPlan form), not row-semantically, except the samples quoted.
- ADR-009's per-FK rationale; the body of ADR-010 beyond its table list.
- `docs/13_DATA_MODELING/*` catalogues and `DATABASE_DESIGN.md` beyond the lines quoted; `RELATIONSHIP_REGISTRY.json`.
- Route-level query review beyond the helper and the grep counts: 4,361-line `registry.ts` and the route files were not read (lane 02).
- Bodies of 30 of the 37 scripts; `seed-data.ts`.
- `origin/main` and other branches' migration numbering (a collision risk at the next merge was not assessed).
- The 39 `*_ns_retired` tables beyond counting them.
