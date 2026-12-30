/** RAC12 / FI10 — the balance sheet balances:
 *
 *      assets = liabilities + equity + current-year profit
 *
 *  `GET /accounting/reports/statements` already reports `unclosedEarningsHalalas`
 *  beside equity, which is the current-year profit (plus any earlier year not
 *  yet closed), and already takes a period. `finance-statements.test.ts` proves
 *  that it ties to the trial balance and that a period's *movement* balances.
 *  What nothing proved is the identity itself, as balances, on a ledger whose
 *  figures are known independently — so that is what this file does.
 *
 *  **The sample ledger.** The seeded organization carries balances no posting
 *  explains, so it cannot show the identity holding at known numbers. This
 *  uses the seeded *neighbour* instead, which has no chart of accounts at all:
 *  its books are opened by `seedFinanceSetup` — the production bootstrap the
 *  first posting of a new tenant runs — and every figure in them is then
 *  written through a production route: `POST /accounting/journal-entries` for
 *  the trading, `POST /accounting/periods/:period/lock` and
 *  `POST /accounting/year-end-close` for the close. Nothing is inserted into a
 *  ledger table by hand, and nothing is carried: every halala below is one of
 *  the eleven entries.
 *
 *  Two years, so that "current-year profit" can be told apart from an earlier
 *  year's: 2024 opens the books and trades, 2025 trades on top of it. The
 *  expected balances are written out in the comments and derived by hand, not
 *  read back from the response.
 *
 *  **The blocks are sequences, deliberately.** Each reads the ledger the one
 *  before left: the close in the second block is a once-per-year act over a
 *  year whose twelve months must all be locked, and the comparison across it
 *  is the thing worth asserting. `fileParallelism: false` and vitest's in-file
 *  ordering are what make that safe (the discipline of `year-end-close.test.ts`).
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { sql } from 'drizzle-orm'
import { seedFinanceSetup } from '../src/accounting/templates/seed-finance-setup'
import type { Tx } from '../src/db/tenant'
import { SEED, startHarness, type Harness } from './harness'

let h: Harness

beforeAll(async () => {
  h = await startHarness()
}, 120_000)

afterAll(async () => {
  await h?.close()
})

/* The garage template's accounts, by code, because a manual entry names an
 * account by code and the template is what a new tenant's books open with. */
const ACCOUNT = {
  cash: '1000', // Cash Box
  bank: '1010', // Bank
  receivable: '1100', // Receivables – Individuals
  fixedAssets: '1300', // Fixed Assets
  payable: '2000', // Accounts Payable
  vatPayable: '2100', // Output VAT Payable
  equity: '3000', // Owner's Equity
  retainedEarnings: '3100', // Retained Earnings
  revenue: '4000', // Labour Revenue
  rent: '6200', // Rent
  utilities: '6300', // Utilities
} as const

/** A riyal in integer halalas; `sar(50_000)` is SAR 50,000.00. */
const sar = (riyals: number): number => riyals * 100

/** The sample ledger, every figure in halalas. */
const LEDGER = {
  /* 2024 — the books open. */
  capital: sar(50_000),
  invoice2024: { receivable: sar(11_500), revenue: sar(10_000), vat: sar(1_500) },
  rent2024: sar(2_400),
  equipment: sar(8_000),
  equipmentFirstPayment: sar(4_000),
  /* 2025 — trading on top of the opening year. */
  invoice2025: { receivable: sar(23_000), revenue: sar(20_000), vat: sar(3_000) },
  rent2025: sar(3_600),
  equipmentLastPayment: sar(4_000),
  utilities2025: sar(900),
} as const

/** The balances the ledger above produces, derived by hand. */
const EXPECTED = {
  /* 2024-12-31. Bank 50,000 − 2,400 − 4,000 = 43,600; cash 11,500; fixed
   * assets 8,000. Payables 8,000 − 4,000 = 4,000; VAT 1,500. Equity 50,000.
   * Profit 10,000 − 2,400 = 7,600. */
  at2024End: {
    bank: sar(43_600),
    cash: sar(11_500),
    assets: sar(63_100),
    liabilities: sar(5_500),
    equity: sar(50_000),
    unclosedEarnings: sar(7_600),
    revenue: sar(10_000),
    expense: sar(2_400),
    netIncome: sar(7_600),
  },
  /* 2025-06-30. Bank 43,600 + 23,000 − 3,600 = 63,000; cash 11,500; fixed
   * 8,000. Payables 4,000; VAT 1,500 + 3,000 = 4,500. Equity 50,000. Unclosed
   * 7,600 + (20,000 − 3,600) = 24,000; the half-year's own profit 16,400. */
  at2025Mid: {
    assets: sar(82_500),
    liabilities: sar(8_500),
    equity: sar(50_000),
    unclosedEarnings: sar(24_000),
    revenue: sar(20_000),
    expense: sar(3_600),
    netIncome: sar(16_400),
  },
  /* 2025-12-31. Bank 43,600 + 23,000 − 3,600 − 4,000 = 59,000; cash 11,500 −
   * 900 = 10,600; fixed 8,000. Payables 0; VAT 4,500. Equity 50,000. Unclosed
   * 7,600 + (20,000 − 3,600 − 900) = 23,100; the year's own profit 15,500. */
  at2025End: {
    bank: sar(59_000),
    cash: sar(10_600),
    assets: sar(77_600),
    liabilities: sar(4_500),
    equity: sar(50_000),
    unclosedEarnings: sar(23_100),
    revenue: sar(20_000),
    expense: sar(4_500),
    netIncome: sar(15_500),
  },
} as const

const ORG = { orgId: SEED.otherOrgId, branchId: SEED.otherBranchId }

interface Statement {
  carriedBalancesIncluded: boolean
  carriedHalalas: number
  accounts: { code: string; closingHalalas: number }[]
  balanceSheet: {
    asOf: string | null
    assetsHalalas: number
    liabilitiesHalalas: number
    equityHalalas: number
    unclosedEarningsHalalas: number
    liabilitiesEquityAndEarningsHalalas: number
    differenceHalalas: number
    balanced: boolean
  }
  profitAndLoss: { revenueHalalas: number; expenseHalalas: number; netIncomeHalalas: number }
  movementCheck: { differenceHalalas: number; balanced: boolean }
}

async function call(method: 'GET' | 'POST', path: string, role: 'owner' | 'accountant', payload?: unknown) {
  const token = await h.token(role, ORG)
  return h.app.inject({
    method,
    url: `/api/v1${path}`,
    headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
    payload: (payload ?? {}) as Record<string, unknown>,
  })
}

async function statements(query = ''): Promise<Statement> {
  const res = await call('GET', `/accounting/reports/statements${query}`, 'owner')
  expect(res.statusCode, res.body).toBe(200)
  return res.json() as Statement
}

/** Posts one manual entry through the route the accountant uses. Each line is
 *  an account code and a signed amount: positive is a debit, negative a credit,
 *  which is how the derivations in `EXPECTED` are written. */
async function post(entryDate: string, narration: string, lines: readonly Record<string, number>[]): Promise<void> {
  const res = await call('POST', '/accounting/journal-entries', 'accountant', {
    entryDate,
    narration,
    lines: lines.flatMap((line) =>
      Object.entries(line).map(([accountCode, signed]) =>
        signed > 0 ? { accountCode, debitHalalas: signed } : { accountCode, creditHalalas: -signed },
      ),
    ),
  })
  expect(res.statusCode, `${entryDate} ${narration}: ${res.body}`).toBe(201)
}

/** Runs `run` inside the neighbour's own tenant context. `chart_of_accounts`
 *  is FORCE RLS, so a bare statement sees nothing — which reads as a zero
 *  balance rather than as an error. */
async function asNeighbour<T>(run: (tx: Tx) => Promise<T>): Promise<T> {
  return h.handle.db.transaction(async (tx) => {
    await tx.execute(
      sql`select set_config('app.org_id', ${SEED.otherOrgId}, true), set_config('app.scope', 'all', true), set_config('app.user_id', ${SEED.systemUserId}, true)`,
    )
    return run(tx as Tx)
  })
}

function expectBalances(statement: Statement, expected: Record<string, number>, label: string): void {
  const { balanceSheet: bs, profitAndLoss: pl } = statement
  expect(bs.assetsHalalas, `${label}: assets`).toBe(expected.assets)
  expect(bs.liabilitiesHalalas, `${label}: liabilities`).toBe(expected.liabilities)
  expect(bs.equityHalalas, `${label}: equity`).toBe(expected.equity)
  expect(bs.unclosedEarningsHalalas, `${label}: unclosed earnings`).toBe(expected.unclosedEarnings)
  expect(pl.netIncomeHalalas, `${label}: net income`).toBe(expected.netIncome)

  /* The identity, in the response's own figures. */
  expect(bs.liabilitiesEquityAndEarningsHalalas, `${label}: liabilities + equity + earnings`).toBe(
    expected.liabilities + expected.equity + expected.unclosedEarnings,
  )
  expect(bs.differenceHalalas, `${label}: difference`).toBe(0)
  expect(bs.balanced, `${label}: balanced`).toBe(true)
  expect(bs.assetsHalalas).toBe(bs.liabilitiesHalalas + bs.equityHalalas + bs.unclosedEarningsHalalas)

  /* And the movement over the period balances too: every entry did. */
  expect(statement.movementCheck.differenceHalalas, `${label}: movement difference`).toBe(0)
  expect(statement.movementCheck.balanced).toBe(true)
}

describe('GET /accounting/reports/statements · assets = liabilities + equity + current-year profit', () => {
  beforeAll(async () => {
    /* The neighbour has no books. Open them with the production bootstrap —
     * the same function the first posting of a new tenant runs — so every
     * balance starts at zero. */
    await asNeighbour((tx) => seedFinanceSetup(tx, { orgId: SEED.otherOrgId, userId: SEED.systemUserId }))

    /* 2024 — the books open. */
    await post('2024-01-05', 'Owner pays capital into the bank', [
      { [ACCOUNT.bank]: LEDGER.capital },
      { [ACCOUNT.equity]: -LEDGER.capital },
    ])
    await post('2024-02-10', 'Labour invoice, on account', [
      { [ACCOUNT.receivable]: LEDGER.invoice2024.receivable },
      { [ACCOUNT.revenue]: -LEDGER.invoice2024.revenue },
      { [ACCOUNT.vatPayable]: -LEDGER.invoice2024.vat },
    ])
    await post('2024-03-01', 'Customer pays the invoice at the counter', [
      { [ACCOUNT.cash]: LEDGER.invoice2024.receivable },
      { [ACCOUNT.receivable]: -LEDGER.invoice2024.receivable },
    ])
    await post('2024-04-15', 'Workshop rent, paid from the bank', [
      { [ACCOUNT.rent]: LEDGER.rent2024 },
      { [ACCOUNT.bank]: -LEDGER.rent2024 },
    ])
    await post('2024-06-01', 'Lift purchased on credit', [
      { [ACCOUNT.fixedAssets]: LEDGER.equipment },
      { [ACCOUNT.payable]: -LEDGER.equipment },
    ])
    await post('2024-09-01', 'Half the lift paid from the bank', [
      { [ACCOUNT.payable]: LEDGER.equipmentFirstPayment },
      { [ACCOUNT.bank]: -LEDGER.equipmentFirstPayment },
    ])

    /* 2025 — trading on top. */
    await post('2025-02-20', 'Fleet contract invoice, on account', [
      { [ACCOUNT.receivable]: LEDGER.invoice2025.receivable },
      { [ACCOUNT.revenue]: -LEDGER.invoice2025.revenue },
      { [ACCOUNT.vatPayable]: -LEDGER.invoice2025.vat },
    ])
    await post('2025-03-10', 'Fleet pays into the bank', [
      { [ACCOUNT.bank]: LEDGER.invoice2025.receivable },
      { [ACCOUNT.receivable]: -LEDGER.invoice2025.receivable },
    ])
    await post('2025-05-05', 'Workshop rent, paid from the bank', [
      { [ACCOUNT.rent]: LEDGER.rent2025 },
      { [ACCOUNT.bank]: -LEDGER.rent2025 },
    ])
    await post('2025-08-15', 'The rest of the lift paid from the bank', [
      { [ACCOUNT.payable]: LEDGER.equipmentLastPayment },
      { [ACCOUNT.bank]: -LEDGER.equipmentLastPayment },
    ])
    await post('2025-11-01', 'Utilities, paid from the cash box', [
      { [ACCOUNT.utilities]: LEDGER.utilities2025 },
      { [ACCOUNT.cash]: -LEDGER.utilities2025 },
    ])
  })

  it('opens on a chart where nothing is carried, so every balance is a posting', async () => {
    const all = await statements()
    expect(all.carriedBalancesIncluded).toBe(true)
    expect(all.carriedHalalas).toBe(0)
    expect(all.accounts.length).toBeGreaterThan(0)
    /* Every figure is an integer count of halalas. */
    for (const value of [
      ...Object.values(all.balanceSheet).filter((v): v is number => typeof v === 'number'),
      ...Object.values(all.profitAndLoss),
    ]) {
      expect(Number.isInteger(value)).toBe(true)
    }
  })

  it('balances at the end of the opening year: the profit is the year’s own', async () => {
    const s = await statements('?year=2024')
    expect(s.balanceSheet.asOf).toBe('2024-12-31')
    expect(s.profitAndLoss).toEqual({
      revenueHalalas: EXPECTED.at2024End.revenue,
      expenseHalalas: EXPECTED.at2024End.expense,
      netIncomeHalalas: EXPECTED.at2024End.netIncome,
    })
    expectBalances(s, EXPECTED.at2024End, '2024')
  })

  it('balances at a mid-year date, where the period is a from/to range', async () => {
    const s = await statements('?from=2025-01-01&to=2025-06-30')
    expect(s.balanceSheet.asOf).toBe('2025-06-30')
    expect(s.profitAndLoss.netIncomeHalalas).toBe(EXPECTED.at2025Mid.netIncome)
    expectBalances(s, EXPECTED.at2025Mid, 'H1 2025')
  })

  it('balances at the end of the current year, with both years’ profits still unclosed', async () => {
    const s = await statements('?year=2025')
    const closing = Object.fromEntries(s.accounts.map((a) => [a.code, a.closingHalalas]))
    expect(closing[ACCOUNT.bank]).toBe(EXPECTED.at2025End.bank)
    expect(closing[ACCOUNT.cash]).toBe(EXPECTED.at2025End.cash)
    expect(closing[ACCOUNT.receivable]).toBe(0)
    expect(closing[ACCOUNT.payable]).toBe(0)
    expect(closing[ACCOUNT.vatPayable]).toBe(LEDGER.invoice2024.vat + LEDGER.invoice2025.vat)
    expectBalances(s, EXPECTED.at2025End, '2025')
  })

  it('carries unclosed earnings forward as last year’s plus this year’s profit', async () => {
    const y2024 = await statements('?year=2024')
    const y2025 = await statements('?year=2025')
    expect(y2025.balanceSheet.unclosedEarningsHalalas).toBe(
      y2024.balanceSheet.unclosedEarningsHalalas + y2025.profitAndLoss.netIncomeHalalas,
    )
    /* And the change in assets over 2025 is the change in liabilities and
     * equity plus the year's profit — 15,500 of it. */
    expect(y2025.balanceSheet.assetsHalalas - y2024.balanceSheet.assetsHalalas).toBe(
      y2025.balanceSheet.liabilitiesHalalas -
        y2024.balanceSheet.liabilitiesHalalas +
        y2025.balanceSheet.equityHalalas -
        y2024.balanceSheet.equityHalalas +
        y2025.profitAndLoss.netIncomeHalalas,
    )
    expect(y2025.balanceSheet.assetsHalalas - y2024.balanceSheet.assetsHalalas).toBe(sar(14_500))
  })

  it('is computed, not forced: a balance no posting explains is reported', async () => {
    const unexplained = sar(1_250)
    /* Move the stored balance of one asset without posting anything to it —
     * what an imported opening balance looks like to the statements. */
    await asNeighbour((tx) =>
      tx.execute(
        sql`update chart_of_accounts set balance_halalas = balance_halalas + ${unexplained} where org_id = ${SEED.otherOrgId} and code = ${ACCOUNT.fixedAssets}`,
      ),
    )
    try {
      const s = await statements('?year=2025')
      expect(s.carriedHalalas).toBe(unexplained)
      expect(s.balanceSheet.assetsHalalas).toBe(EXPECTED.at2025End.assets + unexplained)
      expect(s.balanceSheet.differenceHalalas).toBe(unexplained)
      expect(s.balanceSheet.balanced).toBe(false)
    } finally {
      await asNeighbour((tx) =>
        tx.execute(
          sql`update chart_of_accounts set balance_halalas = balance_halalas - ${unexplained} where org_id = ${SEED.otherOrgId} and code = ${ACCOUNT.fixedAssets}`,
        ),
      )
    }
    expect((await statements('?year=2025')).balanceSheet.balanced).toBe(true)
  })
})

describe('the same ledger after 2024 is closed', () => {
  let before: Statement

  beforeAll(async () => {
    before = await statements('?year=2025')
    for (let month = 1; month <= 12; month += 1) {
      const period = `2024-${String(month).padStart(2, '0')}`
      const lock = await call('POST', `/accounting/periods/${period}/lock`, 'owner', { note: 'Year-end close' })
      expect([200, 201, 409], `${period}: ${lock.body}`).toContain(lock.statusCode)
    }
    const close = await call('POST', '/accounting/year-end-close', 'owner', { year: 2024 })
    expect(close.statusCode, close.body).toBe(201)
  })

  it('moves the closed year’s profit into equity, leaving only the current year’s beside it', async () => {
    const after = await statements('?year=2025')

    /* Assets did not move: a close reclassifies, it does not trade. */
    expect(after.balanceSheet.assetsHalalas).toBe(before.balanceSheet.assetsHalalas)
    expect(after.balanceSheet.assetsHalalas).toBe(EXPECTED.at2025End.assets)

    /* 2024's profit (7,600) left unclosed earnings and now sits in equity. */
    expect(after.balanceSheet.unclosedEarningsHalalas).toBe(EXPECTED.at2025End.netIncome)
    expect(after.balanceSheet.equityHalalas).toBe(EXPECTED.at2025End.equity + EXPECTED.at2024End.netIncome)
    expect(
      after.accounts.find((a) => a.code === ACCOUNT.retainedEarnings)?.closingHalalas,
    ).toBe(EXPECTED.at2024End.netIncome)

    /* So the identity now reads with the current year's profit alone:
     *   77,600 = 4,500 + 57,600 + 15,500. */
    expectBalances(
      after,
      {
        ...EXPECTED.at2025End,
        equity: EXPECTED.at2025End.equity + EXPECTED.at2024End.netIncome,
        unclosedEarnings: EXPECTED.at2025End.netIncome,
      },
      '2025 after the close',
    )

    /* The closed year still reports the trading it did. */
    const y2024 = await statements('?year=2024')
    expect(y2024.profitAndLoss.netIncomeHalalas).toBe(EXPECTED.at2024End.netIncome)
    expectBalances(
      y2024,
      {
        ...EXPECTED.at2024End,
        equity: EXPECTED.at2024End.equity + EXPECTED.at2024End.netIncome,
        unclosedEarnings: 0,
      },
      '2024 after the close',
    )
  })
})
