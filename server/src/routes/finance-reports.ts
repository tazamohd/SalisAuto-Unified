/** Financial aggregate endpoints — the §A10 core (F-028).
 *
 *  Agent 12 built the accounting reports and refused, correctly, to sum a
 *  column of money in the browser: a read is paginated, so a client that adds
 *  up the rows it holds is adding up one page and calling it the year. The
 *  server owns aggregates. These are those aggregates.
 *
 *  Three disciplines hold in every handler here:
 *
 *  1. **The total is computed in SQL, over the whole tenant scope**, never over
 *     a page. `sum(...)` runs inside the request's RLS transaction, so a total
 *     is exactly the caller's own organization's rows and nothing else — the
 *     isolation is the same boundary as the arithmetic.
 *  2. **Money stays integer halalas.** Every sum is a `bigint` cast, returned
 *     as an integer count of halalas; nothing here divides by 100.
 *  3. **Reality is reported, not smoothed.** The trial balance reports the real
 *     `balanceSheet.differenceHalalas` rather than forcing the columns to tie —
 *     F-008 (a SAR 257,050 fixture-data imbalance) was caught this way and is
 *     now fixed at the source. A report that hides a bad figure to look
 *     correct is the one thing §A10 exists to forbid.
 */
import { sql, type SQL, type SQLWrapper } from 'drizzle-orm'
import type { FastifyInstance, FastifyRequest } from 'fastify'
import { INVOICE_NON_SALE_STATUSES } from '@salis/contract'
import { VAT_RATE_BPS } from '@salis/contract/rules'
import {
  chartOfAccounts,
  creditNotes,
  debitNotes,
  invoiceSummaryRollup,
  invoices,
  journalEntries,
  journalLines,
} from '../db/schema'
/* ── BLK-013 pack S: accounts payable & refunds ── */
import { supplierBills } from '../db/schema'
/* ── end pack S ── */
import { withTenant, type Tx } from '../db/tenant'
import { badRequest } from '../http/errors'
import { principalOf } from '../http/context'
import { requirePermission } from '../security/permissions'
import type { Database } from '../db/client'
import type { Env } from '../env'
import { EXCLUDES_CLOSE } from './finance-statements'

export interface FinanceReportDeps {
  db: Database
  env: Env
}

/** `tx.execute` returns the driver's row list; the postgres-js driver types it
 *  loosely, so it is narrowed here the same way `db/client.ts` does — one cast,
 *  in one place, rather than a generic on every call. */
export async function rows<T>(tx: Tx, query: SQL): Promise<T[]> {
  return (await tx.execute(query)) as unknown as T[]
}

/** `?from=YYYY-MM-DD&to=YYYY-MM-DD`, either bound optional. A bad date is a 400
 *  rather than a silently-ignored filter, because a range that quietly does
 *  nothing looks exactly like a range that found everything. */
export interface DateRange {
  from: string | null
  to: string | null
}

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/

export function parseRange(request: FastifyRequest): DateRange {
  const query = (request.query ?? {}) as Record<string, unknown>
  const read = (key: 'from' | 'to'): string | null => {
    const value = query[key]
    if (value === undefined || value === '') return null
    if (typeof value !== 'string' || !ISO_DATE.test(value)) {
      throw badRequest(`"${key}" must be a YYYY-MM-DD date.`, key)
    }
    /* The shape is not enough: 2026-02-30 matches the pattern and used to
     * reach Postgres as an invalid-date error — a 500 for a caller mistake. A
     * real calendar date survives the round trip unchanged; one that does not
     * is the caller's to fix. */
    const parsed = new Date(`${value}T00:00:00Z`)
    if (Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== value) {
      throw badRequest(`"${key}" is not a real calendar date.`, key)
    }
    return value
  }
  return { from: read('from'), to: read('to') }
}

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
const TAX_TIME_ZONE = 'Asia/Riyadh'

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

/** One `/invoices/summary` status row. Sums arrive as strings (bigint) and are
 *  read through `num`. */
interface SummaryStatusRow {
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
async function summaryFromRollup(tx: Tx, status: string | null): Promise<SummaryStatusRow[]> {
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
async function summaryFromInvoices(tx: Tx, range: DateRange, status: string | null): Promise<SummaryStatusRow[]> {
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

export function registerFinanceReportRoutes(app: FastifyInstance, deps: FinanceReportDeps): void {
  /* ----------------------------------------------------- GET /invoices/summary
   * What SalesReports and the invoice dashboards need: the period's invoiced,
   * paid, outstanding and VAT totals, computed over every invoice in scope
   * rather than the page on screen. Gated on `invoices:v` — the same grant the
   * Sales Reports card is shown under (server/src/registry.ts, ReportSuite). */
  app.get('/invoices/summary', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'invoices', 'v')
    const range = parseRange(request)
    const status = statusFilter(request)

    return withTenant(deps.db, principal, async (tx) => {
      /* Two sources, one answer. Without a date range the figures come from
       * `invoice_summary_rollup` (DEF-012, drizzle/0129): totals kept per
       * (org, branch, status) by triggers on `invoices` in the same
       * transaction as every invoice write, so this reads a handful of rows
       * instead of aggregating every invoice. The rollup carries the same
       * p_tenant and r_branch policies as `invoices`, so the rows this
       * principal sees sum to exactly the invoices it would have aggregated.
       *
       * The live aggregate stays for the two cases the rollup cannot answer:
       * a `from`/`to` range (the rollup holds no dates; the range bounds the
       * scan), and a `self`-scoped customer, whose view of `invoices` is
       * narrowed by customer, a column the rollup does not carry — the rollup
       * denies that scope outright, so reading it would report zero. */
      const byStatus =
        range.from === null && range.to === null && principal.scope !== 'self'
          ? await summaryFromRollup(tx, status)
          : await summaryFromInvoices(tx, range, status)
      /* The headline is what was billed. Without a status filter it leaves out
       * the statuses that are not a sale (INVOICE_NON_SALE_STATUSES: draft,
       * pending clearance, rejected, cancelled) — a cancelled draft used to be
       * counted as invoiced revenue, and a draft as money owed. The split below
       * still lists every status, so nothing disappears from the report; it
       * just stops being added into the totals. A caller that asks for one
       * status explicitly gets that status's totals, whatever it is. */
      const excluded: readonly string[] = status ? [] : INVOICE_NON_SALE_STATUSES
      const billed = byStatus.filter((row) => !excluded.includes(row.status))
      const total = (field: keyof (typeof byStatus)[number]) =>
        billed.reduce((sum, row) => sum + num(row[field] as number), 0)
      const totals = {
        count: total('count'),
        invoiced: total('invoiced'),
        subtotal: total('subtotal'),
        vat: total('vat'),
        discount: total('discount'),
        paid: total('paid'),
        credited: total('credited'),
        outstanding: total('outstanding'),
      }

      return {
        range,
        count: num(totals?.count),
        invoicedHalalas: num(totals?.invoiced),
        subtotalHalalas: num(totals?.subtotal),
        vatHalalas: num(totals?.vat),
        discountHalalas: num(totals?.discount),
        paidHalalas: num(totals?.paid),
        creditedHalalas: num(totals?.credited),
        outstandingHalalas: num(totals?.outstanding),
        /** The statuses listed in `byStatus` but left out of the totals above. */
        excludedStatuses: [...excluded],
        byStatus: byStatus.map((row) => ({
          status: row.status,
          count: num(row.count),
          invoicedHalalas: num(row.invoiced),
          outstandingHalalas: num(row.outstanding),
        })),
      }
    })
  })

  /* ------------------------------------------------- GET /accounting/tax/return
   * TaxManagement's figure: output VAT for a filing period (§A37).
   *
   * - **Output VAT is the sum of what was charged** — each invoice's stored
   *   `tax_halalas`, computed at issue by `computeInvoiceTotals` — never a base
   *   multiplied by a rate here. A later rate change therefore cannot rewrite
   *   a past period.
   * - **The echoed rate is the contract constant** (`VAT_RATE_BPS`), because
   *   that is the rate `computeInvoiceTotals` charged and invoices store no rate
   *   of their own. It used to echo `env.VAT_RATE_BPS`, which invoice pricing
   *   never reads: changing the env would have relabelled historical VAT with a
   *   rate nobody was charged. `rateSource` says where it came from.
   * - **The period is by tax point**: issued_at, read in Riyadh local dates,
   *   half-open so the last day is whole. It used to filter created_at, so a
   *   draft raised in March and issued in April landed in March's return.
   * - **Input VAT is the VAT on posted supplier bills** (BLK-013, Batch 4
   *   pack S). Until supplier bills existed nothing recorded a supplier
   *   tax-invoice VAT amount and this was null with a reason. It is now the
   *   sum of `vat_halalas` over supplier bills that are on the books —
   *   posted, partially paid or paid — whose `bill_date` (the supplier tax
   *   invoice's date, the input-tax point) falls in the period. `bill_date`
   *   is a `date`, so the plain inclusive `rangeOn` comparison is the right
   *   one; no time zone enters it. A draft has claimed nothing and a void
   *   bill is excluded entirely — a return already filed for a voided bill's
   *   period is an amendment question, recorded as a known gap in
   *   CHART_OF_ACCOUNTS_MAPPING.md. Expenses recorded without a supplier bill
   *   carry no VAT split and contribute none; `inputVatReason` says so. The
   *   net payable is now computable: output VAT − input VAT.
   * - **Credit notes net off at their own tax point** (S3-T4). An issued
   *   credit note (ZATCA type 381) is a tax document in its own right: its
   *   VAT is subtracted in the period its `issued_at` falls in — not the
   *   original invoice's — and the invoice's own figures stay in the period
   *   the invoice was issued in, whatever its status became. So an invoice
   *   issued in March and credited in April reports its VAT in March and the
   *   reversal in April, which is how the adjustment is filed and how the GL
   *   posted it (Dr 2100 on the note's date). A period holding only credits
   *   therefore reports a NEGATIVE output VAT; that is the true adjustment,
   *   not an error, and it is not clamped. Only `issued` notes count: a draft
   *   has reversed nothing and a cancelled note never issued (issued is
   *   terminal). The gross invoice figures and the credit figures are both
   *   echoed so the netting is auditable.
   * - **Debit notes add at their own tax point**, as credit notes subtract:
   *   an issued debit note (ZATCA 383) is output tax in the period its
   *   `issued_at` falls in. A credit note that reverses a debit note is just
   *   a credit note here, so a debit note and its full reversal net to zero.
   * - **A standard (B2B) document counts once ZATCA has cleared it.** Until
   *   then it is not a tax document (ZATCA Phase 2; the ledger posts it at
   *   clearance too), so an invoice, credit note or debit note that is
   *   pending clearance or was rejected contributes nothing. A document of an
   *   org not onboarded to Phase 2 has no ZATCA status and always counts.
   * Gated on `accounting:v`. */
  app.get('/accounting/tax/return', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'accounting', 'v')
    const range = parseRange(request)

    return withTenant(deps.db, principal, async (tx) => {
      /* A draft invoice has charged nothing and a cancelled one has un-charged
       * it, so neither contributes VAT to a return. Everything issued does. An
       * undated row (issued_at null) falls outside any dated period on its
       * own; no extra `is not null` is added, so an undated-range return still
       * counts every non-draft invoice as before. */
      const parts: SQL[] = [
        sql`${invoices.deletedAt} is null`,
        sql`${invoices.status} not in ('draft', 'cancelled', 'pending_clearance', 'rejected')`,
        ...taxPointRange(invoices.issuedAt, range),
      ]
      const where = whereFrom(parts)

      const [row] = await rows<{
        count: number
        taxable: number
        output_vat: number
        gross: number
      }>(tx, sql`
        select
          count(*)::int                                                       as count,
          coalesce(sum(${invoices.subtotalHalalas} - ${invoices.discountHalalas}), 0)::bigint as taxable,
          coalesce(sum(${invoices.taxHalalas}), 0)::bigint                    as output_vat,
          coalesce(sum(${invoices.totalHalalas}), 0)::bigint                  as gross
        from ${invoices}
        where ${where}
      `)

      /* The same period's issued credit notes, by the NOTE's tax point. The
       * note stores its own subtotal/discount/tax/total, computed under the
       * invoice lock at issue with the contract's exact money rules, so the
       * subtraction is of what was actually reversed — never re-derived. */
      const [credit] = await rows<{
        count: number
        taxable: number
        output_vat: number
        gross: number
      }>(tx, sql`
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

      /* And the period's issued debit notes, by the debit note's tax point. */
      const [debit] = await rows<{
        count: number
        taxable: number
        output_vat: number
        gross: number
      }>(tx, sql`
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

      /* ── BLK-013 pack S: accounts payable & refunds ──
       * Input VAT: posted supplier bills by their own tax point, bill_date. */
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
      const inputVatHalalas = num(input?.vat)
      const outputVatHalalas = num(row?.output_vat) + num(debit?.output_vat) - num(credit?.output_vat)
      /* ── end pack S ── */

      return {
        range,
        taxPoint: 'issuedAt' as const,
        taxPointTimeZone: TAX_TIME_ZONE,
        /* The rate tax_halalas was computed with at issue. Invoices store no
         * rate, so this is the contract's standard rate — never the env. */
        rateBps: VAT_RATE_BPS,
        rateSource: 'contract-standard-rate' as const,
        invoiceCount: num(row?.count),
        /* Plus issued debit notes, net of issued credit notes, in the period
         * (see the doc comment). */
        taxableSalesHalalas: num(row?.taxable) + num(debit?.taxable) - num(credit?.taxable),
        grossSalesHalalas: num(row?.gross) + num(debit?.gross) - num(credit?.gross),
        outputVatHalalas,
        /* The two halves the net figures above are made of. */
        invoicedTaxableSalesHalalas: num(row?.taxable),
        invoicedOutputVatHalalas: num(row?.output_vat),
        creditNoteCount: num(credit?.count),
        creditNoteTaxableHalalas: num(credit?.taxable),
        creditNoteGrossHalalas: num(credit?.gross),
        creditNoteVatHalalas: num(credit?.output_vat),
        debitNoteCount: num(debit?.count),
        debitNoteTaxableHalalas: num(debit?.taxable),
        debitNoteGrossHalalas: num(debit?.gross),
        debitNoteVatHalalas: num(debit?.output_vat),
        /* ── BLK-013 pack S: accounts payable & refunds ──
         * Input VAT is recorded now, on supplier bills (see the doc comment). */
        inputVatModelled: true,
        inputVatStatus: 'recorded' as const,
        inputVatSource: 'supplier-bills-by-bill-date' as const,
        inputVatReason:
          'Input VAT is the VAT on posted supplier bills dated in the period. Expenses recorded without a supplier bill carry no VAT split and contribute none.',
        inputVatHalalas,
        supplierBillCount: num(input?.count),
        inputTaxablePurchasesHalalas: num(input?.net),
        netVatPayableHalalas: outputVatHalalas - inputVatHalalas,
        /* ── end pack S ── */
      }
    })
  })

  /* ---------------------------------- GET /accounting/reports/trial-balance
   * A trial balance over the chart of accounts, plus a P&L roll-up and a
   * journal-entry roll-up — the endpoint AGGREGATE_GAP.ledger named. It reports
   * reality rather than forcing the columns to tie: `balanceSheet.balanced`
   * is a real computation (this caught F-008, a SAR 257,050 fixture-data
   * imbalance, now fixed at the source), and the full trial balance's own
   * `balanced` legitimately stays false on this seed — it has no period-close
   * entries, so the residual is exactly the period's unclosed net income.
   * Gated on `accounting:v`. */
  app.get('/accounting/reports/trial-balance', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'accounting', 'v')

    return withTenant(deps.db, principal, async (tx) => {
      /* Each account's balance placed on its normal side: assets and expenses
       * are debit-normal, liabilities/equity/revenue are credit-normal. The
       * CASE runs in SQL so the placement is one statement, not a client loop. */
      const accounts = await rows<{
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

      /* Sub-totals by class, so both the trial balance and the balance-sheet
       * identity fall out of one aggregation rather than a re-scan per figure. */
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

      /* The journal side. Entries the request path posts do balance per entry:
       * `postJournalEntry` runs `checkJournalBalanced` over their lines before
       * writing, and refuses the whole transaction if they do not.
       *
       * That is a narrower claim than this comment used to make. It asserted
       * the invariant held of every entry "enforced by `checkJournalBalanced`",
       * which was true of no code path at all — the rule had no caller. The
       * seeded entries still carry a header total and no lines, so nothing
       * checks them; they balance because the fixture says so. The roll-up is
       * reported beside the COA so a reader can see both sides. */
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

      const assets = num(byClass?.assets)
      const liabilities = num(byClass?.liabilities)
      const equity = num(byClass?.equity)
      const revenue = num(byClass?.revenue)
      const expense = num(byClass?.expense)

      const totalDebit = assets + expense
      const totalCredit = liabilities + equity + revenue
      const liabilitiesPlusEquity = liabilities + equity

      return {
        accounts: accounts.map((r) => ({
          code: r.code,
          name: r.name,
          type: r.type,
          debitHalalas: num(r.debit),
          creditHalalas: num(r.credit),
        })),
        /* The full trial balance. Not forced to balance: `balanced` is the
         * honest answer, and it is false for the seeded ledger. */
        totals: {
          debitHalalas: totalDebit,
          creditHalalas: totalCredit,
          differenceHalalas: totalDebit - totalCredit,
        },
        balanced: totalDebit === totalCredit,
        /* The balance-sheet identity, Assets = Liabilities + Equity. F-008: the
         * seed is out by SAR 257,050, and `differenceHalalas` says so. */
        balanceSheet: {
          assetsHalalas: assets,
          liabilitiesHalalas: liabilities,
          equityHalalas: equity,
          liabilitiesPlusEquityHalalas: liabilitiesPlusEquity,
          differenceHalalas: assets - liabilitiesPlusEquity,
          balanced: assets === liabilitiesPlusEquity,
        },
        profitAndLoss: {
          revenueHalalas: revenue,
          expenseHalalas: expense,
          netHalalas: revenue - expense,
        },
        journal: {
          postedDebitHalalas: num(journal?.posted_debit),
          postedCreditHalalas: num(journal?.posted_credit),
          postedCount: num(journal?.posted_count),
          draftCount: num(journal?.draft_count),
        },
      }
    })
  })

  /* --------------------------- GET /accounting/reports/net-income-by-year
   * Net income per fiscal year, from the posted ledger (BLK-004, F-160).
   *
   * This exists because `RetainedEarnings.tsx` rendered four invented fiscal
   * years of opening balance, net income, dividends and closing balance. Of
   * those four columns exactly one is computable from what this system
   * records, and it is this one: revenue less expense over the entries dated
   * inside each year.
   *
   * The arithmetic is deliberately the accounting definition rather than a
   * stored figure. Each journal line is joined to its account's `type`, so a
   * Revenue line's credit and an Expense line's debit are what drive the
   * result; a contra posting on either side (a credit note landing as a debit
   * to Revenue, a refunded expense as a credit) nets off correctly instead of
   * being counted as income. Grouping is by the year of `entry_date`, the date
   * the entry is *for*, not `created_at`, the date a row happened to be
   * written.
   *
   * Only `status = 'posted'` counts, matching the trial balance's own roll-up:
   * a draft entry has not hit the ledger, and treating one as income would
   * report money the books have not recognised.
   *
   * **What this endpoint does not return, because nothing records it:**
   * retained earnings itself. There is no retained-earnings account in the
   * chart of accounts (the only Equity account is `3000 Owner's Equity`), no
   * period-close table — the trial balance's own docstring notes its residual
   * *is* the unclosed net income — and no dividends or distributions table
   * anywhere in the schema. So an opening or closing retained-earnings balance
   * per year cannot be derived, and this endpoint does not invent one. It
   * reports the annual input to retained earnings and says so.
   *
   * Gated on `accounting:v`, like every other report here. */
  app.get('/accounting/reports/net-income-by-year', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'accounting', 'v')
    const range = parseRange(request)

    return withTenant(deps.db, principal, async (tx) => {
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

      const yearRows = await rows<{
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

      const years = yearRows.map((row) => {
        const revenue = num(row.revenue)
        const expense = num(row.expense)
        return {
          year: num(row.year),
          revenueHalalas: revenue,
          expenseHalalas: expense,
          netIncomeHalalas: revenue - expense,
          entryCount: num(row.entry_count),
        }
      })

      return {
        range,
        years,
        /* Said out loud so a client cannot read the absence of a column as
         * "it is zero".
         *
         * Two of the three became true in finance F2-08: `3100 Retained Earnings`
         * is an account the year-end close posts to, and `year_end_closes`
         * records every closed fiscal year. Neither is reported *here* —
         * `GET /accounting/year-end-closes` is the register, and the balance
         * comes with it — because the years below are grouped by the calendar
         * year of `entry_date` while a close belongs to a fiscal year, and
         * with `finance.fiscalYearStartMonth` set (D-001) those are not the
         * same buckets. A screen reads both endpoints rather than this one
         * pretending the buckets line up.
         *
         * Dividends are still nowhere in the schema, so that one stays
         * false — and stays a `false` rather than a zero. */
        retainedEarningsTracked: true,
        dividendsTracked: false,
        periodClosesTracked: true,
      }
    })
  })
}

/** The `?filter[status]=` a dashboard passes through, validated to a plain
 *  token so it can be interpolated safely and a garbage value is a 400. */
function statusFilter(request: FastifyRequest): string | null {
  const query = (request.query ?? {}) as Record<string, unknown>
  const raw = query['filter[status]'] ?? (query.filter as Record<string, unknown> | undefined)?.status
  if (raw === undefined || raw === '') return null
  if (typeof raw !== 'string' || !/^[a-z_]+$/.test(raw)) {
    throw badRequest('An invoice status filter must be a lowercase token.', 'filter[status]')
  }
  return raw
}

/** The driver returns bigint sums as strings and counts as numbers; both come
 *  back here as a plain number of halalas. A null (no rows) reads as zero. */
export function num(value: number | string | null | undefined): number {
  if (value == null) return 0
  return typeof value === 'number' ? value : Number(value)
}

