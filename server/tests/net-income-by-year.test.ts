/** F-160 — `GET /accounting/reports/net-income-by-year` (BLK-004).
 *
 *  `RetainedEarnings.tsx` rendered four invented fiscal years of opening
 *  balance, net income, dividends and closing balance. This endpoint replaces
 *  the one column of those four that the ledger can answer for, so the tests
 *  are about the figure *following the ledger* rather than equalling any fixed
 *  number.
 *
 *  The seeded ledger is empty — zero `journal_entries`, zero `journal_lines` —
 *  which is itself worth pinning: on that data this endpoint must report no
 *  years at all rather than a zero-filled history, because a zero row for a
 *  year nothing was posted in is the old literal in a new costume. Each test
 *  that needs postings therefore makes them, through `postJournalEntry` — the
 *  same function the invoice and payment routes post with — so what is
 *  asserted is the production write path, not a fixture.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { sql } from 'drizzle-orm'
import { ulid } from 'ulid'
import { postJournalEntry } from '../src/accounting/posting'
import { journalEntries } from '../src/db/schema'
import { SEED, startHarness, type Harness } from './harness'

let harness: Harness

const auth = (token: string) => ({ headers: { authorization: `Bearer ${token}` } })

interface YearRow {
  year: number
  revenueHalalas: number
  expenseHalalas: number
  netIncomeHalalas: number
  entryCount: number
}

interface Report {
  range: { from: string | null; to: string | null }
  years: YearRow[]
  retainedEarningsTracked: boolean
  dividendsTracked: boolean
  periodClosesTracked: boolean
}

beforeAll(async () => {
  harness = await startHarness()
}, 120_000)

afterAll(async () => {
  await harness?.close()
})

async function report(token: string, query = ''): Promise<{ status: number; body: Report }> {
  const res = await harness.app.inject({
    method: 'GET',
    url: `/api/v1/accounting/reports/net-income-by-year${query}`,
    ...auth(token),
  })
  return { status: res.statusCode, body: res.json() as Report }
}

/** Runs inside the tenant's RLS scope, the way `audit-log-read.test.ts` does. */
async function asOrg<T>(orgId: string, fn: (tx: never) => Promise<T>): Promise<T> {
  return harness.handle.db.transaction(async (tx) => {
    await tx.execute(
      sql`select set_config('app.org_id', ${orgId}, true), set_config('app.scope', 'all', true), set_config('app.user_id', ${SEED.systemUserId}, true)`,
    )
    return fn(tx as never)
  })
}

function principalFor(orgId: string, branchId: string | null) {
  return {
    userId: SEED.systemUserId,
    orgId,
    branchId,
    role: 'owner' as const,
    scope: 'all' as const,
  }
}

/** One Revenue and one Expense account code from the caller's own chart of
 *  accounts, read from the trial balance rather than hardcoded — the seed's
 *  codes are its business, not this test's. */
async function accountCodes(token: string): Promise<{ revenue: string; expense: string }> {
  const res = await harness.app.inject({
    method: 'GET',
    url: '/api/v1/accounting/reports/trial-balance',
    ...auth(token),
  })
  expect(res.statusCode, res.body).toBe(200)
  const accounts = (res.json() as { accounts: { code: string; type: string }[] }).accounts
  const revenue = accounts.find((a) => a.type === 'Revenue')
  const expense = accounts.find((a) => a.type === 'Expense')
  expect(revenue, 'seed must have a Revenue account').toBeTruthy()
  expect(expense, 'seed must have an Expense account').toBeTruthy()
  return { revenue: revenue!.code, expense: expense!.code }
}

describe('GET /accounting/reports/net-income-by-year', () => {
  it('reports no years at all when the ledger has no postings', async () => {
    /* The seeded state. A zero-filled history here would be exactly the
     * fabrication this endpoint exists to remove. */
    const { status, body } = await report(await harness.token('accountant'))
    expect(status, JSON.stringify(body)).toBe(200)
    expect(body.years).toEqual([])
  })

  it('says what is tracked and what still is not', async () => {
    /* Not cosmetic: a flag rather than a zero is what stops a screen rendering
     * an absent balance as a balance.
     *
     * Two of the three moved with finance F2-08: `3100 Retained Earnings` is
     * an account the year-end close posts to, and `year_end_closes` records
     * every closed fiscal year. Neither figure is returned by *this* endpoint
     * — the years here are calendar-year buckets of `entry_date` and a close
     * belongs to a fiscal year, which with `finance.fiscalYearStartMonth` set
     * are not the same — so the register is `GET /accounting/year-end-closes`.
     *
     * Dividends are still nowhere in the schema, and stay an explicit false. */
    const { body } = await report(await harness.token('accountant'))
    expect(body.retainedEarningsTracked).toBe(true)
    expect(body.dividendsTracked).toBe(false)
    expect(body.periodClosesTracked).toBe(true)
  })

  it('computes revenue less expense for the year an entry is dated in', async () => {
    const accountant = await harness.token('accountant')
    const { revenue, expense } = await accountCodes(accountant)

    /* A real posting through the production path: revenue credited, expense
     * debited, balanced by a matching pair so `checkJournalBalanced` passes. */
    await asOrg(SEED.orgId, async (tx) =>
      postJournalEntry(tx, principalFor(SEED.orgId, SEED.mainBranchId), {
        journal: 'MISC',
        entryDate: '2021-06-15',
        ref: 'TEST-NI-1',
        narration: 'net income test: revenue',
        source: 'test',
        sourceId: ulid(),
        lines: [
          { accountCode: revenue, creditHalalas: 900_00, debitHalalas: 0 },
          { accountCode: expense, debitHalalas: 900_00, creditHalalas: 0 },
        ],
      }),
    )
    await asOrg(SEED.orgId, async (tx) =>
      postJournalEntry(tx, principalFor(SEED.orgId, SEED.mainBranchId), {
        journal: 'MISC',
        entryDate: '2021-09-01',
        ref: 'TEST-NI-2',
        narration: 'net income test: expense only',
        source: 'test',
        sourceId: ulid(),
        lines: [
          { accountCode: expense, debitHalalas: 400_00, creditHalalas: 0 },
          { accountCode: revenue, creditHalalas: 400_00, debitHalalas: 0 },
        ],
      }),
    )

    const { body } = await report(accountant)
    const fy = body.years.find((y) => y.year === 2021)
    expect(fy, JSON.stringify(body.years)).toBeTruthy()
    /* Revenue credited 1,300.00 and expense debited 1,300.00 across the two
     * entries, so net income for the year is exactly zero — and it is reported
     * as a real zero for a year that has postings, which is a different claim
     * from omitting the year. */
    expect(fy!.revenueHalalas).toBe(1300_00)
    expect(fy!.expenseHalalas).toBe(1300_00)
    expect(fy!.netIncomeHalalas).toBe(0)
    expect(fy!.entryCount).toBe(2)
  })

  it('nets a contra posting off rather than counting it as income', async () => {
    const accountant = await harness.token('accountant')
    const { revenue, expense } = await accountCodes(accountant)

    await asOrg(SEED.orgId, async (tx) =>
      postJournalEntry(tx, principalFor(SEED.orgId, SEED.mainBranchId), {
        journal: 'MISC',
        entryDate: '2022-03-10',
        ref: 'TEST-NI-3',
        narration: 'net income test: sale',
        source: 'test',
        sourceId: ulid(),
        lines: [
          { accountCode: revenue, creditHalalas: 1000_00, debitHalalas: 0 },
          { accountCode: expense, debitHalalas: 1000_00, creditHalalas: 0 },
        ],
      }),
    )
    /* A credit note: revenue is debited back. Summing credits alone would read
     * this as more income; revenue must fall instead. */
    await asOrg(SEED.orgId, async (tx) =>
      postJournalEntry(tx, principalFor(SEED.orgId, SEED.mainBranchId), {
        journal: 'MISC',
        entryDate: '2022-04-02',
        ref: 'TEST-NI-4',
        narration: 'net income test: credit note',
        source: 'test',
        sourceId: ulid(),
        lines: [
          { accountCode: revenue, debitHalalas: 250_00, creditHalalas: 0 },
          { accountCode: expense, creditHalalas: 250_00, debitHalalas: 0 },
        ],
      }),
    )

    const { body } = await report(accountant)
    const fy = body.years.find((y) => y.year === 2022)
    expect(fy, JSON.stringify(body.years)).toBeTruthy()
    expect(fy!.revenueHalalas).toBe(750_00)
    expect(fy!.expenseHalalas).toBe(750_00)
  })

  it('ignores a draft entry, so a draft-only year is not reported', async () => {
    const accountant = await harness.token('accountant')
    /* `postJournalEntry` only ever writes `posted`, so a draft has to be
     * inserted directly — there is no other way to have one. */
    await asOrg(SEED.orgId, async (tx) =>
      (tx as unknown as { insert: typeof harness.handle.db.insert }).insert(journalEntries).values({
        id: ulid(),
        orgId: SEED.orgId,
        branchId: SEED.mainBranchId,
        code: `JV-DRAFT-${ulid().slice(-8)}`,
        entryDate: '2019-05-05',
        ref: 'TEST-NI-DRAFT',
        narration: 'net income test: draft',
        debitHalalas: 500_00,
        creditHalalas: 500_00,
        status: 'draft',
        source: 'test',
        sourceId: ulid(),
        createdBy: SEED.systemUserId,
        updatedBy: SEED.systemUserId,
      }),
    )

    const { body } = await report(accountant)
    expect(body.years.map((y) => y.year)).not.toContain(2019)
  })

  it('narrows to a requested range', async () => {
    const accountant = await harness.token('accountant')
    const { body } = await report(accountant, '?from=2022-01-01&to=2022-12-31')
    expect(body.range).toEqual({ from: '2022-01-01', to: '2022-12-31' })
    expect(body.years.map((y) => y.year)).toEqual([2022])
  })

  it('rejects a malformed date rather than ignoring the filter', async () => {
    const res = await harness.app.inject({
      method: 'GET',
      url: '/api/v1/accounting/reports/net-income-by-year?from=last-march',
      ...auth(await harness.token('accountant')),
    })
    expect(res.statusCode).toBe(400)
  })

  it("never counts another organization's postings", async () => {
    const neighbour = await harness.token('accountant', {
      orgId: SEED.otherOrgId,
      branchId: SEED.otherBranchId,
    })
    const { body: theirs } = await report(neighbour)
    /* Everything posted above went to SEED.orgId, so the neighbour must still
     * see an empty ledger. A year leaking through here would mean the aggregate
     * is running outside RLS. */
    expect(theirs.years).toEqual([])
  })

  it('refuses a role without accounting view, and an unauthenticated caller', async () => {
    for (const role of ['technician', 'frontdesk', 'parts'] as const) {
      const { status } = await report(await harness.token(role))
      expect(status, role).toBe(403)
    }
    const res = await harness.app.inject({
      method: 'GET',
      url: '/api/v1/accounting/reports/net-income-by-year',
    })
    expect(res.statusCode).toBe(401)
  })
})
