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
 *
 *  The rules live in `modules/finance/finance-reports.service.ts` and the
 *  queries in `modules/finance/finance-reports.repository.ts`; this file
 *  parses the request, checks the grant and hands back the report.
 */
import type { FastifyInstance, FastifyRequest } from 'fastify'
import { withTenant } from '../db/tenant'
import { badRequest } from '../http/errors'
import { principalOf } from '../http/context'
import { requirePermission } from '../security/permissions'
import type { Database } from '../db/client'
import type { Env } from '../env'
import * as reports from '../modules/finance/finance-reports.service'
import type { DateRange } from '../modules/finance/finance-reports.service'

export type { DateRange } from '../modules/finance/finance-reports.service'

export interface FinanceReportDeps {
  db: Database
  env: Env
}

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/

/** `?from=YYYY-MM-DD&to=YYYY-MM-DD`, either bound optional. A bad date is a 400
 *  rather than a silently-ignored filter, because a range that quietly does
 *  nothing looks exactly like a range that found everything. */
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

export function registerFinanceReportRoutes(app: FastifyInstance, deps: FinanceReportDeps): void {
  /* ----------------------------------------------------- GET /invoices/summary
   * What SalesReports and the invoice dashboards need: the period's invoiced,
   * paid, outstanding and VAT totals, computed over every invoice in scope
   * rather than the page on screen. `from`/`to` are the day each invoice was
   * issued (`issued_at`), as whole days in the organization's own time zone; a
   * draft has no issue date and is in no dated period. `period` adds what
   * happened in those dates whatever the invoice's own month: notes by the day
   * they were issued and cash by the day it was paid, the cash null without
   * `payments:v`. `vatHalalas` is the VAT on those invoices;
   * `outputVatHalalas` nets the notes as the VAT return does, and is null when
   * one status is asked for. Gated on
   * `invoices:v` — the same grant the Sales Reports card is shown under
   * (server/src/registry.ts, ReportSuite). */
  app.get('/invoices/summary', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'invoices', 'v')
    const range = parseRange(request)
    const status = statusFilter(request)

    return withTenant(deps.db, principal, (tx) => reports.invoiceSummary(tx, principal, range, status))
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

    return withTenant(deps.db, principal, (tx) => reports.taxReturn(tx, range))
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

    return withTenant(deps.db, principal, (tx) => reports.trialBalance(tx))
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

    return withTenant(deps.db, principal, (tx) => reports.netIncomeByYear(tx, range))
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
