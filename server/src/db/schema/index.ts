/** The database, derived from `project/handoff/DATA_MODEL.md` and the 35 mock
 *  tables in `app/src/data/generated/tables.ts`.
 *
 *  Three rules hold everywhere in this file:
 *
 *  1. **Universal fields** (`DATA_MODEL.md` §1) — `id` (ULID), `org_id`,
 *     `branch_id`, `created_at`, `updated_at`, `created_by`, `updated_by`,
 *     `deleted_at` and an optimistic-concurrency `version`.
 *  2. **Money is an integer count of halalas.** Any column holding money is
 *     `bigint` and named `*_halalas`, so a `numeric` rounding surprise cannot
 *     reach a ledger. A quantity that multiplies money (estimate, invoice and
 *     canned-job lines) is `numeric(12,3)` via `quantity`, never a float.
 *  3. **`org_id` on every tenant-owned table**, because row-level security
 *     anchors on it. Isolation must not depend on a `WHERE` clause someone
 *     remembers to write.
 *
 *  Columns suffixed `_label` hold a presentation string the design bundle
 *  carried where it had no machine value at all (`"2 weeks ago"`, `"9:00 AM"`).
 *  They are seeded verbatim so a rebuilt screen renders exactly what the
 *  prototype rendered; where a machine value exists it sits beside them.
 */

/* One file per domain, all re-exported here. `_columns.ts` (ULID width, money,
 * quantity) and `_tenant.ts` (the universal columns) are shared builders and
 * are deliberately not re-exported. Cross-file table references are lazy
 * (`references(() => x.id)`, `foreignKey` inside the extra-config callback),
 * so domain files may import each other freely. `_columns.ts`, `_tenant.ts`
 * and `organizations.ts` must never import a domain file: every table spreads
 * `tenant` while its module evaluates, so they have to finish first. */
export * from './organizations'
export * from './tenancy'
export * from './auth'
export * from './fleet'
export * from './fleet-flow'
export * from './customers-vehicles'
export * from './jobs'
export * from './workshop-floor'
export * from './appointments'
export * from './estimates-approvals'
export * from './job-core'
export * from './invoicing'
export * from './billing-core'
export * from './payments'
export * from './accounting'
export * from './finance-ops'
export * from './bank-accounts'
export * from './inventory'
export * from './procurement'
export * from './parts-flow'
export * from './parts-network'
export * from './hr'
export * from './workforce-rotation'
export * from './certifications'
export * from './crm'
export * from './marketing'
export * from './messaging'
export * from './insurance'
export * from './insurance-flow'
export * from './towing'
export * from './compliance'
export * from './diagnostics'
export * from './ai-automation'
export * from './documents-brand'
export * from './onboarding'
export * from './platform'
export * from './privacy'
export * from './relations'
