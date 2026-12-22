/** Finance reports: the aggregate queries behind the invoice summary, the VAT
 *  return, the trial balance and net income by year (§A10, F-028).
 *
 *  Each function takes the caller's `tx` (opened by `withTenant()`, so row
 *  level security already limits it to the caller's scope) and returns raw
 *  rows, or `undefined` when an aggregate returned none. Every total is a
 *  `sum(...)` in SQL over the whole tenant scope, never over a page, and every
 *  sum is a `bigint` cast of integer halalas. Turning those into figures is
 *  the service's job (`finance-reports.service.ts`).
 */
import { sql, type SQL, type SQLWrapper } from 'drizzle-orm'
import { INVOICE_PAYABLE_STATUSES } from '@salis/contract'
import { riyadhToday } from '@salis/contract/rules'
import {
  chartOfAccounts,
  creditNotes,
  debitNotes,
  invoiceSummaryRollup,
  invoices,
  journalEntries,
  journalLines,
} from '../../db/schema'
/* ── BLK-013 pack S: accounts payable & refunds ── */
import { supplierBills } from '../../db/schema'
/* ── end pack S ── */
import type { Tx } from '../../db/tenant'
import { EXCLUDES_CLOSE, rows } from './finance-statements.repository'

/** `?from=YYYY-MM-DD&to=YYYY-MM-DD`, either bound optional. The route parses
 *  it; a bad date is a 400 there rather than a silently-ignored filter. */
export interface DateRange {
  from: string | null
  to: string | null
}

/* ------------------------------------------------------------- predicates */

/** The range predicate for a date column, as a list of SQL fragments to `and`
 *  into a WHERE. Empty when the caller named no bounds. */
function rangeOn(column: SQLWrapper, range: DateRange): SQL[] {
  const parts: SQL[] = []
  if (range.from) parts.push(sql`${column} >= ${range.from}`)
  if (range.to) parts.push(sql`${column} <= ${range.to}`)
  return parts
}

/** The zone a VAT period's dates are read in. ZATCA filing periods are Saudi
 *  calendar months or quarters, the Kingdom observes no daylight saving, and
 *  the tax point is the invoice's issued_at — so "March" is 1 March 00:00 to
 *  1 April 00:00 Riyadh time, not UTC. */
export const TAX_TIME_ZONE = 'Asia/Riyadh'

/** The range predicate on a tax-point `timestamptz`, with the dates read as
 *  Riyadh local days. Half-open — `>= from 00:00` and `< (to + 1) 00:00` — so
 *  the whole `to` day is inside the period. (`rangeOn` compares a timestamp
 *  with `<= 'YYYY-MM-DD'`, which is midnight at the *start* of that day and
 *  drops almost all of it; it is left as it is for /invoices/summary, which
 *  this change does not own.) Both bounds are constants, so the predicate
 *  stays sargable on the column. */
export function taxPointRange(column: SQLWrapper, range: DateRange): SQL[] {
  const parts: SQL[] = []
  if (range.from) {
    parts.push(sql`${column} >= ((${range.from}::date)::timestamp at time zone ${TAX_TIME_ZONE})`)
  }
  if (range.to) {
    parts.push(sql`${column} < (((${range.to}::date) + 1)::timestamp at time zone ${TAX_TIME_ZONE})`)
  }
  return parts
}

/** A standard (B2B) note is not a tax document until ZATCA clears it: one
 *  pending clearance or rejected is left out. Null (not onboarded) counts. */
function notAwaitingClearance(column: SQLWrapper): SQL {
  return sql`${column} is distinct from 'pending_clearance' and ${column} is distinct from 'rejected'`
}

export function whereFrom(parts: SQL[]): SQL {
  if (parts.length === 0) return sql`true`
  return sql.join(parts, sql` and `)
}

/* -------------------------------------------------------- invoice summary */

/** One `/invoices/summary` status row. Sums arrive as strings (bigint) and are
 *  read through `num`. */
export interface SummaryStatusRow {
  status: string
  count: number
  invoiced: number
  subtotal: number
  vat: number
  discount: number
  paid: number
  credited: number
  outstanding: number
}

/** The summary from the trigger-maintained rollup (drizzle/0129). Rows whose
 *  count has fallen to zero stay in the table — every invoice of that status
 *  moved on or was deleted — and are dropped here so the split lists the same
 *  statuses the live aggregate's `group by` would. Outstanding is derived
 *  from the summed columns by the same `total − paid − credit_applied` the
 *  live query applies per row. */
export async function summaryFromRollup(tx: Tx, status: string | null): Promise<SummaryStatusRow[]> {
  const where = status ? sql`${invoiceSummaryRollup.status} = ${status}` : sql`true`
  return rows<SummaryStatusRow>(tx, sql`
    select
      ${invoiceSummaryRollup.status}                                            as status,
      sum(${invoiceSummaryRollup.invoiceCount})::int                            as count,
      sum(${invoiceSummaryRollup.totalHalalas})::bigint                         as invoiced,
      sum(${invoiceSummaryRollup.subtotalHalalas})::bigint                      as subtotal,
      sum(${invoiceSummaryRollup.taxHalalas})::bigint                           as vat,
      sum(${invoiceSummaryRollup.discountHalalas})::bigint                      as discount,
      sum(${invoiceSummaryRollup.paidHalalas})::bigint                          as paid,
      sum(${invoiceSummaryRollup.creditedHalalas})::bigint                      as credited,
      sum(${invoiceSummaryRollup.totalHalalas} - ${invoiceSummaryRollup.paidHalalas}
          - ${invoiceSummaryRollup.creditAppliedHalalas})::bigint               as outstanding
    from ${invoiceSummaryRollup}
    where ${where}
    group by ${invoiceSummaryRollup.status}
    having sum(${invoiceSummaryRollup.invoiceCount}) > 0
    order by ${invoiceSummaryRollup.status}
  `)
}

/** The summary aggregated from `invoices` directly — the date-ranged and the
 *  `self`-scoped reads.
 *
 *  One pass, grouped by status; the headline totals are the sums of the
 *  status rows. It used to be two full scans of the window — one for the
 *  headline, one for the split — which on a 150k-invoice tenant was the
 *  slowest read in the RC3 load test (DEF-012). Each `sum` is a bigint cast so
 *  every figure is exact integer halalas, and the headline adds those exact
 *  integers (well inside 2^53), never floats.
 *
 *  Outstanding is `total − paid − credit_applied` (S3-T4), the same balance
 *  the invoice presenter shows: a credit note against an unpaid portion
 *  reduces what the customer owes with no money moving, so `total − paid`
 *  would keep reporting a fully credited invoice as owed. `credited_halalas`
 *  is reported beside it so `invoiced` (gross, as issued) can be read net of
 *  credits without a second request. The split is computed in SQL for the
 *  same reason the headline is: the client must not re-derive it from rows it
 *  does not hold all of. */
export async function summaryFromInvoices(
  tx: Tx,
  range: DateRange,
  status: string | null,
): Promise<SummaryStatusRow[]> {
  const parts: SQL[] = [sql`${invoices.deletedAt} is null`, ...rangeOn(invoices.createdAt, range)]
  if (status) parts.push(sql`${invoices.status} = ${status}`)
  return rows<SummaryStatusRow>(tx, sql`
    select
      ${invoices.status}                                              as status,
      count(*)::int                                                   as count,
      coalesce(sum(${invoices.totalHalalas}), 0)::bigint              as invoiced,
      coalesce(sum(${invoices.subtotalHalalas}), 0)::bigint           as subtotal,
      coalesce(sum(${invoices.taxHalalas}), 0)::bigint                as vat,
      coalesce(sum(${invoices.discountHalalas}), 0)::bigint           as discount,
      coalesce(sum(${invoices.paidHalalas}), 0)::bigint               as paid,
      coalesce(sum(${invoices.creditedHalalas}), 0)::bigint           as credited,
      coalesce(sum(${invoices.totalHalalas} - ${invoices.paidHalalas} - ${invoices.creditAppliedHalalas}), 0)::bigint as outstanding
    from ${invoices}
    where ${whereFrom(parts)}
    group by ${invoices.status}
    order by ${invoices.status}
  `)
}

/* --------------------------------------------------- payable and overdue */

/** The invoices that can still be paid, and the ones among them that are late.
 *
 *  Two sets, one rule.
 *
 *  **Payable** is the contract's `INVOICE_PAYABLE_STATUSES` — `unpaid`,
 *  `partial` and `overdue`: the invoices that still carry money owed. A
 *  draft has not been billed, a cancelled invoice was voided, and a paid or
 *  credited one is finished, so none of them is money still owed.
 *
 *  **Overdue** is the part of that set the shared rule calls late: the due
 *  date has passed, or the ageing job has already said so. The rule itself
 *  lives in the contract (`isInvoiceOverdue`), and this is the same question
 *  asked in SQL — over the same day (`riyadhToday`, the workshop's own
 *  calendar, never the browser's) and the same statuses — so the server's
 *  answer and the screen's badge cannot drift apart. */
export interface PayableOverdueRow {
  payable_count: number
  payable_outstanding: number
  overdue_count: number
  overdue_outstanding: number
}

/** The payable and overdue figures over the range.
 *
 *  A status filter narrows the payable set as well, so asking for one status
 *  answers the same question over that status only. */
export async function payableAndOverdue(
  tx: Tx,
  range: DateRange,
  status: string | null,
): Promise<PayableOverdueRow> {
  const today = riyadhToday()
  const parts: SQL[] = [
    sql`${invoices.deletedAt} is null`,
    sql`${invoices.status} in (${sql.join(
      INVOICE_PAYABLE_STATUSES.map((value) => sql`${value}`),
      sql`, `,
    )})`,
    ...rangeOn(invoices.createdAt, range),
  ]
  if (status) parts.push(sql`${invoices.status} = ${status}`)
  /* What the customer still owes this invoice: its total, less what was paid,
   * less the credit that reduced the receivable. */
  const balance = sql`${invoices.totalHalalas} - ${invoices.paidHalalas} - ${invoices.creditAppliedHalalas}`
  /* The shared rule, in SQL: the ageing job's word is taken, and otherwise the
   * due date has passed. A row with no due date is never late. */
  const late = sql`(${invoices.status} = 'overdue' or (${invoices.dueDate} is not null and ${invoices.dueDate} < ${today}::date))`
  const [row] = await rows<PayableOverdueRow>(tx, sql`
    select
      count(*)::int                                                    as payable_count,
      coalesce(sum(${balance}), 0)::bigint                            as payable_outstanding,
      (count(*) filter (where ${late}))::int                          as overdue_count,
      coalesce(sum(${balance}) filter (where ${late}), 0)::bigint      as overdue_outstanding
    from ${invoices}
    where ${whereFrom(parts)}
  `)
  return row ?? { payable_count: 0, payable_outstanding: 0, overdue_count: 0, overdue_outstanding: 0 }
}

/* ------------------------------------------------------------- VAT return */

/** One output-VAT aggregate: a document count and its summed figures. */
export interface OutputVatRow {
  count: number
  taxable: number
  output_vat: number
  gross: number
}

/** The period's invoices by tax point (issued_at, Riyadh days).
 *
 *  A draft invoice has charged nothing and a cancelled one has un-charged
 *  it, so neither contributes VAT to a return. Everything issued does. An
 *  undated row (issued_at null) falls outside any dated period on its
 *  own; no extra `is not null` is added, so an undated-range return still
 *  counts every non-draft invoice as before. */
export async function invoiceOutputVat(tx: Tx, range: DateRange): Promise<OutputVatRow | undefined> {
  const parts: SQL[] = [
    sql`${invoices.deletedAt} is null`,
    sql`${invoices.status} not in ('draft', 'cancelled', 'pending_clearance', 'rejected')`,
    ...taxPointRange(invoices.issuedAt, range),
  ]
  const where = whereFrom(parts)

  const [row] = await rows<OutputVatRow>(tx, sql`
    select
      count(*)::int                                                       as count,
      coalesce(sum(${invoices.subtotalHalalas} - ${invoices.discountHalalas}), 0)::bigint as taxable,
      coalesce(sum(${invoices.taxHalalas}), 0)::bigint                    as output_vat,
      coalesce(sum(${invoices.totalHalalas}), 0)::bigint                  as gross
    from ${invoices}
    where ${where}
  `)
  return row
}

/** The same period's issued credit notes, by the NOTE's tax point. The
 *  note stores its own subtotal/discount/tax/total, computed under the
 *  invoice lock at issue with the contract's exact money rules, so the
 *  subtraction is of what was actually reversed — never re-derived. */
export async function creditNoteOutputVat(tx: Tx, range: DateRange): Promise<OutputVatRow | undefined> {
  const [credit] = await rows<OutputVatRow>(tx, sql`
    select
      count(*)::int                                                                  as count,
      coalesce(sum(${creditNotes.subtotalHalalas} - ${creditNotes.discountHalalas}), 0)::bigint as taxable,
      coalesce(sum(${creditNotes.taxHalalas}), 0)::bigint                            as output_vat,
      coalesce(sum(${creditNotes.totalHalalas}), 0)::bigint                          as gross
    from ${creditNotes}
    where ${whereFrom([
      sql`${creditNotes.deletedAt} is null`,
      sql`${creditNotes.status} = 'issued'`,
      notAwaitingClearance(creditNotes.zatcaStatus),
      ...taxPointRange(creditNotes.issuedAt, range),
    ])}
  `)
  return credit
}

/** And the period's issued debit notes, by the debit note's tax point. */
export async function debitNoteOutputVat(tx: Tx, range: DateRange): Promise<OutputVatRow | undefined> {
  const [debit] = await rows<OutputVatRow>(tx, sql`
    select
      count(*)::int                                                                as count,
      coalesce(sum(${debitNotes.subtotalHalalas} - ${debitNotes.discountHalalas}), 0)::bigint as taxable,
      coalesce(sum(${debitNotes.taxHalalas}), 0)::bigint                           as output_vat,
      coalesce(sum(${debitNotes.totalHalalas}), 0)::bigint                         as gross
    from ${debitNotes}
    where ${whereFrom([
      sql`${debitNotes.deletedAt} is null`,
      sql`${debitNotes.status} = 'issued'`,
      notAwaitingClearance(debitNotes.zatcaStatus),
      ...taxPointRange(debitNotes.issuedAt, range),
    ])}
  `)
  return debit
}

/* ── BLK-013 pack S: accounts payable & refunds ──
 * Input VAT: posted supplier bills by their own tax point, bill_date. */
export async function supplierBillInputVat(
  tx: Tx,
  range: DateRange,
): Promise<{ count: number; vat: string | number; net: string | number } | undefined> {
  const [input] = await rows<{ count: number; vat: string | number; net: string | number }>(tx, sql`
    select
      count(*)::int                                       as count,
      coalesce(sum(${supplierBills.vatHalalas}), 0)::bigint as vat,
      coalesce(sum(${supplierBills.netHalalas}), 0)::bigint as net
    from ${supplierBills}
    where ${whereFrom([
      sql`${supplierBills.deletedAt} is null`,
      sql`${supplierBills.status} in ('posted', 'partially_paid', 'paid')`,
      ...rangeOn(supplierBills.billDate, range),
    ])}
  `)
  return input
}
/* ── end pack S ── */

/* ---------------------------------------------------------- trial balance */

/** Each account's balance placed on its normal side: assets and expenses
 *  are debit-normal, liabilities/equity/revenue are credit-normal. The
 *  CASE runs in SQL so the placement is one statement, not a client loop. */
export async function trialBalanceAccounts(
  tx: Tx,
): Promise<{ code: string; name: string; type: string; debit: number; credit: number }[]> {
  return rows<{
    code: string
    name: string
    type: string
    debit: number
    credit: number
  }>(tx, sql`
    select
      ${chartOfAccounts.code}    as code,
      ${chartOfAccounts.name}    as name,
      ${chartOfAccounts.type}    as type,
      case when ${chartOfAccounts.type} in ('Assets', 'Expense')
           then ${chartOfAccounts.balanceHalalas} else 0 end::bigint as debit,
      case when ${chartOfAccounts.type} in ('Liabilities', 'Equity', 'Revenue')
           then ${chartOfAccounts.balanceHalalas} else 0 end::bigint as credit
    from ${chartOfAccounts}
    where ${chartOfAccounts.deletedAt} is null
    order by ${chartOfAccounts.code}
  `)
}

/** Sub-totals by class, so both the trial balance and the balance-sheet
 *  identity fall out of one aggregation rather than a re-scan per figure. */
export async function balancesByClass(tx: Tx): Promise<
  | {
      assets: number
      liabilities: number
      equity: number
      revenue: number
      expense: number
    }
  | undefined
> {
  const [byClass] = await rows<{
    assets: number
    liabilities: number
    equity: number
    revenue: number
    expense: number
  }>(tx, sql`
    select
      coalesce(sum(${chartOfAccounts.balanceHalalas}) filter (where ${chartOfAccounts.type} = 'Assets'), 0)::bigint      as assets,
      coalesce(sum(${chartOfAccounts.balanceHalalas}) filter (where ${chartOfAccounts.type} = 'Liabilities'), 0)::bigint as liabilities,
      coalesce(sum(${chartOfAccounts.balanceHalalas}) filter (where ${chartOfAccounts.type} = 'Equity'), 0)::bigint      as equity,
      coalesce(sum(${chartOfAccounts.balanceHalalas}) filter (where ${chartOfAccounts.type} = 'Revenue'), 0)::bigint     as revenue,
      coalesce(sum(${chartOfAccounts.balanceHalalas}) filter (where ${chartOfAccounts.type} = 'Expense'), 0)::bigint     as expense
    from ${chartOfAccounts}
    where ${chartOfAccounts.deletedAt} is null
  `)
  return byClass
}

/** The journal side. Entries the request path posts do balance per entry:
 *  `postJournalEntry` runs `checkJournalBalanced` over their lines before
 *  writing, and refuses the whole transaction if they do not.
 *
 *  That is a narrower claim than this comment used to make. It asserted
 *  the invariant held of every entry "enforced by `checkJournalBalanced`",
 *  which was true of no code path at all — the rule had no caller. The
 *  seeded entries still carry a header total and no lines, so nothing
 *  checks them; they balance because the fixture says so. The roll-up is
 *  reported beside the COA so a reader can see both sides. */
export async function journalRollup(tx: Tx): Promise<
  | {
      posted_debit: number
      posted_credit: number
      posted_count: number
      draft_count: number
    }
  | undefined
> {
  const [journal] = await rows<{
    posted_debit: number
    posted_credit: number
    posted_count: number
    draft_count: number
  }>(tx, sql`
    select
      coalesce(sum(${journalEntries.debitHalalas})  filter (where ${journalEntries.status} = 'posted'), 0)::bigint  as posted_debit,
      coalesce(sum(${journalEntries.creditHalalas}) filter (where ${journalEntries.status} = 'posted'), 0)::bigint  as posted_credit,
      count(*) filter (where ${journalEntries.status} = 'posted')::int                                              as posted_count,
      count(*) filter (where ${journalEntries.status} <> 'posted')::int                                             as draft_count
    from ${journalEntries}
    where ${journalEntries.deletedAt} is null
  `)
  return journal
}

/* ---------------------------------------------------- net income by year */

/** Revenue and expense per calendar year of `entry_date` over posted lines,
 *  each line joined to its account's `type`. */
export async function netIncomeYears(
  tx: Tx,
  range: DateRange,
): Promise<{ year: number; revenue: number; expense: number; entry_count: number }[]> {
  const parts: SQL[] = [
    sql`${journalEntries.deletedAt} is null`,
    sql`${journalLines.deletedAt} is null`,
    sql`${journalEntries.status} = 'posted'`,
    /* The year-end close is left out — owner decision 2, 2026-11-07. The
     * close zeroes a year's revenue and expense, so without this every
     * closed year would report net income 0 here: arithmetically true of
     * the ledger and useless to whoever asked what the business earned in
     * 2025. `entryCount` drops it too, so a closed year is not credited
     * with one extra entry it did not trade. One predicate, shared with
     * `accountLedger` and `bi-reports.ts`; its full argument is at the
     * declaration in `finance-statements.ts`. */
    EXCLUDES_CLOSE,
    ...rangeOn(journalEntries.entryDate, range),
  ]
  const where = whereFrom(parts)

  return rows<{
    year: number
    revenue: number
    expense: number
    entry_count: number
  }>(tx, sql`
    select
      extract(year from ${journalEntries.entryDate})::int as year,
      coalesce(sum(
        case when ${chartOfAccounts.type} = 'Revenue'
             then ${journalLines.creditHalalas} - ${journalLines.debitHalalas}
             else 0 end
      ), 0)::bigint as revenue,
      coalesce(sum(
        case when ${chartOfAccounts.type} = 'Expense'
             then ${journalLines.debitHalalas} - ${journalLines.creditHalalas}
             else 0 end
      ), 0)::bigint as expense,
      count(distinct ${journalEntries.id})::int as entry_count
    from ${journalLines}
    join ${journalEntries}
      on ${journalEntries.id} = ${journalLines.journalEntryId}
     and ${journalEntries.orgId} = ${journalLines.orgId}
    join ${chartOfAccounts}
      on ${chartOfAccounts.code} = ${journalLines.accountCode}
     and ${chartOfAccounts.orgId} = ${journalLines.orgId}
    where ${where}
    group by 1
    order by 1
  `)
}
