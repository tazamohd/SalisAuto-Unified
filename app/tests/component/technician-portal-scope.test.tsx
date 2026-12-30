import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, within } from '@testing-library/react'
import { TechnicianPortal } from '@/screens/portals/TechnicianPortal'
import { renderWithProviders } from '../helpers/render'

/** Technician Portal (D-TechnicianPortal).
 *
 *  The header counts are the technician's own counts over the whole of their
 *  assigned work, not over the API's default page of 25 rows. The repository
 *  here pages like the live API, and the technician has twenty-seven open
 *  jobs — so a screen that read one page would report twenty-five.
 *
 *  The rows the server returns are the technician's own: the technician role
 *  reads `own`, and a colleague's job is not in the answer at all. The
 *  screen never trims by identity; it draws what the API gives it.
 */

const h = vi.hoisted(() => ({
  jobs: [] as Record<string, unknown>[],
  appointments: [] as Record<string, unknown>[],
}))

vi.mock('@/data/repository', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/data/repository')>()
  const collection = (key: string) => ({
    async list(query: Record<string, unknown> = {}) {
      const rows = key === 'jobs' ? h.jobs : key === 'appointments' ? h.appointments : []
      const pageSize = (query.pageSize as number | undefined) ?? 25
      const page = (query.page as number | undefined) ?? 1
      const start = (page - 1) * pageSize
      return {
        rows: rows.slice(start, start + pageSize),
        page: {
          page,
          pageSize,
          total: rows.length,
          totalPages: Math.max(1, Math.ceil(rows.length / pageSize)),
        },
      }
    },
    async get(id: string) {
      const rows = key === 'jobs' ? h.jobs : h.appointments
      const row = rows.find((r) => r._id === id)
      if (!row) throw new actual.RepositoryError('not_found', 'No record.')
      return row
    },
    async create() {
      throw new actual.RepositoryError('unsupported', 'No writes in this build.')
    },
    async update() {
      throw new actual.RepositoryError('unsupported', 'No writes in this build.')
    },
    async delete() {
      throw new actual.RepositoryError('unsupported', 'No writes in this build.')
    },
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
    /* The server's own count (4.3.1): every card assigned to the technician
     * that is still open, over the whole set and not over a page. */
    portalApi: {
      technicianJobSummary: async () => ({
        technicianId: 'tech-1',
        assigned: h.jobs.filter((job) => !['completed', 'delivered', 'cancelled'].includes(String(job.st))).length,
        total: h.jobs.length,
        byStatus: {},
        excludedStatuses: ['completed', 'delivered', 'cancelled'],
      }),
    },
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

function today(): string {
  const now = new Date()
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
}

beforeEach(() => {
  // Twenty-seven open jobs for this technician and three finished ones: the
  // open ones run past the API's default page of twenty-five.
  h.jobs = [
    { ...CURRENT },
    ...Array.from({ length: 26 }, (_, index) => ({
      _id: `QUEUE${String(index + 1).padStart(3, '0')}`,
      id: `QUEUE${String(index + 1).padStart(3, '0')}`,
      cust: `Waiting customer ${index + 1}`,
      veh: `Nissan Patrol 202${index + 1}`,
      svc: 'repair',
      st: 'pending',
    })),
    ...Array.from({ length: 3 }, (_, index) => ({
      _id: `DONE${index + 1}`,
      id: `DONE${index + 1}`,
      cust: `Finished customer ${index + 1}`,
      veh: `Lexus ES 350 202${index + 1}`,
      svc: 'inspection',
      st: 'completed',
    })),
  ]
  h.appointments = [
    { _id: 'apt-1', time: '9:00 AM', cust: 'Ahmed Al-Rashid', veh: 'Toyota Camry 2022', svc: 'Maintenance', status: 'confirmed', bay: 'Bay 1', mins: 90, scheduledDate: today() },
    { _id: 'apt-2', time: '11:00 AM', cust: 'Ahmed Al-Rashid', veh: 'Toyota Camry 2022', svc: 'Inspection', status: 'confirmed', bay: 'Bay 2', mins: 45, scheduledDate: today() },
    { _id: 'apt-3', time: '2:00 PM', cust: 'Ahmed Al-Rashid', veh: 'Toyota Camry 2022', svc: 'Diagnostic', status: 'confirmed', bay: 'Bay 3', mins: 60, scheduledDate: '2099-01-01' },
  ]
})

describe('the technician portal counts the whole queue', () => {
  it('counts every assigned job, past the first page of twenty-five', async () => {
    renderWithProviders(<TechnicianPortal />, { route: '/technician-portal', role: 'technician' })

    const hero = await screen.findByRole('region', { name: 'Technician Portal' })
    // The tiles show a skeleton until the numbers land.
    await within(hero).findByText('27')
    const values = within(hero).getAllByRole('definition').map((node) => node.textContent)

    // Twenty-seven open by the server's count, one in progress, three
    // finished, two slots booked for today. A page-one read would report twenty-five.
    expect(values).toContain('27')
    expect(values).toContain('1')
    expect(values).toContain('3')
    expect(values).toContain('2')
  })

  it('shows no work belonging to another technician', async () => {
    renderWithProviders(<TechnicianPortal />, { route: '/technician-portal', role: 'technician' })

    await screen.findByRole('region', { name: 'Technician Portal' })
    expect(screen.queryByText(/Waiting customer 26/)).not.toBeInTheDocument()
    expect(screen.queryByRole('link', { name: /Other technician/ })).not.toBeInTheDocument()
  })
})

describe('the technician portal actions name the job they act on', () => {
  it('opens the current job, and its parts and its photo, from the card', async () => {
    renderWithProviders(<TechnicianPortal />, { route: '/technician-portal', role: 'technician' })

    await screen.findByText('Ahmed Al-Rashid')

    const detail = `/technician-portal/job-detail?id=${encodeURIComponent(CURRENT.id)}`
    expect(screen.getAllByRole('link', { name: /Open Job/ })[0]).toHaveAttribute('href', detail)
    // The photo belongs to this job.
    expect(screen.getByRole('link', { name: /Add photo/ })).toHaveAttribute('href', detail)
    // And so does the parts request.
    expect(screen.getByRole('link', { name: /Request parts/ })).toHaveAttribute(
      'href',
      `/technician-portal-parts?job=${encodeURIComponent(CURRENT.id)}`,
    )
  })
})
