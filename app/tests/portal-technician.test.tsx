import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, screen } from '@testing-library/react'
import { TechnicianPortal } from '@/screens/portals/TechnicianPortal'
import { TechnicianPortalJobDetail } from '@/screens/portals/TechnicianPortalJobDetail'
import { JOBS, APPOINTMENTS } from '@/data/generated/tables'
import { repository, type JobRow } from '@/data/repository'
import { removeFixtureRows, seedFixtureRows } from '@/data/repository/mock'
import { renderWithProviders } from './helpers/render'

/** The technician's two screens, against the fixture repository — the build
 *  every `npm run build` produces. The live own-scope behaviour (a technician
 *  sees only their assigned jobs) is the server's RLS and is exercised there;
 *  these pin that the screens draw whatever list the API answers with and
 *  invent nothing beside it. */

const CURRENT = JOBS.find((job) => job.st === 'in_progress')!
const DONE = JOBS.filter((job) => job.st === 'completed' || job.st === 'delivered')

describe('TechnicianPortal', () => {
  it('computes the header stats from the records, not constants', async () => {
    renderWithProviders(<TechnicianPortal />, { route: '/technician-portal', role: 'technician' })
    await screen.findByText(CURRENT.cust)

    const stats = screen.getAllByRole('definition')
    // Assigned is the server's own count (4.3.1) — the job cards assigned to
    // this technician that are still open — and the portal API is live-only,
    // so a fixture build has no server to ask and the tile says so rather
    // than counting the fixture rows for itself. In Progress and Completed
    // come from the records; Today is the whole fixture board, which carries
    // no dates and reads as today's.
    const values = stats.map((node) => node.textContent)
    expect(values).toContain('—')
    expect(values).toContain(String(DONE.length))
    expect(values).toContain(String(APPOINTMENTS.length))
    // The design's invented "6.5h logged" tile is gone.
    expect(screen.queryByText(/6\.5h/)).toBeNull()
  })

  it('links the current job through to the portal job detail', async () => {
    renderWithProviders(<TechnicianPortal />, { route: '/technician-portal', role: 'technician' })
    const open = await screen.findByRole('link', { name: /Open Job/ })
    expect(open).toHaveAttribute(
      'href',
      `/technician-portal/job-detail?id=${encodeURIComponent(CURRENT.id)}`
    )
  })

  it("shows today's schedule from the appointments collection", async () => {
    renderWithProviders(<TechnicianPortal />, { route: '/technician-portal', role: 'technician' })
    expect((await screen.findAllByText(APPOINTMENTS[0].svc)).length).toBeGreaterThan(0)
    expect(screen.getByText(APPOINTMENTS[0].time)).toBeInTheDocument()
  })
})

describe('TechnicianPortalJobDetail', () => {
  it('reads the job from the query string', async () => {
    const second = JOBS[1]
    renderWithProviders(<TechnicianPortalJobDetail />, {
      route: `/technician-portal/job-detail?id=${second.id}`,
      role: 'technician',
    })
    expect(await screen.findByText(second.id)).toBeInTheDocument()
    expect(screen.getByText(second.cust)).toBeInTheDocument()
    expect(screen.queryByText(CURRENT.id)).toBeNull()
  })

  it('says so when the link points at a job that does not exist', async () => {
    renderWithProviders(<TechnicianPortalJobDetail />, {
      route: '/technician-portal/job-detail?id=NOPE',
      role: 'technician',
    })
    expect(await screen.findByText('Job card not found')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Back to Home' })).toHaveAttribute(
      'href',
      '/technician-portal'
    )
  })

  it('draws the task list from the record’s stage, not component state', async () => {
    renderWithProviders(<TechnicianPortalJobDetail />, {
      route: `/technician-portal/job-detail?id=${CURRENT.id}`,
      role: 'technician',
    })
    await screen.findByText(CURRENT.id)
    // Fixture rows carry no stage: the card is honestly at Check-In, 1/6.
    expect(screen.getByText('Check-In')).toBeInTheDocument()
    expect(screen.getByText('Current')).toBeInTheDocument()
    expect(screen.getByText('1/6')).toBeInTheDocument()
    // No invented elapsed-time counter from the design mock-up.
    expect(screen.queryByText(/Elapsed/)).toBeNull()
  })

  it('shows the parts issued for the job, not the invoice the technician cannot read', async () => {
    renderWithProviders(<TechnicianPortalJobDetail />, {
      route: `/technician-portal/job-detail?id=${CURRENT.id}`,
      role: 'technician',
    })
    await screen.findByText(CURRENT.id)
    /* The parts a job consumed are the requests the storekeeper issued for it.
     * A part request carries no price, so the technician may read them without
     * reading the invoice — and no invoice line is shown in their place. */
    expect(
      await screen.findByText(/Parts appear here once they are issued to this job card/)
    ).toBeInTheDocument()
    expect(screen.queryByText(/your role cannot read invoices/)).toBeNull()

    cleanup()
    // A manager viewing the same portal screen reads the same list: the issued
    // parts, never the billed ones.
    renderWithProviders(<TechnicianPortalJobDetail />, {
      route: `/technician-portal/job-detail?id=${CURRENT.id}`,
      role: 'manager',
    })
    await screen.findByText(CURRENT.id)
    expect(
      await screen.findByText(/Parts appear here once they are issued to this job card/)
    ).toBeInTheDocument()
    expect(screen.queryByText(/Parts appear here once they are billed/)).toBeNull()
  })

  it('offers no stage move on a job that has not reached the repair bay', async () => {
    renderWithProviders(<TechnicianPortalJobDetail />, {
      route: `/technician-portal/job-detail?id=${CURRENT.id}`,
      role: 'technician',
    })
    await screen.findByText(CURRENT.id)
    // Fixture stage is check-in: the move belongs to the service desk, and the
    // screen says which desk rather than showing a button that would 422.
    expect(screen.getByText(/not reached the repair bay yet/)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Mark Repair Complete/ })).toBeNull()
    expect(screen.queryByRole('button', { name: /Pass Quality Check/ })).toBeNull()
  })

  describe('the complaint and the inspection', () => {
    const JOB = { id: 'JC-COMPLAINT', cust: 'Sara', veh: 'Kia Cerato 2021', svc: 'diagnostics', st: 'in_progress', pr: 'high' }
    const show = (row: Record<string, unknown>) => {
      seedFixtureRows(repository.jobs, [{ ...JOB, ...row } as unknown as JobRow])
      renderWithProviders(<TechnicianPortalJobDetail />, {
        route: `/technician-portal/job-detail?id=${JOB.id}`,
        role: 'technician',
      })
    }
    afterEach(() => removeFixtureRows(repository.jobs, (row) => row.id === JOB.id))

    it("shows the customer's own words and opens the inspection at that stage", async () => {
      show({ stage: 'inspection', complaint: 'Noise from the front left wheel', reportedIssues: 'Brakes also feel soft' })
      expect(await screen.findByText('Noise from the front left wheel')).toBeInTheDocument()
      expect(screen.getByText('Brakes also feel soft')).toBeInTheDocument()
      expect(screen.getByRole('link', { name: 'Continue inspection' })).toHaveAttribute(
        'href',
        `/workshop-inspection?id=${JOB.id}`
      )
      expect(screen.queryByText(/service desk/)).toBeNull()
    })

    it('shows one text once when both fields hold it', async () => {
      show({ stage: 'repair', complaint: 'Noise when braking', reportedIssues: ' Noise when braking ' })
      expect(await screen.findAllByText(/Noise when braking/)).toHaveLength(1)
    })

    it('links to no inspection before or after that stage', async () => {
      show({ stage: 'estimate', complaint: 'Noise when braking' })
      expect(await screen.findByText('Noise when braking')).toBeInTheDocument()
      expect(screen.queryByRole('link', { name: 'Continue inspection' })).toBeNull()
      expect(screen.getByText(/not reached the repair bay yet/)).toBeInTheDocument()
    })
  })
})
