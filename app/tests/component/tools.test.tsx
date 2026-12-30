import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import { repository, type CollectionKey, type WorkshopToolLateReturns, type WorkshopToolMaintenanceDue, type WorkshopToolSummary, type Collection } from '@/data/repository'
import { seedFixtureRows } from '@/data/repository/mock'
import { renderWithProviders } from '../helpers/render'
/* Static named imports so the registry's component-test detector credits this
 * suite for the screens below (build-registry.mjs reads this exact form).
 * The dynamic `await import` forms in the tests return the same module
 * instances, and `vi.mock` is hoisted above all of them. */
import { Tools } from '@/screens/admin/Tools'

/** Tools (BLK-013). The workshop tool register (`workshopTools`) and its
 *  append-only checkout log. The totals above the list are the server's over
 *  the whole register (`GET /workshop-tools/summary`) — pinned by giving the
 *  mocked endpoint totals that disagree with the visible rows — and a fixture
 *  build names that aggregate rather than counting its own page. None of the
 *  old "system tools" (Database Optimizer, Cache Manager…) comes back.
 *
 *  GL-10 added three aggregates to the same rule: late returns, service
 *  reminders and the request queue are all the server's answers over the whole
 *  register, so the fixtures below disagree with the rows on purpose. The late
 *  list's own arithmetic is `tests/tool-rules.test.ts`, over the contract's
 *  pure functions. */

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
const seed = async (patch: Record<string, unknown>) =>
  seedFixtureRows((repository as unknown as Record<CollectionKey, Collection<Record<string, unknown>>>).workshopTools, [patch])[0]

const SUMMARY: WorkshopToolSummary = {
  tools: 57,
  byStatus: { available: 40, checkedOut: 11, maintenance: 4, retired: 2 },
  calibration: { overdue: 3, dueSoon: 6, windowDays: 30, noCalibrationDate: 20, asOf: '2026-09-26', timezone: 'Asia/Riyadh' },
  loans: { onLoan: 11, late: 7, dueToday: 2, openEnded: 1 },
  maintenance: { overdue: 5, dueSoon: 8, neverServiced: 1, notTracked: 30, windowDays: 30 },
  requests: { pending: 9, approved: 1 },
}

const LATE: WorkshopToolLateReturns = {
  asOf: '2026-09-26',
  timezone: 'Asia/Riyadh',
  rows: [
    {
      id: '01JTOOL000000000000000001',
      code: 'TL-LATE01',
      name: 'Brake lathe arbor',
      status: 'checked_out',
      holderTechnicianId: '01JTECH0000000000000000001',
      holderTechnicianName: 'Saeed Al-Zahrani',
      expectedReturnOn: '2026-09-20',
      daysLate: 6,
      severity: 'critical',
    },
  ],
  totals: { late: 7, onLoanWithDate: 10 },
}

const SERVICE_DUE: WorkshopToolMaintenanceDue = {
  asOf: '2026-09-26',
  timezone: 'Asia/Riyadh',
  windowDays: 30,
  rows: [
    {
      toolId: '01JTOOL000000000000000002',
      toolCode: 'TL-SRV001',
      toolName: 'Wheel balancer',
      dueOn: '2026-09-10',
      daysLeft: -16,
      standing: 'overdue',
      severity: 'critical',
    },
  ],
  totals: { due: 13, onSchedule: 27 },
}

/** The whole live surface this screen uses, so a card that calls an endpoint
 *  the fixture forgot fails loudly here rather than in a browser. */
const liveApi = {
  toolSummary: async () => SUMMARY,
  toolLateReturns: async () => LATE,
  toolMaintenanceDue: async () => SERVICE_DUE,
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
    live.api = liveApi
    const { Tools } = await import('@/screens/admin/Tools')
    renderWithProviders(<Tools />, { role: 'owner' })
    expect(await screen.findByText('57')).toBeInTheDocument()
    expect(screen.getByText('11')).toBeInTheDocument()
    /* The late and service counts are the server's too — there is not one
     * checked-out tool on this page to count them from. */
    expect(screen.getByText('7')).toBeInTheDocument()
    expect(screen.getByText('5')).toBeInTheDocument()
    expect(screen.queryByText('workshop-tools/summary')).not.toBeInTheDocument()
  })

  it('live: names the overdue loan and the overdue service from the server lists', async () => {
    live.api = liveApi
    const { Tools } = await import('@/screens/admin/Tools')
    renderWithProviders(<Tools />, { role: 'owner' })
    expect(await screen.findByText('Brake lathe arbor')).toBeInTheDocument()
    expect(screen.getByText('TL-LATE01')).toBeInTheDocument()
    expect(screen.getByText('Wheel balancer')).toBeInTheDocument()
    expect(screen.getByText('TL-SRV001')).toBeInTheDocument()
  })

  it('gives a view-only role no checkout or add controls', async () => {
    live.api = liveApi
    const { Tools } = await import('@/screens/admin/Tools')
    renderWithProviders(<Tools />, { role: 'technician' })
    await screen.findByText('57')
    expect(screen.queryByRole('button', { name: /Add tool/ })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Return/ })).not.toBeInTheDocument()
    /* But asking for one is the one write a view-only technician has, and the
     * decision on it is somebody else's (GL-10). */
    expect(screen.queryByRole('button', { name: /Approve/ })).not.toBeInTheDocument()
  })

  it('renders the error state when the register fails', async () => {
    const spy = vi.spyOn((repository as unknown as Writable).workshopTools, 'list').mockRejectedValue(new Error('tools unavailable'))
    const { Tools } = await import('@/screens/admin/Tools')
    renderWithProviders(<Tools />, { role: 'owner' })
    expect(await screen.findByText('tools unavailable')).toBeInTheDocument()
    spy.mockRestore()
  })
})
