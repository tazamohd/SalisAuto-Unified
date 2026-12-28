import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, screen } from '@testing-library/react'
import { renderScreen } from '../helpers/render'
/* Static named imports so the registry's component-test detector credits this
 * suite for the screens below (build-registry.mjs reads this exact form).
 * `vi.mock` is hoisted above every import. */
import { ProfitAnalysis } from '@/screens/bi/ProfitAnalysis'
import { BankReconciliation } from '@/screens/finance/BankReconciliation'

/** The CSV exports that carry a money figure, and the negative figure that
 *  used to arrive as text.
 *
 *  A spreadsheet runs a cell that starts with `=` or `-` as a formula, so the
 *  CSV writer makes such a cell inert with a leading apostrophe. That is right
 *  for a name and wrong for a figure: `-1500.00` has to stay a number or no
 *  spreadsheet will sum the column. These two screens wrote their figures as
 *  plain `toFixed` strings, so a negative one was made inert and the export
 *  carried text. */

const state = vi.hoisted(() => ({
  live: true,
  downloaded: null as { filename: string; csv: string } | null,
  profit: undefined as unknown,
  receipts: [] as Record<string, unknown>[],
  statements: [] as Record<string, unknown>[],
}))

vi.mock('@/data/repository', async (importOriginal) => {
  const mod = await importOriginal<typeof import('@/data/repository')>()
  return {
    ...mod,
    get isLive() {
      return state.live
    },
    get biReports() {
      return state.live ? ({} as unknown) : null
    },
  }
})

vi.mock('@/data/useCollection', async () => {
  const actual = await vi.importActual<typeof import('@/data/useCollection')>('@/data/useCollection')
  return {
    ...actual,
    useCollection: (key: string) => ({
      data: key === 'receipts' ? state.receipts : key === 'bankStatements' ? state.statements : [],
      isLoading: false,
      isError: false,
      error: null,
      refetch: () => undefined,
    }),
    useWholeCollection: (key: string) => ({
      data: key === 'receipts' ? state.receipts : key === 'bankStatements' ? state.statements : [],
      isLoading: false,
      isError: false,
      error: null,
      refetch: () => undefined,
    }),
  }
})

vi.mock('@/screens/bi/useBiReports', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/screens/bi/useBiReports')>()
  return {
    ...actual,
    useProfitReport: () => state.profit,
  }
})

vi.mock('@/lib/csv', async () => {
  const actual = await vi.importActual<typeof import('@/lib/csv')>('@/lib/csv')
  return {
    ...actual,
    downloadCsv: (filename: string, csv: string) => {
      state.downloaded = { filename, csv }
      return true
    },
  }
})

/** A profit report whose one account is a negative amount — a credit note
 *  booked against revenue, so the figure the export writes starts with `-`. */
const loss = {
  period: { currentYear: 2026, from: '2026-01-01', to: '2026-12-31' },
  accounts: [
    {
      code: '4000',
      name: 'Sales returns',
      type: 'revenue',
      amountHalalas: -150_000,
      shareOfRevenueBps: null,
    },
  ],
  byMonth: [],
  byBranch: [],
  revenueHalalas: 0,
  expenseHalalas: 0,
  netIncomeHalalas: -150_000,
  marginBps: null,
}

/** A receipt whose amount is negative — a refund paid back to a customer. */
const refund = {
  _id: 'RCP-1',
  id: 'RCP-1',
  date: '2026-03-04',
  customer: 'Al Rajhi Fleet',
  invoice: 'INV-2026-0001',
  method: 'bank-transfer',
  status: 'unmatched',
  amountHalalas: -150_000,
}

const lines = () => (state.downloaded?.csv ?? '').split('\r\n')

beforeEach(() => {
  state.live = true
  state.downloaded = null
  state.profit = {
    data: loss,
    isLoading: false,
    error: null,
    refetch: () => undefined,
  }
  state.receipts = [refund]
  state.statements = []
})

describe('the profit-and-loss export — a negative figure stays a figure', () => {
  it('writes the amount as a number, so a spreadsheet will sum the column', () => {
    renderScreen(ProfitAnalysis, { role: 'owner' })
    fireEvent.click(screen.getByRole('button', { name: /Export/i }))

    expect(state.downloaded?.filename).toBe('profit-and-loss.csv')
    const row = lines()[1] ?? ''
    expect(row).toContain('-1500.00')
    /* The apostrophe would make the cell text, and no spreadsheet sums it. */
    expect(row).not.toContain("'-1500.00")
    expect(lines()[1]?.split(',')[3]).toBe('-1500.00')
  })
})

describe('the receipts export — a negative figure stays a figure', () => {
  it('writes the amount as a number, so a spreadsheet will sum the column', () => {
    renderScreen(BankReconciliation, { role: 'accountant' })
    fireEvent.click(screen.getByRole('button', { name: /Export/i }))

    expect(state.downloaded?.filename).toBe('bank-book-side.csv')
    const row = lines()[1] ?? ''
    expect(row).toContain('-1500.00')
    expect(row).not.toContain("'-1500.00")
    expect(lines()[1]?.split(',')[5]).toBe('-1500.00')
  })
})
