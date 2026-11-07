/** Aging, in SQL, for both sides of the ledger — Phase 2 of
 *  docs/plans/FINANCE_ODOO_PARITY_PLAN.md.
 *
 *  ── What was already here, and why this file is an extraction ────────────
 *
 *  `GET /accounting/payables/summary` has computed the full payables aging in
 *  SQL since pack S: a `CASE` on `(asOf::date − due_date)` with boundaries
 *  ≤0 / ≤30 / ≤60 / ≤90 / else, grouped over every open supplier bill, plus
 *  the four headline figures beside it. `apAgingBucket` in
 *  `packages/contract/src/rules/payables.ts` mirrors those boundaries as a
 *  pure function so the Accounts Payable screen can print a bucket beside one
 *  bill, and `server/tests/supplier-bills.test.ts` drives the SQL and the
 *  function over the same fixtures so neither can drift.
 *
 *  Phase 2 needs the same computation for receivables and needs the payables
 *  numbers to be reachable from a second endpoint. Writing a second `CASE`
 *  would have made **four** implementations of one rule and broken that parity
 *  test the first time a boundary moved. So the `CASE` is written once, here,
 *  as `bucketCase`, and:
 *
 *   - `routes/payables.ts` keeps its summary endpoint and its own four
 *     headline figures, but takes its buckets from `agingBuckets` below;
 *   - `routes/receivables.ts` calls the same function for both sides.
 *
 *  Nothing about the boundaries changed. The strings, the comparisons and the
 *  bucket order are what the payables summary has always emitted.
 *
 *  ── Why the two sides are two queries and not one ───────────────────────
 *
 *  A receivable and a payable are different tables with different definitions
 *  of "open" and different balance expressions. A `UNION ALL` would have to
 *  carry both, and the first person to change what "open" means on one side
 *  would be editing a query that also governs the other. The shared part is
 *  the bucket boundaries — that is what is shared here, and only that.
 *
 *  ── What "open" means, per side ─────────────────────────────────────────
 *
 *  **Payables**: `status IN ('posted','partially_paid')`. A draft bill is not
 *  yet owed; a paid or void one no longer is. Balance `gross − paid`.
 *  Unchanged from the summary endpoint.
 *
 *  **Receivables**: `status IN ('unpaid','partial','overdue')`. A draft is not
 *  yet a receivable; `pending_clearance` is a standard ZATCA document that is
 *  not a tax invoice yet, takes no payment and has posted nothing, so it is
 *  not one either; `rejected` and `cancelled` never reached the ledger; `paid`
 *  and `credited` are settled. Balance `total − paid − credit_applied`, which
 *  is exactly the balance `settleInvoice` checks a payment against — a partial
 *  credit note reduces what the customer owes, and aging a figure that ignored
 *  it would chase money nobody owes.
 *
 *  These are **documents** outstanding, not the `1100` / `2000` ledger
 *  balances, which also carry goods received but not yet billed, approved
 *  expenses, and anything a manual entry put there.
 */
import { sql, type SQL } from 'drizzle-orm'
import { AP_AGING_BUCKETS, type ApAgingBucket } from '@salis/contract'
import type { Tx } from '../db/tenant'

/** One bucket of an aging report. */
export interface AgingBucketRow {
  bucket: ApAgingBucket
  count: number
  balanceHalalas: number
}

/** An aging report for one side: the buckets, always all five in order, and
 *  the headline figures a screen shows above them.
 *
 *  Every figure is computed in SQL over every open document in the caller's
 *  RLS scope. None of it is derived from a page of rows (§A10): a list caps
 *  its page size, so a client that summed what it held would report one page
 *  as the whole ledger. */
export interface AgingReport {
  openCount: number
  outstandingHalalas: number
  overdueHalalas: number
  dueNext7DaysHalalas: number
  buckets: AgingBucketRow[]
}

/** The bucket a document falls in, as SQL, given an as-of date.
 *
 *  Days past due is `asOf − due_date`: zero or fewer (not yet due, or due
 *  today) is `current`, then 1–30, 31–60, 61–90, and over 90. The same
 *  boundaries, in the same order, as `apAgingBucket` in the contract. Both
 *  `asOf` and the column are `date`, so the subtraction is an exact integer
 *  number of days with no time zone in it.
 *
 *  `dueColumn` is spelled by the caller because the two tables name it the
 *  same (`due_date`) but are queried separately; passing it keeps this
 *  function from assuming a table. */
export function bucketCase(asOf: string, dueColumn = 'due_date'): SQL {
  const due = sql.raw(`"${dueColumn}"`)
  return sql`case
      when (${asOf}::date - ${due}) <= 0  then 'current'
      when (${asOf}::date - ${due}) <= 30 then 'd1_30'
      when (${asOf}::date - ${due}) <= 60 then 'd31_60'
      when (${asOf}::date - ${due}) <= 90 then 'd61_90'
      else 'd90_plus'
    end`
}

async function rows<T>(tx: Tx, query: SQL): Promise<T[]> {
  return (await tx.execute(query)) as unknown as T[]
}

/** Runs the aging query for one side.
 *
 *  `table`, `open` and `balance` are the three things that differ between
 *  receivables and payables, and they are supplied by the two call sites in
 *  this file rather than by a route — a route that could pass its own
 *  predicate would be a route that could decide what "open" means.
 */
async function age(
  tx: Tx,
  asOf: string,
  spec: { table: string; open: SQL; balance: SQL },
): Promise<AgingReport> {
  const from = sql.raw(`"${spec.table}"`)
  const [totals] = await rows<{
    open_count: number
    outstanding: string | number
    overdue: string | number
    due_soon: string | number
  }>(
    tx,
    sql`select
          count(*)::int                                       as open_count,
          coalesce(sum(${spec.balance}), 0)::bigint            as outstanding,
          coalesce(sum(${spec.balance})
                   filter (where due_date < ${asOf}::date), 0)::bigint as overdue,
          coalesce(sum(${spec.balance})
                   filter (where due_date >= ${asOf}::date
                             and due_date <= ${asOf}::date + 7), 0)::bigint as due_soon
        from ${from}
       where ${spec.open}`,
  )
  const grouped = await rows<{ bucket: ApAgingBucket; n: number; balance: string | number }>(
    tx,
    sql`select ${bucketCase(asOf)}                            as bucket,
               count(*)::int                                  as n,
               coalesce(sum(${spec.balance}), 0)::bigint       as balance
        from ${from}
       where ${spec.open}
       group by 1`,
  )
  const byBucket = new Map(grouped.map((row) => [row.bucket, row]))
  return {
    openCount: Number(totals?.open_count ?? 0),
    outstandingHalalas: Number(totals?.outstanding ?? 0),
    overdueHalalas: Number(totals?.overdue ?? 0),
    dueNext7DaysHalalas: Number(totals?.due_soon ?? 0),
    /* Always all five, in `AP_AGING_BUCKETS` order, zero-filled. A bucket that
     * vanished from the response because no document is in it would make the
     * screen's five columns come and go. */
    buckets: AP_AGING_BUCKETS.map((bucket) => ({
      bucket,
      count: Number(byBucket.get(bucket)?.n ?? 0),
      balanceHalalas: Number(byBucket.get(bucket)?.balance ?? 0),
    })),
  }
}

/** Payables aging: open supplier bills by how far past due they are.
 *
 *  This is the query `GET /accounting/payables/summary` has always run; that
 *  endpoint now calls it rather than holding its own copy. */
export function payablesAging(tx: Tx, asOf: string): Promise<AgingReport> {
  return age(tx, asOf, {
    table: 'supplier_bills',
    open: sql`deleted_at is null and status in ('posted', 'partially_paid')`,
    balance: sql`gross_halalas - paid_halalas`,
  })
}

/** Receivables aging: open customer invoices by how far past due they are.
 *
 *  The balance is net of credit already applied to the receivable, which is
 *  the same figure `settleInvoice` measures a payment against. */
export function receivablesAging(tx: Tx, asOf: string): Promise<AgingReport> {
  return age(tx, asOf, {
    table: 'invoices',
    open: sql`deleted_at is null and status in ('unpaid', 'partial', 'overdue')`,
    balance: sql`total_halalas - paid_halalas - credit_applied_halalas`,
  })
}

/** The five buckets for one side, without the headline figures — what
 *  `routes/payables.ts` needs, since it computes its own four totals in the
 *  same statement it always has. */
export async function agingBuckets(
  tx: Tx,
  asOf: string,
  side: 'receivable' | 'payable',
): Promise<AgingBucketRow[]> {
  const report = side === 'payable' ? await payablesAging(tx, asOf) : await receivablesAging(tx, asOf)
  return report.buckets
}
