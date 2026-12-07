import { afterEach, describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import { repository } from '@/data/repository'
import { renderWithProviders } from '../helpers/render'

/** Vercel review (PR #316): a draft payroll run's running net summed only the
 *  first *page* of its lines — `useCollection` reads page 1, and with no
 *  `pageSize` the server sends its default of 25 rows — so a run with more
 *  than 25 lines understated its own payroll without looking wrong.
 *  `DraftNet` now reads the whole collection (`useWholeCollection`, the
 *  Timesheets rail's pattern).
 *
 *  The lists are mocked *at the repository seam* and page exactly like the
 *  server (default pageSize 25, honoured when asked for more), so this fails
 *  against a page-1 read and passes only when every line is fetched. */

vi.mock('@/data/repository', async (importOriginal) => {
  const mod = await importOriginal<typeof import('@/data/repository')>()
  return { ...mod, isLive: true }
})

const RUN = {
  _id: '01RUN0001',
  period: '2026-07',
  status: 'draft',
  grossPay: null,
  grossPayHalalas: null,
  allowances: null,
  allowancesHalalas: null,
  deductions: null,
  deductionsHalalas: null,
  netPay: '0.00 SAR',
  netPayHalalas: 0,
  postedAt: null,
}

/** Thirty lines of 1,000.00 SAR net each — five more than one page holds. */
const LINES = Array.from({ length: 30 }, (_, index) => ({
  _id: `01LINE${String(index + 1).padStart(4, '0')}`,
  payrollRunId: '01RUN0001',
  employeeId: `01EMP${String(index + 1).padStart(4, '0')}`,
  employeeName: `Employee ${index + 1}`,
  grossPay: '1,000.00 SAR',
  grossPayHalalas: 100_000,
  allowances: null,
  allowancesHalalas: 0,
  deductions: null,
  deductionsHalalas: 0,
  netPay: '1,000.00 SAR',
  netPayHalalas: 100_000,
}))

/** Pages the way the live server does: 25 rows unless a larger page is asked
 *  for — the fixture repository sends everything, which is exactly how the
 *  original defect never showed in tests. */
function pagedList(all: readonly Record<string, unknown>[]) {
  return async (query?: { page?: number; pageSize?: number }) => {
    const pageSize = query?.pageSize ?? 25
    const page = query?.page ?? 1
    const rows = all.slice((page - 1) * pageSize, page * pageSize)
    return {
      rows,
      page: { page, pageSize, total: all.length, totalPages: Math.ceil(all.length / pageSize) },
    }
  }
}

afterEach(() => vi.restoreAllMocks())

describe('PayrollManagement — a draft run past one page of lines', () => {
  it('shows the net of every line, not the first page’s sum', async () => {
    vi.spyOn(repository.payrollRuns, 'list').mockImplementation(pagedList([RUN]) as never)
    vi.spyOn(repository.payrollLines, 'list').mockImplementation(pagedList(LINES) as never)
    const { PayrollManagement } = await import('@/screens/hr/PayrollManagement')
    renderWithProviders(<PayrollManagement />, { role: 'hr' })

    // All 30 lines summed — 30,000.00 — never page 1's 25 (25,000.00) or the
    // stored zero posting will later overwrite.
    expect(await screen.findByText('30,000.00 SAR')).toBeInTheDocument()
    expect(screen.getByText('Net of lines so far')).toBeInTheDocument()
    expect(screen.queryByText('25,000.00 SAR')).not.toBeInTheDocument()
    expect(screen.queryByText('0.00 SAR')).not.toBeInTheDocument()
  })
})
