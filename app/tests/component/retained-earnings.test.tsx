import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import { renderScreen } from '../helpers/render'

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

const flags = vi.hoisted(() => ({ live: true }))
const data = vi.hoisted(() => ({
  netIncome: null as Record<string, unknown> | null,
  tb: null as Record<string, unknown> | null,
}))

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
  data.netIncome = {
    range: { from: null, to: null },
    years: [
      { year: 2026, revenueHalalas: 500_000_00, expenseHalalas: 300_000_00, netIncomeHalalas: 200_000_00, entryCount: 12 },
    ],
    retainedEarningsTracked: false,
    dividendsTracked: false,
    periodClosesTracked: false,
  }
  data.tb = {
    profitAndLoss: { revenueHalalas: 900_000_00, expenseHalalas: 400_000_00, netHalalas: 500_000_00 },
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

  it('states why no retained-earnings balance is shown', () => {
    renderScreen(RetainedEarnings)
    expect(screen.getByText(/no retained-earnings account/i)).toBeInTheDocument()
    expect(screen.getByText(/records no period closes/i)).toBeInTheDocument()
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
      retainedEarningsTracked: false,
      dividendsTracked: false,
      periodClosesTracked: false,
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
    expect(screen.getByText(/Connect the API/i)).toBeInTheDocument()
    expect(screen.getByText(/net-income-by-year/)).toBeInTheDocument()
  })
})
