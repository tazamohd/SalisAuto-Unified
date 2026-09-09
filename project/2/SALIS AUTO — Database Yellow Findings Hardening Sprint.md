# SALIS AUTO — Database Yellow Findings Hardening Sprint

You are working inside the SALIS AUTO repository.

Your task is to resolve the remaining database audit findings that are currently classified as needing attention.

Do NOT redesign the database.

Do NOT perform unrelated refactoring.

Do NOT weaken existing RLS, security controls, validation, tests, or tenant isolation.

The existing database architecture is largely sound.

Current verified baseline:

- PostgreSQL 16
- Drizzle ORM / Drizzle Kit
- 68 tables
- 13 migrations through `0012_snapshot_realign`
- schema and migration state currently synchronized
- RLS enabled and forced on 64/68 tables
- tenant isolation verified
- money represented as bigint halalas
- timestamps represented using timestamptz
- server test suite previously verified at 2473/2473
- builds and typechecks previously green

Focus ONLY on the following remaining findings.

---

# OBJECTIVE 1 — Fix financial and quantity data integrity

## Known issue

`parts.cost_halalas` is currently nullable.

It is the only known nullable money column in the 68-table schema.

This can cause incorrect aggregation because SQL `SUM()` and `AVG()` ignore NULL values.

Example risk:

100 inventory parts exist.

10 have `cost_halalas = NULL`.

Inventory valuation may silently calculate only 90 records.

## Required work

Inspect:

- `src/db/schema.ts`
- all Drizzle migrations
- application usages of `parts.cost_halalas`
- seed data
- fixtures
- tests
- imports/writers involving parts

Determine whether existing NULL values are possible and what they mean.

Do not automatically convert NULL to zero until you confirm the business semantics.

Determine whether:

NULL = unknown cost

or

NULL was accidental and cost should default to zero.

If zero and unknown are semantically different, preserve that distinction properly instead of hiding unknown cost as zero.

Once the correct business rule is understood, implement the safest schema fix.

Expected direction if NULL is accidental:

- default `0`
- NOT NULL
- appropriate non-negative constraint

Example concept:

`cost_halalas bigint NOT NULL DEFAULT 0 CHECK (cost_halalas >= 0)`

Do not copy this blindly if the current application semantics require something different.

---

# OBJECTIVE 2 — Add missing database invariants

Audit relevant financial and quantity columns.

Look especially for:

- `*_halalas`
- `price_*`
- `cost_*`
- `amount_*`
- `qty`
- `quantity`
- discounts
- percentages
- counts
- semantic status fields

Classify every candidate before changing it.

Use categories such as:

A. Must be >= 0

B. Must be > 0

C. Signed values are valid

D. NULL has legitimate meaning

E. Application validation is sufficient and database constraint would be inappropriate

Do NOT blindly add:

`CHECK (value >= 0)`

to every money field.

Accounting or ledger fields may legitimately use signed values.

Examples that will probably require protection:

- part prices
- part costs
- estimate line quantities
- invoice line quantities

But inspect the business logic before modifying anything.

Create database-level CHECK constraints where they represent true invariant business rules.

Add or update tests proving invalid records are rejected.

---

# OBJECTIVE 3 — Tighten otp_challenges privileges

Known issue:

`salis_app` receives broad CRUD privileges through the generic grant logic and this includes `otp_challenges`.

The audit suggested:

`REVOKE UPDATE, DELETE ON otp_challenges FROM salis_app;`

Do NOT apply this blindly.

First trace the complete OTP lifecycle.

Find:

- OTP creation
- OTP hashing
- OTP lookup
- OTP verification
- expiry handling
- attempt tracking
- OTP consumption
- deletion/cleanup
- authentication routes
- background cleanup if any

Determine exactly which SQL privileges the runtime role really needs.

Then apply least privilege.

Goal:

`salis_app` receives only the minimum permissions necessary for OTP operation.

Prefer explicit grants/revokes for sensitive authentication tables rather than relying purely on:

`GRANT ... ON ALL TABLES`

After changing permissions, test:

- OTP creation
- successful verification
- failed verification
- expiration
- replay prevention
- consumed OTP behavior
- cleanup behavior

Add permission/security tests where appropriate.

Do not weaken OTP protections to make tests pass.

---

# OBJECTIVE 4 — Remove orphan migration

Known file:

`0000_lonely_black_widow.sql`

It has no Drizzle journal entry and is not part of the real migration chain.

It is an old prototype and should not live in the active migration directory.

Verify that nothing references or depends on it.

Then remove it from the active migration directory.

Do not modify legitimate migration history unless necessary.

---

# OBJECTIVE 5 — Protect migration/snapshot integrity

The project previously had a serious Drizzle snapshot mismatch.

The chain has now been repaired through:

- `drizzle/meta/0012_snapshot.json`
- `drizzle/0012_snapshot_realign.sql`

The current expected state is 68 tables and:

`drizzle-kit generate`

should report:

`No schema changes, nothing to migrate`

Protect this state from regression.

Add an automated migration-integrity check suitable for CI.

The check should detect situations where:

- schema.ts changes without corresponding migration state
- snapshot state is stale
- drizzle generate unexpectedly produces migration output
- generated files create working-tree changes when none are expected

Use the repository's existing package manager and scripts.

Do not invent another build system.

If practical, add tests/scripts covering:

A. clean migration chain from empty PostgreSQL database

B. upgrade from previous migration state to latest

C. schema-generation consistency

D. migration journal/snapshot consistency

Keep implementation maintainable and reasonably fast for CI.

---

# OBJECTIVE 6 — Fix tenant query predicates before adding indexes

The audit found approximately 30 unindexed foreign keys.

However:

DO NOT START BY ADDING ALL 30 INDEXES.

The current RLS structure can prevent PostgreSQL from using tenant filtering as efficiently as expected because policies contain logic similar to:

`app_scope() = 'platform' OR ...`

First inspect common data-access helpers including anything equivalent to:

- `listRows`
- `findOne`
- generic collection readers
- repository helpers
- tenant-aware list endpoints

Find queries that rely only on RLS to restrict organization data.

For normal tenant requests, explicitly include:

`org_id = principal.orgId`

or the correct equivalent in the application query.

RLS MUST REMAIN ENABLED.

The application predicate is for:

- planner optimization
- clarity
- reduced scanned rows

RLS remains the security boundary.

Never replace RLS with application predicates.

Make sure platform-scoped operations continue to work correctly.

Add tests proving:

tenant users can only access their organization

platform users retain intended access

missing tenant context still fails closed

---

# OBJECTIVE 7 — Add high-value indexes

Only after tenant predicates are correct, inspect query patterns and add the indexes that materially improve common operations.

Prioritize the workshop/finance operational spine:

Customer
→ Vehicle
→ Job Card
→ Estimate
→ Invoice

High-priority candidates from the audit include:

- `user_sessions.family_id`
- `audit_log.entity_id`
- `audit_log.actor_id`
- `vehicles.customer_id`
- `job_cards.customer_id`
- `job_cards.vehicle_id`
- `estimates.customer_id`
- `estimates.vehicle_id`
- `estimates.job_card_id`
- `invoices.customer_id`
- `invoices.vehicle_id`
- `invoices.job_card_id`
- `appointments.technician_id`
- `appointments.customer_id`
- `appointments.vehicle_id`

Also review the remaining unindexed foreign keys, but do NOT mass-index them automatically.

For each new index, identify the query/use-case that justifies it.

Consider whether an index should be:

- single-column
- composite
- tenant-prefixed such as `(org_id, customer_id)`
- unique
- partial

Do not assume single-column FK indexes are always optimal.

Use the actual queries.

Where practical, use:

`EXPLAIN (ANALYZE, BUFFERS)`

against representative queries.

Confirm PostgreSQL actually uses the intended indexes.

Avoid unnecessary indexes on very small or rarely queried tables.

---

# EXECUTION ORDER

Perform the work in this order.

## PHASE 1 — Baseline

Before changing anything:

1. inspect repository state
2. inspect package manager
3. inspect schema
4. inspect migrations
5. inspect migration journal
6. inspect DB roles/grants
7. inspect RLS
8. inspect query helpers
9. inspect OTP flow
10. inspect current tests

Run existing:

- typecheck
- tests
- build
- migration checks

Record baseline.

Do not fix unrelated existing failures unless they block this work.

---

## PHASE 2 — Data integrity

Resolve:

- `parts.cost_halalas`
- money range constraints
- quantity constraints
- any closely related invariant discovered during inspection

Generate the appropriate Drizzle migration.

Test existing and invalid cases.

---

## PHASE 3 — OTP security

Apply least-privilege permissions to `otp_challenges`.

Test the complete OTP lifecycle.

---

## PHASE 4 — Migration hygiene

Remove the orphan prototype migration.

Add migration/snapshot integrity protection.

Verify clean generation.

---

## PHASE 5 — Query predicates

Add explicit tenant predicates to relevant application queries.

Do NOT remove or weaken RLS.

Verify tenant, platform, and missing-context behavior.

---

## PHASE 6 — Performance indexes

Add justified indexes starting with the highest-use relationships.

Validate plans where practical.

---

## PHASE 7 — Full verification

Run:

- typecheck
- server tests
- application tests
- build
- migration generation
- fresh migration
- upgrade migration
- permission tests
- RLS tests
- OTP tests

The intended end state is zero regressions.

---

# SAFETY RULES

Do NOT:

- disable RLS
- weaken FORCE ROW LEVEL SECURITY
- convert runtime roles into superusers
- grant BYPASSRLS
- broadly expand DB privileges
- weaken tests simply to obtain green results
- delete legitimate migration history
- regenerate migration history from scratch
- change money away from bigint halalas
- change timestamps away from timestamptz
- mass-index every foreign key
- make unrelated architecture changes
- silently change API behavior
- silently change business semantics

If an audit recommendation conflicts with the actual code's required behavior, preserve correct behavior and document why the implementation differs.

---

# REQUIRED VERIFICATION

The work is complete only when all applicable conditions are true:

[ ] `parts.cost_halalas` has intentional, documented semantics

[ ] unintended nullable money values are removed

[ ] important monetary invariants are enforced

[ ] quantity invariants are enforced

[ ] legitimate signed accounting values remain valid

[ ] OTP privileges follow least privilege

[ ] OTP flows still work

[ ] orphan migration removed

[ ] Drizzle snapshot chain remains synchronized

[ ] `drizzle-kit generate` produces no unexpected schema changes after migration

[ ] CI can detect future schema/snapshot drift

[ ] tenant queries contain explicit organization predicates where appropriate

[ ] RLS remains enabled and forced

[ ] fail-closed tenant behavior remains intact

[ ] platform-scoped behavior remains intact

[ ] high-value FK indexes are added

[ ] each index has a justified query/use case

[ ] tests pass

[ ] typecheck passes

[ ] build passes

[ ] fresh migration passes

[ ] upgrade migration passes

---

# FINAL REPORT

When finished, provide a concise report using exactly these sections:

## 1. Baseline

State what passed/failed before changes.

## 2. Data Integrity Changes

List every schema constraint added or modified.

## 3. OTP Security Changes

Show previous privileges and final privileges.

## 4. Migration Hygiene

Describe removed files and CI protection.

## 5. Tenant Query Improvements

List the helpers/endpoints changed.

## 6. Indexes Added

For every index provide:

table

column(s)

reason

query/use-case

whether EXPLAIN confirmed usage

## 7. Files Changed

List every modified/added/deleted file.

## 8. Tests Added or Modified

List them.

## 9. Verification Results

Report exact:

typecheck result

test count

build result

migration result

Drizzle generation result

RLS result

OTP result

## 10. Remaining Risks

Only list genuinely unresolved items.

Do not claim something is fixed unless it was actually changed and verified in the repository.

Commit-ready changes only.