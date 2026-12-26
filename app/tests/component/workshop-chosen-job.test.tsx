import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, waitFor } from '@testing-library/react'
import { useState, type ReactElement } from 'react'
import { useLocation } from 'react-router'
import { arabic, renderWithProviders } from '../helpers/render'

/** API-043 · a job screen works on the card its link names, and on no other.
 *
 *  With a server behind it, each of these screens used to load the first job
 *  card on file when it was opened with none, and several of its actions (an
 *  invoice, a gate pass, a deletion) did not ask whether anyone had chosen it.
 *  Only the repository is a stand-in here: the reads go through the app's own
 *  hooks, so a screen that asked for "the first job" would be caught asking. */
const { list, get } = vi.hoisted(() => ({ list: vi.fn(), get: vi.fn() }))

vi.mock('@/data/repository', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/data/repository')>()
  return {
    ...actual,
    isLive: true,
    repository: { ...actual.repository, jobs: { ...actual.repository.jobs, list, get } },
  }
})

const { WorkshopCheckIn } = await import('@/screens/workshop/WorkshopCheckIn')
const { WorkshopInspection } = await import('@/screens/workshop/WorkshopInspection')
const { WorkshopEstimate } = await import('@/screens/workshop/WorkshopEstimate')
const { WorkshopQC } = await import('@/screens/workshop/WorkshopQC')
const { WorkshopDelivery } = await import('@/screens/workshop/WorkshopDelivery')
const { WorkshopSignature } = await import('@/screens/workshop/WorkshopSignature')
const { JobCardDetail } = await import('@/screens/workshop/JobCardDetail')
const { JobDetail } = await import('@/screens/workshop/JobDetail')
const { TechnicianPortalJobDetail } = await import('@/screens/portals/TechnicianPortalJobDetail')
const { RepositoryError } = await import('@/data/repository')
const { useCollection } = await import('@/data/useCollection')

const STAGES = ['checkin', 'inspection', 'estimate', 'repair', 'qc', 'delivery', 'invoiced', 'closed']
const card = (stage: string, n = 1) => ({
  _id: `01JOB${stage}${n}`,
  id: `JC-${stage.toUpperCase()}-${n}`,
  cust: `Owner of ${stage} ${n}`,
  veh: 'Toyota Camry',
  svc: 'repair',
  st: 'in_progress',
  pr: 'medium',
  stage,
})
type Asked = { page?: number; pageSize?: number; filter?: { stage?: string } } | undefined
const page = (rows: unknown[], n = 1, totalPages = 1) => ({
  rows,
  page: { page: n, pageSize: 200, total: rows.length, totalPages },
})

function At() {
  const at = useLocation()
  return <output data-testid="at">{`${at.pathname}${at.search}`}</output>
}

beforeEach(() => {
  get.mockReset().mockImplementation((id: string) =>
    Promise.reject(new RepositoryError('not_found', `No job ${id}`)),
  )
  /* Unfiltered, the server answers with everything on file, oldest first. */
  list.mockReset().mockImplementation((query: Asked) =>
    Promise.resolve(page(query?.filter?.stage ? [card(query.filter.stage)] : STAGES.map((stage) => card(stage)))),
  )
})

const SCREENS: [string, ReactElement, string, string[]][] = [
  ['check-in', <WorkshopCheckIn />, '/workshop-check-in', ['checkin']],
  ['inspection', <WorkshopInspection />, '/workshop-inspection', ['inspection']],
  ['estimate', <WorkshopEstimate />, '/workshop-estimate', ['estimate']],
  ['quality check', <WorkshopQC />, '/workshop-qc', ['qc', 'repair']],
  ['delivery', <WorkshopDelivery />, '/workshop-delivery', ['delivery', 'invoiced']],
  ['signature', <WorkshopSignature />, '/workshop-signature', ['delivery', 'invoiced']],
  ['job card', <JobCardDetail />, '/job-card-detail', ['repair']],
  ['job detail', <JobDetail />, '/job-detail', ['repair']],
]

describe.each(SCREENS)('%s, opened with no job card', (_name, element, route, stages) => {
  it('offers the cards at its stage, each opening this same screen, and nothing to act on', async () => {
    renderWithProviders(element, { route, role: 'owner' })
    for (const stage of stages) {
      const link = await screen.findByRole('link', { name: new RegExp(`JC-${stage.toUpperCase()}-1`) })
      expect(link).toHaveAttribute('href', `${route}?id=JC-${stage.toUpperCase()}-1`)
    }
    const others = STAGES.filter((stage) => !stages.includes(stage))
    for (const stage of others) expect(screen.queryByText(new RegExp(`JC-${stage.toUpperCase()}-1`))).toBeNull()
    for (const action of [/Delete/, /Edit/, /Complete/, /Approve/, /invoice/i, /gate pass/i, /Confirm Signature/, /Build estimate/]) {
      expect(screen.queryByRole('button', { name: action })).toBeNull()
    }
  })

  it('never asks the server for the first card on file', async () => {
    renderWithProviders(element, { route, role: 'owner' })
    await waitFor(() => expect(list).toHaveBeenCalled())
    await screen.findByRole('link', { name: new RegExp(`JC-${stages[0]!.toUpperCase()}-1`) })
    const asked = list.mock.calls.map(([query]) => (query as Asked)?.filter?.stage)
    expect(asked.sort()).toEqual([...stages].sort())
    expect(get).not.toHaveBeenCalled()
  })
})

/** Another screen's list of job cards, read first and left in the cache, as it
 *  is when someone arrives from the floor board or a dashboard. */
function AfterAList({ children }: { children: ReactElement }) {
  const jobs = useCollection('jobs')
  const [moved, setMoved] = useState(false)
  if (moved) return children
  return <button disabled={!jobs.data} onClick={() => setMoved(true)}>Leave the list</button>
}

describe.each([
  ...SCREENS.map(([name, element, route]) => [name, element, route] as const),
  ['technician job', <TechnicianPortalJobDetail />, '/technician-portal/job-detail'] as const,
])('%s, opened with no job card after a list of them was read', (_name, element, route) => {
  it('does not show the first card that list left behind', async () => {
    /* On no screen's stage, so any sight of it came from the cached list. */
    list.mockImplementation((query: Asked) =>
      Promise.resolve(page(query?.filter?.stage ? [card(query.filter.stage)] : [card('closed', 99)])),
    )
    renderWithProviders(<AfterAList>{element}</AfterAList>, { route, role: 'owner' })
    const leave = await screen.findByRole('button', { name: 'Leave the list' })
    await waitFor(() => expect(leave).toBeEnabled())
    fireEvent.click(leave)
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Leave the list' })).toBeNull())
    expect(screen.queryByText(/JC-CLOSED-99|Owner of closed 99/)).toBeNull()
    expect(await screen.findByText(/^(Choose a job card( to check in)?|No job card chosen)$/)).toBeInTheDocument()
    expect(screen.queryByText(/JC-CLOSED-99|Owner of closed 99/)).toBeNull()
  })
})

describe('the list of cards', () => {
  it('opens the chosen card on the same screen', async () => {
    get.mockImplementation((id: string) => Promise.resolve({ ...card('qc'), id }))
    renderWithProviders(<><WorkshopQC /><At /></>, { route: '/workshop-qc', role: 'qc' })
    fireEvent.click(await screen.findByRole('link', { name: /JC-QC-1/ }))
    expect(screen.getByTestId('at')).toHaveTextContent('/workshop-qc?id=JC-QC-1')
    expect(await screen.findByTestId('stage-job-identity')).toHaveTextContent('JC-QC-1')
    expect(get).toHaveBeenCalledWith('JC-QC-1')
  })

  it('reads every page of the stage, not only the first', async () => {
    const first = Array.from({ length: 200 }, (_, i) => card('inspection', i + 1))
    list.mockImplementation((query: Asked) =>
      Promise.resolve(query?.page === 2 ? page([card('inspection', 201)], 2, 2) : page(first, 1, 2)),
    )
    renderWithProviders(<WorkshopInspection />, { route: '/workshop-inspection', role: 'owner' })
    expect(await screen.findByText('JC-INSPECTION-201')).toBeInTheDocument()
  })

  it('says when no card is at the stage', async () => {
    list.mockResolvedValue(page([]))
    renderWithProviders(<WorkshopDelivery />, { route: '/workshop-delivery', role: 'owner' })
    expect(await screen.findByText('No job cards at this stage')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'All job cards' })).toHaveAttribute('href', '/job-cards')
  })

  it('says a failed read is one, and asks again on Retry', async () => {
    list.mockRejectedValue(new RepositoryError('forbidden', 'Not for this role'))
    renderWithProviders(<WorkshopDelivery />, { route: '/workshop-delivery', role: 'owner' })
    expect(await screen.findByText('Not for this role')).toBeInTheDocument()
    expect(screen.queryByText('No job cards at this stage')).toBeNull()
    list.mockResolvedValue(page([card('delivery')]))
    fireEvent.click(screen.getByRole('button', { name: /Retry|Try again/ }))
    expect(await screen.findAllByText('JC-DELIVERY-1')).not.toHaveLength(0)
  })

  it('reads in Arabic', async () => {
    list.mockResolvedValue(page([]))
    renderWithProviders(<WorkshopDelivery />, { route: '/workshop-delivery', role: 'owner', language: 'ar' })
    for (const text of ['Choose a job card', 'All job cards', 'No job cards at this stage']) {
      expect(arabic(text)).not.toBe(text)
      expect(await screen.findByText(arabic(text))).toBeInTheDocument()
    }
  })
})

describe('a link to a card that is not there', () => {
  it('says so and never falls back to another card', async () => {
    renderWithProviders(<WorkshopDelivery />, { route: '/workshop-delivery?id=NOPE', role: 'owner' })
    expect(await screen.findByText('Job card not found')).toBeInTheDocument()
    expect(list).not.toHaveBeenCalled()
  })
})

describe('the technician’s job page', () => {
  it('shows no job when none is named, and points back to the technician’s own list', async () => {
    renderWithProviders(<TechnicianPortalJobDetail />, { route: '/technician-portal/job-detail', role: 'technician' })
    expect(await screen.findByText('No job card chosen')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Back to Home' })).toHaveAttribute('href', '/technician-portal')
    expect(list).not.toHaveBeenCalled()
    expect(get).not.toHaveBeenCalled()
  })
})
