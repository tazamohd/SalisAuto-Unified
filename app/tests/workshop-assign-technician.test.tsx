import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderWithProviders } from './helpers/render'

/** The "Assign technician" control on the job card (`POST /jobs/:id/assign`).
 *
 *  Live mode is faked at the repository seam and at `api.ts`, so what is proved
 *  is what the screen sends and shows: who sees it, which technician and
 *  duration go to `assignJob`, and the server's refusal in the server's words.
 */
const h = vi.hoisted(() => ({
  assignJob: vi.fn(),
  fetchExpectedDuration: vi.fn(),
  techList: vi.fn(),
  jobGet: vi.fn(),
}))

const JOB = {
  id: 'JOB-1',
  _id: '01JOBAAAAAAAAAAAAAAAAAAAAA',
  cust: 'Customer One',
  veh: 'Camry',
  svc: 'repair',
  st: 'in_progress',
  pr: 'medium',
  stage: 'repair',
  assignedTechId: null,
  expectedMinutes: null,
}
const TECH_A = { _id: '01TECHAAAAAAAAAAAAAAAAAAAA', name: 'Omar Tech', specialty: 'Brakes', jobs: 1, rating: '4.5' }
const TECH_B = { _id: '01TECHBBBBBBBBBBBBBBBBBBBB', name: 'Sami Tech', specialty: 'Engine', jobs: 0, rating: '' }
const page = (rows: unknown[]) => ({ rows, page: { page: 1, pageSize: 50, total: rows.length, totalPages: 1 } })

vi.mock('@/data/repository', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/data/repository')>()
  const withList = (c: object, list: unknown) => ({ ...c, list })
  return {
    ...actual,
    isLive: true,
    repository: {
      ...actual.repository,
      jobs: { ...actual.repository.jobs, get: h.jobGet, list: async () => page([JOB]) },
      technicians: { ...withList(actual.repository.technicians, h.techList), get: async () => TECH_A },
      invoices: { ...actual.repository.invoices, list: async () => page([]) },
      invoiceLines: { ...actual.repository.invoiceLines, list: async () => page([]) },
      customers: { ...actual.repository.customers, list: async () => page([]) },
      vehicles: { ...actual.repository.vehicles, list: async () => page([]) },
    },
  }
})

vi.mock('@/screens/workshop/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/screens/workshop/api')>()
  return {
    ...actual,
    assignJob: h.assignJob,
    fetchExpectedDuration: h.fetchExpectedDuration,
    fetchJobAssignment: async () => ({ offer: null }),
    fetchWorkLines: async () => ({ rows: [] }),
    fetchIssuedParts: async () => ({ jobCardId: JOB._id, jobCode: JOB.id, rows: [] }),
  }
})

const { JobCardDetail } = await import('@/screens/workshop/JobCardDetail')
const { RepositoryError } = await import('@/data/repository')

const advice = (over: Record<string, unknown> = {}) => ({
  service: 'repair',
  standardMinutes: 90,
  suggestedMinutes: null,
  sampleCount: 0,
  minSamples: 5,
  autoFill: false,
  prefill: 90,
  prefillSource: 'standard',
  mayAssign: true,
  allowedRoles: null,
  ...over,
})

function show(role: 'manager' | 'technician' | 'qc') {
  return renderWithProviders(<JobCardDetail />, { route: '/job-card-detail?id=JOB-1', role })
}

beforeEach(() => {
  h.assignJob.mockReset()
  h.fetchExpectedDuration.mockReset()
  h.techList.mockReset()
  h.jobGet.mockReset()
  h.jobGet.mockResolvedValue(JOB)
  h.techList.mockResolvedValue(page([TECH_A, TECH_B]))
  h.fetchExpectedDuration.mockResolvedValue(advice())
  h.assignJob.mockResolvedValue({ ...JOB, assignedTechId: TECH_A._id })
})

describe('Assign technician on the job card', () => {
  it('renders for a manager and lists the technicians the server returns', async () => {
    show('manager')
    expect(await screen.findByRole('heading', { name: 'Assign technician' })).toBeInTheDocument()
    expect(await screen.findByRole('option', { name: 'Omar Tech · Brakes' })).toBeInTheDocument()
    expect(screen.getByRole('option', { name: 'Sami Tech · Engine' })).toBeInTheDocument()
    // Searched on the server with a page size, not page 1 of 25.
    expect(h.techList.mock.calls[0]![0]).toMatchObject({ pageSize: 50 })
  })

  it('is hidden for a role without edit on job cards (QC), and never asks the server for advice', async () => {
    show('qc')
    await screen.findByRole('navigation', { name: 'Breadcrumb' })
    expect(screen.queryByRole('heading', { name: 'Assign technician' })).not.toBeInTheDocument()
    expect(h.fetchExpectedDuration).not.toHaveBeenCalled()
  })

  // A technician holds jobcards:e for their own work, not for handing a job to
  // someone: hidden even while the garage's own list (D-094) is unset.
  it('is hidden for a technician whatever the garage list says, and never asks the server for advice', async () => {
    show('technician')
    await screen.findByRole('navigation', { name: 'Breadcrumb' })
    expect(screen.queryByRole('heading', { name: 'Assign technician' })).not.toBeInTheDocument()
    expect(h.fetchExpectedDuration).not.toHaveBeenCalled()
  })

  it('is hidden for a manager the garage has left off its assign list', async () => {
    h.fetchExpectedDuration.mockResolvedValue(advice({ mayAssign: false, allowedRoles: ['owner'] }))
    show('manager')
    await waitFor(() => expect(h.fetchExpectedDuration).toHaveBeenCalled())
    await screen.findByRole('navigation', { name: 'Breadcrumb' })
    await waitFor(() =>
      expect(screen.queryByRole('heading', { name: 'Assign technician' })).not.toBeInTheDocument()
    )
  })

  it('calls assignJob with the chosen technician and the prefilled standard duration', async () => {
    show('manager')
    const select = await screen.findByLabelText('Technician')
    await screen.findByRole('option', { name: 'Sami Tech · Engine' })
    await userEvent.selectOptions(select, TECH_B._id)
    expect(screen.getByLabelText('Expected duration (minutes)')).toHaveValue(90)
    await userEvent.click(screen.getByRole('button', { name: 'Assign' }))

    await waitFor(() => expect(h.assignJob).toHaveBeenCalledTimes(1))
    expect(h.assignJob).toHaveBeenCalledWith(JOB._id, TECH_B._id, { minutes: 90, source: 'standard' })
    expect(await screen.findByRole('status')).toHaveTextContent('Offered to Sami Tech')
  })

  it('sends a typed duration as manual, and none when the field is emptied', async () => {
    show('manager')
    const select = await screen.findByLabelText('Technician')
    await screen.findByRole('option', { name: 'Omar Tech · Brakes' })
    await userEvent.selectOptions(select, TECH_A._id)
    const minutes = screen.getByLabelText('Expected duration (minutes)')
    await userEvent.clear(minutes)
    await userEvent.type(minutes, '45')
    await userEvent.click(screen.getByRole('button', { name: 'Assign' }))
    await waitFor(() => expect(h.assignJob).toHaveBeenCalledTimes(1))
    expect(h.assignJob).toHaveBeenLastCalledWith(JOB._id, TECH_A._id, { minutes: 45, source: 'manual' })

    await userEvent.selectOptions(select, TECH_B._id)
    await userEvent.clear(screen.getByLabelText('Expected duration (minutes)'))
    await userEvent.click(screen.getByRole('button', { name: 'Assign' }))
    await waitFor(() => expect(h.assignJob).toHaveBeenCalledTimes(2))
    expect(h.assignJob).toHaveBeenLastCalledWith(JOB._id, TECH_B._id, undefined)
  })

  it("shows the server's refusal as worded", async () => {
    const wording =
      'This workshop restricts who may assign a job card and set its expected duration, and your role is not on that list.'
    h.assignJob.mockRejectedValue(new RepositoryError('forbidden', wording, { status: 403 }))
    show('manager')
    const select = await screen.findByLabelText('Technician')
    await screen.findByRole('option', { name: 'Omar Tech · Brakes' })
    await userEvent.selectOptions(select, TECH_A._id)
    await userEvent.click(screen.getByRole('button', { name: 'Assign' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(wording)
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
  })
})
