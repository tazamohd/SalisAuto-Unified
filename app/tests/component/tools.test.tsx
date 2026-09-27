import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import { repository, type CollectionKey, type WorkshopToolSummary } from '@/data/repository'
import { renderWithProviders } from '../helpers/render'

/** Tools (BLK-013). The workshop tool register (`workshopTools`) and its
 *  append-only checkout log. The totals above the list are the server's over
 *  the whole register (`GET /workshop-tools/summary`) — pinned by giving the
 *  mocked endpoint totals that disagree with the visible rows — and a fixture
 *  build names that aggregate rather than counting its own page. None of the
 *  old "system tools" (Database Optimizer, Cache Manager…) comes back. */

const live = vi.hoisted(() => ({ api: null as unknown }))
vi.mock('@/data/repository', async (importOriginal) => {
  const mod = await importOriginal<typeof import('@/data/repository')>()
  return {
    ...mod,
    get adminRemainderApi() {
      return live.api
    },
  }
})

type Writable = Record<CollectionKey, { create: (input: unknown) => Promise<unknown>; list: (...args: unknown[]) => Promise<unknown> }>
const seed = (patch: Record<string, unknown>) => (repository as unknown as Writable).workshopTools.create(patch)

const SUMMARY: WorkshopToolSummary = {
  tools: 57,
  byStatus: { available: 40, checkedOut: 11, maintenance: 4, retired: 2 },
  calibration: { overdue: 3, dueSoon: 6, windowDays: 30, noCalibrationDate: 20, asOf: '2026-09-26', timezone: 'Asia/Riyadh' },
}

beforeEach(() => {
  live.api = null
})

describe('Tools', () => {
  it('shows the empty state and names the missing aggregate on a fixture build', async () => {
    const { Tools } = await import('@/screens/admin/Tools')
    const { container } = renderWithProviders(<Tools />, { role: 'owner' })
    expect(await screen.findByText('No tools found')).toBeInTheDocument()
    expect(screen.getByText('workshop-tools/summary')).toBeInTheDocument()
    for (const gone of ['Database Optimizer', 'Cache Manager', 'API Tester', 'Last used']) {
      expect(container.textContent).not.toContain(gone)
    }
  })

  it('lists a real tool, with who holds it when it is checked out', async () => {
    await seed({
      id: 'TL-A1B2C3',
      code: 'TL-A1B2C3',
      name: 'Torque wrench 40-200 Nm',
      category: 'measuring',
      serialNumber: 'TW-88213',
      location: 'Bay 3',
      assignedTechnicianId: null,
      assignedTechnicianName: null,
      calibrationDue: '2026-10-01',
      warrantyId: null,
      status: 'checked_out',
      holderTechnicianId: '01JTECH0000000000000000001',
      holderTechnicianName: 'Saeed Al-Zahrani',
      notes: null,
    })
    const { Tools } = await import('@/screens/admin/Tools')
    renderWithProviders(<Tools />, { role: 'owner' })
    expect(await screen.findByText('Torque wrench 40-200 Nm')).toBeInTheDocument()
    expect(screen.getByText('Saeed Al-Zahrani')).toBeInTheDocument()
    expect(screen.getByText('2026-10-01')).toBeInTheDocument()
  })

  it('live: shows the server totals, not ones counted from the visible rows', async () => {
    live.api = { toolSummary: async () => SUMMARY }
    const { Tools } = await import('@/screens/admin/Tools')
    renderWithProviders(<Tools />, { role: 'owner' })
    expect(await screen.findByText('57')).toBeInTheDocument()
    expect(screen.getByText('11')).toBeInTheDocument()
    expect(screen.queryByText('workshop-tools/summary')).not.toBeInTheDocument()
  })

  it('gives a view-only role no checkout or add controls', async () => {
    live.api = { toolSummary: async () => SUMMARY }
    const { Tools } = await import('@/screens/admin/Tools')
    renderWithProviders(<Tools />, { role: 'technician' })
    await screen.findByText('57')
    expect(screen.queryByRole('button', { name: /Add tool/ })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Return/ })).not.toBeInTheDocument()
  })

  it('renders the error state when the register fails', async () => {
    const spy = vi.spyOn((repository as unknown as Writable).workshopTools, 'list').mockRejectedValue(new Error('tools unavailable'))
    const { Tools } = await import('@/screens/admin/Tools')
    renderWithProviders(<Tools />, { role: 'owner' })
    expect(await screen.findByText('tools unavailable')).toBeInTheDocument()
    spy.mockRestore()
  })
})
