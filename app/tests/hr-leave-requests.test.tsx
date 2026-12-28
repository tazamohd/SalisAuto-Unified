import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import { renderScreen, arabic } from './helpers/render'

/** Leave Requests (`Leave-Requests`) on a live build.
 *
 *  The list, and the approve/reject decision gated on `hr:a`: a rejection needs a
 *  reason, and a role without the approve grant never sees the buttons. The
 *  server re-checks and records the approver; here the action wrappers are mocked
 *  to observe the calls. The fixture path is in `hr-fixture.test.tsx`.
 */

const approve = vi.hoisted(() => vi.fn())
const reject = vi.hoisted(() => vi.fn())
const create = vi.hoisted(() => vi.fn())

const rows = vi.hoisted(
  () => ({ leaveRequests: [], employees: [] }) as Record<string, Record<string, unknown>[]>,
)

vi.mock('@/data/repository', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/data/repository')>()
  return { ...actual, isLive: true }
})

vi.mock('@/screens/hr/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/screens/hr/api')>()
  return { ...actual, approveLeave: approve, rejectLeave: reject }
})

vi.mock('@/data/useCollection', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/data/useCollection')>()
  return {
    ...actual,
    /* One page, as the server answers when no page size is asked for. */
    useCollection: (key: string) => ({
      data: (rows[key] ?? []).slice(0, 25),
      isLoading: false,
      isError: false,
      error: null,
      refetch: () => undefined,
    }),
    useWholeCollection: (key: string) => ({ data: rows[key] ?? [] }),
    useCreate: () => ({ mutateAsync: create }),
  }
})

const { LeaveRequests, leaveDays } = await import('@/screens/hr/LeaveRequests')

function request(over: Record<string, unknown> = {}) {
  return {
    _id: '01LV0001',
    employeeId: '01EMP0001',
    employeeName: 'Faisal Al-Harbi',
    type: 'annual',
    startDate: '2026-08-10',
    endDate: '2026-08-14',
    days: 5,
    status: 'submitted',
    reason: null,
    approverId: null,
    ...over,
  }
}

beforeEach(() => {
  rows.leaveRequests = [request()]
  rows.employees = [
    { _id: '01EMP0001', employeeNumber: 'EMP-0001', name: 'Faisal Al-Harbi', status: 'active' },
    { _id: '01EMP0002', employeeNumber: 'EMP-0002', name: 'Sara Al-Qahtani', status: 'on_leave' },
    { _id: '01EMP0003', employeeNumber: 'EMP-0003', name: 'Left Employee', status: 'terminated' },
  ]
  approve.mockResolvedValue(request({ status: 'approved' }))
  reject.mockResolvedValue(request({ status: 'rejected' }))
  create.mockResolvedValue(request({ _id: '01LV0002', employeeId: '01EMP0002', type: 'sick' }))
})

afterEach(() => vi.clearAllMocks())

describe('the live leave list', () => {
  it('lists a request with employee, type, dates, days and status', () => {
    renderScreen(LeaveRequests, { role: 'hr' })
    expect(screen.getByText('Faisal Al-Harbi')).toBeInTheDocument()
    expect(screen.getByText('5')).toBeInTheDocument()
    // "submitted" is also a filter tab; assert the row's status pill specifically.
    const item = screen.getByText('Faisal Al-Harbi').closest('li') as HTMLElement
    expect(within(item).getByText('submitted')).toBeInTheDocument()
  })

  it('filters the list by status', () => {
    renderScreen(LeaveRequests, { role: 'hr' })
    fireEvent.click(screen.getByRole('radio', { name: 'approved' }))
    expect(screen.queryByText('Faisal Al-Harbi')).not.toBeInTheDocument()
    expect(screen.getByText('No requests match this status.')).toBeInTheDocument()
  })
})

describe('the decision, gated on hr:a', () => {
  it('approves a submitted request', async () => {
    renderScreen(LeaveRequests, { role: 'hr' })
    // The board's decision sits on the card: one tap, no sheet.
    fireEvent.click(screen.getByRole('button', { name: 'Approve' }))
    await waitFor(() => expect(approve).toHaveBeenCalledWith('01LV0001'))
  })

  it('requires a reason to reject, then posts it', async () => {
    renderScreen(LeaveRequests, { role: 'hr' })
    // Reject on the card opens the sheet, because a rejection must say why.
    fireEvent.click(screen.getByRole('button', { name: 'Reject' }))
    const dialog = screen.getByRole('dialog')

    expect(within(dialog).getByRole('button', { name: 'Reject' })).toBeDisabled()
    fireEvent.change(within(dialog).getByLabelText('Reason'), {
      target: { value: 'Insufficient annual balance.' },
    })
    fireEvent.click(within(dialog).getByRole('button', { name: 'Reject' }))
    await waitFor(() =>
      expect(reject).toHaveBeenCalledWith('01LV0001', 'Insufficient annual balance.'),
    )
  })

  it('hides the decision from a role without the approve grant', () => {
    // `manager` holds `hr:vx` — view and export, no approve.
    renderScreen(LeaveRequests, { role: 'manager' })
    expect(screen.queryByRole('button', { name: 'Approve' })).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Open' }))
    const dialog = screen.getByRole('dialog')
    expect(within(dialog).queryByRole('button', { name: 'Approve' })).not.toBeInTheDocument()
    expect(within(dialog).queryByRole('button', { name: 'Reject' })).not.toBeInTheDocument()
    expect(
      within(dialog).getByText('This request is awaiting a decision. Your role can view it but not decide it.'),
    ).toBeInTheDocument()
  })
})

describe('filing a leave request, gated on hr:c', () => {
  function openForm(role: 'hr' | 'manager' = 'hr') {
    renderScreen(LeaveRequests, { role })
    fireEvent.click(screen.getByRole('button', { name: 'New leave request' }))
    return screen.getByRole('dialog')
  }

  function fill(
    dialog: HTMLElement,
    over: { employee?: string; type?: string; from?: string; to?: string; reason?: string } = {},
  ) {
    fireEvent.change(within(dialog).getByLabelText('Employee'), {
      target: { value: over.employee ?? '01EMP0002' },
    })
    if (over.type) {
      fireEvent.change(within(dialog).getByLabelText('Type'), { target: { value: over.type } })
    }
    fireEvent.change(within(dialog).getByLabelText('From'), { target: { value: over.from ?? '2026-08-10' } })
    fireEvent.change(within(dialog).getByLabelText('To'), { target: { value: over.to ?? '2026-08-14' } })
    if (over.reason) {
      fireEvent.change(within(dialog).getByLabelText('Reason'), { target: { value: over.reason } })
    }
  }

  it('offers the form to hr, lists employees who have not left, and submits the inclusive days', async () => {
    const dialog = openForm()
    expect(within(dialog).getByText('New leave request')).toBeInTheDocument()
    /* A terminated employee cannot be filed for. */
    expect(within(dialog).queryByText(/Left Employee/)).not.toBeInTheDocument()
    expect(within(dialog).getByText(/Sara Al-Qahtani/)).toBeInTheDocument()

    expect(within(dialog).getByRole('button', { name: 'Submit request' })).toBeDisabled()
    fill(dialog, { type: 'sick', reason: 'Fever' })
    expect(within(dialog).getByText('5')).toBeInTheDocument()

    fireEvent.click(within(dialog).getByRole('button', { name: 'Submit request' }))
    await waitFor(() =>
      expect(create).toHaveBeenCalledWith({
        input: {
          employeeId: '01EMP0002',
          type: 'sick',
          startDate: '2026-08-10',
          endDate: '2026-08-14',
          days: 5,
          reason: 'Fever',
        },
      }),
    )
    expect(await screen.findByText('Leave request submitted')).toBeInTheDocument()
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  })

  it('offers every employee, not only the first page of 25', () => {
    rows.employees = Array.from({ length: 30 }, (_, index) => {
      const n = String(index + 1).padStart(4, '0')
      return { _id: `01EMP${n}`, employeeNumber: `EMP-${n}`, name: `Employee ${n}`, status: 'active' }
    })
    const dialog = openForm()
    expect(within(dialog).getByText(/Employee 0030/)).toBeInTheDocument()
  })

  it('refuses a reversed range: the end date must be on or after the start date', () => {
    const dialog = openForm()
    fill(dialog, { from: '2026-08-14', to: '2026-08-10' })

    expect(
      within(dialog).getByText('The end date must be on or after the start date.'),
    ).toBeInTheDocument()
    expect(within(dialog).getByRole('button', { name: 'Submit request' })).toBeDisabled()
    expect(create).not.toHaveBeenCalled()
  })

  it('keeps the form closed to a view-only role without hr:c', () => {
    renderScreen(LeaveRequests, { role: 'manager' })
    expect(screen.queryByRole('button', { name: 'New leave request' })).not.toBeInTheDocument()
  })

  it('reports a refusal from the server and leaves the form open', async () => {
    create.mockRejectedValue(new Error('network down'))
    const dialog = openForm()
    fill(dialog)
    fireEvent.click(within(dialog).getByRole('button', { name: 'Submit request' }))

    expect(await screen.findByText('Could not submit the request')).toBeInTheDocument()
    expect(screen.getByRole('dialog')).toBeInTheDocument()
  })

  it('draws the form in Arabic, right to left', () => {
    renderScreen(LeaveRequests, { role: 'hr', language: 'ar' })
    fireEvent.click(screen.getByRole('button', { name: arabic('New leave request') }))
    const dialog = screen.getByRole('dialog')
    expect(document.documentElement.dir).toBe('rtl')
    expect(within(dialog).getByText(arabic('New leave request'))).toBeInTheDocument()
    expect(within(dialog).getByRole('button', { name: arabic('Submit request') })).toBeInTheDocument()
    expect(within(dialog).getByText(arabic('sick'), { selector: 'option' })).toBeInTheDocument()
    expect(within(dialog).getByText(arabic('Select an employee'), { selector: 'option' })).toBeInTheDocument()
  })
})

describe('leaveDays', () => {
  it('counts calendar days inclusively and refuses a reversed or malformed range', () => {
    expect(leaveDays('2026-08-10', '2026-08-14')).toBe(5)
    expect(leaveDays('2026-08-10', '2026-08-10')).toBe(1)
    expect(leaveDays('2026-02-27', '2026-03-01')).toBe(3)
    expect(leaveDays('2026-08-14', '2026-08-10')).toBeNull()
    expect(leaveDays('', '2026-08-10')).toBeNull()
    expect(leaveDays('2026-08-10', 'not-a-date')).toBeNull()
  })
})
