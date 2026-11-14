/** The year-end close — finance F2-08.
 *
 *  What is pinned here:
 *
 *   - a year cannot be closed while **any** month of it is still open, and the
 *     refusal names the open months;
 *   - once every month is locked the close posts anyway, dated the last day of
 *     the fiscal year — the one deliberate hole in the period lock (owner
 *     decision 1, stated and gated in `accounting/periods.ts`);
 *   - it zeroes the year's revenue and expense **movement** and carries the net
 *     to `3100 Retained Earnings`, which is a seeded account and is moved by
 *     exactly the year's net income — this file reads its balance before the
 *     close rather than assuming it starts at zero;
 *   - one close per year, enforced by the database, with the posting rolled
 *     back with the second attempt — and one close per *month*, which the
 *     index cannot express: changing the fiscal-year start month relabels the
 *     boundary, and a relabelled year that overlaps a closed one is refused;
 *   - a close cannot be reversed through the generic reversal route;
 *   - **a closed year keeps reporting the trading it did** (owner decision 2):
 *     `net-income-by-year`, the statements' P&L and `bi/reports/profit` all
 *     report the same figures after the close as before it, while the balance
 *     sheet moves the result out of unclosed earnings into equity and
 *     `movementCheck` stays balanced. That last pair is the whole reason the
 *     exclusion is on `movement` and not on `closing`;
 *   - the fiscal-year boundary is the organization's (D-001), so an April-start
 *     year closes on 31 March and needs the twelve months either side of the
 *     turn locked.
 *
 *  Authority: closing is `accounting:a`, which the accountant and the owner
 *  hold and the manager does not. No permission was invented for it.
 *
 *  **The first block is a sequence, deliberately.** Its tests share one closed
 *  year because a close is a once-per-year act over a year whose twelve months
 *  are all locked: making each test independent would mean twelve lock calls
 *  and a fresh year per assertion, and the thing most worth asserting — that
 *  the reports read the same before and after — is a comparison across the
 *  close and cannot be made inside one test. `fileParallelism: false` and
 *  vitest's in-file ordering are what make that safe; `before` is captured in
 *  the first test and read in the last.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { sql } from 'drizzle-orm'
import { SEED, startHarness, type Harness } from './harness'

/* The seeded chart by code, because `main` has no `ACCOUNT` constant map:
 * accounts are reached by role inside the posting rules and by code from a
 * manual entry, which is what this file posts. */
const REVENUE = '4000'
const EXPENSE = '6000'
const RECEIVABLE = '1100'
const CASH = '1000'
const RETAINED = '3100'

let h: Harness

beforeAll(async () => {
  h = await startHarness()
}, 120_000)

afterAll(async () => {
  await h?.close()
})

const auth = (token: string) => ({ authorization: `Bearer ${token}` })

async function call(method: 'GET' | 'POST' | 'PUT', path: string, token: string, payload?: unknown) {
  const res = await h.app.inject({
    method,
    url: `/api/v1${path}`,
    headers: auth(token),
    ...(payload === undefined ? {} : { payload: payload as Record<string, unknown> }),
  })
  let body: any = {}
  try {
    body = res.json()
  } catch {
    body = {}
  }
  return { status: res.statusCode, body }
}

/** Reads inside a tenant context. `chart_of_accounts` is FORCE RLS, so a bare
 *  `db.execute` sees nothing at all — which reads as a zero balance rather than
 *  as an error. The pattern `ledger.test.ts` established. */
async function asOrg<T>(run: (tx: any) => Promise<T>): Promise<T> {
  return h.handle.db.transaction(async (tx) => {
    await tx.execute(
      sql`select set_config('app.org_id', ${SEED.orgId}, true), set_config('app.scope', 'all', true), set_config('app.user_id', ${SEED.systemUserId}, true)`,
    )
    return run(tx)
  })
}

/** One account's stored balance as the organization sees it, or null when the
 *  account does not exist. `3100` is seeded, so it is never null here — but
 *  the distinction is kept, because a chart imported without it would read as
 *  a zero balance otherwise, and that is the misreading the register's
 *  `exists` flag exists to prevent. */
async function balanceOf(code: string): Promise<number | null> {
  return asOrg(async (tx) => {
    const rows = (await tx.execute(
      sql`select balance_halalas from chart_of_accounts
           where code = ${code} and deleted_at is null`,
    )) as unknown as { balance_halalas: string | number }[]
    return rows[0] === undefined ? null : Number(rows[0].balance_halalas)
  })
}

const REVENUE_HALALAS = 1_000_000
const EXPENSE_HALALAS = 400_000
const NET_HALALAS = REVENUE_HALALAS - EXPENSE_HALALAS

/** The months of a calendar year, `YYYY-MM`. */
function monthsOf(year: number): string[] {
  return Array.from({ length: 12 }, (_, i) => `${year}-${String(i + 1).padStart(2, '0')}`)
}

async function lock(months: readonly string[], token: string): Promise<void> {
  for (const month of months) {
    const res = await call('POST', `/accounting/periods/${month}/lock`, token, {})
    expect([200, 409], `${month}: ${JSON.stringify(res.body)}`).toContain(res.status)
  }
}

/** A year's trading, posted through the production path: revenue credited
 *  against receivables, expense debited against cash. */
async function postTrading(dates: { revenue: string; expense: string }, token: string): Promise<void> {
  const revenue = await call('POST', '/accounting/journal-entries', token, {
    entryDate: dates.revenue,
    narration: 'Workshop labour invoiced',
    lines: [
      { accountCode: RECEIVABLE, debitHalalas: REVENUE_HALALAS },
      { accountCode: REVENUE, creditHalalas: REVENUE_HALALAS },
    ],
  })
  expect(revenue.status, JSON.stringify(revenue.body)).toBe(201)

  const expense = await call('POST', '/accounting/journal-entries', token, {
    entryDate: dates.expense,
    narration: 'Shop rent',
    lines: [
      { accountCode: EXPENSE, debitHalalas: EXPENSE_HALALAS },
      { accountCode: CASH, creditHalalas: EXPENSE_HALALAS },
    ],
  })
  expect(expense.status, JSON.stringify(expense.body)).toBe(201)
}

/* The statements for a year, read twice — before the close and after it — so
 * owner decision 2 is tested as a *difference* rather than as a figure someone
 * typed into this file. */
interface Statements {
  profitAndLoss: { revenueHalalas: number; expenseHalalas: number; netIncomeHalalas: number }
  balanceSheet: { equityHalalas: number; unclosedEarningsHalalas: number; differenceHalalas: number }
  classes: Record<string, { movementHalalas: number; closingHalalas: number }>
  movementCheck: { differenceHalalas: number; balanced: boolean }
  periodClosesTracked: boolean
}

async function statements(year: number, token: string): Promise<Statements> {
  const res = await call('GET', `/accounting/reports/statements?year=${year}`, token)
  expect(res.status, JSON.stringify(res.body)).toBe(200)
  return res.body as Statements
}

/* `3100` is seeded, so what a close moves is a *difference* on an existing
 * balance, not a balance appearing from nothing. Captured once, before the
 * first close, and read by both blocks below — the second one closes a second
 * year onto the same account. */
let retainedBefore = 0

describe('closing a calendar fiscal year', () => {
  let before: Statements
  let revenueBefore: number
  let expenseBefore: number

  it('posts a year of trading, which the reports show as trading', async () => {
    const accountant = await h.token('accountant')
    await postTrading({ revenue: '2027-03-10', expense: '2027-09-20' }, accountant)

    revenueBefore = (await balanceOf(REVENUE)) ?? 0
    expenseBefore = (await balanceOf(EXPENSE)) ?? 0
    retainedBefore = (await balanceOf(RETAINED)) ?? 0
    before = await statements(2027, accountant)
    expect(before.profitAndLoss).toMatchObject({
      revenueHalalas: REVENUE_HALALAS,
      expenseHalalas: EXPENSE_HALALAS,
      netIncomeHalalas: NET_HALALAS,
    })
    expect(before.movementCheck.balanced).toBe(true)
  })

  it('refuses the close while any month of the year is still open, naming them', async () => {
    const accountant = await h.token('accountant')
    /* Eleven of twelve locked: the remaining month is enough to refuse. */
    await lock(monthsOf(2027).slice(0, 11), accountant)

    const res = await call('POST', '/accounting/year-end-close', accountant, { year: 2027 })
    expect(res.status, JSON.stringify(res.body)).toBe(422)
    expect(JSON.stringify(res.body)).toContain('2027-12')
    expect(await balanceOf(RETAINED), 'a refused close moved nothing').toBe(retainedBefore)
  })

  it('takes ledger authority: a manager holding neither accounting:a nor :c is refused', async () => {
    const res = await call('POST', '/accounting/year-end-close', await h.token('manager'), { year: 2027 })
    expect(res.status).toBe(403)
  })

  it('posts the close into the locked year, dated its last day, and carries the net to 3100', async () => {
    const accountant = await h.token('accountant')
    await lock(['2027-12'], accountant)

    const res = await call('POST', '/accounting/year-end-close', accountant, {
      year: 2027,
      note: 'Audit signed off',
    })
    expect(res.status, JSON.stringify(res.body)).toBe(201)
    expect(res.body.close).toMatchObject({
      fiscalYear: 2027,
      basis: 'calendar',
      periodFrom: '2027-01-01',
      periodTo: '2027-12-31',
      revenueHalalas: REVENUE_HALALAS,
      expenseHalalas: EXPENSE_HALALAS,
      netIncomeHalalas: NET_HALALAS,
      retainedEarningsCode: RETAINED,
      retainedEarningsAfterHalalas: retainedBefore + NET_HALALAS,
      note: 'Audit signed off',
    })
    /* The code comes from the MISC journal's own yearly sequence (finance
     * F1-03), not from a global `JE-` counter. */
    expect(res.body.close.journalEntryCode).toMatch(/^MISC\/\d{4}\/\d{5}$/)

    /* The entry itself: dated the last day of the year it closes — inside the
     * locked months — and carrying the source the exemption keys on. */
    const entry = await asOrg(async (tx) => {
      const rows = (await tx.execute(
        sql`select e.entry_date, e.source, e.source_id, j.code as journal, e.ref
              from journal_entries e
              join account_journals j on j.id = e.journal_id
             where e.id = ${res.body.close.journalEntryId}`,
      )) as unknown as { entry_date: string; source: string; source_id: string; journal: string; ref: string }[]
      return rows[0]
    })
    expect(entry).toMatchObject({
      entry_date: '2027-12-31',
      source: 'year_end_close',
      source_id: res.body.close._id,
      journal: 'MISC',
      ref: 'FY2027',
    })

    /* `3100` carries the year's result on top of whatever it held before. The
     * revenue and expense accounts are back to the balances they held before
     * the year was posted — not zero, because the seeded chart carries
     * balances no journal line explains, and a balance with no date belongs to
     * no fiscal year and is not closed by one. */
    expect(await balanceOf(RETAINED)).toBe(retainedBefore + NET_HALALAS)
    expect(await balanceOf(REVENUE)).toBe(revenueBefore - REVENUE_HALALAS)
    expect(await balanceOf(EXPENSE)).toBe(expenseBefore - EXPENSE_HALALAS)
  })

  it('refuses a second close of the same year, and the posting rolls back with it', async () => {
    const accountant = await h.token('accountant')
    const entriesBefore = await asOrg(async (tx) => {
      const rows = (await tx.execute(
        sql`select count(*)::int as n from journal_entries where source = 'year_end_close'`,
      )) as unknown as { n: number }[]
      return rows[0]!.n
    })

    const again = await call('POST', '/accounting/year-end-close', accountant, { year: 2027 })
    expect(again.status, JSON.stringify(again.body)).toBe(409)

    const entriesAfter = await asOrg(async (tx) => {
      const rows = (await tx.execute(
        sql`select count(*)::int as n from journal_entries where source = 'year_end_close'`,
      )) as unknown as { n: number }[]
      return rows[0]!.n
    })
    expect(entriesAfter, 'the refused attempt left no half-posted entry').toBe(entriesBefore)
    expect(await balanceOf(RETAINED), 'and moved no balance').toBe(retainedBefore + NET_HALALAS)
  })

  it('refuses to reverse the close through the generic reversal route', async () => {
    const accountant = await h.token('accountant')
    const register = await call('GET', '/accounting/year-end-closes', accountant)
    const entryId = register.body.rows[0].journalEntryId

    const res = await call('POST', `/accounting/journal-entries/${entryId}/reverse`, accountant, {
      reason: 'Closed the wrong year',
    })
    expect(res.status, JSON.stringify(res.body)).toBe(409)
    expect(JSON.stringify(res.body)).toMatch(/year-end close/i)
  })

  it('keeps reporting the year it closed — net income by year, the P&L and BI alike', async () => {
    const accountant = await h.token('accountant')

    const byYear = await call('GET', '/accounting/reports/net-income-by-year', accountant)
    expect(byYear.status).toBe(200)
    const year2027 = (byYear.body.years as { year: number }[]).find((row) => row.year === 2027)
    expect(year2027, 'the closed year is still reported').toMatchObject({
      year: 2027,
      revenueHalalas: REVENUE_HALALAS,
      expenseHalalas: EXPENSE_HALALAS,
      netIncomeHalalas: NET_HALALAS,
      /* The two trading entries only. The close is not one of them. */
      entryCount: 2,
    })
    /* Two of the three flags are now true, and the third is still false
     * because nothing records a dividend. */
    expect(byYear.body).toMatchObject({
      retainedEarningsTracked: true,
      dividendsTracked: false,
      periodClosesTracked: true,
    })

    const after = await statements(2027, accountant)
    expect(after.profitAndLoss, 'the P&L for a closed year is unchanged').toEqual(before.profitAndLoss)
    expect(after.classes.Revenue.movementHalalas).toBe(before.classes.Revenue.movementHalalas)
    expect(after.classes.Expense.movementHalalas).toBe(before.classes.Expense.movementHalalas)
    expect(after.periodClosesTracked).toBe(true)

    /* And the half that must change: the result has left unclosed earnings and
     * is in equity, so it is counted once on the claims side rather than
     * twice. The balance sheet's own difference is unmoved — it is the seeded
     * ledger's imbalance, which this has nothing to do with. */
    expect(after.balanceSheet.unclosedEarningsHalalas).toBe(
      before.balanceSheet.unclosedEarningsHalalas - NET_HALALAS,
    )
    expect(after.balanceSheet.equityHalalas).toBe(before.balanceSheet.equityHalalas + NET_HALALAS)
    expect(after.balanceSheet.differenceHalalas).toBe(before.balanceSheet.differenceHalalas)

    /* Equity's *movement* excludes the close too, which is what keeps this
     * check at zero: an equity movement with no matching net income would
     * read as an unbalanced ledger. */
    expect(after.classes.Equity.movementHalalas).toBe(before.classes.Equity.movementHalalas)
    expect(after.movementCheck.balanced, JSON.stringify(after.movementCheck)).toBe(true)

    const bi = await call('GET', '/bi/reports/profit?year=2027', accountant)
    expect(bi.status, JSON.stringify(bi.body)).toBe(200)
    expect(bi.body).toMatchObject({
      revenueHalalas: REVENUE_HALALAS,
      expenseHalalas: EXPENSE_HALALAS,
      netIncomeHalalas: NET_HALALAS,
    })
    /* The per-month split is its own SQL, so it is asserted separately. */
    const march = (bi.body.byMonth as { month: string; revenueHalalas: number }[]).find(
      (row) => row.month === '2027-03',
    )
    expect(march?.revenueHalalas).toBe(REVENUE_HALALAS)
    expect(
      (bi.body.byMonth as { month: string }[]).some((row) => row.month === '2027-12'),
      'the close itself contributes no month to the BI split',
    ).toBe(false)
  })

  it('serves the register, the retained-earnings balance and what is closable next', async () => {
    const res = await call('GET', '/accounting/year-end-closes', await h.token('accountant'))
    expect(res.status).toBe(200)
    expect(res.body.rows).toHaveLength(1)
    expect(res.body.rows[0]).toMatchObject({ fiscalYear: 2027, netIncomeHalalas: NET_HALALAS })
    expect(res.body.retainedEarnings).toMatchObject({
      accountCode: RETAINED,
      exists: true,
      balanceHalalas: retainedBefore + NET_HALALAS,
    })
    /* 2027 is closed, so it is not offered again. */
    expect(res.body.closable).not.toContain(2027)
  })

  it('refuses a year with no trading in it rather than posting an empty close', async () => {
    const accountant = await h.token('accountant')
    await lock(monthsOf(2026), accountant)
    const res = await call('POST', '/accounting/year-end-close', accountant, { year: 2026 })
    expect(res.status, JSON.stringify(res.body)).toBe(422)
    expect(JSON.stringify(res.body)).toMatch(/nothing to close/i)
  })
})

describe('closing an April-start fiscal year (D-001)', () => {
  it('runs 1 April to 31 March, needs both calendar years locked, and closes on 31 March', async () => {
    const accountant = await h.token('accountant')
    /* The trading first, while the months are still open. */
    await postTrading({ revenue: '2029-05-10', expense: '2030-02-20' }, accountant)

    const decision = await call('PUT', '/org-decisions/finance.fiscalYearStartMonth', accountant, {
      value: 4,
    })
    expect(decision.status, JSON.stringify(decision.body)).toBe(200)

    /* FY2029 is 2029-04 … 2030-03. Locking only 2029's remaining months is
     * not enough — the refusal must name a month in the *next* calendar year,
     * which is the arithmetic a calendar-year assumption would get wrong. */
    await lock(monthsOf(2029).slice(3), accountant)
    const partial = await call('POST', '/accounting/year-end-close', accountant, { year: 2029 })
    expect(partial.status, JSON.stringify(partial.body)).toBe(422)
    expect(JSON.stringify(partial.body)).toContain('2030-01')

    await lock(['2030-01', '2030-02', '2030-03'], accountant)
    const res = await call('POST', '/accounting/year-end-close', accountant, { year: 2029 })
    expect(res.status, JSON.stringify(res.body)).toBe(201)
    expect(res.body.close).toMatchObject({
      fiscalYear: 2029,
      basis: 'fiscal',
      periodFrom: '2029-04-01',
      periodTo: '2030-03-31',
      revenueHalalas: REVENUE_HALALAS,
      expenseHalalas: EXPENSE_HALALAS,
    })

    const entryDate = await asOrg(async (tx) => {
      const rows = (await tx.execute(
        sql`select entry_date from journal_entries where id = ${res.body.close.journalEntryId}`,
      )) as unknown as { entry_date: string }[]
      return rows[0]!.entry_date
    })
    expect(entryDate).toBe('2030-03-31')

    /* Retained earnings now carries both closed years. */
    expect(await balanceOf(RETAINED)).toBe(retainedBefore + NET_HALALAS * 2)
  })

  it('refuses a year whose months are already inside a closed year', async () => {
    const accountant = await h.token('accountant')
    /* With an April start, FY2026 runs April 2026 – March 2027, so it covers
     * January to March 2027 — three months the calendar-year FY2027 close
     * above already carried to retained earnings. Every one of its months is
     * locked and it has trading in it, so nothing but the overlap rule stands
     * between this and counting that trading twice. This is the case the
     * unique index on (org, fiscal_year) cannot see, because the labels
     * differ. */
    const res = await call('POST', '/accounting/year-end-close', accountant, { year: 2026 })
    expect(res.status, JSON.stringify(res.body)).toBe(409)
    expect(JSON.stringify(res.body)).toContain('FY2027')
    expect(await balanceOf(RETAINED), 'and nothing moved').toBe(retainedBefore + NET_HALALAS * 2)
  })
})

/** What stops a closed year from moving again, and what the reports do with a
 *  period that contains a close.
 *
 *  A close fixes one figure — the year's result, now carried to retained
 *  earnings and reported by the close register. Three things could still move
 *  it afterwards, and each is refused or reconciled here:
 *
 *   - reopening a month inside the closed year, which the month lock alone
 *     allows (reopening is a routine accounting act) and which would then let
 *     an ordinary entry into the year;
 *   - posting into the year regardless of what its months' own rows say,
 *     which is where the rule belongs: the posting gateway, not the one route
 *     that writes `fiscal_periods`;
 *   - a statement of account that lists the closing entry among its lines
 *     while leaving it out of its debit and credit totals, so the figures
 *     printed above and below the table stop meeting.
 *
 *  And the close entry's attribution: the amounts are summed over the whole
 *  organization's ledger, so the entry carries no branch — the same choice
 *  `fiscal_periods` and `year_end_closes` both make, for the same reason.
 *
 *  This block runs after the two above and reads the calendar FY2027 close
 *  they left behind. The organization's fiscal-year start month is 4 by now,
 *  which is deliberate: a recorded close covers the months it actually
 *  covers, whatever the boundary is relabelled to afterwards.
 */
describe('a closed year stops moving', () => {
  /** One month's stored status, with absence read as open — exactly as
   *  `readPeriodStatus` reads it. */
  async function statusOf(period: string): Promise<string> {
    return asOrg(async (tx) => {
      const rows = (await tx.execute(
        sql`select status from fiscal_periods where period = ${period} and deleted_at is null`,
      )) as unknown as { status: string }[]
      return rows[0]?.status ?? 'open'
    })
  }

  it('refuses to reopen a month inside it, and the month stays locked', async () => {
    const accountant = await h.token('accountant')
    expect(await statusOf('2027-06'), 'the first block locked every month of 2027').toBe('locked')

    const res = await call('POST', '/accounting/periods/2027-06/unlock', accountant, {
      reason: 'Supplier sent a late invoice for June',
    })
    expect(res.status, JSON.stringify(res.body)).toBe(422)
    expect(JSON.stringify(res.body)).toContain('FY2027')
    expect(await statusOf('2027-06'), 'the refusal left the row as it was').toBe('locked')
  })

  it('refuses an ordinary posting dated inside it, naming the year rather than the month', async () => {
    const accountant = await h.token('accountant')
    const retained = await balanceOf(RETAINED)

    const res = await call('POST', '/accounting/journal-entries', accountant, {
      entryDate: '2027-06-15',
      narration: 'Late supplier invoice',
      lines: [
        { accountCode: EXPENSE, debitHalalas: 50_000 },
        { accountCode: CASH, creditHalalas: 50_000 },
      ],
    })
    expect(res.status, JSON.stringify(res.body)).toBe(422)
    /* The year, not "2027-06 is closed": a month inside a closed year cannot
     * simply be reopened, so the refusal that only names the month would send
     * the accountant to a door that is also shut. */
    expect(JSON.stringify(res.body)).toContain('FY2027')
    expect(await balanceOf(RETAINED), 'and nothing moved').toBe(retained)
  })

  it('reopens and posts into a month outside every closed year', async () => {
    const accountant = await h.token('accountant')
    /* 2026 was locked by the "no trading" test above and is covered by no
     * close — FY2026 was refused for the overlap, not recorded. So the same
     * two calls that were refused inside 2027 succeed here, which is what
     * makes the refusals above about the close and not about locking. */
    const unlock = await call('POST', '/accounting/periods/2026-06/unlock', accountant, {
      reason: 'Supplier sent a late invoice for June',
    })
    expect(unlock.status, JSON.stringify(unlock.body)).toBe(200)

    const entry = await call('POST', '/accounting/journal-entries', accountant, {
      entryDate: '2026-06-15',
      narration: 'Late supplier invoice',
      lines: [
        { accountCode: EXPENSE, debitHalalas: 50_000 },
        { accountCode: CASH, creditHalalas: 50_000 },
      ],
    })
    expect(entry.status, JSON.stringify(entry.body)).toBe(201)

    const relock = await call('POST', '/accounting/periods/2026-06/lock', accountant, {})
    expect(relock.status, JSON.stringify(relock.body)).toBe(200)
  })

  it('posts the close as the organization, with no branch on the entry or its lines', async () => {
    const accountant = await h.token('accountant')
    const register = await call('GET', '/accounting/year-end-closes', accountant)
    expect(register.status).toBe(200)
    const rows = register.body.rows as { fiscalYear: number; journalEntryId: string }[]

    for (const row of rows) {
      const branches = await asOrg(async (tx) => {
        const read = (await tx.execute(
          sql`select e.branch_id as entry_branch,
                     count(l.id)::int as lines,
                     count(l.branch_id)::int as lines_with_branch
                from journal_entries e
                left join journal_lines l
                  on l.journal_entry_id = e.id and l.org_id = e.org_id and l.deleted_at is null
               where e.id = ${row.journalEntryId}
               group by e.branch_id`,
        )) as unknown as { entry_branch: string | null; lines: number; lines_with_branch: number }[]
        return read[0]
      })
      /* NULL, which `r_branch` reads as visible to every branch: the figures
       * are the organization's, and one branch holding the whole
       * organization's close would leave every other branch's revenue
       * reading as unclosed. */
      expect(branches?.entry_branch, `FY${row.fiscalYear} entry`).toBeNull()
      expect(branches?.lines, `FY${row.fiscalYear} has lines to check`).toBeGreaterThan(0)
      expect(branches?.lines_with_branch, `FY${row.fiscalYear} lines`).toBe(0)
    }
  })

  it('reconciles the statement of account for a period that contains a close', async () => {
    const accountant = await h.token('accountant')
    const res = await call('GET', '/accounting/reports/account-activity?type=Equity&from=2027-01-01&to=2027-12-31', accountant)
    expect(res.status, JSON.stringify(res.body)).toBe(200)
    const report = res.body as {
      totals: { openingHalalas: number; debitHalalas: number; creditHalalas: number; closingHalalas: number }
      lines: { ref: string | null; creditHalalas: number }[]
      truncated: boolean
    }

    /* The closing entry is one of the lines listed, so it has to be one of
     * the credits totalled. */
    const closeLine = report.lines.find((line) => line.ref === 'FY2027')
    expect(closeLine, 'the close is listed among the equity lines').toBeTruthy()
    expect(closeLine?.creditHalalas).toBe(NET_HALALAS)
    expect(report.truncated, 'the identity below is only meaningful on a whole period').toBe(false)

    /* Equity's natural side is credit, so the table reads downwards from the
     * opening balance to the closing one. Before the fix the close was in
     * `lines` and out of `totals`, and these two differed by exactly it. */
    expect(report.totals.closingHalalas).toBe(
      report.totals.openingHalalas + report.totals.creditHalalas - report.totals.debitHalalas,
    )
    expect(report.totals.creditHalalas).toBeGreaterThanOrEqual(NET_HALALAS)
  })
})
