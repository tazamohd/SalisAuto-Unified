/** Business-intelligence reports: the rules behind the aggregates (BLK-013 wave 2, pack AA — Business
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
 *  callcenter, superadmin, test) all already hold `invoices:v`. The route
 *  checks those grants before any of this runs.
 *
 *  Queries live in `bi-reports.repository.ts`; this file turns their sums
 *  into figures, rates and targets.
 */
import type { Principal, Tx } from '../../db/tenant'
import { INVOICE_NON_SALE_STATUSES } from '@salis/contract'
import { orgTimeZone } from '../../db/org-timezone'
import { badRequest } from '../../http/errors'
import { readOrgDecision } from '../../services/org-decisions'
import {
  accountLedger,
  classTotals,
  includesCarried,
  num,
  resolvePeriod,
  type Period,
} from '../finance/finance-statements.service'
import { periodActivity } from '../finance/finance-reports.service'
import * as repo from './bi-reports.repository'

/** Revenue and expense per month and per branch from posted journal lines,
 *  on the natural side — the ledger's P&L, split. */
async function ledgerSplits(tx: Tx, period: Period) {
  const { byMonth, byBranch } = await repo.ledgerSplitRows(tx, period)
  return {
    byMonth: byMonth.map((r) => ({
      month: r.month,
      revenueHalalas: num(r.revenue),
      expenseHalalas: num(r.expense),
      netIncomeHalalas: num(r.revenue) - num(r.expense),
    })),
    byBranch: byBranch.map((r) => ({
      branchId: r.branch_id,
      branchName: r.branch_name,
      revenueHalalas: num(r.revenue),
      expenseHalalas: num(r.expense),
      netIncomeHalalas: num(r.revenue) - num(r.expense),
    })),
  }
}


export function monthRange(rawQuery: unknown): { month: string; from: string; to: string } {
  const query = (rawQuery ?? {}) as Record<string, unknown>
  const raw = query.month
  let month: string
  if (raw === undefined || raw === '') {
    month = new Date().toISOString().slice(0, 7)
  } else if (typeof raw === 'string' && /^\d{4}-(0[1-9]|1[0-2])$/.test(raw)) {
    month = raw
  } else {
    throw badRequest('"month" must be YYYY-MM.', 'month')
  }
  const [y, m] = month.split('-').map(Number) as [number, number]
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate()
  return { month, from: `${month}-01`, to: `${month}-${String(last).padStart(2, '0')}` }
}

/** The whole business for a period in one read: the ledger's P&L, invoicing,
 *  workshop intake and customers — and the same split by month and by branch,
 *  which the BI Dashboard charts. */
export async function biOverview(tx: Tx, principal: Principal, query: unknown) {
  const period = await resolvePeriod(tx, principal, query)
  const classes = classTotals(await accountLedger(tx, period, includesCarried(principal)))
  const splits = await ledgerSplits(tx, period)

  const timeZone = await orgTimeZone(tx, principal.orgId)
  const inv = await repo.invoiceTotals(tx, period, timeZone)
  const invByMonth = await repo.invoicesByMonth(tx, period, timeZone)
  const jobsByStatus = await repo.jobsByStatus(tx, period)
  const jobsByMonth = await repo.jobsByMonth(tx, period)
  const cust = await repo.customerCounts(tx, period)
  const appt = await repo.appointmentCount(tx, period)

  /* One row per month any source has activity in. */
  const months = new Map<string, {
    month: string
    revenueHalalas: number
    expenseHalalas: number
    netIncomeHalalas: number
    invoiceCount: number
    invoicedHalalas: number
    jobsOpened: number
  }>()
  const monthRow = (month: string) => {
    let row = months.get(month)
    if (!row) {
      row = { month, revenueHalalas: 0, expenseHalalas: 0, netIncomeHalalas: 0, invoiceCount: 0, invoicedHalalas: 0, jobsOpened: 0 }
      months.set(month, row)
    }
    return row
  }
  for (const m of splits.byMonth) Object.assign(monthRow(m.month), m)
  for (const m of invByMonth) {
    const row = monthRow(m.month)
    row.invoiceCount = num(m.count)
    row.invoicedHalalas = num(m.invoiced)
  }
  for (const m of jobsByMonth) monthRow(m.month).jobsOpened = num(m.count)

  const invoiced = num(inv?.invoiced)
  const paid = num(inv?.paid)
  const activity = await periodActivity(tx, principal, period, invoiced, timeZone)
  const revenue = classes.Revenue.movementHalalas
  const expense = classes.Expense.movementHalalas

  return {
    period,
    ledger: { revenueHalalas: revenue, expenseHalalas: expense, netIncomeHalalas: revenue - expense },
    invoices: {
      count: num(inv?.count),
      invoicedHalalas: invoiced,
      paidHalalas: paid,
      outstandingHalalas: num(inv?.outstanding),
      /* The period's notes and cash, each by its own date: the same figures
       * `/invoices/summary` returns as `period`. */
      ...activity,
    },
    jobs: {
      opened: jobsByStatus.reduce((s, r) => s + num(r.count), 0),
      byStatus: jobsByStatus.map((r) => ({ status: r.status, count: num(r.count) })),
    },
    customers: { total: num(cust?.total), addedInPeriod: num(cust?.added) },
    appointments: { scheduledInPeriod: num(appt?.count) },
    monthly: [...months.values()].sort((a, b) => a.month.localeCompare(b.month)),
    byBranch: splits.byBranch,
    completionDatesTracked: false,
  }
}

/** Profit Analysis: the period's P&L per account (share of revenue in basis
 *  points), per month and per branch. The totals are `accountLedger`'s, so
 *  they equal the Loss Account's for the same dates. `marginBps` is the one
 *  division, rounded half away from zero, and is null without revenue. */
export async function profitAnalysis(tx: Tx, principal: Principal, query: unknown) {
  const period = await resolvePeriod(tx, principal, query)
  const ledger = await accountLedger(tx, period, includesCarried(principal))
  const classes = classTotals(ledger)
  const revenue = classes.Revenue.movementHalalas
  const expense = classes.Expense.movementHalalas
  const net = revenue - expense
  const bps = (part: number): number | null =>
    revenue === 0 ? null : Math.round((part * 10_000) / revenue)
  const splits = await ledgerSplits(tx, period)

  return {
    period,
    revenueHalalas: revenue,
    expenseHalalas: expense,
    netIncomeHalalas: net,
    marginBps: bps(net),
    accounts: ledger
      .filter((a) => a.type === 'Revenue' || a.type === 'Expense')
      .map((a) => ({
        code: a.code,
        name: a.name,
        type: a.type,
        amountHalalas: a.movementHalalas,
        shareOfRevenueBps: bps(a.movementHalalas),
      })),
    byMonth: splits.byMonth,
    byBranch: splits.byBranch,
  }
}

/** Where activity concentrates: job cards opened and invoices issued by
 *  weekday × hour (in the reporting time zone, D-016, or UTC when unset), and
 *  by branch × month. Counts and invoiced value only — never a rate. */
export async function activityHeatmap(tx: Tx, principal: Principal, query: unknown) {
  const period = await resolvePeriod(tx, principal, query)
  const zone = await readOrgDecision(tx, principal.orgId, 'bi.reportingTimeZone')
  const tz = zone ?? 'UTC'
  const { jobsGrid, invoiceGrid, jobsBranch, invoiceBranch } = await repo.heatmapRows(
    tx,
    period,
    tz,
    await orgTimeZone(tx, principal.orgId),
  )

  return {
    period,
    timeZone: tz,
    timeZoneConfigured: zone !== null,
    timeZoneDecision: 'D-016',
    /* 0 = Sunday … 6 = Saturday, as PostgreSQL's `dow`. */
    weekdayHour: {
      jobsOpened: jobsGrid.map((r) => ({ weekday: num(r.dow), hour: num(r.hour), count: num(r.count) })),
      invoicesRaised: invoiceGrid.map((r) => ({
        weekday: num(r.dow),
        hour: num(r.hour),
        count: num(r.count),
        invoicedHalalas: num(r.invoiced),
      })),
    },
    branchMonth: {
      jobsOpened: jobsBranch.map((r) => ({
        branchId: r.branch_id,
        branchName: r.branch_name,
        month: r.month,
        count: num(r.count),
      })),
      invoicesRaised: invoiceBranch.map((r) => ({
        branchId: r.branch_id,
        branchName: r.branch_name,
        month: r.month,
        count: num(r.count),
        invoicedHalalas: num(r.invoiced),
      })),
    },
  }
}

/** One month's key figures against the organization's targets (D-010 …
 *  D-015). Each KPI carries its actual as the integers it is made of, its
 *  target when configured, and the decision id when not — never an invented
 *  target. */
export async function monthlyKpis(
  tx: Tx,
  principal: Principal,
  range: { month: string; from: string; to: string },
) {
  const period = { from: range.from, to: range.to }
  const classes = classTotals(await accountLedger(tx, period, includesCarried(principal)))
  const revenue = classes.Revenue.movementHalalas
  const expense = classes.Expense.movementHalalas

  const inv = await repo.invoiceTotals(tx, period, await orgTimeZone(tx, principal.orgId))
  const jobs = await repo.jobsOpened(tx, period)
  const fb = await repo.feedbackTotals(tx, period)

  const target = async (key: Parameters<typeof readOrgDecision>[2]) =>
    (await readOrgDecision(tx, principal.orgId, key)) as number | null

  const invoiceCount = num(inv?.count)
  const invoiced = num(inv?.invoiced)
  const paid = num(inv?.paid)
  const rated = num(fb?.rated)

  const kpi = (
    key: string,
    unit: 'halalas' | 'count' | 'bps' | 'tenths',
    actual: number | null,
    parts: Record<string, number>,
    settingKey: Parameters<typeof readOrgDecision>[2],
    decision: string,
    value: number | null,
  ) => ({ key, unit, actual, parts, settingKey, decision, target: value, targetConfigured: value !== null })

  return {
    month: range.month,
    period: { from: range.from, to: range.to },
    kpis: [
      kpi('revenue', 'halalas', revenue, { revenueHalalas: revenue }, 'kpi.monthlyRevenueTargetHalalas', 'D-010',
        await target('kpi.monthlyRevenueTargetHalalas')),
      kpi('jobsOpened', 'count', num(jobs?.count), { jobsOpened: num(jobs?.count) }, 'kpi.monthlyJobsOpenedTarget', 'D-011',
        await target('kpi.monthlyJobsOpenedTarget')),
      kpi('averageInvoice', 'halalas', invoiceCount === 0 ? null : Math.round(invoiced / invoiceCount),
        { invoicedHalalas: invoiced, invoiceCount }, 'kpi.averageInvoiceTargetHalalas', 'D-012',
        await target('kpi.averageInvoiceTargetHalalas')),
      kpi('collectionRate', 'bps', invoiced === 0 ? null : Math.round((paid * 10_000) / invoiced),
        { paidHalalas: paid, invoicedHalalas: invoiced }, 'kpi.collectionRateTargetBps', 'D-013',
        await target('kpi.collectionRateTargetBps')),
      kpi('customerRating', 'tenths', rated === 0 ? null : Math.round((num(fb?.total) * 10) / rated),
        { ratingSum: num(fb?.total), ratedCount: rated }, 'kpi.customerRatingTargetTenths', 'D-014',
        await target('kpi.customerRatingTargetTenths')),
      kpi('netMargin', 'bps', revenue === 0 ? null : Math.round(((revenue - expense) * 10_000) / revenue),
        { revenueHalalas: revenue, netIncomeHalalas: revenue - expense }, 'kpi.netMarginTargetBps', 'D-015',
        await target('kpi.netMarginTargetBps')),
    ],
  }
}

/** Customer LTV Analysis: what each customer has actually been invoiced over
 *  the period — recorded spend, not a forecast (`ltvModelled: false`).
 *  Lapsing needs a threshold (D-017); unset, `lapsing` is null. The top
 *  decile is the ⌈n/10⌉ highest-spending customers. Rows are the 100
 *  highest; every total is over all of them. */
export async function customerValue(tx: Tx, principal: Principal, query: unknown) {
  const period = await resolvePeriod(tx, principal, query)
  const lapseDays = await readOrgDecision(tx, principal.orgId, 'crm.lapsedCustomerDays')

  const perCustomer = await repo.customerValueRows(tx, period, await orgTimeZone(tx, principal.orgId))

  const today = new Date().toISOString().slice(0, 10)
  const cutoff =
    lapseDays === null
      ? null
      : new Date(Date.parse(`${today}T00:00:00Z`) - lapseDays * 86_400_000).toISOString().slice(0, 10)

  const all = perCustomer.map((r) => ({
    customerId: r.customer_id,
    name: r.name,
    invoiceCount: num(r.invoices),
    invoicedHalalas: num(r.invoiced),
    paidHalalas: num(r.paid),
    jobCards: num(r.jobs),
    firstInvoiceOn: r.first_date,
    lastInvoiceOn: r.last_date,
    lastInvoiceEverOn: r.last_ever,
    /* No issue date on any of their invoices: when they last came is unknown. */
    lapsing: cutoff === null || r.last_ever === null ? null : r.last_ever < cutoff,
  }))

  const n = all.length
  const decile = Math.ceil(n / 10)
  const top = all.slice(0, decile)
  const total = all.reduce((s, c) => s + c.invoicedHalalas, 0)

  return {
    period,
    ltvModelled: false,
    lapse: { days: lapseDays, configured: lapseDays !== null, decision: 'D-017', cutoff },
    counted: {
      customers: n,
      invoicedHalalas: total,
      repeatCustomers: all.filter((c) => c.invoiceCount >= 2).length,
      topDecileCustomers: decile,
      topDecileInvoicedHalalas: top.reduce((s, c) => s + c.invoicedHalalas, 0),
      lapsing: cutoff === null ? null : all.filter((c) => c.lapsing).length,
    },
    rows: all.slice(0, 100),
    rowLimit: 100,
  }
}

/** Revenue by canned-job category from the period's paid invoice lines, with
 *  a reconciliation that carries both sides of the identity (categories sum
 *  to the invoices' own subtotals, less each group's rounding). */
export async function revenueByService(tx: Tx, principal: Principal, query: unknown) {
  const period = await resolvePeriod(tx, principal, query)

  const { byCategory, totals: t } = await repo.revenueByServiceRows(
    tx,
    period,
    await orgTimeZone(tx, principal.orgId),
  )

  const lineNet = num(t?.net)
  const invoiceSubtotal = num(t?.subtotal)
  const invoicePaid = num(t?.paid)
  const categories = byCategory.map((r) => ({
    category: r.category,
    lines: num(r.lines),
    invoices: num(r.invoices),
    netHalalas: num(r.net),
    paidHalalas: num(r.paid),
    shareOfNetBps: lineNet === 0 ? null : Math.round((num(r.net) * 10_000) / lineNet),
    shareOfPaidBps: invoicePaid === 0 ? null : Math.round((num(r.paid) * 10_000) / invoicePaid),
  }))
  const categoryNet = categories.reduce((s, c) => s + c.netHalalas, 0)
  const categoryPaid = categories.reduce((s, c) => s + c.paidHalalas, 0)
  const uncategorised = categories.find((c) => c.category === 'uncategorised')

  return {
    period,
    basis: {
      invoices: 'paid',
      datedBy: 'invoices.issued_at',
      excludedStatuses: [...INVOICE_NON_SALE_STATUSES],
      categorySource: 'canned_jobs.category',
      attribution:
        'A line is counted in a category when its description matches a canned-job bundle line belonging to exactly one category in this organization. Every other line is Uncategorised.',
    },
    byCategory: categories,
    uncategorised: uncategorised
      ? { lines: uncategorised.lines, netHalalas: uncategorised.netHalalas, paidHalalas: uncategorised.paidHalalas }
      : { lines: 0, netHalalas: 0, paidHalalas: 0 },
    reconciliation: {
      invoices: num(t?.invoices),
      lines: num(t?.lines),
      /* The invoices' own subtotals, and the same lines re-added here. */
      invoiceSubtotalHalalas: invoiceSubtotal,
      lineNetHalalas: lineNet,
      categoryNetHalalas: categoryNet,
      netRoundingHalalas: categoryNet - lineNet,
      invoicePaidHalalas: invoicePaid,
      categoryPaidHalalas: categoryPaid,
      paidRoundingHalalas: categoryPaid - invoicePaid,
    },
  }
}

/** First-Visit Conversion from the customers' own visit records (job cards).
 *  With no return window configured (D-018) the cohort is still counted, but
 *  `converted` and every conversion rate are null. By month of first visit. */
export async function firstVisitConversion(tx: Tx, principal: Principal, query: unknown) {
  const period = await resolvePeriod(tx, principal, query)
  const returnDays = (await readOrgDecision(
    tx,
    principal.orgId,
    'crm.firstVisitReturnDays',
  )) as number | null

  const bps = (part: number, whole: number) => (whole === 0 ? null : Math.round((part * 10_000) / whole))

  const { monthly, totals } = await repo.firstVisitRows(tx, period, returnDays)

  const firstVisits = num(totals?.first_visits)
  const converted = returnDays === null ? null : num(totals?.converted)
  const returnedEver = num(totals?.returned_ever)

  return {
    period,
    definition: {
      visit: 'A visit is a job card — the record of a workshop visit. An invoice is a billing document and is not used here.',
      firstVisit:
        'A customer’s first visit is their earliest recorded job card, read as a UTC calendar date. The cohort of a period is the customers whose first visit falls inside it.',
      converted:
        'A customer counts as converted when a further job card — one opened strictly after the first — was opened within the return window below.',
      datedBy: 'job_cards.created_at (UTC calendar date)',
      byMonth: 'By month of first visit, so a later return never revises an earlier month.',
    },
    returnWindow: {
      days: returnDays,
      configured: returnDays !== null,
      decision: 'D-018',
      settingKey: 'crm.firstVisitReturnDays',
    },
    counts: {
      firstVisits,
      converted,
      returnedEver,
      conversionRateBps: converted === null ? null : bps(converted, firstVisits),
      returnedEverRateBps: bps(returnedEver, firstVisits),
    },
    byMonth: monthly.map((r) => {
      const visitsInMonth = num(r.first_visits)
      const convertedInMonth = returnDays === null ? null : num(r.converted)
      const everInMonth = num(r.returned_ever)
      return {
        month: r.month,
        firstVisits: visitsInMonth,
        converted: convertedInMonth,
        returnedEver: everInMonth,
        conversionRateBps: convertedInMonth === null ? null : bps(convertedInMonth, visitsInMonth),
        returnedEverRateBps: bps(everInMonth, visitsInMonth),
      }
    }),
    /* The monthly split sums back to the period's counts. */
    monthlyReconciles: monthly.reduce((s, r) => s + num(r.first_visits), 0) === firstVisits,
  }
}
