import { describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import { renderWithProviders } from '../helpers/render'

/** The TechMyJobs board: the job in the technician's hands is the current
 *  job and, at repair, carries the repair panel; the rest sit beside it. */
const state = vi.hoisted(() => ({
  jobs: [] as Record<string, unknown>[],
  isLoading: false,
  isError: false,
}))

vi.mock('@/data/useCollection', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/data/useCollection')>()
  return {
    ...actual,
    useCollection: () => ({
      data: state.isLoading || state.isError ? undefined : state.jobs,
      isLoading: state.isLoading,
      isError: state.isError,
      error: state.isError ? { message: 'The server could not be reached.' } : null,
      refetch: vi.fn(),
    }),
  }
})
vi.mock('@/screens/portals/TechnicianRepairPanel', () => ({
  TechnicianRepairPanel: ({ job }: { job: { id: string } }) => <div data-testid="repair-panel">{job.id}</div>,
}))

const { TechnicianPortalMyJobs } = await import('@/screens/portals/technician/TechnicianPortalMyJobs')

const job = (over: Record<string, unknown>) => ({ id: 'JC-1', veh: 'Camry', cust: 'Salem', svc: 'service', st: 'in_progress', stage: 'repair', ...over })

describe('TechnicianPortalMyJobs on the TechMyJobs board', () => {
  it('puts the repair panel under the current job and the rest beside it', () => {
    state.jobs = [job({ id: 'JC-1' }), job({ id: 'JC-2', stage: 'checkin', st: 'open' }), job({ id: 'JC-3', stage: 'qc' })]
    renderWithProviders(<TechnicianPortalMyJobs />, { role: 'technician' })
    expect(screen.getByTestId('repair-panel')).toHaveTextContent('JC-1')
    expect(screen.getByText('JC-2')).toBeInTheDocument()
    expect(screen.getByText('JC-3')).toBeInTheDocument()
  })

  it('says nothing is in hand when no job is at inspection or repair', () => {
    state.jobs = [job({ id: 'JC-2', stage: 'checkin', st: 'open' })]
    renderWithProviders(<TechnicianPortalMyJobs />, { role: 'technician' })
    expect(screen.getByText('No job is in your hands right now.')).toBeInTheDocument()
    expect(screen.queryByTestId('repair-panel')).toBeNull()
  })

  it('shows the empty state when no job is assigned', () => {
    state.jobs = []
    renderWithProviders(<TechnicianPortalMyJobs />, { role: 'technician' })
    expect(screen.getByText('No jobs assigned')).toBeInTheDocument()
  })

  it('shows the loading and error states', () => {
    state.isLoading = true
    const { unmount } = renderWithProviders(<TechnicianPortalMyJobs />, { role: 'technician' })
    expect(screen.getByText('Loading job cards...')).toBeInTheDocument()
    unmount()
    state.isLoading = false
    state.isError = true
    renderWithProviders(<TechnicianPortalMyJobs />, { role: 'technician' })
    expect(screen.getByText('The server could not be reached.')).toBeInTheDocument()
    state.isError = false
  })
})
