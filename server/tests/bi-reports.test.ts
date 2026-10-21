/** BI aggregates (BLK-013 wave 2, pack AA): `GET /bi/reports/overview`,
 *  `profit`, `heatmap`, `kpis`, and `GET /crm/reports/customer-value`.
 *
 *  Reconciliations first: the BI figures are the ledger's and the invoices'
 *  own, so each must equal what the finance endpoints already report for the
 *  same period — the P&L the statements endpoint derives, the invoiced total
 *  `/invoices/summary` derives. Then the configuration contract (a target or a
 *  time zone that is not set is reported as not set, with its decision id),
 *  isolation, and refusal.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { sql } from 'drizzle-orm'
import { ulid } from 'ulid'
import { ACCOUNT, postJournalEntry, type PostingLine } from '../src/accounting/posting'
import type { Tx } from '../src/db/tenant'
import { SEED, startHarness, type Harness } from './harness'

let h: Harness

beforeAll(async () => {
  h = await startHarness()
  await post('2019-05-10', [
    { accountCode: ACCOUNT.accountsReceivable, debitHalalas: 2300_00 },
    { accountCode: ACCOUNT.revenue, creditHalalas: 2000_00 },
    { accountCode: ACCOUNT.vatPayable, creditHalalas: 300_00 },
  ])
  await post('2019-05-20', [
    { accountCode: ACCOUNT.operatingExpenses, debitHalalas: 500_00 },
    { accountCode: ACCOUNT.cash, creditHalalas: 500_00 },
  ])
  await post('2019-08-02', [
    { accountCode: '5000', debitHalalas: 700_00 },
    { accountCode: ACCOUNT.cash, creditHalalas: 700_00 },
  ])
  await seedServiceRevenue()
  await seedVisits()
}, 120_000)

afterAll(async () => {
  await h?.close()
})

const auth = (token: string) => ({ authorization: `Bearer ${token}` })

async function get(path: string, token: string) {
  const res = await h.app.inject({ method: 'GET', url: `/api/v1${path}`, headers: auth(token) })
  return { status: res.statusCode, body: res.json() as any }
}

async function put(key: string, value: unknown, token: string) {
  const res = await h.app.inject({
    method: 'PUT',
    url: `/api/v1/org-decisions/${key}`,
    headers: auth(token),
    payload: { value } as Record<string, unknown>,
  })
  return { status: res.statusCode, body: res.json() as any }
}

/** Returns a decision to "not configured". `PUT` cannot do it: no key's schema
 *  accepts null, and deleting the row is the route's own stated undo. */
async function unset(key: string, token: string) {
  const res = await h.app.inject({ method: 'DELETE', url: `/api/v1/org-decisions/${key}`, headers: auth(token) })
  return { status: res.statusCode, body: res.json() as any }
}

async function post(entryDate: string, lines: PostingLine[]): Promise<void> {
  await h.handle.db.transaction(async (tx) => {
    await tx.execute(
      sql`select set_config('app.org_id', ${SEED.orgId}, true), set_config('app.scope', 'all', true), set_config('app.user_id', ${SEED.systemUserId}, true)`,
    )
    await postJournalEntry(
      tx as never,
      { userId: SEED.systemUserId, orgId: SEED.orgId, branchId: SEED.mainBranchId, role: 'owner', scope: 'all' } as never,
      { entryDate, ref: null, narration: 'bi test', source: 'test', sourceId: ulid(), lines },
    )
  })
}

/** Runs `body` as the seeded owner, with the tenant config the routes see. */
async function asOwner<T>(body: (tx: Tx) => Promise<T>): Promise<T> {
  return h.handle.db.transaction(async (tx) => {
    await tx.execute(
      sql`select set_config('app.org_id', ${SEED.orgId}, true), set_config('app.scope', 'all', true), set_config('app.user_id', ${SEED.systemUserId}, true)`,
    )
    return body(tx as unknown as Tx)
  })
}

/** The catalog and the invoice the revenue-by-service report reads.
 *
 *  A paid invoice raised 2019-06-05 with three lines, one of which attributes
 *  and two of which land in `Uncategorised` — for the two different reasons
 *  the report has:
 *
 *    Engine oil 15W-40  2 × SAR 80  = SAR 160  → maintenance (one category)
 *    Brake pads front   1 × SAR 150 = SAR 150  → uncategorised (two hold it)
 *    Wheel alignment    1 × SAR 50  = SAR  50  → uncategorised (none holds it)
 *
 *  360.00 net, 54.00 VAT, 414.00 paid in full. Every category share divides
 *  exactly, so the report's own totals can be asserted to the halala.
 *
 *  Alongside it, two invoices the report must leave out: one cancelled with
 *  money against it (the rule this module applies everywhere), and one issued
 *  and unpaid (no money received yet). */
async function seedServiceRevenue(): Promise<void> {
  await asOwner(async (tx) => {
    const catalog = [
      { name: 'Oil package', category: 'maintenance', line: 'Engine oil 15W-40', qty: 1, unit: 8_000 },
      { name: 'Brake package', category: 'brakes', line: 'Brake pads front', qty: 1, unit: 15_000 },
      /* A second package in a different category holding the same bundle line:
       * the one description two categories share, which must not attribute. */
      { name: 'Winter check', category: 'tyres', line: 'Brake pads front', qty: 1, unit: 15_000 },
    ]
    for (const job of catalog) {
      const id = ulid()
      await tx.execute(
        sql`insert into canned_jobs (id, org_id, name, category, price_halalas, line_count)
             values (${id}, ${SEED.orgId}, ${job.name}, ${job.category}, ${job.unit}, 1)`,
      )
      await tx.execute(
        sql`insert into canned_job_lines (id, org_id, canned_job_id, description, kind, qty, unit_price_halalas, sort)
             values (${ulid()}, ${SEED.orgId}, ${id}, ${job.line}, 'part', ${job.qty}, ${job.unit}, 0)`,
      )
    }

    const invoice = async (
      code: string,
      createdAt: string,
      status: string,
      paid: number,
      lines: readonly { description: string; qty: number; unit: number }[],
    ) => {
      const subtotal = lines.reduce((s, l) => s + l.qty * l.unit, 0)
      const tax = Math.round((subtotal * 15) / 100)
      const id = ulid()
      await tx.execute(
        sql`insert into invoices (id, org_id, code, customer_name, due_date, status, subtotal_halalas,
                                  tax_halalas, total_halalas, paid_halalas, created_at)
             values (${id}, ${SEED.orgId}, ${code}, 'MM13 Customer', ${createdAt}::date, ${status},
                     ${subtotal}, ${tax}, ${subtotal + tax}, ${paid}, ${createdAt}::timestamptz)`,
      )
      let sort = 0
      for (const line of lines) {
        await tx.execute(
          sql`insert into invoice_lines (id, org_id, invoice_id, description, kind, qty, unit_price_halalas, sort)
               values (${ulid()}, ${SEED.orgId}, ${id}, ${line.description}, 'part', ${line.qty}, ${line.unit}, ${sort++})`,
        )
      }
    }

    await invoice(
      'INV-MM13-1',
      '2019-06-05',
      'paid',
      41_400,
      [
        { description: 'engine oil 15w-40', qty: 2, unit: 8_000 },
        { description: 'BRAKE PADS FRONT', qty: 1, unit: 15_000 },
        { description: 'Wheel alignment check', qty: 1, unit: 5_000 },
      ],
    )
    await invoice(
      'INV-MM13-2',
      '2019-06-06',
      'cancelled',
      41_400,
      [
        { description: 'Engine oil 15W-40', qty: 2, unit: 8_000 },
        { description: 'Brake pads front', qty: 1, unit: 15_000 },
        { description: 'Wheel alignment check', qty: 1, unit: 5_000 },
      ],
    )
    await invoice('INV-MM13-3', '2019-06-07', 'issued', 0, [
      { description: 'Engine oil 15W-40', qty: 2, unit: 8_000 },
    ])
  })
}

/** The visits the first-visit-conversion report reads, dated so the period
 *  filter, the window and "came back at all" are each visible:
 *
 *    CUST-A  2019-03-01 first, 2019-03-10 return   (9 days — inside 30, outside 7)
 *    CUST-B  2019-03-02 first, 2019-06-20 return   (110 days)
 *    CUST-C  2019-03-03 first, nothing after       (never returns)
 *    CUST-D  2019-07-01 first, 2019-07-05 return   (a different month) */
async function seedVisits(): Promise<void> {
  await asOwner(async (tx) => {
    const visits = [
      { customer: 'CUST-A', code: 'MM13-A1', on: '2019-03-01' },
      { customer: 'CUST-A', code: 'MM13-A2', on: '2019-03-10' },
      { customer: 'CUST-B', code: 'MM13-B1', on: '2019-03-02' },
      { customer: 'CUST-B', code: 'MM13-B2', on: '2019-06-20' },
      { customer: 'CUST-C', code: 'MM13-C1', on: '2019-03-03' },
      { customer: 'CUST-D', code: 'MM13-D1', on: '2019-07-01' },
      { customer: 'CUST-D', code: 'MM13-D2', on: '2019-07-05' },
    ]
    for (const v of visits) {
      await tx.execute(
        sql`insert into job_cards (id, org_id, code, customer_id, customer_name, vehicle_label, service, status, created_at)
             values (${ulid()}, ${SEED.orgId}, ${v.code}, ${v.customer}, ${v.customer}, 'Toyota Hilux',
                     'maintenance', 'completed', ${v.on}::timestamptz)`,
      )
    }
  })
}

describe('GET /bi/reports/overview', () => {
  it('reports the ledger P&L the statements endpoint derives for the same period', async () => {
    const token = await h.token('owner')
    const { status, body } = await get('/bi/reports/overview?year=2019', token)
    expect(status, JSON.stringify(body)).toBe(200)
    const st = await get('/accounting/reports/statements?year=2019', token)
    expect(body.ledger).toEqual({
      revenueHalalas: st.body.profitAndLoss.revenueHalalas,
      expenseHalalas: st.body.profitAndLoss.expenseHalalas,
      netIncomeHalalas: st.body.profitAndLoss.netIncomeHalalas,
    })
    expect(body.ledger).toEqual({ revenueHalalas: 2000_00, expenseHalalas: 1200_00, netIncomeHalalas: 800_00 })
    /* Every month any of the three sources has something in, not the ledger's
     * alone: the row carries revenue, expense, invoicing and intake together,
     * so a month with job cards and no posting is still a row — with zeroes in
     * the ledger columns. March and July are the MM-13 visit fixture, June its
     * invoices and one visit, May and August the postings above. */
    const months = body.monthly as { month: string; revenueHalalas: number; expenseHalalas: number }[]
    expect(months.map((m) => m.month)).toEqual(['2019-03', '2019-05', '2019-06', '2019-07', '2019-08'])
    /* The monthly split still sums back to the period's ledger figures. */
    /* The monthly split sums back to the period's figures. `monthly` carries
     * one row per month ANY source has activity in: the ledger (May, August),
     * this suite's paid/issued invoices (June), and its first-visit job cards
     * (March, June, July). Only the ledger rows carry revenue and expense, so
     * the sums below still reconcile to the period's P&L. */
    const months = body.monthly as { month: string; revenueHalalas: number; expenseHalalas: number }[]
    expect(months.map((m) => m.month)).toEqual(['2019-03', '2019-05', '2019-06', '2019-07', '2019-08'])
    expect(months.reduce((s, m) => s + m.revenueHalalas, 0)).toBe(2000_00)
    expect(months.reduce((s, m) => s + m.expenseHalalas, 0)).toBe(1200_00)
    expect(body.completionDatesTracked).toBe(false)
  })

  it('reports the invoiced total /invoices/summary reports, less drafts and cancellations', async () => {
    const token = await h.token('owner')
    const { body } = await get('/bi/reports/overview', token)
    const summary = await get('/invoices/summary', token)
    const live = (summary.body.byStatus as { status: string; count: number; invoicedHalalas: number }[])
      .filter((s) => s.status !== 'draft' && s.status !== 'cancelled')
    expect(body.invoices.invoicedHalalas).toBe(live.reduce((s, r) => s + r.invoicedHalalas, 0))
    expect(body.invoices.count).toBe(live.reduce((s, r) => s + r.count, 0))
    expect(body.invoices.count).toBeGreaterThan(0)
    expect(body.invoices.outstandingHalalas).toBe(body.invoices.invoicedHalalas - body.invoices.paidHalalas)
  })

  it('counts every job card opened, split by status', async () => {
    const token = await h.token('owner')
    const { body } = await get('/bi/reports/overview', token)
    const jobs = await get('/jobs?pageSize=1', token)
    expect(body.jobs.opened).toBe(jobs.body.page.total)
    expect((body.jobs.byStatus as { count: number }[]).reduce((s, r) => s + r.count, 0)).toBe(body.jobs.opened)
  })
})

describe('GET /bi/reports/profit', () => {
  it('splits the same net income by account, month and branch, each summing back', async () => {
    const token = await h.token('accountant')
    const { status, body } = await get('/bi/reports/profit?year=2019', token)
    expect(status).toBe(200)
    expect(body.netIncomeHalalas).toBe(800_00)
    expect(body.marginBps).toBe(4000)
    const accounts = body.accounts as { type: string; amountHalalas: number; code: string; shareOfRevenueBps: number | null }[]
    const net = accounts.reduce((s, a) => s + (a.type === 'Revenue' ? a.amountHalalas : -a.amountHalalas), 0)
    expect(net).toBe(body.netIncomeHalalas)
    expect(accounts.find((a) => a.code === '5000')?.shareOfRevenueBps).toBe(3500)
    expect((body.byBranch as { netIncomeHalalas: number }[]).reduce((s, b) => s + b.netIncomeHalalas, 0)).toBe(800_00)
    expect((body.byMonth as { netIncomeHalalas: number }[]).reduce((s, b) => s + b.netIncomeHalalas, 0)).toBe(800_00)
  })

  it('has no margin without revenue, rather than a division by zero', async () => {
    const { body } = await get('/bi/reports/profit?year=2018', await h.token('accountant'))
    expect(body.revenueHalalas).toBe(0)
    expect(body.marginBps).toBeNull()
  })
})

describe('GET /bi/reports/heatmap', () => {
  it('draws the weekday × hour grid in UTC and says so while D-016 is unset', async () => {
    const token = await h.token('owner')
    const { status, body } = await get('/bi/reports/heatmap', token)
    expect(status).toBe(200)
    expect(body).toMatchObject({ timeZone: 'UTC', timeZoneConfigured: false, timeZoneDecision: 'D-016' })
    const overview = await get('/bi/reports/overview', token)
    const cells = body.weekdayHour.jobsOpened as { count: number; weekday: number; hour: number }[]
    expect(cells.reduce((s, c) => s + c.count, 0)).toBe(overview.body.jobs.opened)
    for (const c of cells) {
      expect(c.weekday).toBeGreaterThanOrEqual(0)
      expect(c.weekday).toBeLessThanOrEqual(6)
      expect(c.hour).toBeGreaterThanOrEqual(0)
      expect(c.hour).toBeLessThanOrEqual(23)
    }
    const branchCells = body.branchMonth.invoicesRaised as { invoicedHalalas: number; count: number }[]
    expect(branchCells.reduce((s, c) => s + c.invoicedHalalas, 0)).toBe(overview.body.invoices.invoicedHalalas)
  })

  it('reads the configured time zone once set, and refuses one that is not a zone', async () => {
    const owner = await h.token('owner')
    expect((await put('bi.reportingTimeZone', 'Mars/Olympus', owner)).status).toBe(400)
    expect((await put('bi.reportingTimeZone', 'Asia/Riyadh', owner)).status).toBe(200)
    const { body } = await get('/bi/reports/heatmap', owner)
    expect(body).toMatchObject({ timeZone: 'Asia/Riyadh', timeZoneConfigured: true })
  })
})

describe('GET /bi/reports/kpis', () => {
  it('reports each actual with its target unset and its decision named', async () => {
    const { status, body } = await get('/bi/reports/kpis?month=2019-05', await h.token('owner'))
    expect(status).toBe(200)
    const byKey = Object.fromEntries((body.kpis as any[]).map((k) => [k.key, k]))
    expect(byKey.revenue).toMatchObject({ actual: 2000_00, target: null, targetConfigured: false, decision: 'D-010' })
    expect(byKey.netMargin.actual).toBe(Math.round(((2000_00 - 500_00) * 10_000) / 2000_00))
    expect(Object.keys(byKey).sort()).toEqual(
      ['averageInvoice', 'collectionRate', 'customerRating', 'jobsOpened', 'netMargin', 'revenue'].sort(),
    )
    for (const k of body.kpis as any[]) expect(k.decision).toMatch(/^D-01[0-5]$/)
  })

  it('shows a target once the organization sets it', async () => {
    const owner = await h.token('owner')
    expect((await put('kpi.monthlyRevenueTargetHalalas', 5000_00, owner)).status).toBe(200)
    const { body } = await get('/bi/reports/kpis?month=2019-05', owner)
    const revenue = (body.kpis as any[]).find((k) => k.key === 'revenue')
    expect(revenue).toMatchObject({ target: 5000_00, targetConfigured: true })
  })

  it('has no average or rate over an empty month', async () => {
    const { body } = await get('/bi/reports/kpis?month=2018-01', await h.token('owner'))
    const byKey = Object.fromEntries((body.kpis as any[]).map((k) => [k.key, k]))
    expect(byKey.averageInvoice.actual).toBeNull()
    expect(byKey.collectionRate.actual).toBeNull()
    expect(byKey.netMargin.actual).toBeNull()
  })

  it('refuses a malformed month', async () => {
    expect((await get('/bi/reports/kpis?month=2019-13', await h.token('owner'))).status).toBe(400)
  })
})

describe('GET /crm/reports/customer-value', () => {
  it('totals to the invoiced value the overview reports, and does not model a forecast', async () => {
    const token = await h.token('owner')
    const { status, body } = await get('/crm/reports/customer-value', token)
    expect(status, JSON.stringify(body)).toBe(200)
    expect(body.ltvModelled).toBe(false)
    const overview = await get('/bi/reports/overview', token)
    expect(body.counted.invoicedHalalas).toBe(overview.body.invoices.invoicedHalalas)
    expect(body.counted.customers).toBeGreaterThan(0)
    expect(body.counted.topDecileCustomers).toBe(Math.ceil(body.counted.customers / 10))
    /* Ordered by value, highest first. */
    const values = (body.rows as { invoicedHalalas: number }[]).map((r) => r.invoicedHalalas)
    expect(values).toEqual([...values].sort((a, b) => b - a))
  })

  it('labels nobody lapsing until D-017 is set', async () => {
    const owner = await h.token('owner')
    const before = await get('/crm/reports/customer-value', owner)
    expect(before.body.lapse).toMatchObject({ configured: false, decision: 'D-017', days: null })
    expect(before.body.counted.lapsing).toBeNull()
    expect((before.body.rows as { lapsing: boolean | null }[]).every((r) => r.lapsing === null)).toBe(true)

    expect((await put('crm.lapsedCustomerDays', 1, owner)).status).toBe(200)
    const after = await get('/crm/reports/customer-value', owner)
    expect(after.body.lapse.configured).toBe(true)
    expect(typeof after.body.counted.lapsing).toBe('number')
  })
})

/* ------------------------------------------------------ revenue by service
 * The acceptance rule for this report is arithmetic: the categories must add
 * up to the invoices. Everything else is about which invoices are in the set
 * and which category a line lands in. */
describe('GET /bi/reports/revenue-by-service', () => {
  const getService = async (query = '?year=2019') => {
    const { status, body } = await get(`/bi/reports/revenue-by-service${query}`, await h.token('owner'))
    expect(status, JSON.stringify(body)).toBe(200)
    return body
  }

  it('groups paid invoice lines by the canned job category their description belongs to', async () => {
    const body = await getService()
    const byCategory = Object.fromEntries(
      body.byCategory.map((row: { category: string }) => [row.category, row]),
    )

    // Case- and space-insensitive: the invoice says "engine oil 15w-40", the
    // package says "Engine oil 15W-40".
    expect(byCategory.maintenance.netHalalas).toBe(16_000)
    expect(byCategory.maintenance.lines).toBe(1)
    expect(byCategory.maintenance.invoices).toBe(1)
    // The brake line's description is in two categories' packages, so it
    // attributes to neither and `brakes` never appears as a row.
    expect(byCategory.brakes).toBeUndefined()
    // It lands with the line no package holds at all: 150.00 + 50.00. Both are
    // counted and shown, never dropped or guessed into a neighbouring category.
    // "Brake pads front" sits in the brakes package AND the tyres one, so it
    // must not attribute to either (the rule the seed states); together with
    // the wheel alignment the catalog never names, it is counted and shown
    // under uncategorised, never dropped or guessed into a category.
    expect(byCategory.brakes).toBeUndefined()
    expect(byCategory.uncategorised.netHalalas).toBe(20_000)
    expect(body.uncategorised.lines).toBe(2)
  })

  it('reconciles to the invoices: the categories are the invoices’ own lines and money', async () => {
    const body = await getService()
    const rec = body.reconciliation

    expect(rec.invoices).toBe(1)
    expect(rec.lines).toBe(3)
    // The invoice's own subtotal, and the same three lines re-added here: the
    // same one-division-per-invoice arithmetic, so they agree to the halala.
    expect(rec.invoiceSubtotalHalalas).toBe(36_000)
    expect(rec.lineNetHalalas).toBe(36_000)
    expect(rec.categoryNetHalalas).toBe(36_000)
    expect(rec.netRoundingHalalas).toBe(0)
    expect(rec.invoicePaidHalalas).toBe(41_400)
    expect(rec.categoryPaidHalalas).toBe(41_400)
    expect(rec.paidRoundingHalalas).toBe(0)

    const netSum = body.byCategory.reduce((s: number, row: { netHalalas: number }) => s + row.netHalalas, 0)
    const paidSum = body.byCategory.reduce((s: number, row: { paidHalalas: number }) => s + row.paidHalalas, 0)
    expect(netSum).toBe(rec.lineNetHalalas)
    expect(paidSum).toBe(rec.invoicePaidHalalas)
    // A fully paid invoice splits exactly in each line's share of its net:
    // 200/360 to the two uncategorised lines and 160/360 to the oil, of
    // 414.00. Net and paid per row, in the report's own order (net descending).
    expect(
      body.byCategory.flatMap((row: { netHalalas: number; paidHalalas: number }) => [
        row.netHalalas,
        row.paidHalalas,
      ]),
    ).toEqual([20_000, 23_000, 16_000, 18_400])
    // A fully paid invoice splits exactly in each category's share of its net:
    // uncategorised 200/360 and maintenance 160/360 of 414.00, ordered by net
    // descending the way the report lists them.
    expect(body.byCategory.map((row: { paidHalalas: number }) => row.paidHalalas)).toEqual([23_000, 18_400])
  })

  it('shares sum to the whole', async () => {
    const body = await getService()
    for (const row of body.byCategory) {
      expect(row.shareOfNetBps).toBe(Math.round((row.netHalalas * 10_000) / body.reconciliation.lineNetHalalas))
      expect(row.shareOfPaidBps).toBe(Math.round((row.paidHalalas * 10_000) / body.reconciliation.invoicePaidHalalas))
    }
    expect(body.byCategory.reduce((s: number, row: { shareOfNetBps: number }) => s + row.shareOfNetBps, 0)).toBe(10_000)
    expect(body.byCategory.reduce((s: number, row: { shareOfPaidBps: number }) => s + row.shareOfPaidBps, 0)).toBe(10_000)
  })

  it('leaves out a cancelled invoice, and an issued one with no money against it', async () => {
    const body = await getService()
    // Either would add its own 36.00 net, 414.00 paid and its three lines.
    expect(body.reconciliation.invoices).toBe(1)
    expect(body.reconciliation.lines).toBe(3)
    expect(body.basis.excludedStatuses).toEqual(['draft', 'cancelled'])
  })

  it('leaves a description two categories both hold uncategorised', async () => {
    // "Brake pads front" is in the brakes package and in the tyres one, so
    // the single line that says it cannot be counted for either.
    const byCategory = Object.fromEntries(
      (await getService()).byCategory.map((row: { category: string }) => [row.category, row]),
    )
    expect(byCategory.tyres).toBeUndefined()
    expect(byCategory.brakes).toBeUndefined()
    // The line is still counted — one of the two Uncategorised ones.
    expect(byCategory.uncategorised.lines).toBe(2)
  })

  it('dates by the invoice’s own created_at, like /invoices/summary', async () => {
    const body = await getService()
    expect(body.basis.invoices).toBe('paid')
    expect(body.basis.datedBy).toBe('invoices.created_at')
    expect(body.basis.categorySource).toBe('canned_jobs.category')

    const outside = await getService('?from=2019-01-01&to=2019-03-31')
    expect(outside.reconciliation.invoices).toBe(0)
    expect(outside.reconciliation.lines).toBe(0)
    expect(outside.reconciliation.categoryNetHalalas).toBe(0)
    expect(outside.byCategory).toEqual([])
  })
})

/* -------------------------------------------------- first-visit conversion
 * The acceptance here is the definition itself: the same sentence the route
 * documents is the one the test asserts, and the window is the organization's
 * — unset means nobody is called converted, never a default. */
describe('GET /crm/reports/first-visit-conversion', () => {
  const march = '?from=2019-03-01&to=2019-03-31'
  const getConversion = async (query = march) => {
    const { status, body } = await get(`/crm/reports/first-visit-conversion${query}`, await h.token('owner'))
    expect(status, JSON.stringify(body)).toBe(200)
    return body
  }
  const setWindow = async (days: number | null) => {
    const owner = await h.token('owner')
    const res = days === null
      ? await unset('crm.firstVisitReturnDays', owner)
      : await put('crm.firstVisitReturnDays', days, owner)
    expect(res.status, JSON.stringify(res.body)).toBe(200)
    if (days === null) {
      /* Unset is DELETE, as the org-decisions route defines it: the key's
       * schema is a positive integer, so a PUT of null is refused by design. */
      const res = await h.app.inject({
        method: 'DELETE',
        url: '/api/v1/org-decisions/crm.firstVisitReturnDays',
        headers: auth(owner),
      })
      expect(res.statusCode, res.body).toBe(200)
      return
    }
    expect((await put('crm.firstVisitReturnDays', days, owner)).status).toBe(200)
  }

  it('states what "converted" means, and where the window comes from', async () => {
    const body = await getConversion()
    expect(body.definition.firstVisit).toContain('earliest recorded job card')
    expect(body.definition.converted).toContain('further job card')
    expect(body.definition.visit).toContain('invoice')
    expect(body.returnWindow).toMatchObject({
      days: null,
      configured: false,
      decision: 'D-018',
      settingKey: 'crm.firstVisitReturnDays',
    })
  })

  it('counts the cohort but calls nobody converted while the window is unset', async () => {
    const body = await getConversion()
    // CUST-A, CUST-B and CUST-C each have a first visit in March.
    expect(body.counts.firstVisits).toBe(3)
    expect(body.counts.converted).toBeNull()
    expect(body.counts.conversionRateBps).toBeNull()
    // …while "came back at all" needs no window, so it is still reported.
    expect(body.counts.returnedEver).toBe(2)
    expect(body.counts.returnedEverRateBps).toBe(6667)
    expect(body.byMonth).toHaveLength(1)
    expect(body.byMonth[0]).toMatchObject({ month: '2019-03', firstVisits: 3, converted: null, returnedEver: 2 })
    expect(body.monthlyReconciles).toBe(true)
  })

  it('counts a return inside the window and refuses one outside it', async () => {
    await setWindow(7)
    const narrow = await getConversion()
    // CUST-A came back on day 9: inside 30, outside 7.
    expect(narrow.counts.converted).toBe(0)
    expect(narrow.counts.conversionRateBps).toBe(0)
    expect(narrow.counts.returnedEver).toBe(2)

    await setWindow(30)
    const wide = await getConversion()
    expect(wide.counts.converted).toBe(1)
    expect(wide.counts.conversionRateBps).toBe(3333)
    // CUST-B returned on day 110 and is still counted as having come back.
    expect(wide.counts.returnedEver).toBe(2)

    await setWindow(120)
    const widest = await getConversion()
    expect(widest.counts.converted).toBe(2)
    expect(widest.counts.conversionRateBps).toBe(6667)
  })

  it('trends by month of first visit, and the months add up to the period', async () => {
    await setWindow(30)
    const body = await getConversion('?year=2019')
    expect(body.byMonth.map((m: { month: string }) => m.month)).toEqual(['2019-03', '2019-07'])
    expect(body.byMonth[0]).toMatchObject({ month: '2019-03', firstVisits: 3, converted: 1, returnedEver: 2 })
    // CUST-D arrived and returned in July, so it is counted in July — and
    // CUST-B's June return never revises the March it belongs to.
    expect(body.byMonth[1]).toMatchObject({ month: '2019-07', firstVisits: 1, converted: 1, returnedEver: 1 })
    expect(body.counts.firstVisits).toBe(4)
    expect(body.counts.converted).toBe(2)
    expect(body.monthlyReconciles).toBe(true)
    expect(
      body.byMonth.reduce((s: number, m: { firstVisits: number }) => s + m.firstVisits, 0),
    ).toBe(body.counts.firstVisits)
  })

  it('leaves D-018 unset again, so no other report inherits a window it did not ask for', async () => {
    await setWindow(null)
    const body = await getConversion()
    expect(body.returnWindow.configured).toBe(false)
    expect(body.counts.converted).toBeNull()
  })
})

describe('isolation and refusal', () => {
  it('shows another organization only its own records', async () => {
    const other = await h.token('owner', { orgId: SEED.otherOrgId, branchId: SEED.otherBranchId })
    const overview = await get('/bi/reports/overview', other)
    expect(overview.status).toBe(200)
    /* The neighbour's one seeded invoice, and nothing of ours. */
    expect(overview.body.invoices).toMatchObject({ count: 1, invoicedHalalas: 115000 })
    expect(overview.body.ledger).toEqual({ revenueHalalas: 0, expenseHalalas: 0, netIncomeHalalas: 0 })
    const profit = await get('/bi/reports/profit', other)
    expect(profit.body.accounts).toEqual([])
    const kpis = await get('/bi/reports/kpis?month=2019-05', other)
    expect((kpis.body.kpis as any[]).find((k) => k.key === 'revenue').actual).toBe(0)
    /* Our targets are ours: the neighbour's is not configured. */
    expect((kpis.body.kpis as any[]).find((k) => k.key === 'revenue').targetConfigured).toBe(false)
    const value = await get('/crm/reports/customer-value', other)
    expect((value.body.rows as { name: string }[]).map((r) => r.name)).toEqual(['Neighbour Customer'])
    /* Neither new report leaks ours: the neighbour's invoice carries no lines
     * and none of its customers has a job card, so both read empty rather
     * than ours. */
    const service = await get('/bi/reports/revenue-by-service?year=2019', other)
    expect(service.body.reconciliation.invoices).toBe(0)
    expect(service.body.byCategory).toEqual([])
    const conversion = await get('/crm/reports/first-visit-conversion?year=2019', other)
    expect(conversion.body.counts.firstVisits).toBe(0)
    expect(conversion.body.byMonth).toEqual([])
  })

  it('refuses roles without execreports on the BI reads', async () => {
    for (const role of ['technician', 'advisor', 'parts', 'customer'] as const) {
      const token = await h.token(role)
      for (const path of [
        '/bi/reports/overview',
        '/bi/reports/profit',
        '/bi/reports/heatmap',
        '/bi/reports/kpis',
        '/bi/reports/revenue-by-service',
      ]) {
        expect((await get(path, token)).status, `${role} ${path}`).toBe(403)
      }
    }
  })

  it('refuses roles without crm on customer value', async () => {
    for (const role of ['technician', 'accountant', 'customer'] as const) {
      expect((await get('/crm/reports/customer-value', await h.token(role))).status, role).toBe(403)
    }
    expect((await get('/crm/reports/customer-value', await h.token('advisor'))).status).toBe(200)
  })

  it('gates first-visit conversion on crm, like the report beside it', async () => {
    for (const role of ['technician', 'accountant', 'customer'] as const) {
      expect((await get('/crm/reports/first-visit-conversion', await h.token(role))).status, role).toBe(403)
    }
    expect((await get('/crm/reports/first-visit-conversion', await h.token('advisor'))).status).toBe(200)
  })

  it('refuses both new reads without a token', async () => {
    for (const path of ['/bi/reports/revenue-by-service', '/crm/reports/first-visit-conversion']) {
      /* No `authorization` header at all: the harness exposes the app, and a
       * request without a bearer must be refused before any row is read. */
      const res = await h.app.inject({ method: 'GET', url: `/api/v1${path}` })
      expect(res.statusCode, path).toBe(401)
    }
  })
})
