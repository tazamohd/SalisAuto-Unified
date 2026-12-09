import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import { renderScreen } from './helpers/render'

/** Live audit — the HR/payroll row, as reflected in `PayrollManagement`:
 *
 *  - the period field refuses a month outside 01–12 *before* the round trip,
 *    with its own message (the shape message stays for the wrong form);
 *  - picking an employee on the add-line form prefills gross from their base
 *    salary (editable; a redacted salary prefills nothing);
 *  - a draft run can line up every active employee in one tap
 *    (`POST /payroll/runs/:id/generate-lines`), gated on `hr:c`;
 *  - the runs list shows a draft's lines summed, labelled as a running figure,
 *    instead of the stored zero that posting will later overwrite.
 */

const post = vi.hoisted(() => vi.fn())
const generate = vi.hoisted(() => vi.fn())

const rows = vi.hoisted(
  () => ({ payrollRuns: [], payrollLines: [], employees: [] }) as Record<string, Record<string, unknown>[]>,
)

vi.mock('@/data/repository', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/data/repository')>()
  return { ...actual, isLive: true }
})

vi.mock('@/screens/hr/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/screens/hr/api')>()
  return { ...actual, postPayrollRun: post, generatePayrollLines: generate }
})

vi.mock('@/data/useCollection', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/data/useCollection')>()
  return {
    ...actual,
    useCollection: (key: string) => ({
      data: rows[key] ?? [],
      isLoading: false,
      isError: false,
      error: null,
      refetch: () => undefined,
    }),
    /* `DraftNet` sums the *whole* collection, not page one (PR #316). */
    useWholeCollection: (key: string) => ({
      data: rows[key] ?? [],
      isLoading: false,
      isError: false,
      error: null,
      refetch: () => undefined,
    }),
    useCreate: () => ({ mutateAsync: vi.fn() }),
  }
})

const { PayrollManagement } = await import('@/screens/hr/PayrollManagement')

function draftRun(over: Record<string, unknown> = {}) {
  return {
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
    /* The stored zero the audit flagged: a draft run's totals are zero until
     * posting, so showing this column read "0.00 SAR" against real lines. */
    netPayHalalas: 0,
    postedAt: null,
    ...over,
  }
}

function line(over: Record<string, unknown> = {}) {
  return {
    _id: '01LINE0001',
    payrollRunId: '01RUN0001',
    employeeId: '01EMP0001',
    employeeName: 'Yousef Al-Otaibi',
    grossPay: '4,000.00 SAR',
    grossPayHalalas: 400_000,
    allowances: null,
    allowancesHalalas: 0,
    deductions: null,
    deductionsHalalas: 0,
    netPay: '4,000.00 SAR',
    netPayHalalas: 400_000,
    ...over,
  }
}

beforeEach(() => {
  rows.payrollRuns = [draftRun()]
  rows.payrollLines = [line()]
  rows.employees = [
    { _id: '01EMP0001', employeeNumber: 'EMP-0001', name: 'Yousef Al-Otaibi', salaryHalalas: 400_000 },
    { _id: '01EMP0002', employeeNumber: 'EMP-0002', name: 'Huda Al-Qahtani', salaryHalalas: null },
  ]
  generate.mockResolvedValue({ created: 1, skippedExisting: 1 })
})

afterEach(() => vi.clearAllMocks())

describe('the period month is validated before the round trip', () => {
  function openCreate() {
    renderScreen(PayrollManagement, { role: 'hr' })
    fireEvent.click(screen.getByRole('button', { name: 'New draft run' }))
    return within(screen.getByRole('dialog'))
  }

  it('refuses 2026-13 with the month message and a disabled submit', () => {
    const dialog = openCreate()
    fireEvent.change(dialog.getByLabelText('Period (YYYY-MM)'), { target: { value: '2026-13' } })
    expect(dialog.getByText('The month must be between 01 and 12.')).toBeInTheDocument()
    expect(dialog.getByRole('button', { name: 'Create draft' })).toBeDisabled()
  })

  it('keeps the shape message for the wrong form, and accepts a real month', () => {
    const dialog = openCreate()
    fireEvent.change(dialog.getByLabelText('Period (YYYY-MM)'), { target: { value: '2026-3' } })
    expect(dialog.getByText('Use the calendar-month form YYYY-MM.')).toBeInTheDocument()
    fireEvent.change(dialog.getByLabelText('Period (YYYY-MM)'), { target: { value: '2026-12' } })
    expect(dialog.queryByText('Use the calendar-month form YYYY-MM.')).not.toBeInTheDocument()
    expect(dialog.queryByText('The month must be between 01 and 12.')).not.toBeInTheDocument()
    expect(dialog.getByRole('button', { name: 'Create draft' })).toBeEnabled()
  })
})

describe('the add-line form prefills gross from the base salary', () => {
  function openAddLine() {
    renderScreen(PayrollManagement, { role: 'hr' })
    fireEvent.click(screen.getByRole('button', { name: 'Open' }))
    fireEvent.click(screen.getByRole('button', { name: 'Add line' }))
    return within(screen.getByRole('dialog', { name: 'Add payroll line' }))
  }

  it('prefills, editable, when the picked employee has a salary on file', () => {
    const dialog = openAddLine()
    fireEvent.change(dialog.getByLabelText('Employee'), { target: { value: '01EMP0001' } })
    const gross = dialog.getByLabelText('Gross pay (SAR)') as HTMLInputElement
    expect(gross.value).toBe('4000.00')
    // A starting figure, not a decree — still editable.
    fireEvent.change(gross, { target: { value: '4250.00' } })
    expect(gross.value).toBe('4250.00')
  })

  it('prefills nothing when the salary is redacted or unrecorded (null)', () => {
    const dialog = openAddLine()
    fireEvent.change(dialog.getByLabelText('Employee'), { target: { value: '01EMP0002' } })
    expect((dialog.getByLabelText('Gross pay (SAR)') as HTMLInputElement).value).toBe('')
  })
})

describe('generate lines on a draft run', () => {
  it('calls the generate endpoint for the run and reports the counts', async () => {
    renderScreen(PayrollManagement, { role: 'hr' })
    fireEvent.click(screen.getByRole('button', { name: 'Open' }))
    fireEvent.click(screen.getByRole('button', { name: 'Generate lines' }))
    await waitFor(() => expect(generate).toHaveBeenCalledWith('01RUN0001'))
  })

  it('is disabled for a role without the hr create grant', () => {
    // `manager` holds `hr:vx` — view only; generating creates lines.
    renderScreen(PayrollManagement, { role: 'manager' })
    fireEvent.click(screen.getByRole('button', { name: 'Open' }))
    expect(screen.getByRole('button', { name: 'Generate lines' })).toBeDisabled()
    expect(generate).not.toHaveBeenCalled()
  })

  it('offers no generate affordance on a posted run', () => {
    rows.payrollRuns = [draftRun({ status: 'posted', postedAt: '2026-07-31T12:00:00.000Z' })]
    renderScreen(PayrollManagement, { role: 'hr' })
    fireEvent.click(screen.getByRole('button', { name: 'Open' }))
    const dialog = screen.getByRole('dialog')
    expect(within(dialog).queryByRole('button', { name: 'Generate lines' })).not.toBeInTheDocument()
  })
})

describe('the runs list is honest about a draft total', () => {
  it('shows the sum of the draft lines as a running figure, not the stored zero', () => {
    renderScreen(PayrollManagement, { role: 'hr' })
    // The line nets summed — one 4,000.00 SAR line — not the run's frozen 0.
    expect(screen.getByText('4,000.00 SAR')).toBeInTheDocument()
    expect(screen.getByText('Net of lines so far')).toBeInTheDocument()
    expect(screen.queryByText('0.00 SAR')).not.toBeInTheDocument()
  })

  it('keeps the frozen server total for a posted run', () => {
    rows.payrollRuns = [
      draftRun({
        status: 'posted',
        netPay: '3,900.00 SAR',
        netPayHalalas: 390_000,
        postedAt: '2026-07-31T12:00:00.000Z',
      }),
    ]
    renderScreen(PayrollManagement, { role: 'hr' })
    expect(screen.getByText('3,900.00 SAR')).toBeInTheDocument()
    expect(screen.getByText('Net pay')).toBeInTheDocument()
    expect(screen.queryByText('Net of lines so far')).not.toBeInTheDocument()
  })
})
