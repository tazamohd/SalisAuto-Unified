import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import { arabic, renderScreen } from '../helpers/render'

/** Staff Scheduling (`Staff-Scheduling`, BLK-013 pack U) on a live build.
 *
 *  The collection hooks are mocked so each state is reached deliberately:
 *  rows (with the server's HH:MM formatting and the overnight marker), loading,
 *  a failed read with a working Retry, an empty day, and the grant-gated
 *  actions. The rules themselves — overlap, branch, published visibility — are
 *  the server's and are proven in `server/tests/staff-scheduling.test.ts`. The
 *  fixture build's honest ConnectApi state is pinned in `tests/hr-fixture.test.tsx`.
 */

type ListState = {
  rows: Record<string, unknown>[]
  isLoading: boolean
  isError: boolean
  error: { message: string } | null
}

const state = vi.hoisted(() => ({
  shifts: { rows: [], isLoading: false, isError: false, error: null } as {
    rows: Record<string, unknown>[]
    isLoading: boolean
    isError: boolean
    error: { message: string } | null
  },
  employees: [] as Record<string, unknown>[],
}))
const refetch = vi.hoisted(() => vi.fn())
const update = vi.hoisted(() => vi.fn())
const bulk = vi.hoisted(() => vi.fn())
const create = vi.hoisted(() => vi.fn())

vi.mock('@/data/repository', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/data/repository')>()
  return { ...actual, isLive: true }
})

vi.mock('@/data/useCollection', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/data/useCollection')>()
  return {
    ...actual,
    usePagedCollection: () => {
      const s: ListState = state.shifts
      return {
        data: s.isLoading || s.isError ? undefined : { rows: s.rows, page: { page: 1, pageSize: 200, total: s.rows.length, totalPages: 1 } },
        isLoading: s.isLoading,
        isError: s.isError,
        error: s.error,
        refetch,
      }
    },
    useCollection: () => ({ data: state.employees, isLoading: false, isError: false, error: null, refetch: vi.fn() }),
    useUpdate: () => ({ mutateAsync: update, isPending: false }),
    useDelete: () => ({ mutateAsync: vi.fn(), isPending: false }),
    useBulk: () => ({ mutateAsync: bulk, isPending: false }),
    useCreate: () => ({ mutateAsync: create, isPending: false }),
  }
})

const { StaffScheduling } = await import('@/screens/hr/StaffScheduling')

function shift(over: Record<string, unknown> = {}) {
  return {
    _id: '01SHIFT0001',
    _version: 1,
    employeeId: '01EMP0001',
    employeeName: 'Fatima Al-Zahrani',
    workDate: '2026-07-26',
    startMinute: 480,
    endMinute: 960,
    startTime: '08:00',
    endTime: '16:00',
    overnight: false,
    roleLabel: 'Service Advisor',
    bay: null,
    published: true,
    publishedAt: '2026-07-24T12:00:00.000Z',
    notes: null,
    ...over,
  }
}

beforeEach(() => {
  state.shifts = {
    rows: [
      shift(),
      shift({
        _id: '01SHIFT0002',
        employeeId: '01EMP0002',
        employeeName: 'Ahmed Al-Rashid',
        startMinute: 1320,
        endMinute: 1800,
        startTime: '22:00',
        endTime: '06:00',
        overnight: true,
        roleLabel: 'Workshop Supervisor',
        bay: 'Bay 2',
        published: false,
        publishedAt: null,
      }),
    ],
    isLoading: false,
    isError: false,
    error: null,
  }
  state.employees = [{ _id: '01EMP0001', employeeNumber: 'EMP-0001', name: 'Fatima Al-Zahrani', status: 'active' }]
  update.mockResolvedValue(shift())
  bulk.mockResolvedValue([])
  create.mockResolvedValue(shift())
})

afterEach(() => vi.clearAllMocks())

describe('the roster', () => {
  it('renders each shift with the server times, the overnight marker and its status', () => {
    renderScreen(StaffScheduling, { role: 'manager' })
    expect(screen.getByRole('heading', { level: 1, name: 'Shift rota' })).toBeInTheDocument()
    expect(screen.getAllByText('Fatima Al-Zahrani').length).toBeGreaterThan(0)
    expect(screen.getAllByText(/08:00–16:00/).length).toBeGreaterThan(0)
    expect(screen.getAllByText(/22:00–06:00/).length).toBeGreaterThan(0)
    expect(screen.getAllByText('+1 day').length).toBeGreaterThan(0)
    expect(screen.getAllByText('Published').length).toBeGreaterThan(0)
  })

  it('shows the loading state while the day is read', () => {
    state.shifts = { rows: [], isLoading: true, isError: false, error: null }
    renderScreen(StaffScheduling, { role: 'manager' })
    expect(screen.getByText('Loading shifts...')).toBeInTheDocument()
  })

  it('shows an error with a Retry that re-reads', () => {
    state.shifts = { rows: [], isLoading: false, isError: true, error: { message: 'The server could not be reached.' } }
    renderScreen(StaffScheduling, { role: 'manager' })
    const alert = screen.getByRole('alert')
    expect(alert).toHaveTextContent('The server could not be reached.')
    fireEvent.click(screen.getByRole('button', { name: /Retry/ }))
    expect(refetch).toHaveBeenCalled()
  })

  it('shows the empty state for a day with no shifts', () => {
    state.shifts = { rows: [], isLoading: false, isError: false, error: null }
    renderScreen(StaffScheduling, { role: 'manager' })
    expect(screen.getByText('No shifts on this day')).toBeInTheDocument()
  })
})

describe('the week grid', () => {
  it('draws one row per employee and seven day buttons, with draft and published shifts told apart', () => {
    renderScreen(StaffScheduling, { role: 'manager' })
    const grid = screen.getByRole('table', { name: 'Shifts this week' })
    expect(within(grid).getAllByRole('rowheader').map((cell) => cell.textContent)).toEqual([
      expect.stringContaining('Ahmed Al-Rashid'),
      expect.stringContaining('Fatima Al-Zahrani'),
    ])
    expect(within(grid).getAllByRole('button', { pressed: undefined })).toHaveLength(7)
    expect(screen.getAllByText('No shift').length).toBeGreaterThan(0)
  })

  it('publishes every draft of the week from Publish rota', async () => {
    renderScreen(StaffScheduling, { role: 'manager' })
    fireEvent.click(screen.getByRole('button', { name: 'Publish rota' }))
    await waitFor(() => expect(bulk).toHaveBeenCalled())
    expect(bulk.mock.calls[0]![0]).toMatchObject({ kind: 'update', patch: { published: true } })
  })

  it('offers no Publish rota to a role that may not edit', () => {
    renderScreen(StaffScheduling, { role: 'technician' })
    expect(screen.queryByRole('button', { name: 'Publish rota' })).not.toBeInTheDocument()
  })
})

describe('actions follow the grant', () => {
  it('lets a manager publish a draft and publish the day', async () => {
    renderScreen(StaffScheduling, { role: 'manager' })
    fireEvent.click(screen.getAllByRole('button', { name: /^Publish$/ })[0]!)
    await waitFor(() => expect(update).toHaveBeenCalledWith({ id: '01SHIFT0002', patch: { published: true } }))
    fireEvent.click(screen.getByRole('button', { name: /Publish all drafts/ }))
    await waitFor(() => expect(bulk).toHaveBeenCalledWith({ kind: 'update', ids: ['01SHIFT0002'], patch: { published: true } }))
  })

  it('sends an overnight shift with its end past midnight', async () => {
    renderScreen(StaffScheduling, { role: 'manager' })
    fireEvent.change(screen.getByRole('combobox'), { target: { value: '01EMP0001' } })
    fireEvent.change(screen.getByLabelText('Starts'), { target: { value: '22:00' } })
    fireEvent.change(screen.getByLabelText('Ends'), { target: { value: '06:00' } })
    expect(screen.getByText('The end is before the start, so this shift ends the next day.')).toBeInTheDocument()
    fireEvent.click(screen.getAllByRole('button', { name: /Add shift/ }).at(-1)!)
    await waitFor(() => expect(create).toHaveBeenCalled())
    expect(create.mock.calls[0]![0].input).toMatchObject({ employeeId: '01EMP0001', startMinute: 1320, endMinute: 1800 })
  })

  it('hides every write for a technician and says drafts are not shown', () => {
    renderScreen(StaffScheduling, { role: 'technician' })
    expect(screen.queryByRole('button', { name: /Publish/ })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Add shift/ })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Delete shift/ })).not.toBeInTheDocument()
    expect(
      screen.getByText('You are seeing the published roster. Draft shifts appear here once a manager publishes them.'),
    ).toBeInTheDocument()
  })
})

describe('in Arabic', () => {
  it('renders the Arabic title and states', () => {
    state.shifts = { rows: [], isLoading: false, isError: false, error: null }
    renderScreen(StaffScheduling, { role: 'manager', language: 'ar' })
    expect(screen.getByRole('heading', { level: 1, name: arabic('Shift rota') })).toBeInTheDocument()
    expect(screen.getByText(arabic('No shifts on this day'))).toBeInTheDocument()
    expect(arabic('No shifts on this day')).not.toBe('No shifts on this day')
  })
})
