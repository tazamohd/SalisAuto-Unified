/** Business-intelligence aggregates (BLK-013 wave 2, pack AA — Business
 *  Intelligence, BI Dashboard, Business Heatmaps, Profit Analysis, KPI
 *  Dashboard, Customer LTV Analysis).
 *
 *  Every figure is a server aggregate over the caller's RLS scope (§A10), from
 *  records the system keeps:
 *   - **Money earned and spent** is the posted ledger: `accountLedger` in
 *     `finance-statements.ts`, the same derivation the finance statements and
 *     `net-income-by-year` use, so a revenue figure here equals the Loss
 *     Account's for the same period.
 *   - **Invoiced value** is `invoices`, excluding the statuses that are not a
 *     sale (`INVOICE_NON_SALE_STATUSES`), dated by `issued_at` as a day in the
 *     organization's own time zone: the rule `/invoices/summary` and the tax
 *     return use. An invoice with no issue date is in no dated period.
 *   - **Workshop activity** is `job_cards` by `created_at` (opened). Nothing
 *     records when a job was *completed* — only its current status — so no
 *     "completed in period" figure is produced.
 *
 *  Dates: any other timestamp is read as a calendar date in UTC for period filters.
 *  The weekday × hour heatmap reads it in the organization's reporting time
 *  zone (D-016) when set, and in UTC — said so in the response — when not.
 *
 *  The BI endpoints are gated on `execreports:v` (owner, manager, accountant,
 *  superadmin, test — the audience of the existing BI Dashboard and Executive
 *  Reports). Every one of those roles already holds `accounting:v` and
 *  `invoices:v`, so this widens nothing. Customer value is gated on `crm:v`:
 *  a customer-relationship view whose audience (owner, manager, advisor,
 *  callcenter, superadmin, test) all already hold `invoices:v`.
 *
 *  This file is HTTP only. The figures are worked out in
 *  `modules/bi/bi-reports.service.ts` from the queries in
 *  `bi-reports.repository.ts`.
 */
import type { FastifyInstance } from 'fastify'
import type { Database } from '../db/client'
import { withTenant } from '../db/tenant'
import { principalOf } from '../http/context'
import {
  activityHeatmap,
  biOverview,
  customerValue,
  firstVisitConversion,
  monthRange,
  monthlyKpis,
  profitAnalysis,
  revenueByService,
} from '../modules/bi/bi-reports.service'
import { requirePermission } from '../security/permissions'

export interface BiReportDeps {
  db: Database
}

export function registerBiReportRoutes(app: FastifyInstance, deps: BiReportDeps): void {
  /* ---------------------------------------------------- GET /bi/reports/overview
   * The whole business for a period in one read: the ledger's P&L, invoicing,
   * workshop intake and customers — and the same split by month and by branch,
   * which the BI Dashboard charts. */
  app.get('/bi/reports/overview', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'execreports', 'v')

    return withTenant(deps.db, principal, (tx) => biOverview(tx, principal, request.query))
  })

  /* ----------------------------------------------------- GET /bi/reports/profit
   * Profit Analysis: the period's P&L per account (share of revenue in basis
   * points), per month and per branch. The totals are `accountLedger`'s, so
   * they equal the Loss Account's and `net-income-by-year`'s for the same
   * dates. Margins are left as the two integers they divide; `marginBps` is the
   * one division, rounded half away from zero, and is null without revenue. */
  app.get('/bi/reports/profit', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'execreports', 'v')

    return withTenant(deps.db, principal, (tx) => profitAnalysis(tx, principal, request.query))
  })

  /* ---------------------------------------------------- GET /bi/reports/heatmap
   * Where activity concentrates, from recorded timestamps: job cards opened and
   * invoices raised by weekday × hour (in the reporting time zone, D-016, or
   * UTC when unset), and by branch × month. Counts and invoiced value only —
   * a cell is what happened, never a rate. */
  app.get('/bi/reports/heatmap', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'execreports', 'v')

    return withTenant(deps.db, principal, (tx) => activityHeatmap(tx, principal, request.query))
  })

  /* ------------------------------------------------------- GET /bi/reports/kpis
   * One month's key figures against the organization's targets (D-010 …
   * D-015). Each KPI carries its actual as the integers it is made of, its
   * target when configured, and the decision id when not — never an invented
   * target. */
  app.get('/bi/reports/kpis', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'execreports', 'v')
    const range = monthRange(request.query)

    return withTenant(deps.db, principal, (tx) => monthlyKpis(tx, principal, range))
  })

  /* ---------------------------------------------- GET /crm/reports/customer-value
   * Customer LTV Analysis: what each customer has actually been invoiced over
   * the period — recorded spend, not a forecast. A forward-looking lifetime
   * value needs retention and margin assumptions nothing here records, so
   * `ltvModelled: false` and the screen calls the figure what it is.
   *
   * Lapsing needs a threshold (D-017); unset, `lapsing` is null rather than a
   * count against a number this code chose. The top decile is the ⌈n/10⌉
   * highest-spending customers, a ranking over the real figures. Rows are the
   * 100 highest; every total is over all of them. */
  app.get('/crm/reports/customer-value', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'crm', 'v')

    return withTenant(deps.db, principal, (tx) => customerValue(tx, principal, request.query))
  })

  /* ---------------------------------------- GET /bi/reports/revenue-by-service
   * Revenue by canned job / service category, taken from the **paid invoice
   * lines** of the period: the lines of every invoice that is a sale
   * and has money recorded against it, dated by `issued_at` —
   * the same rule `/invoices/summary` and the rest of this file use.
   *
   * How a line is attributed to a category, and why it is the only rule
   * available: nothing in the schema links an invoice line to a canned job.
   * `canned_job_lines` are copied verbatim into an estimate when a package is
   * applied (`drizzle` comment on the table) and are never referenced live
   * afterwards, so a catalog price change cannot move an invoice someone
   * already priced from it — which also means there is no id to join on. The
   * recorded trace of a package on an invoice is therefore the line's own
   * description, and that is what is matched, case- and space-insensitively,
   * against the catalog's bundle lines.
   *
   * A line is counted in a category only when its description matches bundle
   * lines belonging to **exactly one** category in this organization. A
   * description that two categories both contain, or that no package contains,
   * is `Uncategorised` — a real amount, shown in its own row rather than
   * dropped or guessed into the nearest category. Everything sums to the
   * invoices' own subtotals; `reconciliation` carries both sides of that
   * identity so a reader can check it rather than take it.
   *
   * Rounding: a line's value is `qty × unit price` in milli-halalas, and a
   * category's is that group's sum divided by 1000 once, half-up — the same
   * arithmetic `computeInvoiceTotals` applies to an invoice. Each category is
   * divided once, so the categories can differ from the invoice-side total by
   * the rounding of each group; `netRoundingHalalas` and `paidRoundingHalalas`
   * are exactly that difference, not a gap.
   *
   * `paidHalalas` per category is the money received on those lines' invoices,
   * shared out in proportion to each line's share of its invoice's own net
   * subtotal — a part-paid invoice splits, and its shares add back to its
   * `paid_halalas` exactly. A fully discounted invoice cannot have money
   * against it, so no line is ever left without a share.
   *
   * Gated on `execreports:v` with the rest of the BI reads. */
  app.get('/bi/reports/revenue-by-service', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'execreports', 'v')

    return withTenant(deps.db, principal, (tx) => revenueByService(tx, principal, request.query))
  })

  /* ------------------------------------ GET /crm/reports/first-visit-conversion
   * First-Visit Conversion, from the customers' own visit records.
   *
   * **The definition this report uses, stated once so the screen and the test
   * read the same sentence:**
   *
   * - A **visit** is a job card. A job card is the record of a workshop visit;
   *   an invoice is a billing document, and a customer may have one without a
   *   visit, so nothing here is derived from money.
   * - A customer's **first visit** is their earliest recorded job card, read as
   *   a UTC calendar date (`created_at`). The cohort of a period is the
   *   customers whose first visit falls inside it.
   * - A customer is **converted** when they have a *further* job card — one
   *   opened strictly after the first — no more than N days after it, where N
   *   is `crm.firstVisitReturnDays` (D-018).
   *
   * N is the organization's, and there is no default for it, for the same
   * reason D-017 has none: a window this code chose would be a definition
   * nobody made. While it is unset the cohort is still reported — it is a
   * count of recorded first visits, not a judgement — but nobody is counted as
   * converted and no rate is produced; `converted` and every rate are null and
   * the decision id travels with them.
   *
   * `returnedEver` is the same cohort counted without the window: anyone who
   * came back at all. The two figures together say whether a rate is limited
   * by the window or by the customers who never came back.
   *
   * The trend is by month of **first** visit, the cohort's own month, not by
   * month of the return: a conversion is attributed to the month the customer
   * arrived in, and a later month never revises an earlier one. A month
   * appears only when a first visit falls in it.
   *
   * Gated on `crm:v`, beside `GET /crm/reports/customer-value`, on the same
   * screen. */
  app.get('/crm/reports/first-visit-conversion', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'crm', 'v')

    return withTenant(deps.db, principal, (tx) => firstVisitConversion(tx, principal, request.query))
  })
}
