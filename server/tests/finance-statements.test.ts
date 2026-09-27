/** Period statements (BLK-013 wave 2, pack AA): `GET /accounting/reports/
 *  statements`, `cash-flow`, `payables` and `account-activity`.
 *
 *  The tests are reconciliations, not snapshots. Every statement must tie back
 *  to the trial balance and to the existing income statement for the same
 *  period:
 *   - with no period, each account's closing balance *is* the trial balance's
 *     figure, and the balance-sheet difference *is* the trial balance's own
 *     difference (the seeded ledger's, reported rather than smoothed);
 *   - over a period with postings, Δassets = Δliabilities + Δequity + net
 *     income, exactly;
 *   - the P&L's net income equals `net-income-by-year` for the same year;
 *   - the cash-flow net equals the change in the cash account's balance;
 *   - the payables total equals the AP control account's balance.
 *
 *  Postings go through `postJournalEntry`, the function the invoice, payment
 *  and goods-receipt routes post with, so what is asserted is the production
 *  write path.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { sql } from 'drizzle-orm'
import { ulid } from 'ulid'
import { ACCOUNT, postJournalEntry, type PostingLine } from '../src/accounting/posting'
import { SEED, startHarness, type Harness } from './harness'

let h: Harness

beforeAll(async () => {
  h = await startHarness()
}, 120_000)

afterAll(async () => {
  await h?.close()
})

const auth = (token: string) => ({ authorization: `Bearer ${token}` })

async function get<T = any>(path: string, token: string): Promise<{ status: number; body: T }> {
  const res = await h.app.inject({ method: 'GET', url: `/api/v1${path}`, headers: auth(token) })
  return { status: res.statusCode, body: res.json() as T }
}

async function post(entryDate: string, lines: PostingLine[], ref: string | null = null): Promise<void> {
  await h.handle.db.transaction(async (tx) => {
    await tx.execute(
      sql`select set_config('app.org_id', ${SEED.orgId}, true), set_config('app.scope', 'all', true), set_config('app.user_id', ${SEED.systemUserId}, true)`,
    )
    await postJournalEntry(
      tx as never,
      { userId: SEED.systemUserId, orgId: SEED.orgId, branchId: SEED.mainBranchId, role: 'owner', scope: 'all' } as never,
      { entryDate, ref, narration: `statements test ${entryDate}`, source: 'test', sourceId: ulid(), lines },
    )
  })
}

interface LedgerRow {
  code: string
  type: string
  carriedHalalas: number
  openingHalalas: number
  movementHalalas: number
  closingHalalas: number
}

interface TrialBalance {
  accounts: { code: string; type: string; debitHalalas: number; creditHalalas: number }[]
  totals: { differenceHalalas: number }
  balanceSheet: { assetsHalalas: number; liabilitiesHalalas: number; equityHalalas: number }
  profitAndLoss: { revenueHalalas: number; expenseHalalas: number }
}

async function trialBalance(token: string): Promise<TrialBalance> {
  const { status, body } = await get<TrialBalance>('/accounting/reports/trial-balance', token)
  expect(status).toBe(200)
  return body
}

/** Every account's closing balance equals the trial balance's figure for it,
 *  and the class totals equal its roll-ups. */
async function expectTiesToTrialBalance(token: string) {
  const tb = await trialBalance(token)
  const { status, body } = await get('/accounting/reports/statements', token)
  expect(status, JSON.stringify(body)).toBe(200)
  const accounts = body.accounts as LedgerRow[]
  expect(accounts.map((a) => a.code)).toEqual(tb.accounts.map((a) => a.code))
  for (const a of accounts) {
    const t = tb.accounts.find((x) => x.code === a.code)!
    expect(a.closingHalalas, a.code).toBe(t.debitHalalas + t.creditHalalas)
  }
  expect(body.classes.Assets.closingHalalas).toBe(tb.balanceSheet.assetsHalalas)
  expect(body.classes.Liabilities.closingHalalas).toBe(tb.balanceSheet.liabilitiesHalalas)
  expect(body.classes.Equity.closingHalalas).toBe(tb.balanceSheet.equityHalalas)
  expect(body.classes.Revenue.closingHalalas).toBe(tb.profitAndLoss.revenueHalalas)
  expect(body.classes.Expense.closingHalalas).toBe(tb.profitAndLoss.expenseHalalas)
  expect(body.carriedHalalas).toBe(
    Object.values(body.classes as Record<string, { carriedHalalas: number }>).reduce((s, c) => s + c.carriedHalalas, 0),
  )
  /* Assets − (liabilities + equity + unclosed earnings) is the trial balance's
   * debit − credit, by definition. The seeded ledger's imbalance shows here,
   * as the same number, rather than being forced to zero. */
  expect(body.balanceSheet.differenceHalalas).toBe(tb.totals.differenceHalalas)
  return body
}

describe('GET /accounting/reports/statements — the seeded ledger', () => {
  it('ties to the trial balance, account by account, before anything is posted', async () => {
    const body = await expectTiesToTrialBalance(await h.token('accountant'))
    /* No journal line exists yet, so every stored balance is carried: none of
     * it is explained by a posting, and the response says so per account. */
    for (const a of body.accounts as LedgerRow[]) {
      expect(a.carriedHalalas).toBe(a.closingHalalas)
      expect(a.movementHalalas).toBe(0)
    }
    expect(body.carriedBalancesIncluded).toBe(true)
    expect(body.period.basis).toBe('all')
    expect(body.periodClosesTracked).toBe(false)
  })
})

describe('with postings through the production posting path', () => {
  beforeAll(async () => {
    /* An invoice (AR / revenue / VAT), its payment (cash / AR), an expense paid
     * in cash, an owner's contribution, and a goods receipt against the seeded
     * PO-0001 (Al-Jazira) — every kind of movement the statements classify. */
    await post('2019-02-10', [
      { accountCode: ACCOUNT.accountsReceivable, debitHalalas: 1150_00 },
      { accountCode: ACCOUNT.revenue, creditHalalas: 1000_00 },
      { accountCode: ACCOUNT.vatPayable, creditHalalas: 150_00 },
    ])
    await post('2019-02-20', [
      { accountCode: ACCOUNT.cash, debitHalalas: 1150_00 },
      { accountCode: ACCOUNT.accountsReceivable, creditHalalas: 1150_00 },
    ])
    await post('2019-03-05', [
      { accountCode: ACCOUNT.operatingExpenses, debitHalalas: 300_00 },
      { accountCode: ACCOUNT.cash, creditHalalas: 300_00 },
    ])
    await post('2019-06-01', [
      { accountCode: ACCOUNT.cash, debitHalalas: 5000_00 },
      { accountCode: '3000', creditHalalas: 5000_00 },
    ])
    await post(
      '2019-07-15',
      [
        { accountCode: ACCOUNT.inventory, debitHalalas: 3400_00 },
        { accountCode: ACCOUNT.accountsPayable, creditHalalas: 3400_00 },
      ],
      'PO-0001',
    )
    /* And one entry in the following year, so a period boundary is exercised. */
    await post('2020-01-15', [
      { accountCode: ACCOUNT.operatingExpenses, debitHalalas: 50_00 },
      { accountCode: ACCOUNT.cash, creditHalalas: 50_00 },
    ])
  })

  it('still ties to the trial balance with no period', async () => {
    const body = await expectTiesToTrialBalance(await h.token('accountant'))
    const cash = (body.accounts as LedgerRow[]).find((a) => a.code === ACCOUNT.cash)!
    expect(cash.movementHalalas).toBe(1150_00 - 300_00 + 5000_00 - 50_00)
  })

  it('balances the period: Δassets = Δliabilities + Δequity + net income', async () => {
    const { body } = await get('/accounting/reports/statements?year=2019', await h.token('accountant'))
    expect(body.period).toMatchObject({ basis: 'calendar', from: '2019-01-01', to: '2019-12-31', fiscalYearStartMonth: null })
    expect(body.movementCheck.differenceHalalas).toBe(0)
    expect(body.movementCheck.balanced).toBe(true)
    expect(body.classes.Assets.movementHalalas).toBe(
      body.classes.Liabilities.movementHalalas + body.classes.Equity.movementHalalas + body.profitAndLoss.netIncomeHalalas,
    )
    expect(body.profitAndLoss).toEqual({ revenueHalalas: 1000_00, expenseHalalas: 300_00, netIncomeHalalas: 700_00 })
  })

  it('reports the same net income as the existing income statement for the year', async () => {
    const token = await h.token('accountant')
    const { body: statements } = await get('/accounting/reports/statements?year=2019', token)
    const { body: byYear } = await get('/accounting/reports/net-income-by-year', token)
    const y2019 = (byYear.years as { year: number; netIncomeHalalas: number; revenueHalalas: number; expenseHalalas: number }[])
      .find((y) => y.year === 2019)!
    expect(statements.profitAndLoss.netIncomeHalalas).toBe(y2019.netIncomeHalalas)
    expect(statements.profitAndLoss.revenueHalalas).toBe(y2019.revenueHalalas)
    expect(statements.profitAndLoss.expenseHalalas).toBe(y2019.expenseHalalas)
    /* And the P&L lines — each revenue and expense account's movement — sum to it. */
    const lines = (statements.accounts as LedgerRow[]).filter((a) => a.type === 'Revenue' || a.type === 'Expense')
    const sum = lines.reduce((s, a) => s + (a.type === 'Revenue' ? a.movementHalalas : -a.movementHalalas), 0)
    expect(sum).toBe(y2019.netIncomeHalalas)
  })

  it('carries one year’s closing balance into the next year’s opening', async () => {
    const token = await h.token('accountant')
    const { body: y19 } = await get('/accounting/reports/statements?year=2019', token)
    const { body: y20 } = await get('/accounting/reports/statements?year=2020', token)
    for (const a of y19.accounts as LedgerRow[]) {
      const next = (y20.accounts as LedgerRow[]).find((b) => b.code === a.code)!
      expect(next.openingHalalas, a.code).toBe(a.closingHalalas)
    }
  })
})

describe('GET /accounting/reports/cash-flow', () => {
  it('nets to the change in the cash account’s balance over the same period', async () => {
    const token = await h.token('accountant')
    const { status, body } = await get('/accounting/reports/cash-flow?year=2019', token)
    expect(status, JSON.stringify(body)).toBe(200)
    expect(body.method).toBe('direct')
    expect(body.activityClassificationTracked).toBe(false)
    expect(body.totals.netHalalas).toBe(1150_00 - 300_00 + 5000_00)
    expect(body.reconciliation.reconciled).toBe(true)
    expect(body.reconciliation.differenceHalalas).toBe(0)

    /* The same change, read independently from the statements endpoint. */
    const { body: st } = await get('/accounting/reports/statements?year=2019', token)
    const cash = (st.accounts as LedgerRow[]).find((a) => a.code === ACCOUNT.cash)!
    expect(body.totals.netHalalas).toBe(cash.closingHalalas - cash.openingHalalas)
    expect(body.reconciliation.openingCashHalalas).toBe(cash.openingHalalas)
    expect(body.reconciliation.closingCashHalalas).toBe(cash.closingHalalas)
  })

  it('groups each flow by its counter account and that account’s recorded class', async () => {
    const { body } = await get('/accounting/reports/cash-flow?year=2019', await h.token('accountant'))
    const byClass = Object.fromEntries(
      (body.byClass as { type: string; netHalalas: number }[]).map((c) => [c.type, c.netHalalas]),
    )
    expect(byClass).toEqual({ Assets: 1150_00, Expense: -300_00, Equity: 5000_00 })
    const ar = (body.byAccount as { code: string; inflowHalalas: number }[]).find((a) => a.code === ACCOUNT.accountsReceivable)
    expect(ar?.inflowHalalas).toBe(1150_00)
  })
})

describe('GET /accounting/reports/payables', () => {
  it('equals the AP control account, split by supplier through the purchase order', async () => {
    const token = await h.token('accountant')
    const { status, body } = await get('/accounting/reports/payables?to=2019-12-31', token)
    expect(status, JSON.stringify(body)).toBe(200)
    const { body: st } = await get('/accounting/reports/statements?to=2019-12-31', token)
    const ap = (st.accounts as LedgerRow[]).find((a) => a.code === ACCOUNT.accountsPayable)!
    expect(body.totalHalalas).toBe(ap.closingHalalas)
    expect(body.controlAccount.balanceHalalas).toBe(ap.closingHalalas)
    expect(body.attributedHalalas + body.unattributedHalalas).toBe(body.totalHalalas)

    const supplier = (body.suppliers as { supplierName: string; balanceHalalas: number; purchaseOrders: number }[])[0]
    expect(supplier).toMatchObject({ balanceHalalas: 3400_00, purchaseOrders: 1 })
    expect(body.attributedHalalas).toBe(3400_00)
    /* The seeded opening balance (SAR 98,400) no posting explains. */
    expect(body.unattributedHalalas).toBe(98_400_00)
    expect(body.agingTracked).toBe(false)
  })

  it('with no period, is the trial balance’s AP figure', async () => {
    const token = await h.token('accountant')
    const tb = await trialBalance(token)
    const { body } = await get('/accounting/reports/payables', token)
    expect(body.totalHalalas).toBe(tb.accounts.find((a) => a.code === ACCOUNT.accountsPayable)!.creditHalalas)
  })

  it('does not count a receipt dated after the as-at date', async () => {
    const { body } = await get('/accounting/reports/payables?to=2019-01-31', await h.token('accountant'))
    expect(body.attributedHalalas).toBe(0)
    expect(body.suppliers).toEqual([])
  })
})

describe('GET /accounting/reports/account-activity', () => {
  it('lists the equity lines with a running balance that ends at the closing balance', async () => {
    const token = await h.token('accountant')
    const { status, body } = await get('/accounting/reports/account-activity?type=Equity&year=2019', token)
    expect(status, JSON.stringify(body)).toBe(200)
    expect(body.partnerAccountsTracked).toBe(false)
    expect(body.lines).toHaveLength(1)
    expect(body.lines[0]).toMatchObject({ accountCode: '3000', creditHalalas: 5000_00, entryDate: '2019-06-01' })
    const equity = (body.accounts as LedgerRow[]).find((a) => a.code === '3000')!
    expect(body.lines[0].balanceHalalas).toBe(equity.openingHalalas + 5000_00)
    expect(body.lines[0].balanceHalalas).toBe(equity.closingHalalas)
    /* The class totals are the server's, and equal the statements' Equity class. */
    const { body: st } = await get('/accounting/reports/statements?year=2019', token)
    expect(body.totals.closingHalalas).toBe(st.classes.Equity.closingHalalas)
    expect(body.totals.creditHalalas).toBe(5000_00)
  })

  it('refuses a class the chart does not record', async () => {
    const { status } = await get('/accounting/reports/account-activity?type=Drawings', await h.token('accountant'))
    expect(status).toBe(400)
  })
})

describe('periods', () => {
  it('refuses a year and a range together, and a range that ends before it starts', async () => {
    const token = await h.token('accountant')
    expect((await get('/accounting/reports/statements?year=2019&from=2019-01-01', token)).status).toBe(400)
    expect((await get('/accounting/reports/statements?from=2019-05-01&to=2019-01-01', token)).status).toBe(400)
    expect((await get('/accounting/reports/cash-flow?year=19', token)).status).toBe(400)
  })

  it('reads a year as a fiscal year once D-001 is configured', async () => {
    const token = await h.token('accountant')
    const put = await h.app.inject({
      method: 'PUT',
      url: '/api/v1/org-decisions/finance.fiscalYearStartMonth',
      headers: auth(token),
      payload: { value: 4 },
    })
    expect(put.statusCode, put.body).toBe(200)
    const { body } = await get('/accounting/reports/statements?year=2019', token)
    expect(body.period).toMatchObject({ basis: 'fiscal', from: '2019-04-01', to: '2020-03-31', fiscalYearStartMonth: 4 })
    /* April 2019 – March 2020: the owner's contribution, the goods receipt and
     * the January 2020 expense; the February/March 2019 entries fall outside. */
    expect(body.profitAndLoss).toEqual({ revenueHalalas: 0, expenseHalalas: 50_00, netIncomeHalalas: -50_00 })
    expect(body.movementCheck.differenceHalalas).toBe(0)
  })
})

describe('scope, isolation and refusal', () => {
  const endpoints = [
    '/accounting/reports/statements',
    '/accounting/reports/cash-flow',
    '/accounting/reports/payables',
    '/accounting/reports/account-activity?type=Equity',
  ]

  it('shows another organization none of this ledger', async () => {
    const other = await h.token('owner', { orgId: SEED.otherOrgId, branchId: SEED.otherBranchId })
    const st = await get('/accounting/reports/statements', other)
    expect(st.status).toBe(200)
    expect(st.body.accounts).toEqual([])
    expect(st.body.classes.Assets.closingHalalas).toBe(0)
    const cf = await get('/accounting/reports/cash-flow', other)
    expect(cf.body.byAccount).toEqual([])
    expect(cf.body.totals.netHalalas).toBe(0)
    const ap = await get('/accounting/reports/payables', other)
    expect(ap.body.suppliers).toEqual([])
    expect(ap.body.totalHalalas).toBe(0)
    const act = await get('/accounting/reports/account-activity?type=Equity', other)
    expect(act.body.lines).toEqual([])
  })

  it('refuses roles without accounting:v', async () => {
    for (const role of ['technician', 'advisor', 'customer'] as const) {
      const token = await h.token(role)
      for (const path of endpoints) {
        expect((await get(path, token)).status, `${role} ${path}`).toBe(403)
      }
    }
  })

  it('leaves the organization-level carried balances out for a branch-scoped caller', async () => {
    const { status, body } = await get('/accounting/reports/statements', await h.token('manager'))
    expect(status).toBe(200)
    expect(body.carriedBalancesIncluded).toBe(false)
    expect(body.carriedHalalas).toBe(0)
    /* What remains is the branch's own posted activity, which still balances. */
    expect(body.movementCheck.differenceHalalas).toBe(0)
  })
})
