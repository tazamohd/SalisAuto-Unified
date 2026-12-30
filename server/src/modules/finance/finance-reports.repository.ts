/** Finance reports: the aggregate queries behind the invoice summary, the VAT
 *  return, the trial balance and net income by year (§A10, F-028).
 *
 *  Each function takes the caller's `tx` (opened by `withTenant()`, so row
 *  level security already limits it to the caller's scope) and returns raw
 *  rows, or `undefined` when an aggregate returned none. Every total is a
 *  `sum(...)` in SQL over the whole tenant scope, never over a page, and every
 *  sum is a `bigint` cast of integer halalas. Turning those into figures is
 *  the service's job (`finance-reports.service.ts`).
 *
 *  One exception to the row level security: `customerCashForBranch` reads two
 *  totals through a database function that sees past the caller's branch.
 */
import { sql, type SQL, type SQLWrapper } from 'drizzle-orm'
import { INVOICE_PAYABLE_STATUSES } from '@salis/contract'
import {
  accountPayments,
  chartOfAccounts,
  creditNoteRefunds,
  creditNotes,
  debitNotePayments,
  debitNotes,
  invoiceSummaryRollup,
  invoices,
  journalEntries,
  journalLines,
  payments,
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

/** The range predicate for a `date` column, as a list of SQL fragments to `and`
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

/** The range predicate on an issue instant (`issued_at`), the one rule every
 *  report of invoiced money dates by: the VAT return, `/invoices/summary` and
 *  the BI reports.
 *
 *  The dates are read as whole local days. Half-open — `>= from 00:00` and
 *  `< (to + 1) 00:00` — so the whole `to` day is inside the period. (`rangeOn`
 *  compares a timestamp with `<= 'YYYY-MM-DD'`, which is midnight at the
 *  *start* of that day and drops almost all of it, so it is only for a `date`
 *  column.) Both bounds are constants, so the predicate stays sargable on the
 *  column.
 *
 *  A document with no issue date (a draft) is outside every dated period and
 *  inside a request that names no dates.
 *
 *  `timeZone` is the filing zone unless the caller passes the organization's
 *  own, which a management report does (`orgTimeZone`). */
export function taxPointRange(column: SQLWrapper, range: DateRange, timeZone: string = TAX_TIME_ZONE): SQL[] {
  const parts: SQL[] = []
  if (range.from) {
    parts.push(sql`${column} >= ((${range.from}::date)::timestamp at time zone ${timeZone})`)
  }
  if (range.to) {
    parts.push(sql`${column} < (((${range.to}::date) + 1)::timestamp at time zone ${timeZone})`)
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
 *  live query applies per row, and is zero for cancelled invoices in both. */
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
      sum(case when ${invoiceSummaryRollup.status} = 'cancelled' then 0
               else ${invoiceSummaryRollup.totalHalalas} - ${invoiceSummaryRollup.paidHalalas}
                    - ${invoiceSummaryRollup.creditAppliedHalalas} end)::bigint as outstanding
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
 *  A range is over the day each invoice was issued, in `timeZone`
 *  (`taxPointRange`), so a draft is in no dated period.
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
 *  would keep reporting a fully credited invoice as owed. A cancelled invoice
 *  is owed by nobody, so its outstanding is zero. `credited_halalas`
 *  is reported beside it so `invoiced` (gross, as issued) can be read net of
 *  credits without a second request. The split is computed in SQL for the
 *  same reason the headline is: the client must not re-derive it from rows it
 *  does not hold all of. */
export async function summaryFromInvoices(
  tx: Tx,
  range: DateRange,
  status: string | null,
  timeZone: string,
): Promise<SummaryStatusRow[]> {
  const parts: SQL[] = [sql`${invoices.deletedAt} is null`, ...taxPointRange(invoices.issuedAt, range, timeZone)]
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
      coalesce(sum(case when ${invoices.status} = 'cancelled' then 0
                        else ${invoices.totalHalalas} - ${invoices.paidHalalas} - ${invoices.creditAppliedHalalas} end), 0)::bigint as outstanding
    from ${invoices}
    where ${whereFrom(parts)}
    group by ${invoices.status}
    order by ${invoices.status}
  `)
}

/* --------------------------------------------------------------- overdue */

/** The invoices that are late on `today`, and what they still owe.
 *
 *  The contract's one rule (`isInvoiceOverdue`) asked in SQL: marked `overdue`
 *  already, or still payable (`INVOICE_PAYABLE_STATUSES`) with a due date
 *  before today. It reads `invoices` and not the rollup, which holds no dates;
 *  the payable statuses keep that to the open invoices. */
export async function overdueInvoices(
  tx: Tx,
  range: DateRange,
  status: string | null,
  today: string,
  timeZone: string,
): Promise<{ count: number; outstanding: number } | undefined> {
  const parts: SQL[] = [
    sql`${invoices.deletedAt} is null`,
    sql`${invoices.status} in (${sql.join(INVOICE_PAYABLE_STATUSES.map((value) => sql`${value}`), sql`, `)})`,
    sql`(${invoices.status} = 'overdue' or ${invoices.dueDate} < ${today}::date)`,
    ...taxPointRange(invoices.issuedAt, range, timeZone),
  ]
  if (status) parts.push(sql`${invoices.status} = ${status}`)
  const [row] = await rows<{ count: number; outstanding: number }>(tx, sql`
    select
      count(*)::int as count,
      coalesce(sum(${invoices.totalHalalas} - ${invoices.paidHalalas} - ${invoices.creditAppliedHalalas}), 0)::bigint as outstanding
    from ${invoices}
    where ${whereFrom(parts)}
  `)
  return row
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
 *  subtraction is of what was actually reversed — never re-derived.
 *
 *  The VAT return reads it on the filing zone's days; the management reports
 *  pass the organization's own zone, so a note is in the period it was issued
 *  in there too. */
export async function creditNoteOutputVat(
  tx: Tx,
  range: DateRange,
  timeZone: string = TAX_TIME_ZONE,
): Promise<OutputVatRow | undefined> {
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
      ...taxPointRange(creditNotes.issuedAt, range, timeZone),
    ])}
  `)
  return credit
}

/** And the period's issued debit notes, by the debit note's tax point. */
export async function debitNoteOutputVat(
  tx: Tx,
  range: DateRange,
  timeZone: string = TAX_TIME_ZONE,
): Promise<OutputVatRow | undefined> {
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
      ...taxPointRange(debitNotes.issuedAt, range, timeZone),
    ])}
  `)
  return debit
}

/* ---------------------------------------------------------- cash collected */

/** Customer money that moved in the period, by the date it moved.
 *
 *  Received: payments taken on invoices and on debit notes, and the payments
 *  the Register Payment wizard recorded, on-account money included. The first
 *  two also write an `account_payments` row, which is why only the wizard's
 *  rows are read from that table: each payment is counted once.
 *
 *  Refunded: money paid back against a credit note or by an outbound wizard
 *  payment, and an inbound wizard payment that was cancelled. A cancelled
 *  payment stays received on its own date and comes back out on the date of
 *  the entry that reversed it, as it does in the ledger, so a closed month
 *  does not change afterwards. A cancelled refund is the mirror of that.
 *
 *  Every date here is a `date` the organization recorded, never an instant.
 *
 *  For a caller who sees the whole organization. A branch's own figure is
 *  `customerCashForBranch`: the same rows and dates, by invoice branch. */
export async function customerCash(
  tx: Tx,
  range: DateRange,
): Promise<{ received: number; refunded: number } | undefined> {
  const wizard = sql`${accountPayments.deletedAt} is null
    and ${accountPayments.source} = 'register_payment'
    and ${accountPayments.partnerType} = 'customer'
    and ${accountPayments.state} not in ('draft', 'rejected')`
  const [row] = await rows<{ received: number; refunded: number }>(tx, sql`
    with moved (received, refunded) as (
      select ${payments.amountHalalas}, 0
        from ${payments}
       where ${whereFrom([sql`${payments.deletedAt} is null`, ...rangeOn(payments.paidOn, range)])}
      union all
      select ${debitNotePayments.amountHalalas}, 0
        from ${debitNotePayments}
       where ${whereFrom([sql`${debitNotePayments.deletedAt} is null`, ...rangeOn(debitNotePayments.paidOn, range)])}
      union all
      select 0, ${creditNoteRefunds.amountHalalas}
        from ${creditNoteRefunds}
       where ${whereFrom([sql`${creditNoteRefunds.deletedAt} is null`, ...rangeOn(creditNoteRefunds.paidOn, range)])}
      union all
      select case when ${accountPayments.paymentType} = 'inbound' then ${accountPayments.amountHalalas} else 0 end,
             case when ${accountPayments.paymentType} = 'outbound' then ${accountPayments.amountHalalas} else 0 end
        from ${accountPayments}
       where ${whereFrom([wizard, ...rangeOn(accountPayments.paymentDate, range)])}
      union all
      select case when ${accountPayments.paymentType} = 'outbound' then ${accountPayments.amountHalalas} else 0 end,
             case when ${accountPayments.paymentType} = 'inbound' then ${accountPayments.amountHalalas} else 0 end
        from ${accountPayments}
        join ${journalEntries}
          on ${journalEntries.id} = ${accountPayments.reversalMoveId}
         and ${journalEntries.orgId} = ${accountPayments.orgId}
       where ${whereFrom([
         wizard,
         sql`${accountPayments.state} = 'canceled'`,
         ...rangeOn(journalEntries.entryDate, range),
       ])}
    )
    select coalesce(sum(received), 0)::bigint as received,
           coalesce(sum(refunded), 0)::bigint as refunded
      from moved
  `)
  return row
}

/** The same money for a caller confined to one branch, by the branch of the
 *  invoice it settles rather than the branch of whoever took it.
 *
 *  `customer_cash_for_branch()` (`drizzle/0216`) reads it, because `r_branch`
 *  hides a payment taken elsewhere on this branch's invoice. It returns these
 *  two totals for the caller's own branch and nothing else. Money on account
 *  settles no invoice, so it stays with the branch that took it. */
export async function customerCashForBranch(
  tx: Tx,
  range: DateRange,
): Promise<{ received: number; refunded: number } | undefined> {
  const [row] = await rows<{ received: number; refunded: number }>(
    tx,
    sql`select received, refunded from customer_cash_for_branch(${range.from}::date, ${range.to}::date)`,
  )
  return row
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
