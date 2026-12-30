import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderWithProviders } from './helpers/render'

/** Workshop flow phase 4: the technician's repair bay on the job itself.
 *
 *  The approved work is a checklist the server keeps (`job_line_progress`);
 *  "Mark repair complete" says what it is still waiting for, and a new finding
 *  sends the card back to the estimate for the customer to approve.
 */
const { fetchWorkLines, setWorkLineDone, recordFinding, transitionJob, current, start } = vi.hoisted(() => ({
  fetchWorkLines: vi.fn(),
  setWorkLineDone: vi.fn(),
  recordFinding: vi.fn(),
  transitionJob: vi.fn(),
  current: vi.fn(),
  start: vi.fn(),
}))

vi.mock('@/screens/workshop/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/screens/workshop/api')>()
  return { ...actual, fetchWorkLines, setWorkLineDone, recordFinding, transitionJob }
})
vi.mock('@/data/repository', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/data/repository')>()
  return { ...actual, isLive: true, jobTimerApi: { current, start } }
})

const { TechnicianRepairPanel } = await import('@/screens/portals/TechnicianRepairPanel')

const job = { id: 'JC-1', _id: '01JOB0000000000000000000A1', cust: 'Saad', veh: 'Camry', svc: 'repair', st: 'in_progress', pr: 'medium', stage: 'repair' }
const line = (lineId: string, description: string, done: boolean) => ({
  lineId,
  estimateId: '01EST',
  estimateCode: 'EST-9',
  description,
  descriptionAr: null,
  kind: 'part' as const,
  qty: 1,
  done,
  doneAt: null,
  doneBy: null, doneByName: null,
  note: null,
})
const noTimer = { serverNow: '2026-10-30T08:00:00Z', linked: true, technician: null, entry: null, activePause: null, settings: { requireOpenShift: false, configured: true } }

beforeEach(() => {
  vi.clearAllMocks()
  current.mockResolvedValue(noTimer)
})

describe('TechnicianRepairPanel', () => {
  it('lists the approved work and holds the hand-over until every line is done', async () => {
    fetchWorkLines.mockResolvedValue({ jobCardId: job._id, stage: 'repair', rows: [line('L1', 'Brake pads', true), line('L2', 'Wiper blades', false)] })
    renderWithProviders(<TechnicianRepairPanel job={job} mayEdit />, { role: 'technician' })

    expect(await screen.findByText('Brake pads')).toBeInTheDocument()
    expect(screen.getByText('1 approved line(s) not marked done')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Mark Repair Complete/ })).toBeDisabled()
  })

  it('marks a line done through the server and enables the hand-over', async () => {
    fetchWorkLines.mockResolvedValue({ jobCardId: job._id, stage: 'repair', rows: [line('L2', 'Wiper blades', false)] })
    setWorkLineDone.mockResolvedValue({ jobCardId: job._id, stage: 'repair', rows: [line('L2', 'Wiper blades', true)] })
    renderWithProviders(<TechnicianRepairPanel job={job} mayEdit />, { role: 'technician' })

    await userEvent.click(await screen.findByRole('checkbox', { name: /Wiper blades/ }))
    expect(setWorkLineDone).toHaveBeenCalledWith(job._id, 'L2', true)
    expect(await screen.findByRole('checkbox', { name: /Wiper blades/ })).toBeChecked()
    expect(screen.getByRole('button', { name: /Mark Repair Complete/ })).toBeEnabled()
  })

  it('asks for the timer on this job to be stopped first, and starts one from here when none runs', async () => {
    fetchWorkLines.mockResolvedValue({ jobCardId: job._id, stage: 'repair', rows: [] })
    current.mockResolvedValueOnce({
      ...noTimer,
      entry: { jobCardId: job._id, jobCode: job.id, status: 'running', startedAt: '2026-10-30T07:00:00Z', pausedMinutes: 0 },
    })
    renderWithProviders(<TechnicianRepairPanel job={job} mayEdit />, { role: 'technician' })
    expect(await screen.findByText('Timer running on this job')).toBeInTheDocument()
    expect(screen.getByText('Stop the timer on this job first')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Open the job timer' })).toHaveAttribute('href', '/technician-portal-job-timer')
  })

  it('records a new finding and sends the card back to the estimate', async () => {
    fetchWorkLines.mockResolvedValue({ jobCardId: job._id, stage: 'repair', rows: [] })
    recordFinding.mockResolvedValue({})
    transitionJob.mockResolvedValue({})
    renderWithProviders(<TechnicianRepairPanel job={job} mayEdit />, { role: 'technician' })

    await userEvent.click(await screen.findByRole('button', { name: /Found something new/ }))
    await userEvent.type(screen.getByRole('textbox', { name: 'What did you find?' }), 'Leaking CV boot')
    await userEvent.click(screen.getByRole('button', { name: 'Send back for an estimate' }))

    expect(recordFinding).toHaveBeenCalledWith(job._id, expect.objectContaining({ item: 'Leaking CV boot', severity: 'attention' }))
    expect(transitionJob).toHaveBeenCalledWith(job._id, 'estimate', expect.stringContaining('Leaking CV boot'))
  })
})
