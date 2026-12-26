import { beforeEach, describe, expect, it, vi } from 'vitest'
import { act, screen } from '@testing-library/react'
import { setViewportWidth } from '@/test-setup'
import { renderWithProviders } from '../helpers/render'
import { TechnicianPortal } from '@/screens/portals/TechnicianPortal'
import { TechnicianPortalJobDetail } from '@/screens/portals/TechnicianPortalJobDetail'

/** The technician's portal on a phone.
 *
 *  The board is the board on both widths — the same jobs, the same stage,
 *  the same schedule — but the phone stacks it: the queue and today's
 *  schedule become cards with labelled rows, and the current job's
 *  «Open Job» moves out of the card and into the action bar at the foot of
 *  the screen. The job card itself keeps its rail and its parts, as cards. */

const h = vi.hoisted(() => ({
  state: {
    jobs: [] as Record<string, unknown>[],
    appointments: [] as Record<string, unknown>[],
    timeClockEntries: [] as Record<string, unknown>[],
    error: null as unknown,
  },
}))

vi.mock('@/data/repository', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/data/repository')>()
  const { state } = h
  const rowsOf = (key: string) =>
    (state as unknown as Record<string, Record<string, unknown>[]>)[key] ?? []

  const collection = (key: string) => ({
    async list() {
      if (state.error) throw state.error
      const rows = rowsOf(key)
      return { rows, page: { page: 1, pageSize: rows.length || 1, total: rows.length, totalPages: 1 } }
    },
    async get(id: string) {
      const row = rowsOf(key).find((r) => r._id === id)
      if (!row) throw new actual.RepositoryError('not_found', 'No record.')
      return row
    },
    async create(input: Record<string, unknown>) {
      return { ...input, _id: 'NEW', _version: 1 }
    },
    async update() {
      return {}
    },
    async delete() {},
    async bulkCreate() {
      return []
    },
    async bulkUpdate() {
      return []
    },
    async bulkDelete() {},
  })

  return {
    ...actual,
    isLive: true,
    repository: new Proxy({}, { get: (_target, key: string) => collection(key) }),
  }
})

const CURRENT = {
  _id: 'A3F8B2C1',
  id: 'A3F8B2C1',
  cust: 'Ahmed Al-Rashid',
  veh: 'Toyota Camry 2022',
  svc: 'maintenance',
  st: 'in_progress',
  stage: 'repair',
}
const QUEUED = {
  _id: 'B7E4D9A2',
  id: 'B7E4D9A2',
  cust: 'Fatima Al-Zahrani',
  veh: 'Nissan Patrol 2021',
  svc: 'repair',
  st: 'pending',
}
const DONE = {
  _id: 'C2A9F4E3',
  id: 'C2A9F4E3',
  cust: 'Mohammed Hassan',
  veh: 'Lexus ES 350 2020',
  svc: 'inspection',
  st: 'completed',
}
const SLOT = {
  _id: 'apt-1',
  time: '9:00 AM',
  cust: 'Ahmed Al-Rashid',
  veh: 'Toyota Camry 2022',
  svc: 'Maintenance',
  status: 'confirmed',
  bay: 'Bay 1',
  mins: 90,
}

beforeEach(() => {
  h.state.jobs = [{ ...CURRENT }, { ...QUEUED }, { ...DONE }]
  h.state.appointments = [{ ...SLOT }]
  h.state.timeClockEntries = []
  h.state.error = null
})

describe('TechnicianPortal — the phone composition', () => {
  it('stacks the queue and the schedule as cards, and moves «Open Job» to the action bar', async () => {
    renderWithProviders(<TechnicianPortal />, { route: '/technician-portal', role: 'technician' })
    await screen.findByText('Ahmed Al-Rashid')

    act(() => setViewportWidth(390))

    // The card's label/value rows — the wide row's columns, labelled.
    expect(screen.getAllByText('Vehicle').length).toBeGreaterThan(0)
    expect(screen.getAllByText('Bay').length).toBeGreaterThan(0)
    // The same job, the same stage, the same destination.
    expect(screen.getByRole('link', { name: /Fatima Al-Zahrani/ })).toHaveAttribute(
      'href',
      '/technician-portal/job-detail?id=B7E4D9A2',
    )
    // The primary action is pinned to the foot of the screen.
    const open = screen.getByRole('link', { name: /Open Job/ })
    expect(open.closest('.fixed')).not.toBeNull()
  })

  it('keeps the wide board on a desktop: no label/value rows, no action bar', async () => {
    renderWithProviders(<TechnicianPortal />, { route: '/technician-portal', role: 'technician' })
    await screen.findByText('Ahmed Al-Rashid')

    // The schedule's bay is a column on the wide row, not a labelled row.
    expect(screen.queryByText('Bay')).not.toBeInTheDocument()
    const open = screen.getByRole('link', { name: /Open Job/ })
    expect(open.closest('.fixed')).toBeNull()
  })

  it('keeps the empty state and the error state', async () => {
    h.state.jobs = []
    renderWithProviders(<TechnicianPortal />, { route: '/technician-portal', role: 'technician' })
    act(() => setViewportWidth(390))
    expect(await screen.findByText('No jobs assigned to you')).toBeInTheDocument()

    h.state.error = new Error('The workshop server is unreachable.')
  })

  it('says so when the jobs cannot be read', async () => {
    h.state.error = new Error('The workshop server is unreachable.')
    renderWithProviders(<TechnicianPortal />, { route: '/technician-portal', role: 'technician' })
    act(() => setViewportWidth(390))
    // Both the jobs and the appointments fail at once, so both say so.
    expect((await screen.findAllByText(/The workshop server is unreachable/)).length).toBeGreaterThan(0)
  })
})

describe('TechnicianPortalJobDetail — the phone composition', () => {
  const QC_JOB = {
    _id: 'Q1',
    id: 'Q1',
    cust: 'Ahmed Al-Rashid',
    veh: 'Toyota Camry 2022',
    svc: 'maintenance',
    st: 'in_progress',
    stage: 'qc',
  }

  it('draws the rail and the parts as cards, and puts the quality move in the action bar', async () => {
    h.state.jobs = [{ ...QC_JOB }]
    renderWithProviders(<TechnicianPortalJobDetail />, {
      route: '/technician-portal/job-detail?id=Q1',
      role: 'technician',
    })
    await screen.findByText('Q1')

    act(() => setViewportWidth(390))

    // The step titles are card headers on a phone, not the page's headings.
    expect(screen.queryByRole('heading', { name: 'Tasks' })).not.toBeInTheDocument()
    expect(screen.getByText('Tasks')).toBeInTheDocument()
    expect(screen.getByText('Parts Used')).toBeInTheDocument()
    // The rule that stops a technician passing their own work is spelled out.
    expect(screen.getByText('Segregation of duties')).toBeInTheDocument()
    // The move itself is in the fixed bar, and a technician may not press it.
    const pass = screen.getByRole('button', { name: /Pass Quality Check/ })
    expect(pass.closest('.fixed')).not.toBeNull()
    expect(pass).toBeDisabled()
  })

  it('keeps the wide card on a desktop: heading titles, the move in the flow', async () => {
    h.state.jobs = [{ ...QC_JOB }]
    renderWithProviders(<TechnicianPortalJobDetail />, {
      route: '/technician-portal/job-detail?id=Q1',
      role: 'technician',
    })
    await screen.findByText('Q1')

    expect(screen.getByRole('heading', { name: 'Tasks' })).toBeInTheDocument()
    const pass = screen.getByRole('button', { name: /Pass Quality Check/ })
    expect(pass.closest('.fixed')).toBeNull()
    expect(pass).toBeDisabled()
  })

  it('says so when the link points at a job that does not exist', async () => {
    renderWithProviders(<TechnicianPortalJobDetail />, {
      route: '/technician-portal/job-detail?id=NOPE',
      role: 'technician',
    })
    act(() => setViewportWidth(390))
    expect(await screen.findByText('Job card not found')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Back to Home' })).toHaveAttribute(
      'href',
      '/technician-portal',
    )
  })

  it('draws the vehicle and the card number in white on the navy bar', async () => {
    renderWithProviders(<TechnicianPortalJobDetail />, {
      route: '/technician-portal/job-detail?id=A3F8B2C1',
      role: 'technician',
    })
    /* A bare h1 takes the page's heading colour, which is navy on navy here. */
    const title = await screen.findByRole('heading', { level: 1, name: /Toyota Camry 2022/ })
    expect(title).toHaveClass('text-white')
    expect(title).toHaveTextContent('A3F8B2C1')
  })
})
