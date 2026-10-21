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
 *   - **Invoiced value** is `invoices`, excluding `draft` and `cancelled` (the
 *     rule the tax return and the technician leaderboard use), dated by
 *     `created_at` — the date the invoice was raised, which `/invoices/summary`
 *     filters on too.
 *   - **Workshop activity** is `job_cards` by `created_at` (opened). Nothing
 *     records when a job was *completed* — only its current status — so no
 *     "completed in period" figure is produced.
 *
 *  Dates: a timestamp is read as a calendar date in UTC for period filters.
 *  The weekday × hour heatmap reads it in the organization's reporting time
 *  zone (D-016) when set, and in UTC — said so in the response — when not.
 *
 *  The BI endpoints are gated on `execreports:v` (owner, manager, accountant,
 *  superadmin, test — the audience of the existing BI Dashboard and Executive
 *  Reports). Every one of those roles already holds `accounting:v` and
 *  `invoices:v`, so this widens nothing. Customer value is gated on `crm:v`:
 *  a customer-relationship view whose audience (owner, manager, advisor,
 *  callcenter, superadmin, test) all already hold `invoices:v`.
 */
import { sql, type SQL, type SQLWrapper } from 'drizzle-orm'
import type { FastifyInstance, FastifyRequest } from 'fastify'
import type { Database } from '../db/client'
import {
  appointments,
  branches,
  cannedJobLines,
  cannedJobs,
  chartOfAccounts,
  customerFeedback,
  customers,
  invoiceLines,
  invoices,
  jobCards,
  journalEntries,
  journalLines,
} from '../db/schema'
import { QTY_SCALE } from '@salis/contract'
import { withTenant, type Tx } from '../db/tenant'
import { badRequest } from '../http/errors'
import { principalOf } from '../http/context'
import { requirePermission } from '../security/permissions'
import { readOrgDecision } from './org-decisions'
import {
  accountLedger,
  classTotals,
  includesCarried,
  num,
  resolvePeriod,
  rows,
  type Period,
} from './finance-statements'

export interface BiReportDeps {
  db: Database
}

/** A timestamp column's UTC calendar date inside the period. */
function onDate(column: SQLWrapper, period: { from: string | null; to: string | null }): SQL {
  const d = sql`(${column} at time zone 'UTC')::date`
  const parts: SQL[] = []
  if (period.from) parts.push(sql`${d} >= ${period.from}::date`)
  if (period.to) parts.push(sql`${d} <= ${period.to}::date`)
  return parts.length ? sql.join(parts, sql` and `) : sql`true`
}

/** A `date` column inside the period. */
function onDay(column: SQLWrapper, period: { from: string | null; to: string | null }): SQL {
  const parts: SQL[] = []
  if (period.from) parts.push(sql`${column} >= ${period.from}::date`)
  if (period.to) parts.push(sql`${column} <= ${period.to}::date`)
  return parts.length ? sql.join(parts, sql` and `) : sql`true`
}

const LIVE_INVOICE = sql`${invoices.deletedAt} is null and ${invoices.status} not in ('draft', 'cancelled')`

/** `QTY_SCALE` as SQL rather than a bound parameter: it is a scale factor in
 *  the middle of a numeric product, where an untyped `$n` has nothing for the
 *  planner to infer a type from. */
const QTY_SCALE_SQL = sql.raw(String(QTY_SCALE))

/** Revenue and expense per month and per branch from posted journal lines,
 *  on the natural side — the ledger's P&L, split. */
async function ledgerSplits(tx: Tx, period: Period) {
  const inPeriod = onDay(journalEntries.entryDate, period)
  const base = sql`
    from ${journalLines}
    join ${journalEntries}
      on ${journalEntries.id} = ${journalLines.journalEntryId}
     and ${journalEntries.orgId} = ${journalLines.orgId}
    join ${chartOfAccounts}
      on ${chartOfAccounts.code} = ${journalLines.accountCode}
     and ${chartOfAccounts.orgId} = ${journalLines.orgId}
    where ${journalLines.deletedAt} is null
      and ${journalEntries.deletedAt} is null
      and ${chartOfAccounts.deletedAt} is null
      and ${journalEntries.status} = 'posted'
      and ${chartOfAccounts.type} in ('Revenue', 'Expense')
      and ${inPeriod}`
  const revenue = sql`coalesce(sum(case when ${chartOfAccounts.type} = 'Revenue' then ${journalLines.creditHalalas} - ${journalLines.debitHalalas} else 0 end), 0)::bigint`
  const expense = sql`coalesce(sum(case when ${chartOfAccounts.type} = 'Expense' then ${journalLines.debitHalalas} - ${journalLines.creditHalalas} else 0 end), 0)::bigint`

  const byMonth = await rows<{ month: string; revenue: number; expense: number }>(
    tx,
    sql`select to_char(${journalEntries.entryDate}, 'YYYY-MM') as month, ${revenue} as revenue, ${expense} as expense
        ${base} group by 1 order by 1`,
  )
  const byBranch = await rows<{ branch_id: string | null; branch_name: string | null; revenue: number; expense: number }>(
    tx,
    sql`select ${journalLines.branchId} as branch_id,
               (select ${branches.name} from ${branches} where ${branches.id} = ${journalLines.branchId}) as branch_name,
               ${revenue} as revenue, ${expense} as expense
        ${base} group by ${journalLines.branchId} order by 2 nulls last`,
  )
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

function monthRange(request: FastifyRequest): { month: string; from: string; to: string } {
  const query = (request.query ?? {}) as Record<string, unknown>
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

export function registerBiReportRoutes(app: FastifyInstance, deps: BiReportDeps): void {
  /* ---------------------------------------------------- GET /bi/reports/overview
   * The whole business for a period in one read: the ledger's P&L, invoicing,
   * workshop intake and customers — and the same split by month and by branch,
   * which the BI Dashboard charts. */
  app.get('/bi/reports/overview', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'execreports', 'v')

    return withTenant(deps.db, principal, async (tx) => {
      const period = await resolvePeriod(tx, principal, request)
      const classes = classTotals(await accountLedger(tx, period, includesCarried(principal)))
      const splits = await ledgerSplits(tx, period)

      const [inv] = await rows<{ count: number; invoiced: number; paid: number }>(tx, sql`
        select count(*)::int as count,
               coalesce(sum(${invoices.totalHalalas}), 0)::bigint as invoiced,
               coalesce(sum(${invoices.paidHalalas}), 0)::bigint as paid
          from ${invoices}
         where ${LIVE_INVOICE} and ${onDate(invoices.createdAt, period)}
      `)
      const invByMonth = await rows<{ month: string; count: number; invoiced: number }>(tx, sql`
        select to_char((${invoices.createdAt} at time zone 'UTC')::date, 'YYYY-MM') as month,
               count(*)::int as count,
               coalesce(sum(${invoices.totalHalalas}), 0)::bigint as invoiced
          from ${invoices}
         where ${LIVE_INVOICE} and ${onDate(invoices.createdAt, period)}
         group by 1 order by 1
      `)
      const jobsByStatus = await rows<{ status: string; count: number }>(tx, sql`
        select ${jobCards.status} as status, count(*)::int as count
          from ${jobCards}
         where ${jobCards.deletedAt} is null and ${onDate(jobCards.createdAt, period)}
         group by 1 order by 1
      `)
      const jobsByMonth = await rows<{ month: string; count: number }>(tx, sql`
        select to_char((${jobCards.createdAt} at time zone 'UTC')::date, 'YYYY-MM') as month, count(*)::int as count
          from ${jobCards}
         where ${jobCards.deletedAt} is null and ${onDate(jobCards.createdAt, period)}
         group by 1 order by 1
      `)
      const [cust] = await rows<{ total: number; added: number }>(tx, sql`
        select count(*)::int as total,
               count(*) filter (where ${onDate(customers.createdAt, period)})::int as added
          from ${customers}
         where ${customers.deletedAt} is null
      `)
      const [appt] = await rows<{ count: number }>(tx, sql`
        select count(*)::int as count from ${appointments}
         where ${appointments.deletedAt} is null and ${onDay(appointments.scheduledDate, period)}
      `)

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
      const revenue = classes.Revenue.movementHalalas
      const expense = classes.Expense.movementHalalas

      return {
        period,
        ledger: { revenueHalalas: revenue, expenseHalalas: expense, netIncomeHalalas: revenue - expense },
        invoices: {
          count: num(inv?.count),
          invoicedHalalas: invoiced,
          paidHalalas: paid,
          outstandingHalalas: invoiced - paid,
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
    })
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

    return withTenant(deps.db, principal, async (tx) => {
      const period = await resolvePeriod(tx, principal, request)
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
    })
  })

  /* ---------------------------------------------------- GET /bi/reports/heatmap
   * Where activity concentrates, from recorded timestamps: job cards opened and
   * invoices raised by weekday × hour (in the reporting time zone, D-016, or
   * UTC when unset), and by branch × month. Counts and invoiced value only —
   * a cell is what happened, never a rate. */
  app.get('/bi/reports/heatmap', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'execreports', 'v')

    return withTenant(deps.db, principal, async (tx) => {
      const period = await resolvePeriod(tx, principal, request)
      const zone = await readOrgDecision(tx, principal.orgId, 'bi.reportingTimeZone')
      const tz = zone ?? 'UTC'
      const local = (c: SQLWrapper) => sql`(${c} at time zone ${tz})`

      const jobsGrid = await rows<{ dow: number; hour: number; count: number }>(tx, sql`
        select extract(dow from ${local(jobCards.createdAt)})::int as dow,
               extract(hour from ${local(jobCards.createdAt)})::int as hour,
               count(*)::int as count
          from ${jobCards}
         where ${jobCards.deletedAt} is null and ${onDate(jobCards.createdAt, period)}
         group by 1, 2 order by 1, 2
      `)
      const invoiceGrid = await rows<{ dow: number; hour: number; count: number; invoiced: number }>(tx, sql`
        select extract(dow from ${local(invoices.createdAt)})::int as dow,
               extract(hour from ${local(invoices.createdAt)})::int as hour,
               count(*)::int as count,
               coalesce(sum(${invoices.totalHalalas}), 0)::bigint as invoiced
          from ${invoices}
         where ${LIVE_INVOICE} and ${onDate(invoices.createdAt, period)}
         group by 1, 2 order by 1, 2
      `)
      const branchName = (col: SQLWrapper) =>
        sql`(select ${branches.name} from ${branches} where ${branches.id} = ${col})`
      const jobsBranch = await rows<{ branch_id: string | null; branch_name: string | null; month: string; count: number }>(tx, sql`
        select ${jobCards.branchId} as branch_id, ${branchName(jobCards.branchId)} as branch_name,
               to_char((${jobCards.createdAt} at time zone 'UTC')::date, 'YYYY-MM') as month,
               count(*)::int as count
          from ${jobCards}
         where ${jobCards.deletedAt} is null and ${onDate(jobCards.createdAt, period)}
         group by 1, 3 order by 3, 2
      `)
      const invoiceBranch = await rows<{ branch_id: string | null; branch_name: string | null; month: string; count: number; invoiced: number }>(tx, sql`
        select ${invoices.branchId} as branch_id, ${branchName(invoices.branchId)} as branch_name,
               to_char((${invoices.createdAt} at time zone 'UTC')::date, 'YYYY-MM') as month,
               count(*)::int as count,
               coalesce(sum(${invoices.totalHalalas}), 0)::bigint as invoiced
          from ${invoices}
         where ${LIVE_INVOICE} and ${onDate(invoices.createdAt, period)}
         group by 1, 3 order by 3, 2
      `)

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
    })
  })

  /* ------------------------------------------------------- GET /bi/reports/kpis
   * One month's key figures against the organization's targets (D-010 …
   * D-015). Each KPI carries its actual as the integers it is made of, its
   * target when configured, and the decision id when not — never an invented
   * target. */
  app.get('/bi/reports/kpis', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'execreports', 'v')
    const range = monthRange(request)

    return withTenant(deps.db, principal, async (tx) => {
      const period = { from: range.from, to: range.to }
      const classes = classTotals(await accountLedger(tx, period, includesCarried(principal)))
      const revenue = classes.Revenue.movementHalalas
      const expense = classes.Expense.movementHalalas

      const [inv] = await rows<{ count: number; invoiced: number; paid: number }>(tx, sql`
        select count(*)::int as count,
               coalesce(sum(${invoices.totalHalalas}), 0)::bigint as invoiced,
               coalesce(sum(${invoices.paidHalalas}), 0)::bigint as paid
          from ${invoices}
         where ${LIVE_INVOICE} and ${onDate(invoices.createdAt, period)}
      `)
      const [jobs] = await rows<{ count: number }>(tx, sql`
        select count(*)::int as count from ${jobCards}
         where ${jobCards.deletedAt} is null and ${onDate(jobCards.createdAt, period)}
      `)
      const [fb] = await rows<{ rated: number; total: number }>(tx, sql`
        select count(*)::int as rated, coalesce(sum(${customerFeedback.rating}), 0)::bigint as total
          from ${customerFeedback}
         where ${customerFeedback.deletedAt} is null and ${onDate(customerFeedback.createdAt, period)}
      `)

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
    })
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

    return withTenant(deps.db, principal, async (tx) => {
      const period = await resolvePeriod(tx, principal, request)
      const lapseDays = await readOrgDecision(tx, principal.orgId, 'crm.lapsedCustomerDays')

      const perCustomer = await rows<{
        customer_key: string
        customer_id: string | null
        name: string
        invoices: number
        invoiced: number
        paid: number
        first_date: string
        last_date: string
        last_ever: string
        jobs: number
      }>(tx, sql`
        with inv as (
          select coalesce(${invoices.customerId}, 'name:' || lower(${invoices.customerName})) as customer_key,
                 max(${invoices.customerId}) as customer_id,
                 max(${invoices.customerName}) as name,
                 count(*)::int as invoices,
                 coalesce(sum(${invoices.totalHalalas}), 0)::bigint as invoiced,
                 coalesce(sum(${invoices.paidHalalas}), 0)::bigint as paid,
                 min((${invoices.createdAt} at time zone 'UTC')::date)::text as first_date,
                 max((${invoices.createdAt} at time zone 'UTC')::date)::text as last_date
            from ${invoices}
           where ${LIVE_INVOICE} and ${onDate(invoices.createdAt, period)}
           group by 1
        ),
        ever as (
          select coalesce(${invoices.customerId}, 'name:' || lower(${invoices.customerName})) as customer_key,
                 max((${invoices.createdAt} at time zone 'UTC')::date)::text as last_ever
            from ${invoices}
           where ${LIVE_INVOICE}
           group by 1
        ),
        jobs as (
          select ${jobCards.customerId} as customer_id, count(*)::int as jobs
            from ${jobCards}
           where ${jobCards.deletedAt} is null and ${jobCards.customerId} is not null
             and ${onDate(jobCards.createdAt, period)}
           group by 1
        )
        select inv.*, ever.last_ever, coalesce(jobs.jobs, 0)::int as jobs
          from inv
          join ever on ever.customer_key = inv.customer_key
          left join jobs on jobs.customer_id = inv.customer_id
         order by inv.invoiced desc, inv.name
      `)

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
        lapsing: cutoff === null ? null : r.last_ever < cutoff,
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
    })
  })

  /* ---------------------------------------- GET /bi/reports/revenue-by-service
   * Revenue by canned job / service category, taken from the **paid invoice
   * lines** of the period: the lines of every live invoice (not `draft`, not
   * `cancelled`) that has money recorded against it, dated by `created_at` —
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
   * Rounding: a line's value is `qty in thousandths × unit price` in
   * milli-halalas — `qty` is `numeric(12,3)`, so the raw column read here is
   * the decimal quantity and the scaling to thousandths is explicit — and a
   * category's is that group's sum divided by 1000 once, half-up: the same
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

    return withTenant(deps.db, principal, async (tx) => {
      const period = await resolvePeriod(tx, principal, request)

      /* The catalog index: a bundle-line description and the categories that
       * contain it. `categories` is the count of *distinct* ones, so a
       * description shared by two packages of one category still attributes,
       * and one shared across two categories does not. */
      const catalog = sql`
        select lower(btrim(${cannedJobLines.description})) as description,
               count(distinct ${cannedJobs.category})::int as categories,
               min(${cannedJobs.category}) as category
          from ${cannedJobLines}
          join ${cannedJobs}
            on ${cannedJobs.id} = ${cannedJobLines.cannedJobId}
           and ${cannedJobs.orgId} = ${cannedJobLines.orgId}
         where ${cannedJobLines.deletedAt} is null
           and ${cannedJobs.deletedAt} is null
           and ${cannedJobs.category} is not null
           and btrim(${cannedJobs.category}) <> ''
         group by 1`

      const attributed = sql`
        select ${invoiceLines.invoiceId} as invoice_id,
               ${invoices.subtotalHalalas} as subtotal,
               ${invoices.paidHalalas} as paid,
               case when catalog.categories = 1 then catalog.category end as category,
               ${invoiceLines.qty} * ${QTY_SCALE_SQL} * ${invoiceLines.unitPriceHalalas} as milli
               -- qty is NUMERIC(12,3) in natural units (the schema's quantity
               -- helper), so this product is already halalas: fractional for a
               -- 0.7-litre line, rounded once per group below, the way
               -- computeInvoiceTotals rounds the exact sum once.
               ${invoiceLines.qty} * ${invoiceLines.unitPriceHalalas} as line_halalas
          from ${invoiceLines}
          join ${invoices}
            on ${invoices.id} = ${invoiceLines.invoiceId}
           and ${invoices.orgId} = ${invoiceLines.orgId}
          left join (${catalog}) as catalog
            on catalog.description = lower(btrim(${invoiceLines.description}))
         where ${invoiceLines.deletedAt} is null
           and ${LIVE_INVOICE}
           and ${invoices.paidHalalas} > 0
           and ${onDate(invoices.createdAt, period)}`

      const byCategory = await rows<{
        category: string
        lines: number
        invoices: number
        net: number | string
        paid: number | string
      }>(tx, sql`
        select coalesce(category, 'uncategorised') as category,
               count(*)::int as lines,
               count(distinct invoice_id)::int as invoices,
               round(sum(milli) / ${QTY_SCALE_SQL}) as net,
               round(coalesce(sum(milli * paid / nullif(subtotal, 0)), 0) / ${QTY_SCALE_SQL}) as paid
               round(sum(line_halalas)) as net,
               round(coalesce(sum(line_halalas * paid / nullif(subtotal, 0)), 0)) as paid
          from (${attributed}) as a
         group by 1
         order by 4 desc, 1`)

      /* Per invoice, with the same one-division-per-invoice arithmetic the
       * invoice's own `subtotal_halalas` was computed with. */
      const totals = await rows<{
        invoices: number
        lines: number
        net: number | string
        subtotal: number | string
        paid: number | string
      }>(tx, sql`
        select count(*)::int as invoices,
               sum(lines)::int as lines,
               coalesce(sum(net), 0) as net,
               coalesce(sum(subtotal), 0) as subtotal,
               coalesce(sum(paid), 0) as paid
          from (
            select invoice_id, subtotal, paid, count(*)::int as lines,
                   round(sum(milli) / ${QTY_SCALE_SQL}) as net
                   round(sum(line_halalas)) as net
              from (${attributed}) as a
             group by 1, 2, 3
          ) as per_invoice`)

      const t = totals[0]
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
          datedBy: 'invoices.created_at',
          excludedStatuses: ['draft', 'cancelled'],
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
    })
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

    return withTenant(deps.db, principal, async (tx) => {
      const period = await resolvePeriod(tx, principal, request)
      const returnDays = (await readOrgDecision(
        tx,
        principal.orgId,
        'crm.firstVisitReturnDays',
      )) as number | null

      const visits = sql`
        select ${jobCards.customerId} as customer_id,
               (${jobCards.createdAt} at time zone 'UTC')::date as visit_on
          from ${jobCards}
         where ${jobCards.deletedAt} is null and ${jobCards.customerId} is not null`
      const firsts = sql`
        select customer_id, min(visit_on) as first_on
          from (${visits}) as v
         group by 1`
      const returns = sql`
        select v.customer_id, min(v.visit_on) as returned_on
          from (${visits}) as v
          join (${firsts}) as f
            on f.customer_id = v.customer_id and v.visit_on > f.first_on
         group by 1`

      const cohort = sql`
        select f.customer_id, f.first_on, r.returned_on,
               ${returnDays === null
                 ? sql`null::boolean as converted`
                 : sql`(r.returned_on is not null and r.returned_on <= f.first_on + ${returnDays}::int) as converted`}
          from (${firsts}) as f
          left join (${returns}) as r on r.customer_id = f.customer_id`

      const inPeriod = onDay(sql`c.first_on`, period)
      const bps = (part: number, whole: number) => (whole === 0 ? null : Math.round((part * 10_000) / whole))

      const monthly = await rows<{
        month: string
        first_visits: number
        converted: number
        returned_ever: number
      }>(tx, sql`
        select to_char(c.first_on, 'YYYY-MM') as month,
               count(*)::int as first_visits,
               count(*) filter (where c.converted is true)::int as converted,
               count(*) filter (where c.returned_on is not null)::int as returned_ever
          from (${cohort}) as c
         where ${inPeriod}
         group by 1 order by 1`)

      const [totals] = await rows<{ first_visits: number; converted: number; returned_ever: number }>(
        tx,
        sql`
        select count(*)::int as first_visits,
               count(*) filter (where c.converted is true)::int as converted,
               count(*) filter (where c.returned_on is not null)::int as returned_ever
          from (${cohort}) as c
         where ${inPeriod}`,
      )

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
    })
  })
}
