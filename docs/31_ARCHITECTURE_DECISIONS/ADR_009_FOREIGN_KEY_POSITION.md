# ADR-009 — Foreign-key position: which references the database must enforce

**Status:** NORMATIVE · **Owner:** Solution architect · **Date:** 2026-09-25

**Decision status:** ACCEPTED

Continues the series in [`docs/system/adr/`](../system/adr/) (ADR-001 … ADR-008), which is immutable by convention. The numbering carries on from there so it does not collide with the separate ADR-001 … ADR-005 in `docs/unification/`.

## Context

Most relationships in the data model have no database foreign key. The live proportion is in [`RELATIONSHIP_REGISTRY.json`](../../project-control/RELATIONSHIP_REGISTRY.json) (`enforcement: DECLARED` against `INFERRED`) and in the `relationships-without-fk` warning `docs:check` prints; this document deliberately does not repeat the number, because it moves with the schema.

What the registry does not make obvious is *which* references are enforced. Queried from a fully migrated database on 2026-09-25 (`pg_constraint`, `contype = 'f'`), the foreign keys other than the `org_id → organizations` and `branch_id → branches` scope keys are exactly these:

| Reference | Shape | Migration |
|---|---|---|
| `parts (org_id, zone_code) → warehouse_zones (org_id, code)` | composite, tenant-scoped | [0025](../../server/drizzle/0025_warehouse_zones.sql) |
| `training_enrolments (org_id, course_code) → training_courses (org_id, code)` | composite, tenant-scoped | [0026](../../server/drizzle/0026_training_lms.sql) |
| `training_enrolments (org_id, employee_id) → employees (org_id, id)` | composite, tenant-scoped | [0026](../../server/drizzle/0026_training_lms.sql) |
| `parts_network_members (supplier_id) → suppliers (id)` | single column | [0024](../../server/drizzle/0024_parts_network.sql) |
| `parts_network_quotations (request_id) → parts_network_requests (id)` | single column | [0024](../../server/drizzle/0024_parts_network.sql) |

So every money document's lines, every payment, every ledger line and every ownership link (a vehicle's customer, a portal user's customer) is held together by application code alone. An orphaned reference is possible and the database will not refuse it: a line can outlive its invoice, a payment can name an invoice that was never written, and nothing below the application stops it.

Two properties of this codebase shape the answer:

1. **Tenant isolation is FORCE row-level security** ([ADR-007](../system/adr/adr-007-multi-tenant-orgid.md), [`0001_rls.sql`](../../server/drizzle/0001_rls.sql)). Foreign-key checks run as the table owner and **ignore RLS**. A single-column key `x_id REFERENCES t(id)` therefore accepts an id that belongs to *another* tenant, and a violation on it reveals whether that id exists anywhere in the database — an existence oracle across the tenant boundary, the exact fact a cross-tenant 404 exists to hide.
2. **Nothing is hard-deleted.** Rows carry `deleted_at`; the application never issues a `DELETE` on business data. A foreign key here is not about cascades — it is about refusing a *write* that names something that is not there (or is not this tenant's), and about guarding a future purge.

## Decision

### The rule

A reference that carries **money, stock or ownership** must be enforced by a foreign key, and that key must be **composite and tenant-scoped**:

```sql
-- target: make (org_id, id) a legal foreign-key target
ALTER TABLE t ADD CONSTRAINT t_org_id_key UNIQUE (org_id, id);
-- referencing side: same-tenant by construction
ALTER TABLE child ADD CONSTRAINT child_t_fk
  FOREIGN KEY (org_id, t_id) REFERENCES t (org_id, id) ON DELETE RESTRICT;
```

This is the pattern [0026](../../server/drizzle/0026_training_lms.sql) established for training enrolments. Because `org_id` is part of the key, a row in one organization can never point at another organization's row, whatever a writer does — and the check can never confirm the existence of a foreign tenant's id, because it only ever looks inside the caller's own `org_id`. `ON DELETE RESTRICT` is the default: with soft delete it only fires on a purge, which is exactly when it should.

Writers keep their own existence checks (they return the ordinary 404/422 a client can act on). The foreign key is the backstop that holds when a writer is wrong, a migration is wrong, or a script writes below the API.

### Tier 1 — money and stock (must be enforced)

| Reference | Why |
|---|---|
| `invoice_lines.invoice_id` | an invoice's total is the sum of its lines; an orphan line is money in no document |
| `payments.invoice_id` | a payment against no invoice cannot be reconciled |
| `invoices.estimate_id` | the approved estimate is the invoice's authority to charge |
| `estimate_lines.estimate_id` | the approved total is the sum of its lines |
| `journal_lines.journal_entry_id`, `journal_lines.account_id` | a ledger line outside an entry, or against no account, unbalances the books |
| `payroll_lines.payroll_run_id`, `payroll_lines.employee_id` | a posted run's totals are frozen from its lines |
| `purchase_order_lines.purchase_order_id`, `requisition_lines.requisition_id` | committed spend |
| `loan_repayments.loan_contract_id`, `insurance_claims.policy_id` | a repayment or a claim with no contract behind it |
| `inventory_movements.part_id` | stock on hand is the sum of movements |
| `declined_jobs.estimate_id` | the declined value is taken from the estimate line |
| `parts_network_orders.quotation_id`, `parts_network_orders.request_id` | an order's price comes from the accepted quotation |
| `bank_statements.matched_receipt_id` | reconciliation |
| `canned_job_lines.canned_job_id` | a template's lines price every job opened from it |

### Tier 2 — ownership and scope (must be enforced)

These decide who may see or act on a row, so a dangling or foreign value is an authorization defect, not a data-quality one.

| Reference | Why |
|---|---|
| `users.customer_id` | the identity the `r_self` customer policy narrows on |
| `user_sessions.user_id`, `technicians.user_id` | a session or a technician for no user |
| `vehicles.customer_id`, `customers.fleet_id` | what a customer, or a fleet, owns |
| `job_cards.customer_id`, `job_cards.vehicle_id` | whose car is on the ramp |
| `timesheets.employee_id`, `leave_requests.employee_id`, `leave_requests.approver_id` | whose hours and leave; who decided it (segregation of duties) |

### Convention-only, deliberately

| Reference | Why it stays without a foreign key |
|---|---|
| a column named literally `branch_id` (`org_settings`, `part_branch_stock`) | a scope attribute, already enforced by the restrictive branch policy; a composite key would need `(org_id, branch_id)` on every table for no additional guarantee. **Narrowed by follow-up 7 (2026-12-24):** this once read "every `*.branch_id`", which also covered `inventory_movements.stock_branch_id` — a reference to a *particular* branch row rather than the row's own scope. `0190` converted that one, so the exemption now names only the two literal columns. |
| `audit_log.*`, `idempotency_keys.*` | append-only history must outlive what it describes, and `audit_log.entity_id` is polymorphic (it names a row in whichever table `entity` says) |
| `journal_entries.source_id` | polymorphic: the invoice, payment or receipt that caused the posting |
| soft cross-context links — `leads.converted_opportunity_id`, `job_cards.appointment_id` | a navigational link between contexts, not an ownership or money link; `job_cards.appointment_id` is already guarded by the partial unique index `job_cards_appointment_once_idx` |
| optional display snapshots on documents (a denormalised `customer_name`, `vehicle_label`, `member_name`) | the stored text is authoritative for the document; it is what was printed, whatever the directory says now |

## Consequences

- A write that names a missing or foreign-tenant row fails at the database even when the writer's own check is wrong. The failure is a constraint error, so the writer's check must stay in front of it to keep the client-facing 404/422.
- Adding a composite key needs `UNIQUE (org_id, id)` on each target. `id` is already the primary key, so this adds an index and no new uniqueness.
- Existing data may contain orphans (seed data and older writers were never checked). Constraints must be added `NOT VALID` first and validated only after an orphan report is clean, or the migration fails in production.
- The single-column keys from [0024](../../server/drizzle/0024_parts_network.sql) are the weaker pattern: they accept a foreign tenant's id and can confirm its existence. They are listed for conversion below.

## Follow-up

1. **Per-domain migrations** (money, stock, ownership), each adding its constraints `NOT VALID` together with an orphan-report query, then `VALIDATE CONSTRAINT` once the report is empty. Migration numbers are reserved by the integrator so parallel work stays ordered. — **Done (2026-10-25, MVP-09):** [`0141_money_stock_reference_integrity.sql`](../../server/drizzle/0141_money_stock_reference_integrity.sql) (Tier 1, including the 0024 conversions below) and [`0142_ownership_reference_integrity.sql`](../../server/drizzle/0142_ownership_reference_integrity.sql) (Tier 2). Every constraint is added `NOT VALID`; new writes are refused from the moment the migration applies. The orphan report and the `VALIDATE CONSTRAINT` pass are the operator's follow-up on a database that predates the keys — the procedure, and proof that it runs clean over seed data, is in `server/tests/fk-tenant-references.test.ts`. On `main` the same two migrations are recorded as [`0141_money_stock_reference_integrity.sql`](../../server/drizzle/0141_money_stock_reference_integrity.sql) and [`0142_ownership_reference_integrity.sql`](../../server/drizzle/0142_ownership_reference_integrity.sql); the two lines of history number them differently and both are kept here as recorded.
2. **Convert the 0024 single-column keys** (`parts_network_members.supplier_id`, `parts_network_quotations.request_id`) to composite `(org_id, …)` keys. — **Done (2026-10-25, MVP-09):** both are dropped and re-added composite in 0137. The member→supplier key's `ON DELETE SET NULL` could not survive the conversion — a composite SET NULL would null `org_id` too — so it is `RESTRICT` like every key here; with soft delete it fires only on a purge.
3. **Fix the relationship extractor** (`tools/docs/lib/`) to read foreign keys declared in the SQL migrations as well as in `schema.ts`. Today a key added only in SQL is reported as `INFERRED` or missed entirely — `parts (org_id, zone_code)`, `parts_network_quotations.request_id` and both `training_enrolments` keys are real constraints the registry does not show as declared — so the registry under-states enforcement. — **Partly done (2026-10-25, MVP-09):** the extractor now reads composite `foreignKey({ name, columns, foreignColumns })` declarations from `schema.ts`, so every key this ADR mandated (and the credit-note keys from 0051) reports as `DECLARED` with its shape. Keys that live only in a hand-written SQL migration (0025/0026) are still under-stated; reading `pg_constraint` or the migration SQL remains open.

4. **Stop the weak shape returning.** The Tier 1/Tier 2 list above is enforced exactly, but
   it is a list, and nothing stopped the schema growing new single-column keys beside it.
   Re-reading `pg_constraint` on 2026-12-22, against a database migrated through
   [`0186`](../../server/drizzle/0186_job_card_stage_clock.sql), the schema holds **110**
   single-column keys against a tenant-scoped target with no composite key covering the
   column. None is in the inventory above;
   they are references this ADR's enumerated list never reached. Drizzle's
   `.references(() => t.id)` emits that shape by default, which is how
   [`0143_job_line_progress.sql`](../../server/drizzle/0143_job_line_progress.sql) added two
   more *after* `0141`/`0142` had just converted the enumerated list, and how
   [`0137`](../../server/drizzle/0137_part_branch_stock.sql) added `part_branch_stock.part_id`
   in the same migration that converted the `0024` keys. — **Guarded (2026-12-22):**
   `SINGLE_COLUMN_TENANT_KEYS` in `server/tests/fk-tenant-references.test.ts` records all 110
   and fails on any name that is not on the list, so a new one is a build failure rather than
   a discovery years later. It is a ratchet in the sense `AGENTS.md` means: it may fall, never
   rise — a converted key must be deleted from the list, which the same test enforces, so the
   record cannot flatter the schema. Converting the 110 is **not** done: each needs
   `UNIQUE (org_id, id)` on its target and the `NOT VALID` / orphan-report / `VALIDATE` pass
   above, which on money tables is the owner's decision.

   *(An earlier draft of this item split the 110 as "27 of them on money or stock, 43 on
   ownership". Those were a reading-by-eye, and the money/stock figure does not survive a
   written-down test — follow-up 5 states the criterion it used and counts 29. The split is
   dropped here rather than restated, because the number that matters is whichever a stated
   criterion yields.)*

   The same re-reading sharpens the Consequences section's claim. With the single-column key a
   cross-tenant write is not merely *detectable* — it is **accepted**: a `commission_lines` row
   in one organization takes another organization's `invoice_id` outright, while the composite
   `invoice_lines_invoice_fk` refuses the identical write, in the same database under the same
   policies and the same tenant context. RLS then hides the target from every reader in the
   writing tenant, so the money link dangles instead of being refused. The existence oracle is
   the narrower half of the problem.

5. **Convert the money and stock keys.** — **Done (2026-12-22):**
   [`0188_tier1_composite_reference_integrity.sql`](../../server/drizzle/0188_tier1_composite_reference_integrity.sql)
   converts **29** of the 110, leaving **81**. Each is dropped as a single-column key and
   re-added as `FOREIGN KEY (org_id, x_id) REFERENCES t (org_id, id) ON DELETE RESTRICT`,
   `NOT VALID`, with the orphan report and the operator's `VALIDATE` pass in the migration's
   header exactly as `0141` set out. All 29 were already `ON DELETE RESTRICT`, so no delete
   behaviour changed; only the tenant column entered the key. Eleven target tables gained
   `UNIQUE (org_id, id)`; `debit_notes` did not, because `0051` had already left it a unique
   index on those columns, which Postgres accepts as a foreign-key target.

   **The criterion**, stated so the boundary is reproducible rather than a matter of eye: a
   reference is in this batch when the referenced row *supplies or receives the amount or the
   quantity* — the money owed, paid, credited, claimed or earned, or the stock replenished.
   That is the ADR's own Tier 1 reasoning ("an invoice's total is the sum of its lines", "stock
   on hand is the sum of movements") applied to the references its enumerated list never
   reached. It is narrower than "the table has a money column", which catches 44 of the 110 and
   would sweep in ownership references such as `fuel_logs.vehicle_id` and
   `stored_items.vehicle_id` that merely sit on a table carrying a fee. Excluded for that
   reason, and left to a later batch: config and navigational references in the money domain
   (`commission_rules.canned_job_id`, `reorder_rules.preferred_supplier_id`,
   `workflow_runs.workflow_id`) and ownership references on money-bearing tables
   (`contracts.customer_id`, `stored_items.*`). Also excluded, as ADR-exempt:
   `inventory_movements.stock_branch_id`, a branch scope key under another name.

   **Verified, not assumed.** Before `0188`, as the non-owner role `salis_app` with
   `app.org_id` set to organization A, inserting a `commission_lines` row naming organization
   B's invoice was **accepted** (`INSERT 0 1`). After `0188` the identical insert is **refused**
   — and refused with the message a nonexistent id gets, byte for byte, so the existence oracle
   closes with the write. The guard's baseline fell from 110 to exactly 81, the 29 that left
   the set are exactly the 29 this migration names, and no reference entered it.

   The 29 are now asserted by shape in `EXPECTED_FKS` rather than merely recorded in
   `SINGLE_COLUMN_TENANT_KEYS`, and the test that runs the operator's `VALIDATE` pass over
   seeded data covers them, so the procedure the migration leaves to the operator is proven to
   run clean. 28 of the 29 are also declared in `schema.ts`; `loyalty_entries.invoice_id` is
   enforced in SQL alone, because `invoices` lives in `schema/invoicing.ts`, which imports
   `schema/estimates-approvals.ts`, which needs `discountCodes` from `schema/marketing.ts` —
   importing `invoicing` into `marketing` would close that cycle, and Drizzle evaluates a
   table's config eagerly, so the cycle is a load-time `ReferenceError` rather than a lint. The
   constraint exists either way; only `schema.ts`'s description of it is short, which is
   follow-up 3's open gap in miniature.

6. **Convert the ownership and scope keys.** — **Done (2026-12-23):**
   [`0189_tier2_ownership_reference_integrity.sql`](../../server/drizzle/0189_tier2_ownership_reference_integrity.sql)
   converts **42** more, leaving **39** of the original 110. Same shape as `0188`:
   single-column key dropped, composite `(org_id, x_id)` re-added `ON DELETE RESTRICT`,
   `NOT VALID`, with the orphan report and the operator's `VALIDATE` pass in the migration
   header. All 42 were already `ON DELETE RESTRICT`, so again no delete behaviour changed.

   **The criterion** is this ADR's own Tier 2 test, applied to the references its enumerated
   list never reached: the referenced row *decides who may see or act on the row*, so a
   foreign value is an authorization defect. In practice that means the row names the party
   (a customer, a fleet, a supplier as counterparty), the person (a user, an employee) or the
   asset whose custody the row hangs off — a vehicle, or a job card, which this ADR glosses as
   "whose car is on the ramp". **41** references meet it.

   The 42nd is not a Tier 2 reference but a correction to `0188`:
   `part_branch_stock.part_id`. That table is `(org_id, part_id, branch_id, on_hand)` — it
   *is* the per-branch stock row, so follow-up 5's criterion covered it. `0188` converted
   `reorder_rules.part_id`, a rule *about* stock, and left the row that *holds* the stock.
   That was an error in applying the criterion, not a judgement about the reference, so it is
   corrected here and recorded rather than quietly folded in.

   **No new unique targets were needed.** All eight targets (`customers`, `vehicles`,
   `job_cards`, `users`, `employees`, `fleets`, `suppliers`, `parts`) already carried a unique
   on `(org_id, id)` from `0141`/`0142` — `job_cards` as a plain unique index rather than a
   constraint, which Postgres accepts. Each was checked to be a *full, plain-column* index: a
   partial unique index would not be a legal foreign-key target.

   **Verified, not assumed**, and on this tier the consequence is disclosure rather than a
   dangling total. Before `0189`, as the non-owner role `salis_app` under organization A's
   tenant context, this was **accepted** — `INSERT 0 1`:

   ```sql
   insert into vehicle_history_shares (id, org_id, vehicle_id, token_hash, expires_at)
     values ('SH1', 'A', '<a vehicle belonging to organization B>', 'hash', now() + interval '7 days');
   ```

   A share token is a public link. That row hands organization B's vehicle history to whoever
   holds organization A's link. The same insert naming an id that exists nowhere was refused in
   the same breath — so the old key caught the typo and allowed the leak. After `0189` both are
   refused, with the same message. The guard's baseline fell from 81 to exactly 39, the 42 that
   left are exactly the 42 the migration names, and nothing entered the set. All 42 are also
   declared in `schema.ts`; unlike `0188`'s `loyalty_entries.invoice_id`, no import cycle forced
   one to stay SQL-only, which was confirmed by loading all 33 schema modules as entry points.

   **The 39 that remain** are three families, recorded with their reasons in the test and the
   migration header: structural containment inside one aggregate
   (`chat_messages.thread_id`, `workflow_run_steps.run_id`, the four
   `organization_*.application_id`); configuration, catalogue and resource references
   (`vehicle_checklists.template_id`, `job_cards.bay_id`, `stored_items.slot_id`,
   `loaner_agreements.loaner_id`); and `inventory_movements.stock_branch_id`, which this ADR
   exempts outright as a branch scope key under another name. None answers the Tier 2
   question, which is why they are a separate decision rather than an oversight.

   **Two faults in the schema's own account of itself** surfaced while checking this batch,
   both fixed here because `0189` would otherwise have widened them:

   * *The tenant column was published as a reference to a composite key's target.* The
     relationship reader matched a composite `(org_id, <col>)` key by membership, so when the
     column under consideration *was* `org_id`, every such key on the table matched and the
     first one won. `commission_lines.org_id` was published as a reference to
     `commission_rules`, and `vehicles.org_id` to `customers`, instead of to `organizations` —
     a claim that reads as plausible, because those tables really do reference those tables,
     just not from `org_id`. The more composite keys a table gained, the more confidently
     wrong the entry became, which is why `0141`, `0142` and `0188` each made it worse.
     Matching the key's second column fixes **70** catalogue entries, 35 of which were already
     wrong on `main`. A test in `tools/docs/tests/fk-enforcement.test.mjs` now holds `org_id`
     to `organizations`, and fails against the old reader.
   * *Twelve columns declared both keys.* Of the 42, twelve carried a single-column
     `.references()` in `schema.ts` as well — so the schema asserted a key the database no
     longer had. Three more were left behind by `0188` itself
     (`reorder_rules.part_id`, `repair_case_decisions.case_id`, `repair_case_lines.case_id`);
     those are corrected here too. `npm run check-migrations` does not catch this, because
     `generate` compares the schema against a snapshot derived from that same schema, never
     against a database.

   **Still open, and not this batch's to fix:** the snapshot claims **33** single-column keys
   that no migration ever created, so the database has never had them. They pre-date the
   ADR's own work and belong to no conversion here; `0188` and `0189` now leave none of their
   own behind. Reconciling the rest needs a check that compares the schema against a migrated
   database rather than against its own snapshot, which is a separate piece of work.

7. **Convert what remained.** — **Done (2026-12-24):**
   [`0190`](../../server/drizzle/0190_tier3_remaining_reference_integrity.sql) converted the
   **39** references follow-up 6 deferred, so every reference from a tenant-scoped table to a
   tenant-scoped target is now a composite key carrying `org_id`. The drift guard's baseline is
   **0**, down from 110 before `0188`, and `SINGLE_COLUMN_TENANT_KEYS` is now an empty list kept
   as a two-way check, so a new single-column key fails rather than quietly restoring what the
   three migrations removed.

   These 39 were the three families follow-up 6 named: 30 of structural containment, 8 of
   configuration, catalogue and resource, and the one branch key. None of them discloses another
   organization's data the way `vehicle_history_shares.vehicle_id` did, which is why they waited
   — but each still *accepted* another organization's id, which the probe shows directly. With
   `0190` applied, a `vehicle_maintenance_schedules` row in one organization naming another
   organization's `maintenance_templates` row is refused, and refused with the message a
   nonexistent id gets; with the composite dropped and the single-column key put back, the same
   row is written. Verified on a database migrated from `0000`, rolled back after.

   **The branch exemption is narrower than it was.** This ADR exempted every `*.branch_id`, and
   `inventory_movements.stock_branch_id` rode on that wording. It is not the row's own scope
   attribute — it names a *particular* branch row, which is the thing a composite key protects —
   so `0190` converted it and the exemption table above is amended to name only the two literal
   `branch_id` columns (`org_settings`, `part_branch_stock`). Those stay exempt on the original
   reasoning, and the guard skips them by name.

   **Three things this batch had to get right, none of them visible in the key count:**

   * *Twenty-one targets had no composite key to point at.* Unlike `0189`, which needed no new
     unique targets, 21 of the 31 targets here lacked `UNIQUE (org_id, id)`. Each has `id` as its
     sole primary key, so the pair is unique already and the new index cannot fail on existing
     rows; it is a second index on a guarantee that was always there, which is what makes it a
     legal foreign-key target. They follow this repository's `<table>_org_id_key` convention.
   * *Two keys are `ON DELETE SET NULL`, and the obvious composite form breaks them.* A composite
     `SET NULL` nulls **every** column of the key, `org_id` included, and `reorder_rules.org_id`
     is `NOT NULL` — so the plain form turns deleting a supplier into
     `null value in column "org_id" violates not-null constraint`. Verified both ways on this
     Postgres 16. `reorder_rules.last_requisition_id` and `.preferred_supplier_id` therefore use
     the column-list form, `ON DELETE SET NULL ("<column>")`, which nulls only the reference.
     Drizzle's `onDelete` takes a bare action and cannot express a column list, so these two are
     the batch's only SQL-only keys — declaring them in `schema.ts` would record a shape the
     database does not have and would reintroduce the fault if anyone regenerated from it. The
     other 37 are declared, and all 33 schema modules still load as entry points.
   * *`garage_applications.org_id` is nullable by design* — "Null for a pre-workspace intake
     row". Its four children have `org_id` and `application_id` both `NOT NULL`, so their
     composite key requires the application to carry the same non-null `org_id`. The write path
     satisfies this: the application and all four child sets are inserted in one transaction with
     the same `principal.orgId`, and nothing else writes those tables. A pre-workspace
     application has no children pointing at it.

   **Still open after this batch:** the snapshot's phantom claims, now **28** (the five that
   overlapped this batch's columns are corrected here). The remaining 28 cluster in credit notes,
   debit notes, insurance and supplier bills — keys the schema declares that no migration ever
   created. They still need the schema-versus-database check follow-up 6 described, which
   `check-migrations` cannot provide.

8. **Reconcile the schema's claims with the database.** — **Done (2026-12-24):**
   [`0191`](../../server/drizzle/0191_undeclared_reference_integrity.sql) closes the gap the
   drift guard could never see. That guard counts single-column keys the database **has**, so a
   reference the schema claims and the database **lacks** is invisible to it — a baseline of 0
   says nothing about a key that was never created.

   Checked one by one against a database migrated from `0000`, the 28 turned out to be three
   different things, and the headline count in follow-ups 6 and 7 — "keys the schema declares
   that no migration ever created" — was too coarse. Only one of them was a hole:

   * **14 existed under another name.** They were written as an inline
     `org_id: varchar(...).references(() => organizations.id)`, whose DDL Postgres named by its
     own default, `<table>_org_id_fkey`, while `drizzle-kit` recorded the name it would have
     given, `<table>_org_id_organizations_id_fk`. Same column, same target, same
     `ON DELETE RESTRICT` — only the name differed, so there was never an integrity gap here.
     `0191` renames them, which changes no behaviour and lets the new guard run without an
     exception list.
   * **13 were already enforced by the composite key beside them.** `0137`–`0190` had given
     these tables proper tenant-scoped keys (`credit_note_lines_credit_note_fk` and so on), and
     `schema.ts` additionally carried a redundant single-column `.references()` for the same
     column — the same "declared both keys" fault follow-up 6 fixed for twelve columns of its
     own batch. These thirteen sit in tables no tier touched, so nothing had corrected them. The
     stale declarations come out of `schema.ts` here; no DDL, because the database was already
     right and a single-column key here is the shape the three tiers existed to remove.
   * **1 was genuinely missing.** `journal_lines` carried composite keys to `journal_entries`,
     `chart_of_accounts` and `account_taxes`, but had no `org_id` → `organizations` key at all,
     where 317 other tables do — a posting line could name an organization that does not exist.
     `0191` creates it.

   **The check both earlier follow-ups asked for now exists.** A test in
   `fk-tenant-references.test.ts` reads the tip snapshot and asserts that every foreign key it
   declares is present in the database a migration run actually produces. Only that direction is
   asserted: a key the database has and the snapshot does not name is normal, because `0188`–
   `0191` give their constraints this ADR's own names. The fault guarded is the other way round —
   the schema promising a reference that nothing enforces. Verified by negative control: pointed
   at the pre-`0191` snapshot it fails and names exactly the 13 stale declarations.

   **Phantom claims are now 0**, down from 33 before `0189`. With the drift baseline also at 0,
   both directions of ADR-009's position are enforced: no tenant-scoped reference carries a
   single-column key, and no reference is claimed that the database does not have.

   `journal_lines.org_id` is `NOT VALID` like the rest, and it is the likeliest of the four
   migrations to surface a row in the operator's `VALIDATE CONSTRAINT` pass, because that table
   has never had the key. The migration header carries the orphan query.

## Evidence

- [`RELATIONSHIP_REGISTRY.json`](../../project-control/RELATIONSHIP_REGISTRY.json) — the per-reference enforcement column; `docs:check` warning `relationships-without-fk`.
- [`0026_training_lms.sql`](../../server/drizzle/0026_training_lms.sql) — the composite, tenant-scoped pattern and its reasoning.
- [`0024_parts_network.sql`](../../server/drizzle/0024_parts_network.sql) — the single-column keys to convert.
- [`0001_rls.sql`](../../server/drizzle/0001_rls.sql) and [ADR-007](../system/adr/adr-007-multi-tenant-orgid.md) — tenant isolation by FORCE RLS.
- The foreign-key inventory above was read from `pg_constraint` in a database migrated by the server test harness on 2026-09-25. It is a point-in-time reading; re-run the query before relying on it.
