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
    /* The monthly split sums back to the period's figures. */
    const months = body.monthly as { month: string; revenueHalalas: number; expenseHalalas: number }[]
    expect(months.map((m) => m.month)).toEqual(['2019-05', '2019-08'])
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
  })

  it('refuses roles without execreports on the BI reads', async () => {
    for (const role of ['technician', 'advisor', 'parts', 'customer'] as const) {
      const token = await h.token(role)
      for (const path of ['/bi/reports/overview', '/bi/reports/profit', '/bi/reports/heatmap', '/bi/reports/kpis']) {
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
})
