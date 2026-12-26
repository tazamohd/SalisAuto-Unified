import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, waitFor } from '@testing-library/react'
import { arabic, renderScreen } from '../helpers/render'

/** The Rotation view of the Shift rota screen, on a live build with the API
 *  mocked. What a generation does is the server's, proven in
 *  `server/tests/rotation.test.ts`. */

const api = vi.hoisted(() => vi.fn())

vi.mock('@/data/api-call', () => ({ apiCall: api }))

vi.mock('@/data/repository', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/data/repository')>()),
  isLive: true,
}))

vi.mock('@/data/useCollection', async (importOriginal) => {
  const rows: Record<string, Record<string, unknown>[]> = {
    branches: [{ _id: '01BRANCH', name: 'Main Branch' }],
    employees: [{ _id: '01EMP', name: 'Fatima Al-Zahrani' }],
  }
  const idle = { isLoading: false, isError: false, error: null, refetch: vi.fn() }
  return {
    ...(await importOriginal<typeof import('@/data/useCollection')>()),
    useCollection: (key: string) => ({ ...idle, data: rows[key] ?? [] }),
    usePagedCollection: () => ({ ...idle, data: { rows: [], page: { total: 0 } } }),
    useUpdate: () => ({ mutateAsync: vi.fn() }),
    useDelete: () => ({ mutateAsync: vi.fn() }),
    useBulk: () => ({ mutateAsync: vi.fn() }),
    useCreate: () => ({ mutateAsync: vi.fn() }),
  }
})

const { StaffScheduling } = await import('@/screens/hr/StaffScheduling')
const { StaffRotation } = await import('@/screens/hr/StaffRotation')

const EMPTY = { templates: [], patterns: [], assignments: [] }

beforeEach(() => {
  window.localStorage.clear()
  api.mockReset()
  api.mockResolvedValue(EMPTY)
})

describe('reaching the Rotation view', () => {
  it('is a second view of the rota for a manager', async () => {
    renderScreen(StaffScheduling, { role: 'owner' })

    fireEvent.click(screen.getByRole('tab', { name: 'Rotation' }))

    expect(await screen.findByText('No shift templates yet')).toBeInTheDocument()
    expect(screen.getByText('No rotation patterns yet')).toBeInTheDocument()
    expect(screen.getByText('Nobody is on a rotation yet')).toBeInTheDocument()
  })

  it('is not offered to a technician', () => {
    renderScreen(StaffScheduling, { role: 'technician' })

    expect(screen.queryByRole('tab', { name: 'Rotation' })).not.toBeInTheDocument()
  })
})

describe('the Rotation view', () => {
  it('shows loading until the plan arrives', () => {
    api.mockReturnValue(new Promise(() => {}))
    renderScreen(StaffRotation, { role: 'owner' })

    expect(screen.getByText('Loading rotation...')).toBeInTheDocument()
  })

  it('shows a failed read with a retry that reads again', async () => {
    api.mockRejectedValueOnce(new Error('The server is away.'))
    renderScreen(StaffRotation, { role: 'owner' })

    fireEvent.click(await screen.findByRole('button', { name: /retry|try again/i }))

    expect(await screen.findByText('No shift templates yet')).toBeInTheDocument()
  })

  it('previews a range and reports the clashes only as a count', async () => {
    api.mockImplementation(async (method: string) =>
      method === 'GET'
        ? EMPTY
        : {
            created: 1,
            replaced: 0,
            skippedClash: 2,
            skippedLeave: 0,
            kept: 0,
            skippedPeople: 0,
            shifts: [{ employeeName: 'Fatima Al-Zahrani', workDate: '2030-01-02', startMinute: 1320, endMinute: 1800 }],
          },
    )
    renderScreen(StaffRotation, { role: 'owner' })

    fireEvent.click(await screen.findByRole('button', { name: 'Preview' }))

    expect(await screen.findByText('Preview: 1 draft shifts would be added')).toBeInTheDocument()
    expect(screen.getByText('2 not generated (clash)')).toBeInTheDocument()
    expect(screen.getByText('2030-01-02 22:00–06:00')).toBeInTheDocument()
    expect(api).toHaveBeenCalledWith('POST', 'rotation/preview', {
      body: { branchId: '01BRANCH', from: expect.any(String), to: expect.any(String) },
    })
  })

  it('sends a new template with its times as minutes, overnight past midnight', async () => {
    renderScreen(StaffRotation, { role: 'owner' })
    fireEvent.change(await screen.findByLabelText('Code'), { target: { value: 'night' } })
    fireEvent.change(screen.getByLabelText('Template name'), { target: { value: 'Night' } })
    fireEvent.change(screen.getByLabelText('Starts'), { target: { value: '22:00' } })
    fireEvent.change(screen.getByLabelText('Ends'), { target: { value: '06:00' } })

    fireEvent.click(screen.getByRole('button', { name: 'Add template' }))

    await waitFor(() =>
      expect(api).toHaveBeenCalledWith('POST', 'shift-templates', {
        body: expect.objectContaining({ code: 'NIGHT', startMinute: 1320, endMinute: 1800, branchId: '01BRANCH' }),
      }),
    )
  })

  const PLAN = {
    templates: [
      { id: '01TEMPLATE', branchId: '01BRANCH', code: 'AM', name: 'Morning', nameAr: null, startMinute: 480, endMinute: 960, breakMinutes: 0, roleLabel: null, active: true },
    ],
    patterns: [
      { id: '01PATTERN', branchId: '01BRANCH', name: 'Week', nameAr: null, anchorDate: '2030-01-05', days: ['01TEMPLATE'], active: true, notes: null },
    ],
    assignments: [],
  }

  it.each([
    ['pattern days', 'Edit Week', () => fireEvent.click(screen.getByRole('button', { name: 'Add day' })), 'Unpublished drafts from this pattern were removed. Generate the range again.'],
    ['template times', 'Edit Morning', () => fireEvent.change(screen.getAllByLabelText('Ends')[0]!, { target: { value: '17:00' } }), 'Drafts already generated keep the old times. Generate the range again.'],
  ])('says to generate again after changing %s', async (_label, edit, change, notice) => {
    api.mockImplementation(async (method: string) => (method === 'GET' ? PLAN : {}))
    renderScreen(StaffRotation, { role: 'owner' })
    fireEvent.click(await screen.findByRole('button', { name: edit }))
    expect(screen.queryByText(notice)).not.toBeInTheDocument()

    change()
    fireEvent.click(screen.getByRole('button', { name: 'Save changes' }))

    expect(await screen.findByText(notice)).toBeInTheDocument()
  })

  it('reads in Arabic', async () => {
    renderScreen(StaffRotation, { role: 'owner', language: 'ar' })

    expect(await screen.findByText(arabic('No shift templates yet'))).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: arabic('Generate shifts') })).toBeInTheDocument()
  })
})
