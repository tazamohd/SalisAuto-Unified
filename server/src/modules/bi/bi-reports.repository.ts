/** Business-intelligence aggregates: every query the BI and CRM reports run.
 *
 *  Each function takes the caller's `tx` (opened by `withTenant()`, so every
 *  figure is over the caller's RLS scope) and returns the driver's rows:
 *  sums as strings or numbers, which `num()` in the service turns into
 *  figures. The rules behind the numbers — which invoices count, how a line
 *  is attributed to a service, what "converted" means — are stated where the
 *  queries are, because the query is where they are enforced.
 */
import { sql, type SQL, type SQLWrapper } from 'drizzle-orm'
import { INVOICE_NON_SALE_STATUSES } from '@salis/contract'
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
} from '../../db/schema'
import type { Tx } from '../../db/tenant'
import { taxPointRange, whereFrom } from '../finance/finance-reports.repository'
import { EXCLUDES_CLOSE, rows } from '../finance/finance-statements.repository'

type Range = { from: string | null; to: string | null }

/** A timestamp column's UTC calendar date inside the period. */
function onDate(column: SQLWrapper, period: Range): SQL {
  const d = sql`(${column} at time zone 'UTC')::date`
  const parts: SQL[] = []
  if (period.from) parts.push(sql`${d} >= ${period.from}::date`)
  if (period.to) parts.push(sql`${d} <= ${period.to}::date`)
  return parts.length ? sql.join(parts, sql` and `) : sql`true`
}

/** A `date` column inside the period. */
function onDay(column: SQLWrapper, period: Range): SQL {
  const parts: SQL[] = []
  if (period.from) parts.push(sql`${column} >= ${period.from}::date`)
  if (period.to) parts.push(sql`${column} <= ${period.to}::date`)
  return parts.length ? sql.join(parts, sql` and `) : sql`true`
}

/** An invoice that is a sale: not deleted, and in none of the statuses the
 *  invoice summary and the VAT return leave out (`INVOICE_NON_SALE_STATUSES`). */
const LIVE_INVOICE = sql`${invoices.deletedAt} is null and ${invoices.status} not in (${sql.join(
  INVOICE_NON_SALE_STATUSES.map((status) => sql`${status}`),
  sql`, `,
)})`

/** Issued inside the period, by the VAT return's rule (`taxPointRange`) on the
 *  organization's own calendar. An invoice with no issue date is outside every
 *  dated period. */
function issuedIn(period: Range, timeZone: string): SQL {
  return whereFrom(taxPointRange(invoices.issuedAt, period, timeZone))
}

/** The organization's calendar day an invoice was issued on; null without an
 *  issue date. */
const issuedDay = (timeZone: string): SQL => sql`(${invoices.issuedAt} at time zone ${timeZone})::date`

/* ─────────────────────────────────────────────────────────── ledger splits */

/** Revenue and expense per month and per branch from posted journal lines,
 *  on the natural side — the ledger's P&L, split. */
export async function ledgerSplitRows(tx: Tx, period: Range) {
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
      /* The year-end close is left out -- owner decision 2, 2026-11-07. A
       * revenue figure here equals the Loss Account's and
       * net-income-by-year's for the same period only if all three exclude
       * the close: it zeroes a year's revenue and expense, so a closed year
       * would otherwise show a flat zero in every BI chart. The same
       * predicate the other two use, and accountLedger -- which the totals
       * beside these splits come from -- applies it over its own query. */
      and ${EXCLUDES_CLOSE}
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
  return { byMonth, byBranch }
}

/* ─────────────────────────────────────────────────── invoices, jobs, people */

/** Live invoices issued in the period: count, invoiced, paid, and what they
 *  still owe by the invoice summary's rule (`total - paid - credit applied`). */
export async function invoiceTotals(tx: Tx, period: Range, timeZone: string) {
  const [row] = await rows<{ count: number; invoiced: number; paid: number; outstanding: number }>(tx, sql`
    select count(*)::int as count,
           coalesce(sum(${invoices.totalHalalas}), 0)::bigint as invoiced,
           coalesce(sum(${invoices.paidHalalas}), 0)::bigint as paid,
           coalesce(sum(${invoices.totalHalalas} - ${invoices.paidHalalas} - ${invoices.creditAppliedHalalas}), 0)::bigint as outstanding
      from ${invoices}
     where ${LIVE_INVOICE} and ${issuedIn(period, timeZone)}
  `)
  return row
}

/** The same invoices by the month they were issued in. One with no issue date
 *  belongs to no month, so it is in the all-time total and in no row here. */
export async function invoicesByMonth(tx: Tx, period: Range, timeZone: string) {
  return rows<{ month: string; count: number; invoiced: number }>(tx, sql`
    select to_char(${issuedDay(timeZone)}, 'YYYY-MM') as month,
           count(*)::int as count,
           coalesce(sum(${invoices.totalHalalas}), 0)::bigint as invoiced
      from ${invoices}
     where ${LIVE_INVOICE} and ${invoices.issuedAt} is not null and ${issuedIn(period, timeZone)}
     group by 1 order by 1
  `)
}

export async function jobsByStatus(tx: Tx, period: Range) {
  return rows<{ status: string; count: number }>(tx, sql`
    select ${jobCards.status} as status, count(*)::int as count
      from ${jobCards}
     where ${jobCards.deletedAt} is null and ${onDate(jobCards.createdAt, period)}
     group by 1 order by 1
  `)
}

export async function jobsByMonth(tx: Tx, period: Range) {
  return rows<{ month: string; count: number }>(tx, sql`
    select to_char((${jobCards.createdAt} at time zone 'UTC')::date, 'YYYY-MM') as month, count(*)::int as count
      from ${jobCards}
     where ${jobCards.deletedAt} is null and ${onDate(jobCards.createdAt, period)}
     group by 1 order by 1
  `)
}

/** Job cards opened in the period. */
export async function jobsOpened(tx: Tx, period: Range) {
  const [row] = await rows<{ count: number }>(tx, sql`
    select count(*)::int as count from ${jobCards}
     where ${jobCards.deletedAt} is null and ${onDate(jobCards.createdAt, period)}
  `)
  return row
}

/** Live customers, and how many were added in the period. */
export async function customerCounts(tx: Tx, period: Range) {
  const [row] = await rows<{ total: number; added: number }>(tx, sql`
    select count(*)::int as total,
           count(*) filter (where ${onDate(customers.createdAt, period)})::int as added
      from ${customers}
     where ${customers.deletedAt} is null
  `)
  return row
}

/** Appointments scheduled in the period. */
export async function appointmentCount(tx: Tx, period: Range) {
  const [row] = await rows<{ count: number }>(tx, sql`
    select count(*)::int as count from ${appointments}
     where ${appointments.deletedAt} is null and ${onDay(appointments.scheduledDate, period)}
  `)
  return row
}

/** Ratings left in the period: how many, and their sum. */
export async function feedbackTotals(tx: Tx, period: Range) {
  const [row] = await rows<{ rated: number; total: number }>(tx, sql`
    select count(*)::int as rated, coalesce(sum(${customerFeedback.rating}), 0)::bigint as total
      from ${customerFeedback}
     where ${customerFeedback.deletedAt} is null and ${onDate(customerFeedback.createdAt, period)}
  `)
  return row
}

/* ────────────────────────────────────────────────────────────────── heatmap */

/** Job cards opened and invoices issued by weekday × hour in `tz`, and by
 *  branch × month: the job cards' in UTC, the invoices' in the organization's
 *  own `timeZone`. An invoice with no issue date is in no cell. */
export async function heatmapRows(tx: Tx, period: Range, tz: string, timeZone: string) {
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
    select extract(dow from ${local(invoices.issuedAt)})::int as dow,
           extract(hour from ${local(invoices.issuedAt)})::int as hour,
           count(*)::int as count,
           coalesce(sum(${invoices.totalHalalas}), 0)::bigint as invoiced
      from ${invoices}
     where ${LIVE_INVOICE} and ${invoices.issuedAt} is not null and ${issuedIn(period, timeZone)}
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
           to_char(${issuedDay(timeZone)}, 'YYYY-MM') as month,
           count(*)::int as count,
           coalesce(sum(${invoices.totalHalalas}), 0)::bigint as invoiced
      from ${invoices}
     where ${LIVE_INVOICE} and ${invoices.issuedAt} is not null and ${issuedIn(period, timeZone)}
     group by 1, 3 order by 3, 2
  `)
  return { jobsGrid, invoiceGrid, jobsBranch, invoiceBranch }
}

/* ─────────────────────────────────────────────────────────── customer value */

/** Per customer, highest invoiced first: what they were invoiced and paid in
 *  the period, their first and last invoice in it, their last invoice ever,
 *  and the job cards opened for them in it. The three dates are issue dates,
 *  null for a customer whose invoices carry none. A walk-in with no customer id is
 *  keyed by lower-cased name. */
export async function customerValueRows(tx: Tx, period: Range, timeZone: string) {
  return rows<{
    customer_key: string
    customer_id: string | null
    name: string
    invoices: number
    invoiced: number
    paid: number
    first_date: string | null
    last_date: string | null
    last_ever: string | null
    jobs: number
  }>(tx, sql`
    with inv as (
      select coalesce(${invoices.customerId}, 'name:' || lower(${invoices.customerName})) as customer_key,
             max(${invoices.customerId}) as customer_id,
             max(${invoices.customerName}) as name,
             count(*)::int as invoices,
             coalesce(sum(${invoices.totalHalalas}), 0)::bigint as invoiced,
             coalesce(sum(${invoices.paidHalalas}), 0)::bigint as paid,
             min(${issuedDay(timeZone)})::text as first_date,
             max(${issuedDay(timeZone)})::text as last_date
        from ${invoices}
       where ${LIVE_INVOICE} and ${issuedIn(period, timeZone)}
       group by 1
    ),
    ever as (
      select coalesce(${invoices.customerId}, 'name:' || lower(${invoices.customerName})) as customer_key,
             max(${issuedDay(timeZone)})::text as last_ever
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
}

/* ───────────────────────────────────────────────────── revenue by service */

/** The paid invoice lines of the period, grouped by canned-job category, and
 *  the same lines totalled per invoice.
 *
 *  Nothing in the schema links an invoice line to a canned job: bundle lines
 *  are copied into an estimate when a package is applied and never
 *  referenced again. The recorded trace is the line's description, matched
 *  case- and space-insensitively against the catalog's bundle lines. A line
 *  counts in a category only when its description belongs to **exactly one**
 *  category; every other line is `uncategorised`.
 *
 *  A line's value is `qty × unit price` (qty is NUMERIC in natural units, so
 *  the product is already halalas), rounded once per group — the way
 *  `computeInvoiceTotals` rounds the exact sum once. Paid money is shared out
 *  in proportion to each line's share of its invoice's net subtotal. */
export async function revenueByServiceRows(tx: Tx, period: Range, timeZone: string) {
  /* `categories` is the count of *distinct* ones, so a description shared by
   * two packages of one category still attributes, and one shared across two
   * categories does not. */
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
       and ${issuedIn(period, timeZone)}`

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
           round(sum(line_halalas)) as net,
           round(coalesce(sum(line_halalas * paid / nullif(subtotal, 0)), 0)) as paid
      from (${attributed}) as a
     group by 1
     order by 4 desc, 1`)

  /* Per invoice, with the same one-division-per-invoice arithmetic the
   * invoice's own `subtotal_halalas` was computed with. */
  const [totals] = await rows<{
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
               round(sum(line_halalas)) as net
          from (${attributed}) as a
         group by 1, 2, 3
      ) as per_invoice`)

  return { byCategory, totals }
}

/* ─────────────────────────────────────────────────── first-visit conversion */

/** The first-visit cohort of the period, by month of first visit and in
 *  total. A visit is a job card; a customer's first visit is their earliest
 *  one as a UTC date; `converted` is a further visit within `returnDays`
 *  (null for everyone when no window is configured); `returned_ever` is any
 *  further visit at all. */
export async function firstVisitRows(tx: Tx, period: Range, returnDays: number | null) {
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
  return { monthly, totals }
}
