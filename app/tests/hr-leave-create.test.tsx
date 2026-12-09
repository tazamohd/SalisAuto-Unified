import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import { renderScreen } from './helpers/render'

/** Live audit — the HR row: leave requests could be listed and decided but
 *  never *created* from any screen, although the generic `POST /leave-requests`
 *  existed and worked. `LeaveRequests` now carries a gated "New request" button
 *  and a form that sends the contract's `leaveRequestCreate` body, with the day
 *  count derived from the dates so the three fields cannot disagree.
 */

const mutateAsync = vi.hoisted(() => vi.fn())

const rows = vi.hoisted(
  () => ({ leaveRequests: [], employees: [] }) as Record<string, Record<string, unknown>[]>,
)

vi.mock('@/data/repository', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/data/repository')>()
  return { ...actual, isLive: true }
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
    /* The form reads the whole staff list (Vercel review, PR 316) — same seam. */
    useWholeCollection: (key: string) => ({
      data: rows[key] ?? [],
      isLoading: false,
      isError: false,
      error: null,
      refetch: () => undefined,
    }),
    useCreate: () => ({ mutateAsync }),
  }
})

const { LeaveRequests } = await import('@/screens/hr/LeaveRequests')
const { leaveDaysInclusive } = await import('@/screens/hr/leave-create')

beforeEach(() => {
  rows.leaveRequests = []
  rows.employees = [{ _id: '01EMP0001', employeeNumber: 'EMP-0001', name: 'Yousef Al-Otaibi' }]
  mutateAsync.mockResolvedValue({})
})

afterEach(() => vi.clearAllMocks())

describe('the day count is derived from the dates', () => {
  it('counts both ends, and reads an empty or backwards range as zero', () => {
    expect(leaveDaysInclusive('2026-09-01', '2026-09-01')).toBe(1)
    expect(leaveDaysInclusive('2026-09-01', '2026-09-03')).toBe(3)
    expect(leaveDaysInclusive('2026-09-03', '2026-09-01')).toBe(0)
    expect(leaveDaysInclusive('', '2026-09-03')).toBe(0)
  })
})

describe('creating a leave request', () => {
  it('submits the contract body — employee, type, dates and the derived days', async () => {
    renderScreen(LeaveRequests, { role: 'hr' })
    fireEvent.click(screen.getByRole('button', { name: 'New request' }))

    const dialog = within(screen.getByRole('dialog'))
    fireEvent.change(dialog.getByLabelText('Employee'), { target: { value: '01EMP0001' } })
    fireEvent.change(dialog.getByLabelText('Leave type'), { target: { value: 'sick' } })
    fireEvent.change(dialog.getByLabelText('First day'), { target: { value: '2026-09-01' } })
    fireEvent.change(dialog.getByLabelText('Last day'), { target: { value: '2026-09-03' } })
    fireEvent.change(dialog.getByLabelText('Reason'), { target: { value: 'Medical' } })

    fireEvent.click(dialog.getByRole('button', { name: 'Submit request' }))
    await waitFor(() =>
      expect(mutateAsync).toHaveBeenCalledWith({
        input: {
          employeeId: '01EMP0001',
          type: 'sick',
          startDate: '2026-09-01',
          endDate: '2026-09-03',
          days: 3,
          reason: 'Medical',
        },
      }),
    )
  })

  it('refuses a backwards range with a worded reason and a disabled submit', () => {
    renderScreen(LeaveRequests, { role: 'hr' })
    fireEvent.click(screen.getByRole('button', { name: 'New request' }))

    const dialog = within(screen.getByRole('dialog'))
    fireEvent.change(dialog.getByLabelText('Employee'), { target: { value: '01EMP0001' } })
    fireEvent.change(dialog.getByLabelText('First day'), { target: { value: '2026-09-03' } })
    fireEvent.change(dialog.getByLabelText('Last day'), { target: { value: '2026-09-01' } })
    expect(dialog.getByText('The leave ends before it starts. Swap the dates.')).toBeInTheDocument()
    expect(dialog.getByRole('button', { name: 'Submit request' })).toBeDisabled()
    expect(mutateAsync).not.toHaveBeenCalled()
  })

  it('is gated on hr:c — a decider without the create grant sees a disabled button', () => {
    /* `manager` holds `hr:vx`: may view the list, may not submit a request. */
    renderScreen(LeaveRequests, { role: 'manager' })
    expect(screen.getByRole('button', { name: 'New request' })).toBeDisabled()
  })
})
