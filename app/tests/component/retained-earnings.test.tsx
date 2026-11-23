import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, waitFor } from '@testing-library/react'
import { QueryClient } from '@tanstack/react-query'
import { renderScreen } from '../helpers/render'
import { expectServerGap } from '../helpers/server-gap'
/* Static named imports so the registry's component-test detector credits this
 * suite for the screens below (build-registry.mjs reads this exact form).
 * The dynamic `await import` forms in the tests return the same module
 * instances, and `vi.mock` is hoisted above all of them. */
import { RetainedEarnings } from '@/screens/accounting/RetainedEarnings'

/** F-160 Retained Earnings (BLK-004).
 *
 *  The screen used to render `MOCK_YEARS`: four fiscal years with an invented
 *  opening balance, net income, dividend figure and closing balance — sixteen
 *  monetary literals — plus a KPI row deriving "Growth" and "Total Dividends
 *  Paid" from them. On a screen about the owners' accumulated profit that reads
 *  as audited history, which is why every one of those values is asserted
 *  **absent by value** here: reintroducing any single one fails this file.
 *
 *  What replaces them is two real sources, and the tests keep them apart the
 *  same way the screen does:
 *
 *  - the per-year table follows `GET /accounting/reports/net-income-by-year`,
 *    the dated ledger. It is asserted to *follow the response* — a year the
 *    server did not return must not appear, and an empty response must render
 *    an empty state rather than a zero-filled history;
 *  - the cumulative tile follows the trial balance's P&L roll-up, which carries
 *    no dates and is labelled "to date" for that reason.
 *
 *  And the screen must keep saying why there is no retained-earnings balance at
 *  all, because that absence is the substance of the fix.
 */

const flags = vi.hoisted(() => ({ live: true, ledgerWritable: true }))
const data = vi.hoisted(() => ({
  netIncome: null as Record<string, unknown> | null,
  tb: null as Record<string, unknown> | null,
  register: null as Record<string, unknown> | null,
}))
const calls = vi.hoisted(() => ({ closeYear: [] as unknown[] }))

vi.mock('@/data/repository', async (importOriginal) => {
  const mod = await importOriginal<typeof import('@/data/repository')>()
  return {
    ...mod,
    get isLive() {
      return flags.live
    },
    get financeReports() {
      return flags.live ? ({} as unknown) : null
    },
  }
})

/** The ledger transport, which the year-end-close panel reads. Mocked rather
 *  than left null so the panel's own states can be driven: a closed year, a
 *  closable year, and an organization with no retained-earnings account yet.
 *  `closeYear` records its argument — the screen must send a year and nothing
 *  that could stand in for an amount. */
vi.mock('@/screens/accounting/ledger-api', () => ({
  get ledgerWritable() {
    return flags.ledgerWritable
  },
  ledger: {
    yearEndCloses: async () => data.register,
    closeYear: async (input: unknown) => {
      calls.closeYear.push(input)
      return { close: {}, retainedEarnings: {} }
    },
  },
  ledgerFailureMessage: (_error: unknown, fallback: string) => fallback,
}))

vi.mock('@/screens/accounting/useFinanceReports', () => ({
  useNetIncomeByYear: () => ({
    data: data.netIncome,
    isLoading: false,
    isError: false,
    error: null,
    refetch: () => undefined,
  }),
  useTrialBalance: () => ({
    data: data.tb,
    isLoading: false,
    isError: false,
    error: null,
    refetch: () => undefined,
  }),
}))

const { RetainedEarnings } = await import('@/screens/accounting/RetainedEarnings')

/** The old literal's four closing balances and its opening balance, as they
 *  were rendered: `formatSar` groups thousands, so these are the strings a
 *  reader actually saw. */
const INVENTED_BALANCES = ['180,000', '400,000', '565,000', '825,000', '1,020,000']
/** Its net-income column, and its dividend column. */
const INVENTED_NET_INCOME = ['320,000', '285,000', '410,000', '195,000']
const INVENTED_DIVIDENDS = ['100,000', '120,000', '150,000']
const INVENTED_YEARS = ['2023', '2024', '2025']

beforeEach(() => {
  flags.live = true
  flags.ledgerWritable = true
  calls.closeYear = []
  data.netIncome = {
    range: { from: null, to: null },
    years: [
      { year: 2026, revenueHalalas: 500_000_00, expenseHalalas: 300_000_00, netIncomeHalalas: 200_000_00, entryCount: 12 },
    ],
    /* Two of the three are true since finance F2-08: retained earnings is an
     * account the year-end close posts to and closed years are recorded.
     * Dividends are still not, and the screen must still say so. */
    retainedEarningsTracked: true,
    dividendsTracked: false,
    periodClosesTracked: true,
  }
  data.tb = {
    profitAndLoss: { revenueHalalas: 900_000_00, expenseHalalas: 400_000_00, netHalalas: 500_000_00 },
  }
  data.register = {
    rows: [
      {
        /* FY2021 and SAR 170,000 on purpose: the invented history this file
         * asserts absent used 2023–2025 and figures including 150,000, and a
         * fixture that reused either would make those guards pass or fail by
         * accident rather than by what the screen renders. */
        _id: 'CLOSE2021',
        fiscalYear: 2021,
        basis: 'calendar',
        periodFrom: '2021-01-01',
        periodTo: '2021-12-31',
        revenueHalalas: 800_000_00,
        expenseHalalas: 630_000_00,
        netIncomeHalalas: 170_000_00,
        netIncome: 'SAR 170,000.00',
        retainedEarningsCode: '3100',
        retainedEarningsAfterHalalas: 170_000_00,
        retainedEarningsAfter: 'SAR 170,000.00',
        journalEntryId: 'JE1',
        journalEntryCode: 'JE-2021-0044',
        closedAt: '2022-01-04T08:00:00.000Z',
        closedBy: 'U1',
        note: 'Audit signed off',
      },
    ],
    retainedEarnings: {
      accountCode: '3100',
      exists: true,
      name: 'Retained Earnings',
      balanceHalalas: 170_000_00,
      balance: 'SAR 170,000.00',
    },
    fiscalYearStartMonth: null,
    fiscalYearDecision: 'D-001',
    closable: [2022],
  }
})

describe('Retained Earnings', () => {
  it('renders the years the server returned, and no others', () => {
    renderScreen(RetainedEarnings)

    /* `FY 2026` shows twice by design — the stat caption and the table row —
     * so this counts rather than expecting one node. */
    expect(screen.getAllByText(/FY 2026/).length).toBeGreaterThan(0)
    /* The invented history must not reappear alongside the real row. */
    for (const year of INVENTED_YEARS) {
      expect(screen.queryAllByText(new RegExp(`FY ${year}`))).toHaveLength(0)
    }
  })

  it('shows the server figures, not a client re-sum', () => {
    renderScreen(RetainedEarnings)
    /* 200,000.00 is the server's `netIncomeHalalas`; the cumulative tile is the
     * trial balance's `netHalalas`, a different source and a different number,
     * so seeing both proves neither was derived from the other here. */
    expect(screen.getAllByText(/200,000/).length).toBeGreaterThan(0)
    expect(screen.getAllByText(/500,000/).length).toBeGreaterThan(0)
  })

  it('never renders any of the fabricated balances, net income or dividends', () => {
    renderScreen(RetainedEarnings)
    const body = document.body.textContent ?? ''
    /* Anchor first. An absence-only assertion passes just as happily against a
     * screen that rendered nothing at all — which is precisely what happened
     * when this file was run against the pre-fix component — so the real table
     * has to be on screen before "not present" means anything. */
    expect(body).toContain('Net income by fiscal year')
    expect(body).toContain('FY 2026')

    for (const value of [...INVENTED_BALANCES, ...INVENTED_NET_INCOME, ...INVENTED_DIVIDENDS]) {
      expect(body, `fabricated value ${value} must not render`).not.toContain(value)
    }
  })

  it('offers no dividends column and no growth figure', () => {
    renderScreen(RetainedEarnings)
    /* Asserted as the absence of the *column and the label*, not of the word:
     * "dividends" still appears in the sentence explaining that none are
     * recorded, which is the honest statement and must stay. What must not come
     * back is a figure — the old "Total Dividends Paid" tile and the Dividends
     * column beside it, both summed from the invented history. */
    expect(screen.queryByRole('columnheader', { name: /Dividends/i })).not.toBeInTheDocument()
    expect(screen.queryByText(/Total Dividends Paid/i)).not.toBeInTheDocument()
    expect(screen.queryByText(/^Growth$/i)).not.toBeInTheDocument()
    expect(document.body.textContent ?? '').not.toMatch(/Since FY/i)
  })

  it('states that dividends are not recorded, and no longer claims the other two are missing', () => {
    renderScreen(RetainedEarnings, { role: 'accountant' })
    /* The honest gap that remains: no dividends table exists. */
    expect(screen.getByText(/No dividends or distributions are recorded/i)).toBeInTheDocument()
    /* And the two claims that stopped being true when the year-end close
     * landed. A screen that kept saying these would be telling the user the
     * product cannot do something it does. */
    const body = document.body.textContent ?? ''
    expect(body).not.toMatch(/records no period closes/i)
    expect(body).not.toMatch(/chart of accounts has no retained-earnings account/i)
  })

  it('shows the retained-earnings balance and the closes that produced it', async () => {
    renderScreen(RetainedEarnings, { role: 'accountant' })
    expect(await screen.findByText('3100')).toBeInTheDocument()
    expect(screen.getAllByText('SAR 170,000.00').length).toBeGreaterThan(0)
    expect(screen.getByText(/FY 2021/)).toBeInTheDocument()
    expect(screen.getByText('JE-2021-0044')).toBeInTheDocument()
    expect(screen.getByText(/Audit signed off/)).toBeInTheDocument()
  })

  it('says the chart has no such account rather than showing a zero balance', async () => {
    data.register = {
      rows: [],
      retainedEarnings: {
        accountCode: '3100',
        exists: false,
        name: null,
        balanceHalalas: null,
        balance: null,
      },
      fiscalYearStartMonth: null,
      fiscalYearDecision: 'D-001',
      closable: [],
    }
    renderScreen(RetainedEarnings, { role: 'accountant' })
    expect(await screen.findByText(/no retained-earnings account/i)).toBeInTheDocument()
    expect(screen.getByText(/No fiscal year has been closed yet/i)).toBeInTheDocument()
    /* The absence must not be rendered as a balance of nothing. */
    expect(document.body.textContent ?? '').not.toContain('SAR 0.00')
  })

  it('sends only the year the server offered — never a figure', async () => {
    renderScreen(RetainedEarnings, { role: 'accountant' })
    const open = await screen.findByRole('button', { name: /Close this fiscal year/i })
    fireEvent.click(open)
    fireEvent.click(screen.getByRole('button', { name: /^Close the year$/i }))
    await waitFor(() => expect(calls.closeYear).toHaveLength(1))
    expect(calls.closeYear[0]).toEqual({ year: 2022 })
  })

  /** A close moves the ledger, so the reports cached beside it are stale the
   *  moment it succeeds. `App.tsx` gives queries a 60-second stale time and
   *  no refetch on focus, so without this the register would show the new
   *  retained earnings next to a trial balance still carrying the closed
   *  year's revenue — on the same screen. The hooks are mocked here, so what
   *  is observable is the invalidation itself. */
  it('invalidates the cached financial reports once the close succeeds', async () => {
    const invalidate = vi.spyOn(QueryClient.prototype, 'invalidateQueries')
    try {
      renderScreen(RetainedEarnings, { role: 'accountant' })
      const open = await screen.findByRole('button', { name: /Close this fiscal year/i })
      fireEvent.click(open)
      fireEvent.click(screen.getByRole('button', { name: /^Close the year$/i }))
      await waitFor(() => expect(calls.closeYear).toHaveLength(1))
      await waitFor(() => {
        const keys = invalidate.mock.calls.map(([filters]) =>
          JSON.stringify((filters as { queryKey?: unknown } | undefined)?.queryKey ?? null),
        )
        expect(keys).toContain(JSON.stringify(['finance-report']))
        expect(keys).toContain(JSON.stringify(['finance-statement']))
      })
    } finally {
      invalidate.mockRestore()
    }
  })

  it('offers no close to a role without ledger authority', async () => {
    renderScreen(RetainedEarnings, { role: 'advisor' })
    expect(await screen.findByText(/Closing a year/i)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Close this fiscal year/i })).not.toBeInTheDocument()
  })

  it('refuses honestly, rather than pretending, on a build with no ledger API', async () => {
    flags.ledgerWritable = false
    renderScreen(RetainedEarnings, { role: 'accountant' })
    expect(await screen.findByText(/needs the live API/i)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Close this fiscal year/i })).not.toBeInTheDocument()
  })

  it('labels the cumulative figure as undated rather than as a fiscal year', () => {
    renderScreen(RetainedEarnings)
    /* A stored account balance carries no date; calling it a year would repeat
     * the category error the literals made. */
    expect(screen.getByText(/Net Income To Date/i)).toBeInTheDocument()
    expect(screen.getByText(/cumulative/i)).toBeInTheDocument()
  })

  it('renders an empty state, not a zero-filled history, when the ledger has no postings', () => {
    data.netIncome = {
      range: { from: null, to: null },
      years: [],
      retainedEarningsTracked: true,
      dividendsTracked: false,
      periodClosesTracked: true,
    }
    /* An empty ledger has nothing closed and nothing closable either, so the
     * close panel contributes no year to the assertion below. */
    data.register = {
      rows: [],
      retainedEarnings: { accountCode: '3100', exists: false, name: null, balanceHalalas: null, balance: null },
      fiscalYearStartMonth: null,
      fiscalYearDecision: 'D-001',
      closable: [],
    }
    renderScreen(RetainedEarnings)

    expect(screen.getByText(/No posted journal entries yet/i)).toBeInTheDocument()
    const body = document.body.textContent ?? ''
    for (const year of [...INVENTED_YEARS, '2026']) {
      expect(body, `no row for ${year} when the ledger is empty`).not.toContain(`FY ${year}`)
    }
  })

  it('keeps the honest aggregate gap on a build with no API', () => {
    flags.live = false
    renderScreen(RetainedEarnings)
    expectServerGap(/net-income-by-year/, 'Retained Earnings')
  })
})
