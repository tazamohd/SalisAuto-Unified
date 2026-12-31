import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import { renderScreen } from './helpers/render'

/** Payroll Management (`Payroll-Management`) on a live build.
 *
 *  The list, the per-employee lines, the post action and — the point of this
 *  file — the §5b invariant "a posted payroll run cannot be reopened after
 *  posting" as reflected in the UI: once a run is posted, the add-line and post
 *  affordances are gone and a read-only notice takes their place. The server is
 *  the boundary; the invariant's 409 is mapped and surfaced by `hr-api.test.ts`.
 */

const post = vi.hoisted(() => vi.fn())
const draft = vi.hoisted(() => vi.fn())
const create = vi.hoisted(() => vi.fn())
const update = vi.hoisted(() => vi.fn())

const rows = vi.hoisted(
  () => ({ payrollRuns: [], payrollLines: [], employees: [] }) as Record<string, Record<string, unknown>[]>,
)

vi.mock('@/data/repository', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/data/repository')>()
  return { ...actual, isLive: true }
})

vi.mock('@/screens/hr/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/screens/hr/api')>()
  return { ...actual, postPayrollRun: post, draftPayrollRun: draft }
})

vi.mock('@/data/useCollection', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/data/useCollection')>()
  return {
    ...actual,
    /* One page, as the server sends it: 25 rows. */
    useCollection: (key: string) => ({
      data: (rows[key] ?? []).slice(0, 25),
      isLoading: false,
      isError: false,
      error: null,
      refetch: () => undefined,
    }),
    useWholeCollection: (key: string) => ({
      data: rows[key] ?? [],
      isLoading: false,
      isError: false,
      error: null,
      refetch: () => undefined,
    }),
    useCreate: () => ({ mutateAsync: create }),
    useUpdate: () => ({ mutateAsync: update }),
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
    netPay: null,
    netPayHalalas: null,
    postedAt: null,
    ...over,
  }
}

function postedRun(over: Record<string, unknown> = {}) {
  return draftRun({
    status: 'posted',
    grossPay: '40,000.00 SAR',
    grossPayHalalas: 4_000_000,
    netPay: '38,750.00 SAR',
    netPayHalalas: 3_875_000,
    postedAt: '2026-07-31T12:00:00.000Z',
    ...over,
  })
}

function line(over: Record<string, unknown> = {}) {
  return {
    _id: '01LINE0001',
    _version: 3,
    payrollRunId: '01RUN0001',
    employeeId: '01EMP0001',
    employeeName: 'Yousef Al-Otaibi',
    grossPay: '6,500.00 SAR',
    grossPayHalalas: 650_000,
    allowances: '975.00 SAR',
    allowancesHalalas: 97_500,
    deductions: '585.00 SAR',
    deductionsHalalas: 58_500,
    netPay: '6,890.00 SAR',
    netPayHalalas: 689_000,
    ...over,
  }
}

beforeEach(() => {
  rows.payrollRuns = [draftRun()]
  rows.payrollLines = [line()]
  rows.employees = [{ _id: '01EMP0001', employeeNumber: 'EMP-0001', name: 'Yousef Al-Otaibi' }]
  post.mockResolvedValue(postedRun())
  draft.mockResolvedValue(draftRun())
  create.mockResolvedValue(line())
  update.mockResolvedValue(line())
})

afterEach(() => vi.clearAllMocks())

describe('the runs list and lines', () => {
  it('lists a run with its period, status and net pay', () => {
    renderScreen(PayrollManagement, { role: 'hr' })
    expect(screen.getByText('2026-07')).toBeInTheDocument()
    expect(screen.getByText('draft')).toBeInTheDocument()
  })

  it('opens a run and shows its per-employee lines with server figures', () => {
    renderScreen(PayrollManagement, { role: 'hr' })
    fireEvent.click(screen.getByRole('button', { name: 'Open' }))
    const dialog = screen.getByRole('dialog')
    expect(within(dialog).getByText('Yousef Al-Otaibi')).toBeInTheDocument()
    // Net is a server figure the row carries — displayed, not computed here.
    expect(within(dialog).getByText('6,890.00')).toBeInTheDocument()
  })
})

describe('a workshop with more than one page of staff', () => {
  const staff = Array.from({ length: 30 }, (_, i) => {
    const no = String(i + 1).padStart(2, '0')
    return { _id: `01EMP00${no}`, employeeNumber: `EMP-00${no}`, name: `Employee ${no}` }
  })

  it('reaches every line of a run', () => {
    rows.payrollLines = staff.map((e) => line({ _id: `L-${e._id}`, employeeId: e._id, employeeName: e.name }))
    renderScreen(PayrollManagement, { role: 'hr' })
    fireEvent.click(screen.getByRole('button', { name: 'Open' }))
    const dialog = screen.getByRole('dialog')
    expect(within(dialog).queryByText('Employee 30')).not.toBeInTheDocument()
    fireEvent.click(within(dialog).getByRole('button', { name: /next/i }))
    expect(within(dialog).getByText('Employee 30')).toBeInTheDocument()
  })

  it('offers every employee when a line is added', () => {
    rows.employees = staff
    renderScreen(PayrollManagement, { role: 'hr' })
    fireEvent.click(screen.getByRole('button', { name: 'Open' }))
    fireEvent.click(screen.getByRole('button', { name: 'Add line' }))
    expect(screen.getByRole('option', { name: 'EMP-0030 — Employee 30' })).toBeInTheDocument()
  })
})

describe('posting a draft run', () => {
  async function askToPost() {
    rows.payrollRuns = [draftRun({ netPayHalalas: 689_000 })]
    renderScreen(PayrollManagement, { role: 'hr' })
    fireEvent.click(screen.getByRole('button', { name: 'Open' }))
    fireEvent.click(screen.getByRole('button', { name: 'Post run' }))
    return screen.findByRole('dialog', { name: /Post this payroll run\?/ })
  }

  it('names the month and the amount, says it cannot be undone, then posts', async () => {
    const dialog = await askToPost()
    expect(dialog).toHaveTextContent('2026-07')
    expect(dialog).toHaveTextContent('6,890.00 SAR')
    expect(dialog).toHaveTextContent(/cannot be undone/)
    expect(post).not.toHaveBeenCalled()
    fireEvent.click(within(dialog).getByRole('button', { name: 'Post run' }))
    await waitFor(() => expect(post).toHaveBeenCalledWith('01RUN0001'))
  })

  it('posts nothing when the confirmation is turned down', async () => {
    const dialog = await askToPost()
    fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }))
    await waitFor(() => expect(screen.queryByText(/Post this payroll run/)).toBeNull())
    expect(post).not.toHaveBeenCalled()
  })

  it('refuses a month that has not started when a run is created', () => {
    renderScreen(PayrollManagement, { role: 'hr' })
    fireEvent.click(screen.getByRole('button', { name: 'New draft run' }))
    fireEvent.change(screen.getByLabelText('Period (YYYY-MM)'), { target: { value: '2099-01' } })
    expect(screen.getByRole('alert')).toHaveTextContent('This payroll month has not started yet')
    expect(screen.getByRole('button', { name: 'Create draft' })).toBeDisabled()
  })

  it('cannot post a run with no lines', () => {
    rows.payrollLines = []
    renderScreen(PayrollManagement, { role: 'hr' })
    fireEvent.click(screen.getByRole('button', { name: 'Open' }))
    expect(screen.getByRole('button', { name: 'Post run' })).toBeDisabled()
  })
})

describe('filling a draft run from the staff list', () => {
  it('fills an empty draft through the action endpoint', async () => {
    rows.payrollLines = []
    renderScreen(PayrollManagement, { role: 'hr' })
    fireEvent.click(screen.getByRole('button', { name: 'Open' }))
    fireEvent.click(screen.getByRole('button', { name: 'Fill from staff list' }))
    await waitFor(() => expect(draft).toHaveBeenCalledWith('01RUN0001'))
    expect(await screen.findByText('Run filled from the staff list')).toBeInTheDocument()
  })

  it('says so when the server refuses', async () => {
    rows.payrollLines = []
    draft.mockRejectedValue(new Error('network down'))
    renderScreen(PayrollManagement, { role: 'hr' })
    fireEvent.click(screen.getByRole('button', { name: 'Open' }))
    fireEvent.click(screen.getByRole('button', { name: 'Fill from staff list' }))
    expect(await screen.findByText('Could not fill the run')).toBeInTheDocument()
  })

  it('is not offered once the run has a line: the server would refuse it', () => {
    renderScreen(PayrollManagement, { role: 'hr' })
    fireEvent.click(screen.getByRole('button', { name: 'Open' }))
    expect(screen.queryByRole('button', { name: 'Fill from staff list' })).not.toBeInTheDocument()
  })

  it('is disabled for a role that cannot edit payroll', () => {
    rows.payrollLines = []
    renderScreen(PayrollManagement, { role: 'manager' })
    fireEvent.click(screen.getByRole('button', { name: 'Open' }))
    expect(screen.getByRole('button', { name: 'Fill from staff list' })).toBeDisabled()
  })
})

describe('correcting a line of a draft run', () => {
  function openLine() {
    renderScreen(PayrollManagement, { role: 'hr' })
    fireEvent.click(screen.getByRole('button', { name: 'Open' }))
    fireEvent.click(screen.getByText('Yousef Al-Otaibi'))
  }

  it('opens with the saved figures and sends the changed ones in halalas', async () => {
    openLine()
    expect(screen.getByLabelText('Gross pay (SAR)')).toHaveValue('6,500.00')
    expect(screen.getByLabelText('Employee')).toBeDisabled()
    fireEvent.change(screen.getByLabelText('Allowances (SAR)'), { target: { value: '1,000.5' } })
    fireEvent.change(screen.getByLabelText('Deductions (SAR)'), { target: { value: '' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() =>
      expect(update).toHaveBeenCalledWith({
        id: '01LINE0001',
        patch: { grossHalalas: 650_000, allowancesHalalas: 100_050, deductionsHalalas: 0 },
        /* The version the form was opened on. */
        options: { version: 3 },
      }),
    )
    expect(create).not.toHaveBeenCalled()
  })

  it('refuses a decimal comma rather than paying a hundred times over', () => {
    openLine()
    fireEvent.change(screen.getByLabelText('Gross pay (SAR)'), { target: { value: '1234,50' } })
    expect(screen.getByText('Enter an amount such as 6500.00.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled()
  })

  it('refuses text that is not an amount instead of reading it as zero', () => {
    openLine()
    fireEvent.change(screen.getByLabelText('Gross pay (SAR)'), { target: { value: 'abc' } })
    expect(screen.getByText('Enter an amount such as 6500.00.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled()
  })

  it('does not open a line of a posted run', () => {
    rows.payrollRuns = [postedRun()]
    openLine()
    expect(screen.queryByLabelText('Gross pay (SAR)')).not.toBeInTheDocument()
  })
})

describe('the posting invariant is reflected in the UI', () => {
  it('offers no edit or post affordance once a run is posted, only a read-only notice', () => {
    rows.payrollRuns = [postedRun()]
    renderScreen(PayrollManagement, { role: 'hr' })
    fireEvent.click(screen.getByRole('button', { name: 'Open' }))

    const dialog = screen.getByRole('dialog')
    expect(
      within(dialog).getByText(
        'This run is posted. Its totals are frozen and it cannot be reopened or edited.',
      ),
    ).toBeInTheDocument()
    expect(within(dialog).queryByRole('button', { name: 'Post run' })).not.toBeInTheDocument()
    expect(within(dialog).queryByRole('button', { name: 'Add line' })).not.toBeInTheDocument()
    // The frozen server total is shown, not a client sum.
    expect(within(dialog).getByText('38,750.00 SAR')).toBeInTheDocument()
  })
})

describe('the role gate is UX, honestly surfaced', () => {
  it('disables creating and posting for a view-only role', () => {
    // `manager` holds `hr:vx` — no create, no edit (posting is an edit).
    rows.payrollRuns = [draftRun()]
    renderScreen(PayrollManagement, { role: 'manager' })
    expect(screen.getByRole('button', { name: 'New draft run' })).toBeDisabled()
    fireEvent.click(screen.getByRole('button', { name: 'Open' }))
    expect(screen.getByRole('button', { name: 'Post run' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Add line' })).toBeDisabled()
  })
})
